import { useState } from 'react'
import { Info } from 'lucide-react'
import { useApi } from '../lib/api'
import type { Analytics as Data } from '../lib/types'
import { APP_LABEL, displayName, eur, percent, plural, shortDay, usd } from '../lib/format'
import { Segmented, Skeleton } from '../components/ui'
import { Amounts, Columns, Legend } from '../components/charts'
import { Figure, LoadError, PageHead } from '../components/Page'

const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }] as const
type Range = (typeof RANGES)[number]['value']

export function Analytics() {
  const [range, setRange] = useState<Range>('30')
  const { data, error, loading, reload } = useApi<Data>(`/analytics?days=${range}`)
  return (
    <>
      <PageHead
        title="Analytics"
        actions={<Segmented<Range> label="Time" value={range} onChange={setRange} options={[...RANGES]} />}
      >
        Counted by our own server from accounts, plans and the days the app was opened. Never from what a dream says.
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!data && !error && <div className="bento" aria-busy="true">{[0, 1].map(i => <div key={i} className="tile tile--6 panel" style={{ minHeight: 290 }}><Skeleton w={120} /><Skeleton h={190} /></div>)}</div>}
      {data && (
        <div style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>
          <Growth data={data} />
          <MoneyBlock data={data} />
          <Features data={data} />
          <Costs data={data} />
        </div>
      )}
    </>
  )
}

const axis = (days: { day: string }[]) => [shortDay(days[0].day), shortDay(days[Math.floor(days.length / 2)].day), 'Today']

function Growth({ data: { growth: g, range } }: { data: Data }) {
  const newSeries = [{ label: 'Signed in', color: 'var(--c1)' }, { label: 'No login', color: 'var(--c2)' }]
  const appSeries = [{ label: 'Web', color: 'var(--c1)' }, { label: 'iPhone', color: 'var(--c2)' }, { label: 'Both', color: 'var(--c3)' }]
  const change = g.newPeople - g.newBefore
  const AFTER: Record<number, string> = { 1: 'After a day', 7: 'After a week', 30: 'After a month' }
  return (
    <section className="block" style={{ marginTop: 0 }}>
      <div className="block__head"><h2 className="h2">Growth and return</h2></div>
      <dl className="figures">
        <Figure label="New people" value={g.newPeople}>{change === 0 ? `The same as the ${range} days before` : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than the ${range} days before`}</Figure>
        <Figure label="Active" value={g.activePeople}>{percent(g.activePeople, g.people)} of all {g.people.toLocaleString('en')}</Figure>
        {g.cameBack.map(c => (
          <Figure key={c.after} label={`${AFTER[c.after]}, still coming`} value={percent(c.back, c.of)}>
            {c.of ? `${c.back} of ${c.of} who joined long enough ago` : 'Nobody joined that long ago yet'}
          </Figure>
        ))}
      </dl>
      <div className="bento">
        <div className="tile tile--6 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>New people a day</h3><Legend parts={newSeries} /></div>
          <Columns label="New people a day" height={g.countingSince ? 214 : 180} series={newSeries} axis={axis(g.signups)} data={g.signups.map(d => ({ key: d.day, name: shortDay(d.day), values: [d.signedIn, d.anonymous] }))} />
        </div>
        <div className="tile tile--6 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>People who opened the app</h3><Legend parts={appSeries} /></div>
          {g.countingSince
            ? <Columns label="People who opened the app, by day" series={appSeries} axis={axis(g.active)} data={g.active.map(d => ({ key: d.day, name: shortDay(d.day), values: [d.web, d.ios, d.both] }))} />
            : <div className="notice" style={{ margin: 'auto 0' }}><Info /><span>Counting starts when the next version of the app is out. Then you see here who uses the web and who uses the iPhone.</span></div>}
          {g.countingSince && <div className="tile__foot">Counted since {shortDay(g.countingSince)}.</div>}
        </div>
        <div className="tile tile--8 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Who stays, by the week they joined</h3></div>
          <Weeks weeks={g.weeks} />
        </div>
        <div className="tile tile--4 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>App versions</h3></div>
          {g.versions.length === 0 ? <div className="faint">Not counted yet.</div> : (
            <dl className="mini-list" style={{ marginTop: 0 }}>
              {g.versions.slice(0, 7).map(v => <div key={`${v.platform}${v.version}`}><dt>{APP_LABEL[v.platform]} {v.version ?? 'unknown'}</dt><dd>{v.people}</dd></div>)}
            </dl>
          )}
        </div>
      </div>
    </section>
  )
}

/** The fuller the light, the more of that week's people were still coming. */
function Weeks({ weeks }: { weeks: Data['growth']['weeks'] }) {
  return (
    <div className="scroll-x">
      <table className="grid-table heat">
        <thead><tr><th>Week of</th><th>Joined</th>{weeks[0].stayed.map((_, i) => <th key={i}>{i === 0 ? '1 week on' : i + 1}</th>)}</tr></thead>
        <tbody>
          {weeks.map(w => (
            <tr key={w.week}>
              <td>{shortDay(w.week)}</td>
              <td style={{ textAlign: 'center' }}>{w.joined}</td>
              {w.stayed.map((n, i) => {
                const share = n === null || !w.joined ? null : n / w.joined
                return (
                  <td key={i}>
                    {share !== null && (
                      <span className="heat__cell" title={`${n} of ${w.joined}`} style={{ background: `rgba(241, 227, 204, ${0.06 + share * 0.9})`, color: share > 0.45 ? 'var(--on-lamp)' : undefined }}>
                        {percent(n!, w.joined)}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MoneyBlock({ data: { money: m, range } }: { data: Data }) {
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">Money</h2><a className="link" href="#/subscriptions">Subscriptions</a></div>
      <dl className="figures">
        <Figure label="Paying" value={m.paying}>{m.apple} App Store, {m.stripe} web</Figure>
        <Figure label="Income a month" value={eur(m.eurPerMonth)}>Before Apple’s part and tax</Figure>
        <Figure label="Started paying" value={m.startedPaying}>In the last {range} days</Figure>
        <Figure label="Stopped" value={m.stopped}>{m.leaving ? `${plural(m.leaving, 'more plan')} won’t renew` : `In the last ${range} days`}</Figure>
        <Figure label="Spent on AI" value={usd(m.aiUsd)}>In the last {range} days, in dollars</Figure>
      </dl>
    </section>
  )
}

const FEATURE: Record<Data['features'][number]['key'], string> = {
  dreams: 'Dreams kept', readings: 'Readings', pictures: 'Dream pictures', recordings: 'Recordings written down',
  wall: 'Shared on the wall', whatsapp: 'Dreams by WhatsApp', invites: 'Friends invited',
}

function Features({ data: { features, growth } }: { data: Data }) {
  const rows = [...features].sort((a, b) => (b.people ?? 0) - (a.people ?? 0))
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">What gets used</h2><p>Out of {plural(growth.activePeople, 'active person', 'active people')}</p></div>
      <div className="panel tile">
        <Amounts rows={rows.map(f => ({
          key: f.key, name: FEATURE[f.key], value: f.people ?? 0,
          text: f.people === null ? '–' : plural(f.people, 'person', 'people'),
          note: f.uses === null ? 'needs an index' : `· ${plural(f.uses, 'time')}`,
        }))} />
      </div>
    </section>
  )
}

function Costs({ data: { costs: c, range } }: { data: Data }) {
  const total = (key: 'readingUsd' | 'pictureUsd' | 'recordingUsd' | 'failedUsd' | 'tryUsd' | 'readings' | 'pictures' | 'recordings' | 'failed' | 'tries') => c.days.reduce((n, d) => n + d[key], 0)
  const series = [{ label: 'Readings', color: 'var(--c1)' }, { label: 'Pictures', color: 'var(--c2)' }, { label: 'Recordings', color: 'var(--c3)' }]
  const lines: [string, number, number, string][] = [
    ['Readings', total('readings'), total('readingUsd'), c.perReading.measured ? 'Measured' : 'Estimate'],
    ['Pictures', total('pictures'), total('pictureUsd'), 'Estimate'],
    ['Recordings', total('recordings'), total('recordingUsd'), 'Estimate'],
    ['Tries in Dream readings', total('tries'), total('tryUsd'), 'Measured'],
    ['Answers that didn’t work', total('failed'), total('failedUsd'), 'Measured'],
  ]
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">What the AI costs</h2><a className="link" href="#/readings">Dream readings</a></div>
      <dl className="figures">
        <Figure label={`Last ${range} days`} value={usd(c.usd)}>{usd(c.usd / range)} a day</Figure>
        <Figure label="One reading" value={usd(c.perReading.usd)}>{c.perReading.measured ? `From ${plural(c.perReading.measured, 'measured reading')}` : 'An estimate until the first one is measured'}</Figure>
        <Figure label="For each person who used it" value={usd(c.users ? c.usd / c.users : 0)}>{plural(c.users, 'person', 'people')} in {range} days</Figure>
      </dl>
      <div className="bento">
        <div className="tile tile--8 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Dollars a day</h3><Legend parts={series} /></div>
          <Columns
            label="AI cost a day, in dollars" height={250} series={series} whole={false} format={usd} axis={axis(c.days)}
            data={c.days.map(d => ({ key: d.day, name: shortDay(d.day), values: [d.readingUsd + d.failedUsd + d.tryUsd, d.pictureUsd, d.recordingUsd] }))}
          />
          <div className="tile__foot">Tries and answers that didn’t work are counted with the readings.</div>
        </div>
        <div className="tile tile--4 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Who uses it most</h3></div>
          {c.people.length === 0 ? <div className="faint">Nobody yet.</div> : (
            <dl className="mini-list" style={{ marginTop: 0 }}>
              {c.people.map(p => (
                <div key={p.uid}>
                  <dt className="ellipsis">{p.person ? <a className="event__link" href={`#/people/${encodeURIComponent(p.uid)}`}>{displayName(p.person)}</a> : 'Deleted account'}</dt>
                  <dd title={`${plural(p.readings, 'reading')}, ${plural(p.pictures, 'picture')}, ${plural(p.recordings, 'recording')}`}>about {usd(p.usd)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="tile tile--12 panel">
          <div className="scroll-x">
            <table className="grid-table">
              <thead><tr><th>What</th><th className="r">Times</th><th className="r">Dollars</th><th className="r">Each</th><th className="r">How we know</th></tr></thead>
              <tbody>
                {lines.map(([name, n, cost, how]) => (
                  <tr key={name}><td>{name}</td><td className="r">{n.toLocaleString('en')}</td><td className="r">{usd(cost)}</td><td className="r">{n ? usd(cost / n) : '–'}</td><td className="r faint">{how}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tile__foot">
            Pictures and recordings are counted and multiplied by a price of about {usd(c.estimates.picture)} and {usd(c.estimates.recording)}. The exact bill is in the Anthropic and OpenAI accounts.
          </div>
        </div>
      </div>
    </section>
  )
}
