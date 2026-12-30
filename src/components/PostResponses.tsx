import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Comment } from '../types/dream'
import { fetchPublicProfile, subscribePostComments, subscribePostLikes, type PostLike } from '../lib/firestore'
import { DEMO } from '../data/mockCommunity'
import { likedByLine, timeAgo } from '../lib/postResponses'
import { PostAvatar } from './DreamPost'
import './PostResponses.css'
import { t } from '../lib/i18n'

export interface Person { uid: string; name: string; photo?: string }

// Names and photos of people looked up once per visit, so a list of likers doesn't ask twice
const known = new Map<string, Promise<Person>>()
function lookUp(uid: string): Promise<Person> {
  let p = known.get(uid)
  if (!p) {
    p = fetchPublicProfile(uid).catch(() => null).then(r => ({ uid, name: r?.name ?? t('Dreamer'), photo: r?.photoURL }))
    known.set(uid, p)
  }
  return p
}

// A demo build (VITE_DEMO=1) shows invented likes and comments, so the design can be looked at without signing in
const DEMO_PEOPLE: Person[] = [
  { uid: 'u1', name: 'Alicja', photo: '/photos/Alicja.png' },
  { uid: 'u2', name: 'Sofia', photo: '/photos/Sofia.png' },
  { uid: 'u3', name: 'Justyna', photo: '/photos/Justyna.png' },
  { uid: 'u4', name: 'Karlina', photo: '/photos/Karolina.png' },
]
const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()
const DEMO_COMMENTS: Comment[] = [
  { id: 'c1', userId: 'u2', userName: 'Sofia', userPhoto: '/photos/Sofia.png', text: 'I had almost the same one last week, the house kept getting bigger.', createdAt: minsAgo(190) },
  { id: 'c2', userId: 'u1', userName: 'Alicja', userPhoto: '/photos/Alicja.png', text: 'The dog waiting by the porch got me.', createdAt: minsAgo(42) },
]

/**
 * The likes and comments on one shared dream, live from the database (feed/{id}/likes and /comments).
 * Off (`on` false) for dreams that only live on this phone.
 */
export function usePostResponses(postId: string | null, on: boolean) {
  const [comments, setComments] = useState<Comment[]>([])
  const [likes, setLikes] = useState<PostLike[]>([])
  const [people, setPeople] = useState<Record<string, Person>>({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setComments([]); setLikes([]); setLoaded(false)
    if (!postId || !on) return
    if (DEMO) {
      setComments(DEMO_COMMENTS)
      setLikes(DEMO_PEOPLE.map((p, i) => ({ uid: p.uid, name: p.name, photo: p.photo, createdAt: minsAgo(30 + i * 50) })))
      setLoaded(true)
      return
    }
    const offC = subscribePostComments(postId, setComments)
    const offL = subscribePostLikes(postId, l => { setLikes(l); setLoaded(true) })
    return () => { offC(); offL() }
  }, [postId, on])

  // Older likes carry only the uid: look the person up. Comments carry the writer's name; a photo is looked up when missing.
  useEffect(() => {
    let live = true
    const want = new Set<string>()
    for (const l of likes) if (!l.name) want.add(l.uid)
    for (const c of comments) if (!c.userPhoto && c.userId) want.add(c.userId)
    for (const uid of want) {
      if (people[uid]) continue
      void lookUp(uid).then(p => { if (live) setPeople(all => ({ ...all, [uid]: p })) })
    }
    return () => { live = false }
  }, [likes, comments]) // eslint-disable-line react-hooks/exhaustive-deps

  const likers: Person[] = likes.map(l => ({
    uid: l.uid,
    name: l.name ?? people[l.uid]?.name ?? '…',
    photo: l.photo ?? people[l.uid]?.photo,
  }))
  const said = comments.map(c => ({ ...c, userPhoto: c.userPhoto ?? people[c.userId]?.photo }))
  return { comments: said, likers, loaded }
}

/** "Liked by Sofia and 3 others", with their faces. Opens the list of everybody who liked it. */
export function LikedBy({ likers, me, onOpen }: { likers: Person[]; me?: string; onOpen: () => void }) {
  if (likers.length === 0) return null
  const names = likers.map(p => (p.uid === me ? t('you') : p.name))
  return (
    <button className="liked-by" onClick={e => { e.stopPropagation(); onOpen() }}>
      <span className="liked-by-faces" aria-hidden="true">
        {likers.slice(0, 3).map(p => <PostAvatar key={p.uid} name={p.name} photo={p.photo} />)}
      </span>
      <span className="liked-by-text">{likedByLine(names)}</span>
    </button>
  )
}

/** Everybody who liked a dream, newest first. Tap a person to open their profile. */
export function LikersSheet({ likers, me, onClose, onPerson }: { likers: Person[]; me?: string; onClose: () => void; onPerson?: (uid: string) => void }) {
  return createPortal(
    <div className="sheet-scrim likers-scrim" onClick={onClose}>
      <div className="sheet likers-sheet" role="dialog" aria-modal="true" aria-label={t('Likes')} onClick={e => e.stopPropagation()}>
        <p className="sheet-title">{t('Likes')} · {likers.length}</p>
        <ul className="likers-list">
          {likers.map(p => {
            const mine = p.uid === me
            const canOpen = !mine && onPerson
            return (
              <li key={p.uid}>
                <button className="liker" disabled={!canOpen} onClick={() => { if (canOpen) { onClose(); onPerson(p.uid) } }}>
                  <PostAvatar name={p.name} photo={p.photo} />
                  <span className="liker-name">{mine ? t('You') : p.name}</span>
                  {canOpen && <span className="liker-chev" aria-hidden="true">›</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <button className="btn-quiet" onClick={onClose}>{t('Close')}</button>
      </div>
    </div>,
    document.querySelector('.app-shell') ?? document.body,
  )
}

/** The comments under a shared dream: who wrote it, when, and what */
export function CommentList({ comments, me, myName, onPerson }: { comments: Comment[]; me?: string; myName?: string; onPerson?: (uid: string) => void }) {
  return (
    <ul className="comment-list">
      {comments.map(c => {
        const mine = !!me && c.userId === me
        const canOpen = !mine && !!onPerson && !!c.userId
        const name = mine ? (myName ?? c.userName) : c.userName
        return (
          <li key={c.id} className="comment">
            <button className="comment-face" disabled={!canOpen} onClick={() => canOpen && onPerson(c.userId)} aria-label={canOpen ? t('Open {name}', { name }) : undefined}>
              <PostAvatar name={name} photo={c.userPhoto} />
            </button>
            <div className="comment-body">
              <p className="comment-head">
                <button className="comment-name" disabled={!canOpen} onClick={() => canOpen && onPerson(c.userId)}>{name}</button>
                <span className="comment-time">{timeAgo(c.createdAt)}</span>
              </p>
              <p className="comment-text">{c.text}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
