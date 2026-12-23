import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Activity as ActivityIcon, Ban, RefreshCw } from 'lucide-react'
import { ApiError, apiGet, errorText } from '../lib/api'
import type { LogEntry, Me } from '../lib/types'
import { dayLabel, plural } from '../lib/format'
import { Empty, rise, Skeleton } from '../components/ui'
import { categoryOf, EventItem, type Category } from '../components/events'

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'all', label: 'Everything' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'roles', label: 'Plans and roles' },
  { value: 'access', label: 'Access' },
  { value: 'wall', label: 'Wall' },
]

interface LogPage { entries: LogEntry[]; nextBefore: string | null }

export function ActivityLog({ me }: { me: Me }) {
  const [entries, setEntries] = useState<LogEntry[] | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [category, setCategory] = useState<Category>('all')
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    apiGet<LogPage>('/log?limit=60', ctrl.signal).then(
      page => {
        if (ctrl.signal.aborted) return
        setEntries(page.entries)
        setNext(page.nextBefore)
        setError(null)
        setLoading(false)
      },
      err => {
        if (ctrl.signal.aborted) return
        setError(err instanceof ApiError ? err : new ApiError(0, 'network'))
        setLoading(false)
      },
    )
    return () => ctrl.abort()
  }, [nonce])

  async function loadMore() {
    if (!next) return
    setLoadingMore(true)
    try {
      const page = await apiGet<LogPage>(`/log?limit=60&before=${encodeURIComponent(next)}`)
      setEntries(list => [...(list ?? []), ...page.entries])
      setNext(page.nextBefore)
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'network'))
    } finally {
      setLoadingMore(false)
    }
  }

  const shown = (entries ?? []).filter(e => category === 'all' || categoryOf(e.action) === category)
  const groups: [string, LogEntry[]][] = []
  for (const e of shown) {
    const day = dayLabel(e.at)
    const last = groups.at(-1)
    if (last && last[0] === day) last[1].push(e)
    else groups.push([day, [e]])
  }
  const counts = Object.fromEntries(CATEGORIES.map(c => [c.value, (entries ?? []).filter(e => c.value === 'all' || categoryOf(e.action) === c.value).length]))

  return (
    <>
      <header className="page-head">
        <div className="page-head__text">
          <div className="label">Activity</div>
          <h1 className="h1">The log</h1>
          <p>Every change made from this site: who did it, to whom, and when. Entries can't be edited or deleted from here.</p>
        </div>
        <button type="button" className="btn" onClick={() => setNonce(n => n + 1)} disabled={loading}>
          <RefreshCw className={loading && entries ? 'spin' : undefined} />Refresh
        </button>
      </header>

      <div className="chips" style={{ marginBottom: 22 }} role="group" aria-label="Show">
        {CATEGORIES.map(c => (
          <button key={c.value} type="button" className="chip" aria-pressed={category === c.value} onClick={() => setCategory(c.value)}>
            {c.label}{entries && <span className="chip__count">{counts[c.value]}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice--danger" style={{ marginBottom: 16 }}>
          <Ban /><span style={{ flex: 1 }}>{errorText(error)}</span>
          <button type="button" className="btn btn--sm" onClick={() => setNonce(n => n + 1)}>Try again</button>
        </div>
      )}

      {!entries && loading && (
        <div className="timeline" aria-busy="true">
          {[3, 2].map((n, g) => (
            <section key={g}>
              <div className="timeline__day"><Skeleton w={90} h={10} /></div>
              <div className="glass">
                {Array.from({ length: n }, (_, i) => (
                  <div className="event" key={i}><Skeleton w={30} h={30} r={10} /><div style={{ display: 'grid', gap: 8 }}><Skeleton w="70%" h={12} /><Skeleton w="30%" h={10} /></div><Skeleton w={40} h={10} /></div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {entries && shown.length === 0 && (
        <div className="glass">
          <Empty icon={<ActivityIcon />} title={entries.length ? 'Nothing of this kind yet' : 'Nothing logged yet'}>
            Plan and role changes, disabled or deleted accounts, access changes and wall moderation all show up here.
          </Empty>
        </div>
      )}

      {groups.length > 0 && (
        <div className="timeline" style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.2s ease' }}>
          {groups.map(([day, items], i) => (
            <motion.section key={`${category}-${day}`} {...rise(i)}>
              <div className="timeline__day"><span className="label">{day}</span><span className="faint" style={{ fontSize: 12 }}>{plural(items.length, 'change')}</span></div>
              <div className="glass">
                {items.map(e => <EventItem key={e.id} entry={e} meUid={me.uid} />)}
              </div>
            </motion.section>
          ))}
        </div>
      )}

      {next && (
        <div className="table__more">
          <button type="button" className="btn" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Show older entries'}</button>
        </div>
      )}
    </>
  )
}
