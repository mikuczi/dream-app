// Local only (how.html): one dream followed through the app, step by step. Every result on the page comes from the
// code of this build: the same counting and ranking, the same instructions, the same cards as on the dream page.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LensReading } from '../components/LensReading'
import { AnalysisText } from '../components/ReadingCard'
import { ReadingClaims } from '../components/ReadingClaims'
import { SCHOOL_SKILLS } from '../data/schoolSkills'
import { THEMES, themesIn } from '../data/themes'
import { addNotes, answerClaim, forReading, type DreamerProfile } from '../lib/dreamerProfile'
import { isStop, skillOf, type School } from '../lib/schools'
import { HOLD_SAYS } from '../lib/way'
import type { ClaimAnswer, Dream, Framework } from '../types/dream'
import recorded from './examples.json'
import { analyse, onThePhone, openDream, readThrough, type Post, type Run, type Sent } from './run'
import './HowPage.css'

const EXAMPLES = recorded as unknown as Run[]
const SERVER = import.meta.env.VITE_BACKEND_URL as string | undefined

/** The steps of a school, from its own SKILL.md */
const FILES = import.meta.glob('../../backend/schools/*/SKILL.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const STEPS = new Map(Object.values(FILES).flatMap(text => {
  const id = /^\s+id: (\w+)$/m.exec(text)?.[1]
  const how = /## How to (?:read|help)\n([\s\S]*?)(?:\n## |$)/.exec(text)?.[1] ?? ''
  return id ? [[id, [...how.matchAll(/^\d+\. (.+)$/gm)].map(m => m[1].replace(/\*\*/g, '').replace(/<series>/g, 'the count of their earlier dreams').replace(/<lore>/g, 'the checked lines from the old books').replace(/<talked>/g, 'their answers').replace(/<dreamer>/g, 'what is known about them').replace(/<dream>/g, 'the dream'))] as const] : []
}))

const post: Post = async (path, body) => {
  const res = await fetch(`${SERVER}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer local' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'no answer')
  return data
}

const EVIDENCE = { strong: 'Well tested', mixed: 'Partly tested', weak: 'Hardly tested', tradition: 'A tradition' }
const PARTS: Record<string, string> = { dream: 'The dream', dreamer: 'What is known about them', series: 'Earlier dreams, counted', lore: 'What the old books really say', talked: 'Their answers', message: 'What they just said' }

/** A message to Claude, cut into its named parts */
function partsOf(user: string) {
  const parts: { name: string; text: string }[] = []
  let rest = user
  for (const m of user.matchAll(/<(\w+)>\n([\s\S]*?)\n<\/\1>/g)) {
    parts.push({ name: PARTS[m[1]] ?? m[1].replace(/_/g, ' '), text: m[2] })
    rest = rest.replace(m[0], '')
  }
  const facts = rest.replace(/\[(user|assistant)\]\n?/g, '').replace(/\n{2,}/g, '\n').trim()
  if (facts) parts.unshift({ name: 'Around it', text: facts })
  return parts
}

function WhatGoes({ sent }: { sent?: Sent }) {
  if (!sent) return null
  return (
    <details className="how-sent">
      <summary>What Claude gets here</summary>
      <dl>
        {partsOf(sent.user).map((p, i) => <div key={i}><dt>{p.name}</dt><dd>{p.text}</dd></div>)}
        <div><dt>Instructions</dt><dd className="is-long">{sent.system}</dd></div>
      </dl>
      <p>The app never adds a name or an email. Names in it are the ones they said themselves.</p>
    </details>
  )
}

type Who = 'phone' | 'claude' | 'dreamer' | 'kept'
const WHO: Record<Who, string> = { phone: 'On the phone, nothing is sent', claude: 'Claude', dreamer: 'The dreamer', kept: 'Saved in their private settings' }

function Step({ title, who, lit, children, note }: { title: string; who: Who; lit: boolean; note: ReactNode; children?: ReactNode }) {
  return (
    <li className={`how-step ${lit ? 'is-lit' : ''}`}>
      <svg className="how-door" viewBox="0 0 16 26" aria-hidden="true"><rect x="1" y="1" width="14" height="24" rx="1.5" /></svg>
      <div className="how-side">
        <h2>{title}</h2>
        <p className={`how-who is-${who}`}>{WHO[who]}</p>
        <p className="how-note">{note}</p>
      </div>
      <div className="how-main">{lit ? children : null}</div>
    </li>
  )
}

/** The dream with the pictures the phone found in it */
function Marked({ text, found }: { text: string; found: ReturnType<typeof themesIn> }) {
  const out: ReactNode[] = []
  let at = 0
  for (const f of found.filter(f => f.at >= 0)) {
    if (f.at < at) continue
    out.push(text.slice(at, f.at), <mark key={f.at}>{text.slice(f.at, f.at + f.length)}</mark>)
    at = f.at + f.length
  }
  return <p className="how-dream">{out}{text.slice(at)}</p>
}

const blank = (transcript: string, about: string): Run => ({
  id: 'own', name: 'Your own dream', who: '', madeUp: false, earlier: [], readings: {},
  profile: about.trim() ? { about: about.trim() } : undefined,
  dream: {
    id: 'own', createdAt: new Date().toISOString(), title: transcript.trim().split(/\s+/).slice(0, 5).join(' '), transcript: transcript.trim(),
    lucid: false, clarity: 3, recurring: false, tags: [], sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false,
  } as Dream,
})

export function HowPage() {
  const [runs, setRuns] = useState<Record<string, Run>>(() => Object.fromEntries(EXAMPLES.map(r => [r.id, r])))
  const [id, setId] = useState(EXAMPLES[0].id)
  const [profiles, setProfiles] = useState<Record<string, DreamerProfile | undefined>>({})
  const [picked, setPicked] = useState<Record<string, School>>({})
  const [safe, setSafe] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [failed, setFailed] = useState('')
  const [live, setLive] = useState(false)
  const [words, setWords] = useState('')
  const [about, setAbout] = useState('')
  const [reply, setReply] = useState('')

  useEffect(() => { if (SERVER) fetch(`${SERVER}/ready`).then(r => setLive(r.ok), () => setLive(false)) }, [])

  const run: Run | undefined = runs[id]
  // The portrait after this chat: what they said in it is added, and what they answer under a reading
  const profile = useMemo(() => profiles[id] ?? (run ? addNotes(run.profile, run.analysis?.learned ?? []) : undefined), [profiles, id, run])
  const phone = useMemo(() => (run ? onThePhone(run, profile) : null), [run, profile])
  const before = useMemo(() => (run ? onThePhone(run) : null), [run])
  const found = run ? themesIn(run.dream.transcript, []) : []

  const save = (r: Run) => setRuns(all => ({ ...all, [r.id]: r }))
  async function work(what: string, job: () => Promise<void>) {
    setBusy(what); setFailed('')
    try { await job() } catch (e) { setFailed(`That didn’t work: ${(e as Error).message}`) } finally { setBusy('') }
  }
  const readOwn = () => work('question', async () => {
    const r = blank(words, about)
    setProfiles(p => ({ ...p, own: undefined })); setPicked(p => ({ ...p, own: undefined as unknown as School })); setSafe(s => ({ ...s, own: '' }))
    save(r)
    save({ ...r, open: await openDream(r, post) })
  })
  const answerIt = (text: string) => run && work('analysis', async () => {
    const r = { ...run, answer: text }
    save(r); setReply('')
    save({ ...r, analysis: await analyse(r, post) })
  })
  const readSchool = (school: Framework) => run && work('school', async () => {
    const reading = await readThrough(run, school, post, profile)
    setRuns(all => ({ ...all, [run.id]: { ...all[run.id], readings: { ...all[run.id].readings, [school]: reading } } }))
  })

  const top = phone?.ranked.filter(s => s.school !== 'stars') ?? []
  const have = run ? (Object.keys(run.readings) as Framework[]) : []
  const school = picked[id] ?? top.find(s => have.includes(s.school as Framework))?.school ?? top[0]?.school
  const reading = run && school && school !== 'stars' ? run.readings[school] : undefined
  const skill = school ? skillOf(school) : undefined
  const best = Math.max(1, ...(phone?.ranked.map(s => s.score) ?? [1]))
  // The nightmare school asks this before anything else. Under a recorded reading, the answer they gave is already chosen.
  const saidSafe = safe[id] || (run?.readings.nightmare ? skillOf('nightmare').first?.quick.find(q => !isStop('nightmare', q)) : undefined)
  const stopped = school === 'nightmare' && saidSafe !== undefined && isStop('nightmare', saidSafe)
  const asksFirst = school === 'nightmare' && !saidSafe

  function claimed(index: number, answer: ClaimAnswer) {
    if (!run || !reading || !school || school === 'stars') return
    const claim = reading.claims[index]
    if (!claim || claim.answer === answer) return
    setProfiles(p => ({ ...p, [id]: answerClaim(profile, school, claim.text, answer, claim.answer) }))
    save({ ...run, readings: { ...run.readings, [school]: { ...reading, claims: reading.claims.map((c, i) => (i === index ? { ...c, answer } : c)) } } })
  }

  const known = before?.dreamer
  const next = forReading(profile, run?.dob)
  const wait = (what: string, text: string) => busy === what && <p className="how-wait" role="status"><span /><span /><span /> {text}</p>

  return (
    <div className="how">
      <header className="how-head">
        <h1>How a dream is read</h1>
        <p>One dream, from the first word to what the reader remembers about you. The counting, the instructions and the cards are the ones in this build. The people are made up, the answers are real.</p>
        <div className="how-tabs" role="tablist" aria-label="Which dream">
          {EXAMPLES.map(r => <button key={r.id} role="tab" aria-selected={id === r.id} onClick={() => { setId(r.id); setFailed('') }}>{r.name}</button>)}
          <button role="tab" aria-selected={id === 'own'} onClick={() => { setId('own'); setFailed('') }}>Your own dream</button>
        </div>
      </header>

      <ol className="how-steps">
        <Step title="The dream is told" who="dreamer" lit note={run && id !== 'own' ? run.who : 'By voice or in writing, in any language.'}>
          {id === 'own' && (
            <form className="how-form" onSubmit={e => { e.preventDefault(); void readOwn() }}>
              <label>Your dream<textarea rows={5} value={words} onChange={e => setWords(e.target.value)} placeholder="I was in…" /></label>
              <label>Something about you, if you like<textarea rows={2} value={about} onChange={e => setAbout(e.target.value)} placeholder="What you do, who you live with, what’s on your mind" /></label>
              <button className="how-go" disabled={!live || Boolean(busy) || words.trim().length < 20}>Read it</button>
              {!live && <p className="how-small">The local reader isn’t running, so only the three recorded dreams can be shown.</p>}
            </form>
          )}
          {run && <Marked text={run.dream.transcript} found={found} />}
        </Step>

        <Step title="The phone looks first" who="phone" lit={Boolean(run)}
          note={`It looks for ${THEMES.length} pictures people often dream, counts what came back, and takes out what it knows about this person. Free, and in a blink.`}>
          {before && (
            <div className="how-three">
              <section><h3>In this dream</h3>{found.length ? <ul>{found.map(f => <li key={f.theme.id}>{f.theme.label}</li>)}</ul> : <p>None of the usual pictures</p>}</section>
              <section><h3>Came back</h3>{before.series?.back.length ? <ul>{before.series.back.map(b => <li key={b.label}>{b.label[0].toUpperCase() + b.label.slice(1)}<small>in {b.n} of {before.series!.total + 1} dreams</small></li>)}</ul>
                : <p>{before.series ? 'Nothing yet' : 'This is the first dream, so there is nothing to compare it with'}</p>}</section>
              <section><h3>Known about them</h3>{known ? (
                <ul>
                  {known.onMind && <li>{known.onMind}<small>on their mind</small></li>}
                  {known.about && <li>{known.about}<small>about themselves</small></li>}
                  {known.birthOrder && <li>{({ only: 'An only child', eldest: 'The firstborn', middle: 'A middle child', youngest: 'The youngest' })[known.birthOrder]}</li>}
                  {run!.profile?.notes?.map(n => <li key={n}>{n}<small>from an earlier chat</small></li>)}
                </ul>
              ) : <p>Nothing. The reading then makes one guess at most</p>}</section>
            </div>
          )}
        </Step>

        <Step title="One question" who="claude" lit={Boolean(run && (run.open || busy === 'question'))}
          note="The one whose answer would change the reading most. It can pick from 26 tested ones or ask its own. Three is the limit, one is usual. With three or more unknown names it first asks who they are.">
          {wait('question', 'Reading your dream')}
          {run?.open && (
            <>
              <div className="how-chat">
                <p className="is-reader">{run.open.reply}</p>
                {!run.answer && run.open.answers && run.open.answers.length > 0 && <div className="how-taps">{run.open.answers.map(a => <button key={a} disabled={Boolean(busy)} onClick={() => void answerIt(a)}>{a}</button>)}</div>}
                {run.answer && <p className="is-them">{run.answer}</p>}
              </div>
              {!run.answer && (
                <form className="how-form is-reply" onSubmit={e => { e.preventDefault(); if (reply.trim()) void answerIt(reply.trim()) }}>
                  <label className="sr-only" htmlFor="how-reply">Your answer</label>
                  <textarea id="how-reply" rows={2} value={reply} onChange={e => setReply(e.target.value)} placeholder="Your answer" />
                  <button className="how-go" disabled={!reply.trim() || Boolean(busy)}>Answer</button>
                </form>
              )}
              <dl className="how-facts">
                <div><dt>Title</dt><dd>{run.open.title}</dd></div>
                <div><dt>Feeling</dt><dd>{run.open.mood}</dd></div>
                <div><dt>Symbols</dt><dd>{run.open.tags?.join(', ')}</dd></div>
                {run.open.hold && <div><dt>How much they could do</dt><dd>{HOLD_SAYS[run.open.hold]}</dd></div>}
              </dl>
              <WhatGoes sent={run.open.sent} />
            </>
          )}
        </Step>

        <Step title="The plain analysis" who="claude" lit={Boolean(run && (run.analysis || busy === 'analysis'))}
          note="No school yet. It takes the moments that matter, joins them with the answer and with what is known, and says one thing the dreamer hadn’t put into words.">
          {wait('analysis', 'Putting it together')}
          {run?.analysis?.analysis && <><div className="how-card"><AnalysisText analysis={run.analysis.analysis} /></div><WhatGoes sent={run.analysis.sent} /></>}
        </Step>

        <Step title="Which way to go deeper" who="phone" lit={Boolean(run?.analysis)}
          note="Twelve schools, put in order for this dream and this person: by its pictures, its feeling, what came back, and how often each school was right about them. The first three are offered. Pick any.">
          <ul className="how-ranks">
            {phone?.ranked.map((s, i) => (
              <li key={s.school}>
                <button className={`${s.school === school ? 'is-on' : ''} ${i < 3 ? 'is-offered' : ''}`} disabled={s.school === 'stars'} aria-pressed={s.school === school} onClick={() => setPicked(p => ({ ...p, [id]: s.school }))}>
                  <span className="how-rank-name">{skillOf(s.school).label}</span>
                  <span className="how-rank-why">{s.why ?? skillOf(s.school).question}</span>
                  <span className="how-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, s.score) / best * 100}%` }} /></span>
                  <span className="how-rank-n">{Math.round(s.score * 10) / 10}</span>
                </button>
              </li>
            ))}
          </ul>
        </Step>

        <Step title={skill ? `Read through one school: ${skill.label}` : 'Read through one school'} who="claude" lit={Boolean(run?.analysis && skill)}
          note={skill ? <>{EVIDENCE[skill.evidence]}. {skill.evidenceLine}</> : ''}>
          {skill && (
            <>
              <section className="how-method">
                <h3>How this school works</h3>
                <ol>{(STEPS.get(skill.id) ?? []).map((s, i) => <li key={i}>{s}</li>)}</ol>
              </section>
              {school === 'nightmare' && skill.first && (
                <div className="how-chat">
                  <p className="is-reader">{skill.first.ask}</p>
                  <div className="how-taps">{skill.first.quick.map(q => <button key={q} className={saidSafe === q ? 'is-on' : ''} onClick={() => setSafe(s => ({ ...s, [id]: q }))}>{q}</button>)}</div>
                  {stopped && <p className="is-reader">{skill.first.stop?.say}</p>}
                </div>
              )}
              {stopped ? <p className="how-small">The dream is left alone: no school is offered under it any more.</p>
                : reading ? <><div className="how-card"><LensReading interp={reading.interp} /></div><WhatGoes sent={reading.sent} /></>
                : busy === 'school' ? wait('school', skill.wait)
                : asksFirst ? null
                : <button className="how-go" disabled={!live || Boolean(busy)} onClick={() => void readSchool(school as Framework)}>{live ? 'Ask Claude to read it this way' : 'Not recorded for this dream'}</button>}
            </>
          )}
        </Step>

        <Step title="Is this you?" who="dreamer" lit={Boolean(reading && !stopped)}
          note="Up to three guesses the dreamer could say no to. This is what makes the next reading more exact. Tap one and watch the last step, and after three answers the order above.">
          {reading && (reading.claims.length ? <ReadingClaims claims={reading.claims} onAnswer={claimed} />
            : <p className="how-small">This school makes no guesses about the person: {school === 'nightmare' ? 'it is about the way out of the dream' : 'three made-up people speak for themselves'}.</p>)}
        </Step>

        <Step title="What it remembers" who="kept" lit={Boolean(run?.analysis)}
          note="Part of the portrait. It goes along with the next dream, and every line can be forgotten in Settings.">
          <div className="how-three">
            <section><h3>Knows</h3>{next?.notes?.length ? <ul>{next.notes.map(n => <li key={n}>{n}</li>)}</ul> : <p>Nothing new</p>}</section>
            <section><h3>Won’t say again</h3>{next?.wrong?.length ? <ul>{next.wrong.map(n => <li key={n}>{n}</li>)}</ul> : <p>Nothing they said no to</p>}</section>
            <section><h3>Has to be more exact about</h3>{next?.vague?.length ? <ul>{next.vague.map(n => <li key={n}>{n}</li>)}</ul> : <p>Nothing that fits anybody</p>}</section>
          </div>
        </Step>
      </ol>
      {failed && <p className="how-failed" role="alert">{failed}</p>}
      <footer className="how-foot">Schools: {SCHOOL_SKILLS.length}. Each one is a file in backend/schools. Change the file, run <code>npm run schools</code> in backend, and this page and the app read dreams the new way.</footer>
    </div>
  )
}
