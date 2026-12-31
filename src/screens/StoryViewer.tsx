import { useState, useEffect, useRef, useCallback } from 'react'
import { DoorLogo } from '../components/DoorLogo'
import { hasPicture } from '../lib/feedPicture'
import './StoryViewer.css'
import { VoiceInput } from '../components/VoiceInput'
import { SafetyMenu } from '../components/SafetyMenu'
import type { CommunityDream, CommunityUser } from '../data/mockCommunity'
import { t } from '../lib/i18n'
import type { Comment } from '../types/dream'
import { fetchMyComments } from '../lib/firestore'
import { timeAgo } from '../lib/postResponses'

interface StoryViewerProps {
  stories: CommunityDream[]
  users: CommunityUser[]
  startIndex: number
  onClose: () => void
  onViewed: (dreamId: string) => void
  /** Signed in and looking at other people's stories: they can be reported, blocked, liked and answered */
  me?: string
  onBlock?: (uid: string, name: string) => void
  onLike?: (story: CommunityDream, liked: boolean) => void
  /** Sends a reply. Gives back the comment it became, or null when it couldn't be sent. */
  onReply?: (story: CommunityDream, text: string) => Promise<Comment | null>
  /** Opens the profile of the person whose story is playing */
  onOpenProfile?: (uid: string) => void
  /** Opens the whole dream behind the story, with its comments */
  onOpenDream?: (story: CommunityDream) => void
}

const STORY_DURATION = 6000 // ms per story
const LIKES_KEY = 'swd.storyLikes'

function loadFlags(key: string): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {} } catch { return {} }
}
function storeFlags(key: string, flags: Record<string, boolean>) {
  try { localStorage.setItem(key, JSON.stringify(flags)) } catch { /* private mode */ }
}

/**
 * My replies to each story, kept while the app is open. A follower can't read the comments under a circle
 * dream, not even their own, so this is what shows them that the reply is there.
 */
const myReplies = new Map<string, Comment[]>()

// Touches that start on the card, the reply bar or the header are for those
// controls, not for the story's tap-to-advance / hold-to-pause gestures.
function isControlTouch(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('.story-bottom, .story-header')
}

export function StoryViewer({ stories, users, startIndex, onClose, onViewed, me, onBlock, onLike, onReply, onOpenProfile, onOpenDream }: StoryViewerProps) {
  const [current, setCurrent] = useState(startIndex)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  // Real stories (onLike given) take my like from the database, sent in as story.liked. The sample
  // stories remember theirs on this device, so a heart is still filled the next time.
  const [likedBefore] = useState<Record<string, boolean>>(() => loadFlags(LIKES_KEY))
  const [taps, setTaps] = useState<Record<string, boolean>>({})
  const likedAtStart = (d: CommunityDream) => onLike ? Boolean(d.liked) : Boolean(likedBefore[d.id])
  const [replyText, setReplyText] = useState('')
  const [replies, setReplies] = useState<Comment[]>([])
  const [problem, setProblem] = useState('')
  const [inputFocused, setInputFocused] = useState(false)
  // The story waits while somebody writes to it, also with the keyboard away and the reply not sent yet
  const writing = inputFocused || replyText.trim() !== ''
  const rafRef     = useRef<number>(0)
  const startRef   = useRef(performance.now())
  const pausedAt   = useRef(0)
  const touchStartX = useRef(0)
  const touchStartY = useRef(0)
  const touchActive = useRef(false)
  const suppressClick = useRef(false)

  useEffect(() => { if (!onLike) storeFlags(LIKES_KEY, { ...likedBefore, ...taps }) }, [taps]) // eslint-disable-line react-hooks/exhaustive-deps

  const dream = stories[current]
  /** The story on the screen when an answer comes back */
  const here = useRef(dream?.id)
  here.current = dream?.id
  const user  = users.find(u => u.id === dream?.userId)

  const goNext = useCallback(() => {
    onViewed(dream.id)
    if (current < stories.length - 1) {
      setCurrent(c => c + 1)
      setProgress(0)
      startRef.current = performance.now()
    } else {
      onClose()
    }
  }, [current, stories.length, dream, onViewed, onClose])

  const goPrev = useCallback(() => {
    if (current > 0) {
      setCurrent(c => c - 1)
      setProgress(0)
      startRef.current = performance.now()
    }
  }, [current])

  useEffect(() => setPaused(false), [current])

  // What I already wrote to this story. A reply that wasn't sent belongs to the story it was written to.
  const storyId = dream?.id
  const canReply = Boolean(onReply)
  useEffect(() => {
    setReplyText('')
    setProblem('')
    setReplies(myReplies.get(storyId) ?? [])
    if (!me || !canReply || !storyId) return
    let live = true
    void fetchMyComments(storyId, me).then(saved => {
      const sent = myReplies.get(storyId) ?? []
      const all = [...saved, ...sent.filter(c => !saved.some(s => s.id === c.id))]
      if (!all.length) return
      myReplies.set(storyId, all)
      if (live) setReplies(all)
    })
    return () => { live = false }
  }, [storyId, me, canReply])

  // Animate progress bar
  useEffect(() => {
    setProgress(0)
    startRef.current = performance.now()

    function tick() {
      if (paused || writing) { rafRef.current = requestAnimationFrame(tick); return }
      const elapsed = performance.now() - startRef.current
      const p = Math.min(elapsed / STORY_DURATION, 1)
      setProgress(p)
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        goNext()
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [current, paused, writing, goNext])

  // Keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Arrows move the cursor while typing a reply, they don't turn the story
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea')) return
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft')  goPrev()
      if (e.key === 'Escape')     onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, goPrev, onClose])

  function handleTouchStart(e: React.TouchEvent) {
    suppressClick.current = false
    if (inputFocused && !isControlTouch(e.target)) {
      // A tap beside the reply puts the keyboard away, it doesn't turn the page
      suppressClick.current = true
      touchActive.current = false
      ;(document.activeElement as HTMLElement | null)?.blur()
      return
    }
    touchActive.current = !isControlTouch(e.target)
    if (!touchActive.current) return
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    setPaused(true)
    pausedAt.current = performance.now()
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchActive.current) return
    touchActive.current = false
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    const held = performance.now() - pausedAt.current

    // A tap turns the page through the click on the tap zones below. Doing it here as well skipped a
    // story, and turned the page under somebody who tapped the heart.
    if (Math.abs(dy) > 80 && dy > 0) { onClose(); return }
    // Swiping up opens the whole dream, like "see more" on a story
    if (dy < -80 && Math.abs(dx) < 60 && onOpenDream) { suppressClick.current = true; openDream(); return }
    if (Math.abs(dx) > 50) { suppressClick.current = true; dx < 0 ? goNext() : goPrev(); setPaused(false); return }
    if (held > 400) suppressClick.current = true // they held the story to read it, that isn't a tap
    // resume timer from where we paused
    startRef.current += performance.now() - pausedAt.current
    setPaused(false)
  }

  function handleTap(e: React.MouseEvent) {
    if (suppressClick.current) { suppressClick.current = false; return }
    const x = e.clientX
    if (x > window.innerWidth / 2) goNext()
    else goPrev()
  }

  function handleSendReply() {
    const text = replyText.trim()
    if (!text || !onReply) return
    const to = dream.id
    void onReply(dream, text).then(sent => {
      if (sent) myReplies.set(to, [...(myReplies.get(to) ?? []), sent])
      if (to !== here.current) return
      if (sent) { setReplyText(''); setReplies(myReplies.get(to) ?? []); return }
      setProblem(t('That reply didn’t go through'))
      setTimeout(() => setProblem(''), 2500)
    })
  }

  function openDream() {
    if (!onOpenDream || !dream) return
    onViewed(dream.id)
    onOpenDream(dream)
  }

  function toggleLike() {
    const next = !(taps[dream.id] ?? likedAtStart(dream))
    setTaps(l => ({ ...l, [dream.id]: next }))
    onLike?.(dream, next)
  }

  if (!dream || !user) return null

  const isLiked = taps[dream.id] ?? likedAtStart(dream)

  return (
    <div
      className="story-viewer"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Dream visual background */}
      <div
        className="story-bg"
        style={{ background: dream.visual }}
      >
        {!hasPicture(dream.visual) && <DoorLogo size={200} />}
      </div>
      {/* Subtle overlay gradient */}
      <div className="story-overlay-top" />
      <div className="story-overlay-bottom" />

      {/* Progress bars */}
      <div className="story-progress-row">
        {stories.map((s, i) => (
          <div key={s.id} className="story-progress-track">
            <div
              className="story-progress-fill"
              style={{
                width: i < current ? '100%'
                     : i === current ? `${progress * 100}%`
                     : '0%',
              }}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="story-header">
        {/* Its own touches: otherwise a tap here also skips to another story */}
        <button className="story-user-row" disabled={!onOpenProfile} onClick={() => onOpenProfile?.(user.id)} onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
          <div className="story-avatar-sm">
          {user.avatar
            ? <img src={user.avatar} alt={user.name} className="story-avatar-img" />
            : user.initials
          }
        </div>
          <div className="story-user-info">
            <div className="story-user-name-row">
              <span className="story-username">{user.name}</span>
              <span className="story-time">· {dream.timeAgo}</span>
            </div>
          </div>
        </button>
        <div className="story-header-actions">
          {me && onBlock && (
            // The story waits while the menu is open: a tap inside it must not turn the page
            <span onClick={() => setPaused(true)} onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
              <SafetyMenu me={me} author={{ uid: dream.userId, name: user.name }} postId={dream.id} onBlock={onBlock} />
            </span>
          )}
          <button className="story-icon-btn" onClick={onClose} aria-label={t('Close')}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Tap zones (under the card and reply bar, which sit above them) */}
      <div className="story-tap-zone story-tap-left"  onClick={handleTap} />
      <div className="story-tap-zone story-tap-right" onClick={handleTap} />

      {/* Card + reply bar stacked, so the bar can never cover the card's buttons */}
      <div className="story-bottom">
      <div className="story-card-area">
        <div className="story-content-card">
          {/* Tags, title and the start of the dream: a tap opens the whole dream */}
          <div
            className={`story-caption ${onOpenDream ? 'is-link' : ''}`}
            role={onOpenDream ? 'button' : undefined}
            tabIndex={onOpenDream ? 0 : undefined}
            aria-label={onOpenDream ? `Open the dream ${dream.title}` : undefined}
            onClick={onOpenDream ? e => { e.stopPropagation(); openDream() } : undefined}
            onKeyDown={onOpenDream ? e => { if (e.key === 'Enter') openDream() } : undefined}
          >
            <div className="story-tags">
              {dream.tags.map(t => (
                <span key={t} className="story-tag">{t}</span>
              ))}
            </div>
            <h2 className="story-title">{dream.title}</h2>
            <p className="story-text">{dream.text}</p>
          </div>

          {onOpenDream && (
            <button className="story-open" onClick={e => { e.stopPropagation(); openDream() }}>
              <span>{t('Read the whole dream')}</span>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          )}

          {/* Stats */}
          {onLike && <div className="story-stats">
            <button
              className={`story-stat-btn ${isLiked ? 'active' : ''}`}
              onClick={e => { e.stopPropagation(); toggleLike() }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill={isLiked ? 'currentColor' : 'none'}>
                <path d="M8 13.5S2 9.5 2 5.5a3 3 0 016 0 3 3 0 016 0c0 4-6 8-6 8z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
              </svg>
              <span>{Math.max(0, dream.likes + Number(isLiked) - Number(likedAtStart(dream)))}</span>
            </button>
            <button className="story-stat-btn" onClick={e => e.stopPropagation()}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M13 8A5 5 0 113 8a5 5 0 0110 0zM8 13v2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                <circle cx="8" cy="8" r="1" fill="currentColor"/>
              </svg>
              <span>{Math.max(dream.comments, replies.length)}</span>
            </button>
          </div>}
        </div>
      </div>

      {problem && <div className="story-toast" role="status">{problem}</div>}

      {/* What I wrote, right above the box it was written in */}
      {onReply && replies.length > 0 && (
        <ul className="story-replies" aria-label={t('Your replies')} aria-live="polite">
          {replies.slice(-2).map(c => (
            <li key={c.id}>
              <span className="story-replies-by">{t('You')} · {timeAgo(c.createdAt)}</span>
              <span className="story-replies-text">{c.text}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Bottom reply bar: a reply is a comment on the dream, so only where one can be sent */}
      {onReply && <div className="story-reply-bar" onClick={e => e.stopPropagation()}>
        <div className="story-reply-input-wrap">
          <VoiceInput typeable value={replyText} onChange={setReplyText} onEnter={handleSendReply} label={t('Reply')} placeholder={t('Reply to {name}', { name: user.name })} maxLength={300}
            onTyping={on => { setInputFocused(on); if (!on) startRef.current = performance.now() }}
            onListening={on => { setInputFocused(on); setPaused(on); if (!on) startRef.current = performance.now() }} />
        </div>
        <button className={`story-reply-action ${isLiked ? 'active' : ''}`} aria-label={isLiked ? t('Unlike') : t('Like')} aria-pressed={Boolean(isLiked)} onClick={e => { e.stopPropagation(); toggleLike() }}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill={isLiked ? 'currentColor' : 'none'}>
            <path d="M9 15S3 11 3 6.5a3.5 3.5 0 017 0 3.5 3.5 0 017 0C17 11 9 15 9 15z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
          </svg>
        </button>
        <button
          className="story-reply-action story-reply-send"
          onClick={e => { e.stopPropagation(); handleSendReply() }}
          disabled={!replyText.trim()}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M16 2L2 7l6 4 4 6 4-15z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>}
      </div>
    </div>
  )
}
