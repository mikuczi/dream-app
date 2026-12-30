import { canSignIn } from '../lib/canSignIn'
import { useEffect, useRef, useState } from 'react'
import './PeopleScreen.css'
import { fetchPublicProfile, searchPeople, type FoundPerson } from '../lib/firestore'
import { DoorMark } from '../components/DoorMark'
import { PostAvatar } from '../components/DreamPost'
import { t } from '../lib/i18n'

export type PeopleTab = 'find' | 'following' | 'followers'
interface Person { name: string; username: string; photoURL?: string }

interface PeopleScreenProps {
  tab: PeopleTab
  onTab: (tab: PeopleTab) => void
  hasAccount: boolean
  following: string[]
  followers: string[]
  /** Whose lists these are. Left out for my own. */
  of?: string
  /** My own id: not in search results, and no follow button next to myself in somebody else's list */
  me?: string
  /** Who I follow, when the lists are somebody else's */
  iFollow?: Set<string>
  /** People this person blocked: never shown in search */
  blocked?: Set<string>
  onFollow: (uid: string, name: string, username: string) => void
  onOpen: (uid: string) => void
  onInvite: () => void
  onSignIn: () => void
  onBack: () => void
  /** Where names and photos come from (replaced in tests) */
  loadProfile?: (uid: string) => Promise<Person | null>
  /** Where search results come from (replaced in tests) */
  find?: (text: string) => Promise<FoundPerson[]>
}

const NOBODY = new Set<string>()

export function PeopleScreen({ tab, onTab, hasAccount, following, followers, of, me, iFollow, blocked = NOBODY, onFollow, onOpen, onInvite, onSignIn, onBack, loadProfile = fetchPublicProfile, find = searchPeople }: PeopleScreenProps) {
  const [people, setPeople] = useState<Record<string, Person | null>>({})
  // Someone unfollowed here stays on the list until it is closed, so a wrong tap can be undone
  const [seen] = useState(() => new Set(following))
  const [text, setText] = useState('')
  const [results, setResults] = useState<FoundPerson[] | null>(null)
  const [searching, setSearching] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const mine = !of
  const canSearch = mine && hasAccount
  const searchMode = canSearch && (tab === 'find' || text.trim().length > 0)
  const listTab: 'following' | 'followers' = tab === 'followers' ? 'followers' : 'following'
  const uids = listTab === 'followers' ? followers : mine ? [...new Set([...following, ...seen])] : following

  useEffect(() => { if (tab === 'find' && canSearch) box.current?.focus() }, [tab, canSearch])

  // Search as they type, a moment after the last key
  useEffect(() => {
    const q = text.trim()
    if (!q || !canSearch) { setResults(null); setSearching(false); return }
    let live = true
    setSearching(true)
    const t = setTimeout(() => {
      find(q).catch(() => [] as FoundPerson[]).then(found => {
        if (!live) return
        setResults(found.filter(p => p.uid !== me && !blocked.has(p.uid)))
        setSearching(false)
      })
    }, 220)
    return () => { live = false; clearTimeout(t) }
  }, [text, canSearch, me, blocked, find])

  const missing = searchMode ? '' : uids.filter(u => !(u in people)).join(' ')
  useEffect(() => {
    if (!missing) return
    let live = true
    missing.split(' ').forEach(uid => {
      loadProfile(uid).catch(() => null).then(p => { if (live) setPeople(all => ({ ...all, [uid]: p })) })
    })
    return () => { live = false }
  }, [missing, loadProfile])

  function row(uid: string, p: Person, idle: string) {
    const on = iFollow ? iFollow.has(uid) : following.includes(uid)
    return (
      <li key={uid}>
        <button className="people-who" onClick={() => onOpen(uid)}>
          <PostAvatar name={p.name} photo={p.photoURL} />
          <span className="people-name"><b>{p.name}</b>{p.username && <small>@{p.username}</small>}</span>
        </button>
        {uid !== me && <button className={`people-follow ${on ? 'is-on' : ''}`} onClick={() => onFollow(uid, p.name, p.username)} aria-label={on ? t('Unfollow {name}', { name: p.name }) : t('Follow {name}', { name: p.name })}>
          {on ? t('Following') : idle}
        </button>}
      </li>
    )
  }

  const loadingRow = (key: string) => <li key={key} className="is-loading" aria-hidden="true"><span className="post-avatar" /><span className="people-name"><b /><small /></span></li>

  return (
    <div className="people">
      <header className="people-head">
        <div className="people-top">
          <button className="people-back" onClick={onBack} aria-label={t('Back')}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
          <h1>{of ?? t('People')}</h1>
          {canSearch && <button className="people-invite" onClick={onInvite}>{t('Invite')}</button>}
        </div>

        {canSearch && (
          <label className="people-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
            <input
              ref={box}
              type="search"
              inputMode="search"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={t('Search by name or username')}
              value={text}
              onChange={e => setText(e.target.value)}
              onFocus={() => { if (tab !== 'find' && !text) onTab('find') }}
              aria-label={t('Search people')}
            />
            {text && <button className="people-clear" onClick={e => { e.preventDefault(); setText(''); box.current?.focus() }} aria-label={t('Clear search')}><svg viewBox="0 0 24 24"><path d="M8 8l8 8M16 8l-8 8" /></svg></button>}
          </label>
        )}

        <div className="people-tabs" role="tablist">
          {searchMode && <button role="tab" aria-selected={true}>{t('Search')}</button>}
          <button role="tab" aria-selected={!searchMode && listTab === 'following'} onClick={() => { setText(''); onTab('following') }}>{t('Following')} <span>{following.length}</span></button>
          <button role="tab" aria-selected={!searchMode && listTab === 'followers'} onClick={() => { setText(''); onTab('followers') }}>{t('Followers')} <span>{followers.length}</span></button>
        </div>
      </header>

      {searchMode ? (
        !text.trim() ? (
          <div className="people-hint">
            <span className="people-hint-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19.5c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M18.5 8v6M15.5 11h6" /></svg></span>
            <h2>{t('Find people you know')}</h2>
            <p>{t('Type a name or a username. Follow anyone who has an account here in one tap.')}</p>
          </div>
        ) : searching && !results ? (
          <ul className="people-list">{[0, 1, 2].map(i => loadingRow(`s${i}`))}</ul>
        ) : results && results.length === 0 && !searching ? (
          <div className="people-hint">
            <h2>{t('Nobody called “{name}” yet', { name: text.trim() })}</h2>
            <p>{t('Check the spelling, or send them your link so they can join.')}</p>
            <button className="btn-primary" onClick={onInvite}>{t('Invite a friend')}</button>
          </div>
        ) : (
          <ul className={`people-list ${searching ? 'is-busy' : ''}`}>
            {(results ?? []).map(p => row(p.uid, p, t('Follow')))}
          </ul>
        )
      ) : uids.length === 0 ? (
        <div className="jn-empty">
          <DoorMark size={72} lit={false} />
          <h2>{listTab === 'followers' ? t('No followers yet.') : mine ? t('You don’t follow anyone yet.') : t('{name} doesn’t follow anyone yet.', { name: of })}</h2>
          {mine && <p>{!hasAccount
            ? (canSignIn ? t('Sign in first. Then you can follow people and they can follow you.') : t('Following people opens together with signing in. Both are coming soon.'))
            : listTab === 'following'
              ? t('Search for someone above, or invite a friend whose dreams you’d like to hear about.')
              : t('Send your link to people you trust. They only see dreams you choose to share.')}</p>}
          {mine && (hasAccount || canSignIn) && <button className="btn-primary" onClick={hasAccount ? onInvite : onSignIn}>{hasAccount ? t('Invite a friend') : t('Sign in')}</button>}
        </div>
      ) : (
        <ul className="people-list">
          {uids.map(uid => {
            const p = people[uid]
            if (p === undefined) return loadingRow(uid)
            if (p === null) return null
            return row(uid, p, mine && listTab === 'followers' ? t('Follow back') : t('Follow'))
          })}
        </ul>
      )}
    </div>
  )
}
