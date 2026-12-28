import { useState } from 'react'
import './DreamMatchesScreen.css'
import { DoorMark } from '../components/DoorMark'
import { matchLine, type DreamMatch } from '../lib/matches'

interface DreamMatchesScreenProps {
  title: string
  matches: DreamMatch[] | null
  /** Why matches couldn't be looked at, if they couldn't */
  problem?: string
  following: Set<string>
  /** Signed in with an account: only then can you follow */
  canFollow: boolean
  onFollow: (uid: string, name: string) => void
  onOpenProfile: (uid: string) => void
  onSettings: () => void
  onBack: () => void
}

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

export function DreamMatchesScreen({ title, matches, problem, following, canFollow, onFollow, onOpenProfile, onSettings, onBack }: DreamMatchesScreenProps) {
  const [open, setOpen] = useState<string | null>(null)
  const loading = matches === null && !problem
  const n = matches?.length ?? 0

  return (
    <div className="dm">
      <header className="dm-top">
        <button className="glass glass-circle" onClick={onBack} aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </header>

      <div className="dm-scroll">
        <p className="dm-of rise">Close to “{title}”</p>
        <h1 className="dm-title rise" style={{ '--d': '60ms' } as React.CSSProperties}>
          {loading ? 'Looking through the wall.' : problem ? 'That didn’t work.' : n ? (n === 1 ? 'Somebody dreamt something close to this.' : `${n} people dreamt something close to this.`) : 'Nobody yet.'}
        </h1>
        <p className="dm-lede rise" style={{ '--d': '120ms' } as React.CSSProperties}>
          {problem ?? (n || loading
            ? 'From dreams people chose to share with everyone. Your dream stays where it is: it was compared on this phone.'
            : 'Nobody who shared a dream with everyone dreamt anything close yet. New dreams are shared every morning.')}
        </p>

        {!loading && !problem && n === 0 && <div className="dm-empty"><DoorMark size={84} lit={false} /></div>}

        <ul className="dm-list">
          {matches?.map((m, i) => {
            const p = m.post
            const isOpen = open === p.id
            const followed = following.has(p.authorId)
            return (
              <li key={p.id} className="dm-card rise" style={{ '--d': `${180 + i * 60}ms` } as React.CSSProperties}>
                <button className="dm-pic" onClick={() => setOpen(isOpen ? null : p.id)} aria-label={`Read ${p.title}`}>
                  {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="dm-pic-empty" />}
                </button>
                <div className="dm-body">
                  <button className="dm-who" onClick={() => onOpenProfile(p.authorId)}>
                    <span className="dm-avatar" aria-hidden="true">{p.authorPhoto ? <img src={p.authorPhoto} alt="" /> : (p.authorName || 'D').charAt(0)}</span>
                    <span className="dm-name">{p.authorName || 'Dreamer'}</span>
                    <span className="dm-when">{ago(p.createdAt)}</span>
                  </button>
                  <h2 className="dm-dream-title">{p.title}</h2>
                  <p className="dm-why">{matchLine(m)}</p>
                  <p className={`dm-text ${isOpen ? 'is-open' : ''}`}>{p.transcript}</p>
                  <div className="dm-do">
                    <button className="dm-link" onClick={() => setOpen(isOpen ? null : p.id)}>{isOpen ? 'Less' : 'Read their dream'}</button>
                    {canFollow && (
                      <button className={`dm-follow ${followed ? 'is-on' : ''}`} onClick={() => onFollow(p.authorId, p.authorName)}>
                        {followed ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <button className="dm-settings" onClick={onSettings}>Dream matches are on. Turn them off in Settings, and your shared dreams won’t be matched either.</button>
      </div>
    </div>
  )
}
