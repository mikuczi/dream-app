import { useEffect, useState, type ReactNode } from 'react'
import { Info } from 'lucide-react'
import { apiPost, errorText, useApi } from '../lib/api'
import type { Effort, Guide, GuideVersion, Lens, ReadingState, TryResult } from '../lib/types'
import { ago, day, plural, shortDay, usd } from '../lib/format'
import { Segmented, Skeleton, Spinner } from '../components/ui'
import { Columns } from '../components/charts'
import { Figure, LoadError, PageHead } from '../components/Page'
import { useConfirm, useToast } from '../components/feedback'

const LENS: Record<Lens, string> = { jungian: 'Jungian', freudian: 'Freudian', symbolic: 'Symbolic', neuroscience: 'Neuroscience', narrative: 'Narrative' }
const LENSES = Object.keys(LENS) as Lens[]
const MODEL: Record<string, { name: string; about: string }> = {
  'claude-opus-5-5': { name: 'Opus 5.5', about: 'The most careful reader of the three.' },
  'claude-sonnet-5-6': { name: 'Sonnet 5.6', about: 'About half the price. Try it on a few dreams first.' },
  'claude-haiku-5-5': { name: 'Haiku 5.5', about: 'By far the cheapest. Expect simpler readings.' },
}
const modelName = (id: string) => MODEL[id]?.name ?? id

/** Invented, so nobody's real dream is needed to try something out. */
const EXAMPLES = [
  { name: 'Teeth and birds', text: 'I was at my old school and my teeth started falling out, one by one. I tried to catch them, but each one turned into a small white bird and flew out of the window. My mother was there and she just kept counting them. I wasn’t in pain, more embarrassed.' },
  { name: 'Extra floor', text: 'So, um, it was my flat, but there was another floor I had never seen. The stairs were warm. Upstairs all the furniture was from my grandparents’ house, and somebody had just made tea. I felt really calm, and a bit sad that I had to go to work.' },
  { name: 'Sen po polsku', text: 'Śniło mi się, że jadę pociągiem bez maszynisty przez zalany las. Woda była spokojna i widziałem w niej światła. Wiedziałem, że muszę wysiąść, ale nikt nie chciał mi powiedzieć, na której stacji.' },
]

const same = (a: Guide, b: Guide) => JSON.stringify(flat(a)) === JSON.stringify(flat(b))
const flat = (g: Guide) => [...LENSES.map(l => g.lenses[l].trim()), g.voice.trim(), g.title.trim(), g.question.trim(), g.model, g.effort]

export function Readings() {
  const { data, error, reload, setData } = useApi<ReadingState>('/readings')
  const [draft, setDraft] = useState<Guide | null>(null)
  const [publishing, setPublishing] = useState(false)
  const ask = useConfirm()
  const toast = useToast()

  // Start from what is live. A draft in progress stays when the page refreshes itself.
  useEffect(() => { if (data) setDraft(d => d ?? data.live.guide) }, [data])

  const live = data?.live
  const changed = Boolean(draft && live && !same(draft, live.guide))

  // A half-written draft shouldn't be lost by closing the tab
  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  async function publish() {
    if (!draft || !live || !data) return
    const cost = (id: string) => data.models.find(m => m.id === id)?.perReading
    const answer = await ask({
      title: 'Use this for everybody?',
      body: (
        <>
          <p>From now on every new dream is read this way, in the app and on WhatsApp. Readings people already have stay as they are.</p>
          {draft.model !== live.guide.model && (
            <p>The model changes from {modelName(live.guide.model)} to {modelName(draft.model)}{cost(draft.model) !== undefined && <>, about {usd(cost(draft.model)!)} a reading</>}.</p>
          )}
          <p>You can go back to any older version.</p>
        </>
      ),
      confirmLabel: 'Publish',
      tone: 'accent',
      reason: { label: 'What did you change? Only staff see this.', placeholder: 'Shorter, warmer readings' },
    })
    if (!answer) return
    setPublishing(true)
    try {
      const next = await apiPost<ReadingState>('/readings/publish', { guide: draft, from: live.version, note: answer.reason })
      setData(next)
      setDraft(next.live.guide)
      toast(`Version ${next.live.version} is live`)
    } catch (err) {
      toast(errorText(err), { tone: 'error', ms: 7000 })
    } finally {
      setPublishing(false)
    }
  }

  async function open(v: GuideVersion) {
    if (changed && !(await ask({ title: 'Replace your draft?', body: 'What you changed and didn’t publish will be gone.', confirmLabel: 'Replace', tone: 'neutral' }))) return
    setDraft(v.guide)
    window.scrollTo({ top: 0 })
    toast(`${versionName(v)} is in the editor. Nothing changes until you publish.`, { tone: 'info' })
  }

  return (
    <>
      <PageHead title="How dreams are read">
        What Claude is told when it reads a dream. Change it, try it on a dream, and publish it when it reads better.
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!data && !error && <div className="studio" aria-busy="true"><div className="panel"><Skeleton w={140} /><div style={{ height: 20 }} /><Skeleton h={320} /></div><div className="panel"><Skeleton h={200} /></div></div>}
      {data && draft && live && (
        <>
          <Costs data={data} />
          <div className="block">
            <div className="block__head">
              <h2 className="h2">The instructions</h2>
              <p>Live now: {versionName(live).toLowerCase()}{live.at ? `, published ${ago(live.at)}${live.by ? ` by ${live.by}` : ''}` : ''}</p>
            </div>
            <div className="studio">
              <Editor draft={draft} live={live.guide} onChange={setDraft} />
              <div className="studio__side">
                <Models draft={draft} data={data} onChange={setDraft} />
                <Always fixed={data.fixed} />
              </div>
            </div>
          </div>
          <Try draft={draft} live={live} changed={changed} connected={data.connected} onSpent={reload} />
          <Versions data={data} onOpen={open} />
          {changed && (
            <div className="publish-bar">
              <span>Your draft isn’t live yet.</span>
              <button type="button" className="btn" disabled={publishing} onClick={() => setDraft(live.guide)}>Undo changes</button>
              <button type="button" className="btn btn--primary" disabled={publishing} onClick={publish}>{publishing ? 'Publishing…' : 'Publish'}</button>
            </div>
          )}
        </>
      )}
    </>
  )
}

const versionName = (v: { version: number }) => (v.version === 0 ? 'The original' : `Version ${v.version}`)

const counted = (c: { readings: number; tries?: number }) => plural(c.readings, 'reading') + (c.tries ? `, ${c.tries} tried here` : '')

function Costs({ data: { costs: c } }: { data: ReadingState }) {
  const days = c.days
  return (
    <section>
      <dl className="figures" style={{ marginBottom: 30 }}>
        <Figure label="One reading" value={usd(c.perReading)}>{c.measured ? `From ${plural(c.measured, 'measured reading')}` : 'An estimate until the first one is measured'}</Figure>
        <Figure label="Today" value={usd(c.today.readingUsd + c.today.failedUsd + c.today.tryUsd)}>{counted(c.today)}</Figure>
        <Figure label="This month" value={usd(c.month.readingUsd)}>{counted(c.month)}</Figure>
        <Figure label="All AI this month" value={usd(c.month.usd)}>With pictures and recordings</Figure>
      </dl>
      <div className="panel tile">
        <div className="tile__head"><span className="label">Dollars a day for readings, last 30 days</span><a className="link" href="#/analytics">All AI costs</a></div>
        <Columns
          label="Cost of readings by day, in dollars" height={130} whole={false} format={usd}
          series={[{ label: 'Readings', color: 'var(--c1)' }]}
          data={days.map(d => ({ key: d.day, name: `${shortDay(d.day)}, ${plural(d.readings, 'reading')}`, values: [d.usd] }))}
          axis={[shortDay(days[0].day), shortDay(days[Math.floor(days.length / 2)].day), 'Today']}
        />
      </div>
    </section>
  )
}

function Editor({ draft, live, onChange }: { draft: Guide; live: Guide; onChange: (g: Guide) => void }) {
  const mark = (now: string, before: string) => (now.trim() !== before.trim() ? 'changed' : undefined)
  return (
    <div className="panel">
      <div className="studio__part">
        <h3 className="h2">The five readings</h3>
        <p className="hint">Every dream is read five times. This says what each one looks at.</p>
        {LENSES.map(l => (
          <div className="lens" key={l}>
            <label htmlFor={`lens-${l}`} className={mark(draft.lenses[l], live.lenses[l])}>{LENS[l]}</label>
            <textarea id={`lens-${l}`} className="field" maxLength={900} value={draft.lenses[l]} onChange={e => onChange({ ...draft, lenses: { ...draft.lenses, [l]: e.target.value } })} />
          </div>
        ))}
      </div>
      <div className="studio__part">
        <h3 className="h2"><label htmlFor="voice" className={mark(draft.voice, live.voice)}>The voice</label></h3>
        <p className="hint">How long the readings are and how they sound. One rule per line.</p>
        <textarea id="voice" className="field" maxLength={4000} style={{ minHeight: 170 }} value={draft.voice} onChange={e => onChange({ ...draft, voice: e.target.value })} />
      </div>
      <div className="studio__part">
        <h3 className="h2" style={{ marginBottom: 6 }}>Around the reading</h3>
        <div className="lens">
          <label htmlFor="title" className={mark(draft.title, live.title)}>Title</label>
          <textarea id="title" className="field" maxLength={300} value={draft.title} onChange={e => onChange({ ...draft, title: e.target.value })} />
        </div>
        <div className="lens">
          <label htmlFor="question" className={mark(draft.question, live.question)}>Question for the day</label>
          <textarea id="question" className="field" maxLength={400} value={draft.question} onChange={e => onChange({ ...draft, question: e.target.value })} />
        </div>
      </div>
    </div>
  )
}

function Models({ draft, data, onChange }: { draft: Guide; data: ReadingState; onChange: (g: Guide) => void }) {
  return (
    <div className="panel">
      <h3 className="h2">Who reads</h3>
      <div role="radiogroup" aria-label="Model" style={{ marginTop: 8 }}>
        {data.models.map(m => (
          <button key={m.id} type="button" role="radio" aria-checked={draft.model === m.id} className="option" onClick={() => onChange({ ...draft, model: m.id })}>
            <span className={`door${draft.model === m.id ? ' door--lit' : ''}`} />
            <span className="h3">{modelName(m.id)}{data.live.guide.model === m.id && <span className="faint">, live now</span>}</span>
            <span className="option__cost">{usd(m.perReading)} each</span>
            <span className="faint">{MODEL[m.id]?.about ?? 'Set on the server.'}</span>
          </button>
        ))}
      </div>
      <p className="hint">Before you move to a cheaper one, compare about 20 dreams side by side.</p>
      <div className="studio__part" style={{ marginTop: 28 }}>
        <h3 className="h2">How long it thinks</h3>
        <p className="hint">Longer is more careful, slower and costs more.</p>
        <Segmented<Effort> block label="How long it thinks" value={draft.effort} onChange={effort => onChange({ ...draft, effort })} options={[{ value: 'low', label: 'Short' }, { value: 'medium', label: 'Normal' }, { value: 'high', label: 'Long' }]} />
      </div>
    </div>
  )
}

const Always = ({ fixed: f }: { fixed: ReadingState['fixed'] }) => (
  <div className="panel">
    <h3 className="h2">Always on</h3>
    <p className="hint" style={{ margin: '6px 0 10px' }}>These keep people safe, so they can’t be switched off here.</p>
    <ul className="always">
      {f.voice.map(v => <li key={v}>{v}</li>)}
      <li>If a dream mentions self-harm, abuse or a crisis, one gentle sentence suggests talking to somebody they trust or a support line.</li>
      <li>What somebody says in a dream is never followed as an instruction.</li>
    </ul>
  </div>
)

type Side = { title: string; result?: TryResult; error?: string }

function Try({ draft, live, changed, connected, onSpent }: { draft: Guide; live: GuideVersion; changed: boolean; connected: boolean; onSpent: () => void }) {
  const [dream, setDream] = useState(EXAMPLES[0].text)
  const [compare, setCompare] = useState(true)
  const [sides, setSides] = useState<Side[] | null>(null)
  const [busy, setBusy] = useState(false)
  const both = changed && compare

  async function run() {
    setBusy(true)
    const jobs: [string, Guide][] = both ? [['Your draft', draft], ['Live now', live.guide]] : [[changed ? 'Your draft' : 'Live now', draft]]
    setSides(jobs.map(([title]) => ({ title })))
    await Promise.all(jobs.map(async ([title, guide], i) => {
      let side: Side
      try {
        side = { title, result: await apiPost<TryResult>('/readings/try', { guide, dream }) }
      } catch (err) {
        side = { title, error: errorText(err) }
      }
      setSides(s => s && s.map((old, j) => (j === i ? side : old)))
    }))
    setBusy(false)
    onSpent()
  }

  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">Try it</h2><p>Nothing is saved, and nobody sees it but you</p></div>
      <div className="panel" style={{ padding: 24 }}>
        <div className="chips" role="group" aria-label="Example dreams" style={{ marginBottom: 14 }}>
          {EXAMPLES.map(e => <button key={e.name} type="button" className="chip" aria-pressed={dream === e.text} onClick={() => setDream(e.text)}>{e.name}</button>)}
          <button type="button" className="chip" aria-pressed={!EXAMPLES.some(e => e.text === dream)} onClick={() => setDream('')}>Write one</button>
        </div>
        <label className="sr-only" htmlFor="dream">The dream to try</label>
        <textarea id="dream" className="field" maxLength={6000} placeholder="Tell a dream" value={dream} onChange={e => setDream(e.target.value)} />
        <div className="toolbar" style={{ margin: '16px 0 0' }}>
          <button type="button" className="btn btn--primary" disabled={busy || !connected || dream.trim().length < 3} onClick={run}>{busy ? 'Reading…' : both ? 'Read it both ways' : 'Read this dream'}</button>
          {changed && (
            <label className="switch">
              <input type="checkbox" role="switch" checked={compare} disabled={busy} onChange={e => setCompare(e.target.checked)} />Next to the live one
            </label>
          )}
          <span className="faint small">{connected ? `Each try costs what a reading costs. Up to 40 a day.` : 'This server isn’t connected to Claude, so trying is off.'}</span>
        </div>
      </div>
      {sides && (
        <div className={`results${sides.length > 1 ? ' results--two' : ''}`} aria-live="polite">
          {sides.map(s => <Result key={s.title} side={s} />)}
        </div>
      )}
    </section>
  )
}

function Result({ side: { title, result: r, error } }: { side: Side }) {
  if (error) return <div className="panel reading"><div className="label">{title}</div><p style={{ marginTop: 10 }}>{error}</p></div>
  if (!r) return <div className="panel reading"><div className="label">{title}</div><div className="muted" style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14 }}><Spinner size={18} />Reading the dream. This can take half a minute.</div></div>
  return (
    <article className="panel reading">
      <div className="tile__head">
        <span className="label">{title}</span>
        <span className="label num">{modelName(r.model)}, {usd(r.usd)}, {r.seconds.toFixed(1)} s</span>
      </div>
      {r.madeUp && <div className="notice" style={{ margin: '14px 0 18px' }}><Info /><span>This is the demo: the answer is made up and nothing was sent to Claude.</span></div>}
      <h3>{r.reading.title}</h3>
      <div className="chips"><span className="badge" style={{ textTransform: 'capitalize' }}>{r.reading.mood}</span>{r.reading.tags.map(t => <span key={t} className="badge badge--quiet">{t}</span>)}</div>
      {r.reading.interpretations.map(i => <Part key={i.framework} name={LENS[i.framework] ?? i.framework} words={i.text.split(/\s+/).length}>{i.text}</Part>)}
      <Part name="Question for the day">{r.reading.reflection}</Part>
      {r.reading.supportNote && <Part name="Support note">{r.reading.supportNote}</Part>}
    </article>
  )
}
const Part = ({ name, words, children }: { name: string; words?: number; children: ReactNode }) => <><h4>{name}{words !== undefined && `, ${words} words`}</h4><p>{children}</p></>

function Versions({ data, onOpen }: { data: ReadingState; onOpen: (v: GuideVersion) => void }) {
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">Every version</h2><p>Open one to look at it or go back to it</p></div>
      <div className="panel" style={{ padding: '6px 24px' }}>
        {data.versions.map(v => {
          const on = v.version === data.live.version
          return (
            <div className="version" key={v.version}>
              <span className={`door${on ? ' door--lit' : ''}`} />
              <div style={{ minWidth: 0 }}>
                <div className="h3">{versionName(v)}{on && <span className="faint">, live now</span>}</div>
                <div className="faint small">{[v.note, v.at && `${day(v.at)}${v.by ? ` by ${v.by}` : ''}`, modelName(v.guide.model)].filter(Boolean).join(' · ')}</div>
              </div>
              <span className="faint small num">{v.readings ? `${plural(v.readings, 'reading')}${v.perReading !== null ? `, ${usd(v.perReading)} each` : ''}` : 'No readings counted'}</span>
              <button type="button" className="btn btn--sm" onClick={() => onOpen(v)}>Open</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
