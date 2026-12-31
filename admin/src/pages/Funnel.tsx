import { useState } from 'react'
import { useApi } from '../lib/api'
import type { FunnelData, FunnelStep } from '../lib/types'
import { percent, plural, shortDay } from '../lib/format'
import { Segmented, Skeleton } from '../components/ui'
import { LoadError, PageHead } from '../components/Page'

const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }] as const
type Range = (typeof RANGES)[number]['value']

/** What the step means, what the reader gets to know there, and where to look when people stop */
const STEP: Record<FunnelStep, { name: string; learns: string; fix: string }> = {
  joined: { name: 'Joined', learns: 'A language and a name', fix: '' },
  met: { name: 'Met the reader', learns: 'Who they are, what is on their mind', fix: 'The welcome asks too much before the first dream' },
  told: { name: 'Told a dream', learns: 'The first dream, in their own words', fix: 'They came without a dream: ask for an old one, or one that comes back' },
  answered: { name: 'Answered a question', learns: 'Who is who, and what yesterday was', fix: 'The question is hard to answer: offer short answers to tap' },
  read: { name: 'Asked for a reading', learns: 'Which school they trust', fix: 'They don’t see that a reading is there, or which one to pick' },
  judged: { name: 'Told the reader what was true', learns: 'What fits, and what never to say again', fix: 'The sentences under a reading are too vague to answer' },
  returned: { name: 'Told another dream, another day', learns: 'What comes back', fix: 'Nothing reminded them in the morning' },
  known: { name: 'Told ten dreams', learns: 'What is usual for them, and what is new', fix: 'They can’t see that more dreams make better readings' },
  pays: { name: 'Pays', learns: 'That it is worth something', fix: 'The plan comes up before a reading was right about them' },
}

export function Funnel() {
  const [range, setRange] = useState<Range>('30')
  const { data, error, loading, reload } = useApi<FunnelData>(`/funnel?days=${range}`)
  return (
    <>
      <PageHead title="Funnel" actions={<Segmented<Range> label="Joined in the last" value={range} onChange={setRange} options={[...RANGES]} />}>
        How far the people who joined in these days have come, and what the reader learns at each step. Counts only, never what they said.
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!data && !error && <div className="panel tile tile--12" aria-busy="true"><Skeleton w={160} /><Skeleton h={320} /></div>}
      {data && (
        <div style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>
          <Steps data={data} />
          <Schools data={data} />
        </div>
      )}
    </>
  )
}

function Steps({ data }: { data: FunnelData }) {
  const joined = data.steps[0].people ?? 0
  // Where most people are lost, from one counted step to the next
  let worst: FunnelStep | null = null, lost = 0
  data.steps.forEach((s, i) => {
    const before = data.steps.slice(0, i).reverse().find(x => x.people !== null)?.people
    if (s.people === null || before == null || s.key === 'pays') return
    if (before - s.people > lost) { lost = before - s.people; worst = s.key }
  })
  return (
    <section className="panel tile">
      {joined === 0 ? <div className="faint">Nobody joined since {shortDay(data.from)}.</div> : (
        <ol className="funnel">
          {data.steps.map(({ key, people }) => {
            const s = STEP[key]
            return (
              <li key={key} className={key === worst ? 'is-worst' : ''}>
                <div className="funnel__name"><b>{s.name}</b><span>{s.learns}</span></div>
                <div className="funnel__track"><span style={{ width: `${((people ?? 0) / joined) * 100}%` }} /></div>
                <div className="funnel__n">{people === null ? '–' : <><b>{people}</b> <span>{percent(people, joined)}</span></>}</div>
                {key === worst && <p className="funnel__fix">Most people stop before this: {plural(lost, 'person', 'people')}. Look here first: {s.fix[0].toLowerCase() + s.fix.slice(1)}.</p>}
              </li>
            )
          })}
        </ol>
      )}
      {data.steps.some(s => s.people === null) && <div className="tile__foot">A dash means the index for counting dreams isn’t there yet.</div>}
      {data.truncated && <div className="tile__foot">Only the first accounts were counted.</div>}
    </section>
  )
}

function Schools({ data }: { data: FunnelData }) {
  const rows = data.schools.map(s => ({ ...s, of: s.yes + s.no + s.anybody })).filter(s => s.of > 0)
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">How often each school is right</h2><p>From the answers under readings, everybody together</p></div>
      <div className="panel tile">
        {rows.length === 0 ? <div className="faint">Nobody answered yet.</div> : (
          <div className="scroll-x">
            <table className="grid-table">
              <thead><tr><th>School</th><th className="r">Right</th><th className="r">That’s me</th><th className="r">Not me</th><th className="r">That’s anybody</th><th className="r">People</th></tr></thead>
              <tbody>
                {rows.map(s => (
                  <tr key={s.id}><td>{s.name}</td><td className="r">{s.of < 20 ? <span className="faint">too few</span> : percent(s.yes, s.of)}</td><td className="r">{s.yes}</td><td className="r">{s.no}</td><td className="r">{s.anybody}</td><td className="r">{s.people}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="tile__foot">People like to say yes, so compare the schools with each other, not with 100 percent. When “That’s anybody” goes up, that school is getting vague.</div>
      </div>
    </section>
  )
}
