// Product analytics, admins only: the funnel, where people leave and after how long, where they come
// from, who pays, who comes back. The numbers come from our own server (backend/analytics.js).
import { useEffect, useState } from 'react'
import './SettingsScreen.css'
import './AnalyticsScreen.css'

export interface FunnelStep { key: string; label: string; persons: number; pctOfFirst: number; pctOfPrevious: number; dropped: number; medianWaitMs: number | null }
export interface ScreenRow { screen: string; views: number; medianTimeMs: number | null; exits: number; exitShare: number; medianTimeBeforeLeavingMs: number | null }
export interface SourceRow { source: string; persons: number; openedApp: number; signedIn: number; paid: number }
export interface AnalyticsReport {
  from: string; to: string; generatedAt: string; truncated?: boolean
  totals: { persons: number; sessions: number; avgSessionMs: number | null; medianSessionMs: number | null; bounceRate: number; events: number }
  website: { persons: number; openedApp: number; pct: number }
  funnel: FunnelStep[]
  totalConversion: number
  screens: ScreenRow[]
  sources: SourceRow[]
  signupsToPaid: { signUps: number; paid: number; pct: number }
  retention: { day: number; eligible: number; returned: number; pct: number }[]
  daily: { day: string; persons: number; signUps: number; paid: number }[]
}

interface Props {
  load: (from: string, to: string) => Promise<AnalyticsReport>
  onBack: () => void
  /** Shown above the numbers when they are invented (local check only) */
  sample?: boolean
}

const DAY = 86_400_000
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const RANGES = [{ id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 90, label: '90 days' }]

const SCREEN_NAMES: Record<string, string> = {
  login: 'Sign in', onboarding: 'Onboarding', social: 'Wall', me: 'You', patterns: 'Patterns', paywall: 'Plans',
  recording: 'Recording', several: 'Add several', dream: 'Dream page', settings: 'Settings', invite: 'Invite',
  log: 'Write a dream', whatsapp: 'WhatsApp', twin: 'Dream twin', wrapped: 'Dreams wrapped', search: 'Search',
  notifications: 'Notifications', people_search: 'Find people', profile: 'Profile', analytics: 'Analytics',
  journal: 'Journal', gallery: 'Gallery', constellation: 'Dream map', insights: 'Insights', bookmarks: 'Saved',
  circle: 'Circle', people: 'People', checkin: 'Check-in', portrait: 'Portrait', gift: 'Gift',
}
const screenName = (s: string) => SCREEN_NAMES[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/[_-]/g, ' ')

export function duration(ms: number | null | undefined): string {
  if (ms == null) return '–'
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 48) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`
  return `${Math.round(h / 24)} days`
}
const num = (n: number) => n.toLocaleString('en-US')

export function AnalyticsScreen({ load, onBack, sample = false }: Props) {
  const [days, setDays] = useState<number | null>(30)
  const [from, setFrom] = useState(() => iso(Date.now() - 29 * DAY))
  const [to, setTo] = useState(() => iso(Date.now()))
  const [report, setReport] = useState<AnalyticsReport | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    setBusy(true)
    setError('')
    load(from, to)
      .then(r => { if (live) setReport(r) })
      .catch(err => { if (live) setError(err instanceof Error ? err.message : 'Could not load the numbers') })
      .finally(() => { if (live) setBusy(false) })
    return () => { live = false }
  }, [from, to, load])

  function pick(n: number) {
    setDays(n)
    setFrom(iso(Date.now() - (n - 1) * DAY))
    setTo(iso(Date.now()))
  }

  const r = report
  const maxDaily = Math.max(1, ...(r?.daily.map(d => d.persons) ?? [1]))
  const exitRows = r?.screens.filter(s => s.exits > 0) ?? []
  const totalExits = exitRows.reduce((a, s) => a + s.exits, 0)

  return (
    <div className="settings-screen an-screen">
      <header className="st-top">
        <button className="glass glass-circle" onClick={onBack} aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </header>

      <div className="st-scroll">
        <p className="an-crumbs">Speak with Dreams / Product analytics</p>
        <h1 className="st-title">Analytics</h1>
        <p className="st-lede">Our own numbers, kept in our database. Our team's accounts are left out.</p>
        {sample && <p className="an-sample">Sample data for checking the page locally. Not real people.</p>}

        <div className="an-range" role="group" aria-label="Date range">
          {RANGES.map(x => (
            <button key={x.id} className={`an-chip ${days === x.id ? 'on' : ''}`} aria-pressed={days === x.id} onClick={() => pick(x.id)}>{x.label}</button>
          ))}
        </div>
        <div className="an-dates">
          <label>From <input type="date" value={from} max={to} onChange={e => { if (e.target.value) { setDays(null); setFrom(e.target.value) } }} /></label>
          <label>To <input type="date" value={to} min={from} max={iso(Date.now())} onChange={e => { if (e.target.value) { setDays(null); setTo(e.target.value) } }} /></label>
        </div>

        {error && <p className="an-error">{error}</p>}
        {!r && busy && <p className="an-muted">Counting…</p>}

        {r && (
          <div className={busy ? 'an-dim' : ''}>
            <div className="an-tiles">
              <Tile label="People" value={num(r.totals.persons)} sub="website and app" />
              <Tile label="Visits" value={num(r.totals.sessions)} />
              <Tile label="Average visit" value={duration(r.totals.avgSessionMs)} sub={`median ${duration(r.totals.medianSessionMs)}`} />
              <Tile label="Total conversion" value={`${r.totalConversion}%`} sub="opened the app → paid" />
            </div>

            <h2 className="eyebrow st-group-title">Funnel</h2>
            <div className="st-card an-card">
              {r.funnel.map((s, i) => (
                <div key={s.key} className="an-step">
                  <div className="an-step-head">
                    <span className="an-step-n">{i + 1}</span>
                    <span className="an-step-label">{s.label}</span>
                    {i > 0 && s.dropped > 0 && (
                      <span className="an-drop">↘ {num(s.dropped)} left ({Math.round(100 - s.pctOfPrevious)}%)</span>
                    )}
                  </div>
                  <div className="an-bar" aria-label={`${s.persons} people, ${s.pctOfFirst}%`}>
                    <div className="an-bar-fill" style={{ width: `${Math.max(s.pctOfFirst, s.persons ? 2 : 0)}%` }}>
                      {s.pctOfFirst >= 38 && <span>{num(s.persons)} {s.persons === 1 ? 'person' : 'people'}</span>}
                    </div>
                    {s.pctOfFirst < 38 && <span className="an-bar-out">{num(s.persons)} {s.persons === 1 ? 'person' : 'people'}</span>}
                    <span className="an-bar-pct">{s.pctOfFirst}%</span>
                  </div>
                  {i > 0 && s.medianWaitMs != null && <p className="an-wait">Median {duration(s.medianWaitMs)} after the step before</p>}
                </div>
              ))}
            </div>
            <p className="st-note">Each step counts people who did it after the step before, in this range. Signed in also counts people who were already signed in.</p>
            {r.website.persons > 0 && (
              <p className="st-note">Website: {num(r.website.persons)} visited speakwithdreams.com, {num(r.website.openedApp)} of them opened the app ({r.website.pct}%).</p>
            )}

            <h2 className="eyebrow st-group-title an-gap">Where people leave</h2>
            <div className="st-card an-card">
              {exitRows.length === 0 && <p className="an-muted an-pad">No finished visits yet.</p>}
              {exitRows.map(s => (
                <div key={s.screen} className="an-row">
                  <div className="an-row-main">
                    <span className="an-row-label">{screenName(s.screen)}</span>
                    <span className="an-row-sub">{num(s.exits)} left here · after {duration(s.medianTimeBeforeLeavingMs)} (median)</span>
                    <div className="an-mini"><div style={{ width: `${totalExits ? (s.exits / totalExits) * 100 : 0}%` }} /></div>
                  </div>
                  <span className="an-row-value">{s.exitShare}%</span>
                </div>
              ))}
            </div>
            <p className="st-note">The last screen of each visit that has ended (30 minutes without anything, or the app closed), and how long they stayed on it.</p>

            <h2 className="eyebrow st-group-title an-gap">Time on each screen</h2>
            <div className="st-card an-card">
              {r.screens.length === 0 && <p className="an-muted an-pad">No screens seen yet.</p>}
              {[...r.screens].sort((a, b) => b.views - a.views).slice(0, 12).map(s => (
                <div key={s.screen} className="an-row">
                  <div className="an-row-main">
                    <span className="an-row-label">{screenName(s.screen)}</span>
                    <span className="an-row-sub">{num(s.views)} views</span>
                  </div>
                  <span className="an-row-value">{duration(s.medianTimeMs)}</span>
                </div>
              ))}
            </div>

            <h2 className="eyebrow st-group-title an-gap">Where they come from</h2>
            <div className="st-card an-card">
              <div className="an-table-head"><span>Source</span><span>People</span><span>Signed in</span><span>Paid</span></div>
              {r.sources.length === 0 && <p className="an-muted an-pad">Nobody yet.</p>}
              {r.sources.map(s => (
                <div key={s.source} className="an-table-row">
                  <span className="an-src">{s.source}</span><span>{num(s.persons)}</span><span>{num(s.signedIn)}</span><span>{num(s.paid)}</span>
                </div>
              ))}
            </div>
            <p className="st-note">From UTM tags (utm_source) on links, otherwise the site they came from. Direct means no tag and no referrer.</p>

            <h2 className="eyebrow st-group-title an-gap">Sign-ups to paid</h2>
            <div className="an-tiles">
              <Tile label="New accounts" value={num(r.signupsToPaid.signUps)} />
              <Tile label="Of them paid" value={num(r.signupsToPaid.paid)} sub={`${r.signupsToPaid.pct}%`} />
            </div>

            <h2 className="eyebrow st-group-title an-gap">Coming back</h2>
            <div className="an-tiles an-tiles-3">
              {r.retention.map(x => (
                <Tile key={x.day} label={`Day ${x.day}`} value={x.eligible ? `${x.pct}%` : '–'} sub={x.eligible ? `${x.returned} of ${x.eligible}` : 'too early'} />
              ))}
            </div>
            <p className="st-note">People first seen in this range who opened it again {`${r.retention.map(x => x.day).join(', ')}`} days later or after. Bounce: {r.totals.bounceRate}% of visits saw one screen only.</p>

            <h2 className="eyebrow st-group-title an-gap">People each day</h2>
            <div className="st-card an-card an-daily" role="img" aria-label="People each day">
              {r.daily.map(d => (
                <div key={d.day} className="an-day" title={`${d.day}: ${d.persons} people, ${d.signUps} new accounts, ${d.paid} paid`}>
                  <div className="an-day-bar" style={{ height: `${(d.persons / maxDaily) * 100}%` }} />
                </div>
              ))}
            </div>
            <p className="st-note">{r.daily[0]?.day} to {r.daily[r.daily.length - 1]?.day}. Highest day: {num(maxDaily === 1 && !r.daily.some(d => d.persons) ? 0 : maxDaily)} people.{r.truncated ? ' Too many events: only the first 20,000 batches were counted.' : ''}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="an-tile">
      <span className="an-tile-label">{label}</span>
      <span className="an-tile-value">{value}</span>
      {sub && <span className="an-tile-sub">{sub}</span>}
    </div>
  )
}
