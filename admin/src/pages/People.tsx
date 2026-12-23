import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Phone, RefreshCw, Search, Users, X } from 'lucide-react'
import { ApiError, apiGet, errorText } from '../lib/api'
import type { Filter, Me, PeoplePage, Person, Sort } from '../lib/types'
import { ago, displayName, fullDate, plural } from '../lib/format'
import { Avatar, Empty, PlanBadge, Provider, RoleBadge, Segmented, Skeleton, useDebounced } from '../components/ui'
import { PersonSheet } from './PersonSheet'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'signed_in', label: 'Signed in' },
  { value: 'anonymous', label: 'No login' },
  { value: 'paid', label: 'Paid' },
  { value: 'staff', label: 'Staff' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'disabled', label: 'Disabled' },
]
const SORTS: { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'active', label: 'Active' },
  { value: 'name', label: 'A–Z' },
]
const PAGE = 50

interface ListState { rows: Person[]; total: number; counts: PeoplePage['counts']; truncated: boolean; scanned: number }

export function People({ me, uid }: { me: Me; uid: string | null }) {
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 220)
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('newest')
  const [list, setList] = useState<ListState | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [nonce, setNonce] = useState(0)
  const [firstNew, setFirstNew] = useState(0) // rows before this index don't animate in again
  const searchRef = useRef<HTMLInputElement>(null)

  const pathFor = useCallback((offset: number) => {
    const params = new URLSearchParams({ filter, sort, limit: String(PAGE), offset: String(offset) })
    if (q) params.set('q', q)
    return `/users?${params}`
  }, [q, filter, sort])

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    apiGet<PeoplePage>(pathFor(0), ctrl.signal).then(
      page => {
        if (ctrl.signal.aborted) return
        setList({ rows: page.people, total: page.total, counts: page.counts, truncated: page.truncated, scanned: page.scanned })
        setFirstNew(0)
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
  }, [pathFor, nonce])

  const loadMore = async () => {
    if (!list) return
    setLoadingMore(true)
    try {
      const page = await apiGet<PeoplePage>(pathFor(list.rows.length))
      setFirstNew(list.rows.length)
      setList(l => l && { ...l, rows: [...l.rows, ...page.people.filter(p => !l.rows.some(r => r.uid === p.uid))], total: page.total })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'network'))
    } finally {
      setLoadingMore(false)
    }
  }

  // "/" jumps to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const close = useCallback(() => { window.location.hash = '#/people' }, [])
  // Changes show at once; a quiet reload then brings the counts and order up to date.
  const changed = useCallback((p: Person) => {
    setList(l => l && { ...l, rows: l.rows.map(r => (r.uid === p.uid ? p : r)) })
    setNonce(n => n + 1)
  }, [])
  const deleted = useCallback((gone: string) => {
    setList(l => l && { ...l, rows: l.rows.filter(r => r.uid !== gone), total: Math.max(0, l.total - 1) })
    setNonce(n => n + 1)
    window.location.hash = '#/people'
  }, [])

  const rows = list?.rows ?? []
  return (
    <>
      <header className="page-head">
        <div className="page-head__text">
          <div className="label">People</div>
          <h1 className="h1">Everyone</h1>
          <p>Accounts, plans and roles. Private dreams stay private: you see how many there are, never what they say.</p>
        </div>
        <button type="button" className="btn" onClick={() => setNonce(n => n + 1)} disabled={loading}>
          <RefreshCw className={loading && list ? 'spin' : undefined} />Refresh
        </button>
      </header>

      <div className="toolbar">
        <label className="search">
          <Search />
          <span className="sr-only">Search people</span>
          <input
            ref={searchRef}
            className="field"
            type="search"
            placeholder="Name, email, @username, phone"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape' && query) { e.stopPropagation(); setQuery('') } }}
          />
          {query ? (
            <button type="button" className="search__clear" aria-label="Clear search" onClick={() => { setQuery(''); searchRef.current?.focus() }}><X /></button>
          ) : <kbd>/</kbd>}
        </label>
        <div className="toolbar__end">
          <Segmented label="Sort" value={sort} options={SORTS} onChange={setSort} />
        </div>
      </div>

      <div className="chips" style={{ marginBottom: 18 }} role="group" aria-label="Show">
        {FILTERS.map(f => (
          <button key={f.value} type="button" className="chip" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label}
            {list && <span className="chip__count">{list.counts[f.value] ?? 0}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice--danger" style={{ marginBottom: 16 }}>
          <Ban /><span style={{ flex: 1 }}>{errorText(error)}</span>
          <button type="button" className="btn btn--sm" onClick={() => setNonce(n => n + 1)}>Try again</button>
        </div>
      )}
      {list?.truncated && (
        <div className="notice notice--info" style={{ marginBottom: 16 }}>
          <Users /><span>Searching the first {list.scanned.toLocaleString('en')} accounts.</span>
        </div>
      )}

      <div className="table glass" aria-busy={loading}>
        <div className="table__head label">
          <span>Person</span>
          <span>Account</span>
          <span className="col-plan">Plan</span>
          <span className="col-role">Role</span>
          <span className="col-wa" title="WhatsApp linked">WA</span>
          <span className="col-joined">Joined</span>
          <span>Last seen</span>
        </div>

        {!list && loading && Array.from({ length: 8 }, (_, i) => (
          <div className="row" key={i} style={{ pointerEvents: 'none' }}>
            <span className="row__person"><Skeleton w={36} h={36} r={18} /><Skeleton w={130} h={12} /></span>
            <Skeleton w={150} h={12} />
            <Skeleton w={54} h={12} />
            <span className="col-role"><Skeleton w={60} h={12} /></span>
            <span className="col-wa"><Skeleton w={16} h={12} /></span>
            <span className="col-joined"><Skeleton w={60} h={12} /></span>
            <Skeleton w={60} h={12} />
          </div>
        ))}

        {list && rows.length === 0 && (
          <Empty icon={<Search />} title={q ? `No one matches “${q}”` : 'No one here yet'}>
            {q ? 'Try part of a name, an email, a username or the last digits of a phone number.' : 'People show up here when they sign in or open the iOS app.'}
          </Empty>
        )}

        <div style={{ opacity: loading && list ? 0.55 : 1, transition: 'opacity 0.2s ease' }}>
          {rows.map((p, i) => <Row key={p.uid} person={p} selected={p.uid === uid} index={i - firstNew} isMe={p.uid === me.uid} />)}
        </div>

        {list && rows.length < list.total && (
          <div className="table__more">
            <button type="button" className="btn" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? 'Loading…' : `Show more · ${plural(list.total - rows.length, 'more person', 'more people')}`}
            </button>
          </div>
        )}
        {list && rows.length > 0 && rows.length >= list.total && list.total > 12 && (
          <div className="table__note">That's everyone{q || filter !== 'all' ? ' who matches' : ''}: {plural(list.total, 'person', 'people')}.</div>
        )}
      </div>

      <AnimatePresence>
        {uid && <PersonSheet key="sheet" uid={uid} me={me} onClose={close} onChanged={changed} onDeleted={deleted} />}
      </AnimatePresence>
    </>
  )
}

function Row({ person: p, selected, index, isMe }: { person: Person; selected: boolean; index: number; isMe: boolean }) {
  const name = displayName(p)
  return (
    <motion.a
      href={`#/people/${encodeURIComponent(p.uid)}`}
      className={`row${p.disabled ? ' row--disabled' : ''}`}
      aria-current={selected ? 'true' : undefined}
      initial={index >= 0 ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: Math.max(0, Math.min(index, 16)) * 0.022 }}
    >
      <span className="row__person">
        <Avatar id={p.uid} name={name} photo={p.photoURL} anonymous={p.anonymous} />
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span className="row__name ellipsis">{name}{isMe && <span className="faint" style={{ fontWeight: 400 }}> · you</span>}</span>
          <span className="row__sub ellipsis">
            {p.username ? `@${p.username}` : p.anonymous ? 'iOS app, no login' : p.authMissing ? 'No sign-in account' : '—'}
          </span>
        </span>
      </span>
      <span className="row__cell row__account">
        <span className="ellipsis">{p.email ?? <span className="faint">No email</span>}</span>
        <Provider providers={p.providers} />
      </span>
      <span className="col-plan"><PlanBadge tier={p.tier} quietFree /></span>
      <span className="col-role">{p.role === 'user' ? <span className="faint" style={{ fontSize: 12.5 }}>Member</span> : <RoleBadge role={p.role} />}</span>
      <span className="col-wa">{p.whatsapp ? <Phone className="wa-on" aria-label="WhatsApp linked" /> : <span className="faint">—</span>}</span>
      <span className="row__cell col-joined" title={fullDate(p.createdAt)}>{ago(p.createdAt)}</span>
      <span className="row__cell" title={fullDate(p.lastActiveAt)}>
        {p.disabled ? <span className="badge badge--danger">Disabled</span> : ago(p.lastActiveAt)}
      </span>
    </motion.a>
  )
}
