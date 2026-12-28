import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Phone, Search, Users, X } from 'lucide-react'
import { ApiError, apiGet } from '../lib/api'
import type { Filter, Me, PeoplePage, Person, Sort } from '../lib/types'
import { ago, APP_LABEL, displayName, fullDate, plural } from '../lib/format'
import { Avatar, Empty, PlanBadge, Provider, RoleBadge, Segmented, Skeleton, useDebounced } from '../components/ui'
import { LoadError, PageHead } from '../components/Page'
import { PersonSheet } from './PersonSheet'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'signed_in', label: 'Signed in' },
  { value: 'anonymous', label: 'No login' },
  { value: 'paid', label: 'Premium' },
  { value: 'web', label: 'Web' },
  { value: 'iphone', label: 'iPhone' },
  { value: 'staff', label: 'Staff' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'tester', label: 'Testers' },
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
      <PageHead title="People" onReload={() => setNonce(n => n + 1)} loading={loading}>
        Accounts, plans and roles. Private dreams stay private: you see how many there are, never what they say.
      </PageHead>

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

      <div className="chips toolbar-gap" role="group" aria-label="Show">
        {FILTERS.map(f => (
          <button key={f.value} type="button" className="chip" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label}
            {list && <span className="chip__count">{list.counts[f.value] ?? 0}</span>}
          </button>
        ))}
      </div>

      {error && <LoadError error={error} onRetry={() => setNonce(n => n + 1)} />}
      {list?.truncated && (
        <div className="notice">
          <Users /><span>Searching the first {list.scanned.toLocaleString('en')} accounts.</span>
        </div>
      )}

      <div className="table panel" aria-busy={loading}>
        <div className="table__head">
          <span>Person</span>
          <span>Account</span>
          <span className="col-plan">Plan</span>
          <span className="col-role">Role</span>
          <span className="col-uses">Uses</span>
          <span className="col-joined">Joined</span>
          <span>Last seen</span>
        </div>

        {!list && loading && Array.from({ length: 8 }, (_, i) => (
          <div className="row" key={i} style={{ pointerEvents: 'none' }}>
            <span className="row__person"><Skeleton w={36} h={36} r={18} /><Skeleton w={130} h={12} /></span>
            <Skeleton w={150} h={12} />
            <Skeleton w={54} h={12} />
            <span className="col-role"><Skeleton w={60} h={12} /></span>
            <span className="col-uses"><Skeleton w={60} h={12} /></span>
            <span className="col-joined"><Skeleton w={60} h={12} /></span>
            <Skeleton w={60} h={12} />
          </div>
        ))}

        {list && rows.length === 0 && (
          <Empty icon={<Search />} title={q ? `No one matches “${q}”` : 'No one here yet'}>
            {q ? 'Try part of a name, an email, a username or the last digits of a phone number.' : 'People show up here when they sign in or open the iPhone app.'}
          </Empty>
        )}

        <div style={{ opacity: loading && list ? 0.55 : 1, transition: 'opacity 0.2s ease' }}>
          {rows.map(p => <Row key={p.uid} person={p} selected={p.uid === uid} isMe={p.uid === me.uid} />)}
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

function Row({ person: p, selected, isMe }: { person: Person; selected: boolean; isMe: boolean }) {
  const name = displayName(p)
  return (
    <a
      href={`#/people/${encodeURIComponent(p.uid)}`}
      className={`row${p.disabled ? ' row--disabled' : ''}`}
      aria-current={selected ? 'true' : undefined}
    >
      <span className="row__person">
        <Avatar id={p.uid} name={name} photo={p.photoURL} anonymous={p.anonymous} />
        <span className="row__stack">
          <span className="row__name ellipsis">{name}{isMe && <span className="faint" style={{ fontWeight: 400 }}> · you</span>}</span>
          <span className="row__sub ellipsis">
            {p.username ? `@${p.username}` : p.anonymous ? `ID ${p.uid.slice(0, 6)}` : p.authMissing ? 'No sign-in account' : 'No username'}
          </span>
        </span>
      </span>
      <span className="row__cell row__stack">
        {(p.email || !p.anonymous) && <span className="ellipsis">{p.email ?? 'No email'}</span>}
        <Provider providers={p.providers} />
      </span>
      <span className="col-plan"><PlanBadge tier={p.tier} quietFree /></span>
      <span className="col-role">{p.role === 'user' ? <span className="faint">Member</span> : <RoleBadge role={p.role} />}</span>
      <span className="row__cell col-uses uses">
        {p.apps.map(a => APP_LABEL[a.platform]).join(', ') || (p.whatsapp ? null : <span className="off">–</span>)}
        {p.whatsapp && <Phone aria-label="WhatsApp linked"><title>WhatsApp linked</title></Phone>}
      </span>
      <span className="row__cell col-joined" title={fullDate(p.createdAt)}>{ago(p.createdAt)}</span>
      <span className="row__cell" title={fullDate(p.lastActiveAt)}>
        {p.disabled ? <span className="badge badge--danger">Disabled</span> : ago(p.lastActiveAt)}
      </span>
    </a>
  )
}
