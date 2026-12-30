import { useEffect, useMemo, useState } from 'react'
import './NotificationsScreen.css'
import type { Dream } from '../types/dream'
import { fetchPublicProfile } from '../lib/firestore'
import { dreamPicture } from '../lib/analyze'
import { groupNotices, shortAgo, type Notice } from '../lib/notices'
import { PostAvatar } from '../components/DreamPost'
import { DoorMark } from '../components/DoorMark'
import { t } from '../lib/i18n'

interface NotificationsScreenProps {
  notices: Notice[]
  /** Unread when the screen opened: these sit together under New */
  fresh: Set<string>
  /** My dreams, for the small picture of the dream somebody liked */
  dreams: Dream[]
  followingSet: Set<string>
  onFollow: (uid: string, name: string, username: string) => void
  onOpenProfile: (uid: string) => void
  onOpenDream: (dream: Dream) => void
  onClear: () => void
  onBack: () => void
}

type Person = { name: string; username: string; photoURL?: string }

/** Everything that happened, like Instagram's: who, what, when, with a face on the left and the dream on the right. */
export function NotificationsScreen({ notices, fresh, dreams, followingSet, onFollow, onOpenProfile, onOpenDream, onClear, onBack }: NotificationsScreenProps) {
  const [people, setPeople] = useState<Record<string, Person | null>>({})
  const missing = [...new Set(notices.map(n => n.uid).filter((u): u is string => Boolean(u) && !(u! in people)))].join(' ')
  useEffect(() => {
    if (!missing) return
    let live = true
    missing.split(' ').forEach(uid => {
      fetchPublicProfile(uid).catch(() => null).then(p => { if (live) setPeople(all => ({ ...all, [uid]: p })) })
    })
    return () => { live = false }
  }, [missing])

  const groups = useMemo(() => groupNotices(notices, fresh), [notices, fresh])

  return (
    <div className="notices">
      <header className="notices-head">
        <button className="notices-back" onClick={onBack} aria-label={t('Back')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <h1>{t('Notifications')}</h1>
        {notices.length > 0 && <button className="notices-clear" onClick={onClear}>{t('Clear all')}</button>}
      </header>

      {groups.length === 0 && (
        <div className="notices-empty">
          <DoorMark size={72} lit={false} />
          <h2>{t('Nothing yet.')}</h2>
          <p>{t('When someone follows you or likes a dream you shared, you’ll see it here.')}</p>
        </div>
      )}

      {groups.map(g => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          <ul>
            {g.notices.map(n => {
              const person = n.uid ? people[n.uid] : null
              const name = person?.name || n.name
              const dream = n.dreamId ? dreams.find(d => d.id === n.dreamId) : undefined
              const picture = dream && dreamPicture(dream)
              const open = dream ? () => onOpenDream(dream) : n.uid ? () => onOpenProfile(n.uid!) : undefined
              return (
                <li key={n.id}>
                  {n.uid
                    ? <button className="notice-face" onClick={() => onOpenProfile(n.uid!)} aria-label={t('Open {name}’s profile', { name })}><PostAvatar name={name ?? ''} photo={person?.photoURL} /></button>
                    : <span className="notice-face"><DoorMark size={30} /></span>}
                  <button className="notice-text" disabled={!open} onClick={open}>
                    {name && <b>{name}</b>} {n.text} <time dateTime={n.at}>{shortAgo(n.at)}</time>
                  </button>
                  {n.kind === 'follow' && n.uid
                    ? (
                      <button className={`notice-follow ${followingSet.has(n.uid) ? 'is-on' : ''}`} onClick={() => onFollow(n.uid!, name ?? '', person?.username ?? '')}>
                        {followingSet.has(n.uid) ? t('Following') : t('Follow back')}
                      </button>
                    )
                    : picture && dream && <button className="notice-dream" onClick={() => onOpenDream(dream)} aria-label={t('Open {name}', { name: dream.title })} style={{ backgroundImage: `url("${picture}")` }} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
