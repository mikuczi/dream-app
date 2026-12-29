import { useState } from 'react'
import { ChevronDown, CircleCheck } from 'lucide-react'
import { useApi } from '../lib/api'
import type { ErrorEntry, ErrorGroup, ErrorSource, ErrorsData, Named } from '../lib/types'
import { ago, fullDate, plural, shortDay } from '../lib/format'
import { Empty, Segmented, Skeleton } from '../components/ui'
import { Amounts, Columns, Legend } from '../components/charts'
import { Figure, LoadError, PageHead } from '../components/Page'

const RANGES = [{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }] as const
type Range = (typeof RANGES)[number]['value']

const SOURCE: Record<ErrorSource, string> = { app: 'App', server: 'Server', admin: 'Admin' }
const SERIES = [{ label: 'App', color: 'var(--c1)' }, { label: 'Server', color: 'var(--c2)' }, { label: 'Admin', color: 'var(--c3)' }]
const KIND: Record<string, string> = { error: 'Error', promise: 'Promise', react: 'Screen crash', server: 'Thrown', http: 'Answer' }

export function Errors() {
  const [range, setRange] = useState<Range>('7')
  const { data, error, loading, reload } = useApi<ErrorsData>(`/errors?days=${range}`)
  return (
    <>
      <PageHead
        title="Errors"
        onReload={reload}
        loading={loading}
        actions={<Segmented<Range> label="Time" value={range} onChange={setRange} options={[...RANGES]} />}
      >
        What broke in the app, on the server and here. Kept by our own server for {data?.keepDays ?? 30} days, without query strings or what a dream says.
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!data && !error && <div className="bento" aria-busy="true">{[0, 1].map(i => <div key={i} className="tile tile--6 panel" style={{ minHeight: 260 }}><Skeleton w={120} /><Skeleton h={170} /></div>)}</div>}
      {data && (
        <div style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>
          <Counts data={data} />
          {data.counts.last7 === 0 && data.recent.length === 0
            ? <div className="panel tile tile--12"><Empty icon={<CircleCheck />} title="Nothing broke">No errors in the last {data.range} days. They show up here within a minute of happening.</Empty></div>
            : <>
                <Trend data={data} />
                <Groups groups={data.groups} range={data.range} />
                <Where data={data} />
                <Recent rows={data.recent} />
              </>}
        </div>
      )}
    </>
  )
}

function change(now: number, before: number, what: string) {
  if (now === before) return `The same as the ${what} before`
  return `${Math.abs(now - before)} ${now > before ? 'more' : 'fewer'} than the ${what} before`
}

function Counts({ data: { counts: c } }: { data: ErrorsData }) {
  return (
    <section className="block" style={{ marginTop: 0 }}>
      <dl className="figures">
        <Figure label="Last 24 hours" value={c.last24}>{change(c.last24, c.prev24, '24 hours')}</Figure>
        <Figure label="Last 7 days" value={c.last7}>{change(c.last7, c.prev7, '7 days')}</Figure>
        <Figure label="Different errors today" value={c.groups24}>{c.people24 ? `${plural(c.people24, 'signed-in person', 'signed-in people')} saw one` : 'Nobody signed in saw one'}</Figure>
        <Figure label="Last one" value={c.lastAt ? ago(c.lastAt) : '–'}>{c.lastAt ? fullDate(c.lastAt) : 'None kept yet'}</Figure>
      </dl>
    </section>
  )
}

const hourLabel = (hour: string) => `${hour.slice(11, 13)}:00`

function Trend({ data }: { data: ErrorsData }) {
  const { trend, hours, counts } = data
  const axis = [shortDay(trend[0].day), shortDay(trend[Math.floor(trend.length / 2)].day), 'Today']
  return (
    <section className="block" style={{ marginTop: 8 }}>
      <div className="bento">
        <div className="tile tile--8 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Errors a day</h3><Legend parts={SERIES.map((s, i) => ({ ...s, value: counts.bySource[(['app', 'server', 'admin'] as const)[i]] }))} /></div>
          <Columns label="Errors a day" height={200} series={SERIES} axis={axis} data={trend.map(d => ({ key: d.day, name: shortDay(d.day), values: [d.app, d.server, d.admin] }))} />
        </div>
        <div className="tile tile--4 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Last 24 hours</h3></div>
          <Columns label="Errors an hour, last 24 hours" height={200} series={SERIES} axis={[hourLabel(hours[0].hour), hourLabel(hours[12].hour), 'Now']}
            data={hours.map(h => ({ key: h.hour, name: `${hourLabel(h.hour)} UTC`, values: [h.app, h.server, h.admin] }))} />
        </div>
      </div>
    </section>
  )
}

function Groups({ groups, range }: { groups: ErrorGroup[]; range: number }) {
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">Most common</h2><p>The same error grouped, last {range} days</p></div>
      <div className="panel tile tile--12">
        <div className="scroll-x">
          <table className="grid-table errors-table">
            <thead><tr><th>Error</th><th className="r">Times</th><th className="r">24 h</th><th className="r">People</th><th>Where</th><th>Browser</th><th className="r">Last seen</th></tr></thead>
            <tbody>
              {groups.map(g => (
                <tr key={g.fingerprint}>
                  <td>
                    <div className="err-msg" title={g.message}>{g.message}</div>
                    <div className="faint small"><span className={`badge src src--${g.source}`}>{SOURCE[g.source]}</span> {KIND[g.kind] ?? g.kind}{g.status ? ` · ${g.status}` : ''} · since {ago(g.first)}</div>
                  </td>
                  <td className="r num">{g.count}</td>
                  <td className="r num">{g.last24 || <span className="faint">0</span>}</td>
                  <td className="r num">{g.people || <span className="faint">–</span>}</td>
                  <td className="small"><Names list={g.pages} /></td>
                  <td className="small"><Names list={g.browsers} /></td>
                  <td className="r small" title={fullDate(g.last)} style={{ whiteSpace: 'nowrap' }}>{ago(g.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

const Names = ({ list }: { list: Named[] }) => list.length === 0 ? <span className="faint">–</span> : (
  <span className="names">{list.slice(0, 2).map(n => <span key={n.name} className="ellipsis" title={`${n.name}: ${n.count}`}>{n.name}</span>)}{list.length > 2 && <span className="faint">+{list.length - 2}</span>}</span>
)

function Where({ data }: { data: ErrorsData }) {
  const rows = (list: Named[]) => list.map(n => ({ key: n.name, name: n.name, value: n.count, text: n.count.toLocaleString('en') }))
  return (
    <section className="block">
      <div className="block__head"><h2 className="h2">Where it happens</h2></div>
      <div className="bento">
        <div className="tile tile--6 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Page or route</h3></div>
          {data.pages.length ? <Amounts rows={rows(data.pages)} /> : <div className="faint">Nothing yet.</div>}
        </div>
        <div className="tile tile--6 panel">
          <div className="tile__head"><h3 className="h3" style={{ margin: 0 }}>Browser and system</h3></div>
          {data.browsers.length ? <Amounts rows={rows(data.browsers)} /> : <div className="faint">Only server errors so far.</div>}
          {data.systems.length > 0 && <div className="tile__foot">{data.systems.map(s => `${s.name} ${s.count}`).join(' · ')}</div>}
        </div>
      </div>
    </section>
  )
}

const SOURCES: ('all' | ErrorSource)[] = ['all', 'app', 'server', 'admin']

function Recent({ rows }: { rows: ErrorEntry[] }) {
  const [source, setSource] = useState<'all' | ErrorSource>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const all = rows.filter(r => source === 'all' || r.source === source)
  const shown = more ? all : all.slice(0, 15)
  return (
    <section className="block">
      <div className="block__head">
        <h2 className="h2">Latest</h2>
        <div className="chips">
          {SOURCES.map(s => (
            <button key={s} type="button" className="chip" aria-pressed={source === s} onClick={() => { setSource(s); setMore(false) }}>
              {s === 'all' ? 'All' : SOURCE[s]}
            </button>
          ))}
        </div>
      </div>
      <div className="panel tile tile--12 err-list">
        {shown.length === 0 && <div className="faint">None in this time.</div>}
        {shown.map(r => {
          const isOpen = open === r.id
          return (
            <div key={r.id} className="err-row">
              <button type="button" className="err-row__head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                <span className={`badge src src--${r.source}`}>{SOURCE[r.source]}</span>
                <span className="err-row__text">
                  <span className="err-msg">{r.message}</span>
                  <span className="faint small">
                    {[r.method ? `${r.method} ${r.page ?? ''}` : r.page, r.status, [r.browser, r.os].filter(Boolean).join(' · '), r.version && `v${r.version}`, r.signedIn ? 'signed in' : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="faint small err-row__time" title={fullDate(r.at)}>{ago(r.at)}</span>
                <ChevronDown className="err-row__chev" />
              </button>
              {isOpen && (
                <div className="err-row__body">
                  <dl className="kv">
                    <dt>When</dt><dd>{fullDate(r.at)}</dd>
                    <dt>Kind</dt><dd>{KIND[r.kind] ?? r.kind}{r.status ? `, answered ${r.status}` : ''}</dd>
                    {r.platform && <><dt>App</dt><dd>{r.platform === 'ios' ? 'iPhone' : 'Web'}{r.version ? `, version ${r.version}` : ''}</dd></>}
                  </dl>
                  {r.stack ? <pre className="stack">{r.stack}</pre> : <div className="faint small">No stack: the server answered with this code without throwing.</div>}
                </div>
              )}
            </div>
          )
        })}
        {all.length > shown.length && (
          <div style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <button type="button" className="btn btn--sm" onClick={() => setMore(true)}>Show {all.length - shown.length} more</button>
          </div>
        )}
      </div>
    </section>
  )
}
