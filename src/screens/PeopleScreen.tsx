import { canSignIn } from '../lib/canSignIn'
import { useEffect, useState } from 'react'
import './PeopleScreen.css'
import { fetchPublicProfile } from '../lib/firestore'
import { DoorMark } from '../components/DoorMark'
import { PostAvatar } from '../components/DreamPost'
import { t } from '../lib/i18n'

/** The two lists. Looking for people is only on Home (PeopleSearchScreen). */
export type PeopleTab = 'following' | 'followers'
interface Person { name: string; username: string; photoURL?: string }

interface PeopleScreenProps {
  tab: PeopleTab
  onTab: (tab: PeopleTab) => void
  hasAccount: boolean
  following: string[]
  followers: string[]
  /** Whose lists these are. Left out for my own. */
  of?: string
  /** My own id: no follow button next to myself in somebody else's list */
  me?: string
  /** Who I follow, when the lists are somebody else's */
  iFollow?: Set<string>
  onFollow: (uid: string, name: string, username: string) => void
  onOpen: (uid: string) => void
  onInvite: () => void
  onSignIn: () => void
  onBack: () => void
  /** Where names and photos come from (replaced in tests) */
  loadProfile?: (uid: string) => Promise<Person | null>
}

export function PeopleScreen({ tab, onTab, hasAccount, following, followers, of, me, iFollow, onFollow, onOpen, onInvite, onSignIn, onBack, loadProfile = fetchPublicProfile }: PeopleScreenProps) {
  const [people, setPeople] = useState<Record<string, Person | null>>({})
  // Someone unfollowed here stays on the list until it is closed, so a wrong tap can be undone
  const [seen] = useState(() => new Set(following))
  const mine = !of
  const uids = tab === 'followers' ? followers : mine ? [...new Set([...following, ...seen])] : following

  const missing = uids.filter(u => !(u in people)).join(' ')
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
          {mine && hasAccount && <button className="people-invite" onClick={onInvite}>{t('Invite')}</button>}
        </div>

        <div className="people-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'following'} onClick={() => onTab('following')}>{t('Following')} <span>{following.length}</span></button>
          <button role="tab" aria-selected={tab === 'followers'} onClick={() => onTab('followers')}>{t('Followers')} <span>{followers.length}</span></button>
        </div>
      </header>

      {uids.length === 0 ? (
        <div className="jn-empty">
          <DoorMark size={72} lit={false} />
          <h2>{tab === 'followers' ? t('No followers yet.') : mine ? t('You don’t follow anyone yet.') : t('{name} doesn’t follow anyone yet.', { name: of })}</h2>
          {mine && <p>{!hasAccount
            ? (canSignIn ? t('Sign in first. Then you can follow people and they can follow you.') : t('Following people opens together with signing in. Both are coming soon.'))
            : tab === 'following'
              ? t('Look for people on Home, or invite a friend whose dreams you’d like to hear about.')
              : t('Send your link to people you trust. They only see dreams you choose to share.')}</p>}
          {mine && (hasAccount || canSignIn) && <button className="btn-primary" onClick={hasAccount ? onInvite : onSignIn}>{hasAccount ? t('Invite a friend') : t('Sign in')}</button>}
        </div>
      ) : (
        <ul className="people-list">
          {uids.map(uid => {
            const p = people[uid]
            if (p === undefined) return loadingRow(uid)
            if (p === null) return null
            return row(uid, p, mine && tab === 'followers' ? t('Follow back') : t('Follow'))
          })}
        </ul>
      )}
    </div>
  )
}
