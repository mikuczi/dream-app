import { canSignIn } from '../lib/canSignIn'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import './MeScreen.css'
import type { Dream, User } from '../types/dream'
import { getZodiacElement, ZODIAC_DREAM_DESCRIPTIONS } from '../utils/astro'
import { BADGES, getEarnedBadgeIds, type BadgeFlags } from '../data/badges'
import { Journal } from './JournalScreen'
import { SavedList } from './BookmarksScreen'
import type { SavedPost } from '../lib/savedPosts'
import { WrappedPoster } from '../components/WrappedPoster'
import { buildWrapped, closedPoster, closePoster, posterIsUp } from '../lib/wrapped'
import { DoorMark } from '../components/DoorMark'
import { WakeNudge, shouldAskWakeTime } from '../components/WakeNudge'
import { t } from '../lib/i18n'

interface MeScreenProps {
  user: User | null
  /** Signed in with a real account (following needs one) */
  hasAccount: boolean
  dreams: Dream[]
  readingIds?: Set<string>
  /** Dreams whose picture is being made, and those where it didn't come through */
  imagingIds?: Set<string>
  imageErrors?: Record<string, string>
  followingCount: number
  followerCount: number
  onPeople: (tab: 'following' | 'followers') => void
  /** Opens Dreams wrapped */
  onWrapped: () => void
  /** The look they chose for their dream pictures */
  pictureStyle?: string
  onOpenDream: (dream: Dream) => void
  onRecord: () => void
  onSearch: () => void
  onWhatsApp?: () => void
  onSignIn: () => void
  onSettings: () => void
  /** Share a link that brings friends in */
  onInvite: () => void
  /** Bookmarked dreams saved from the wall (my own bookmarked dreams come from dreams) */
  saved?: SavedPost[]
  onOpenSaved?: (p: SavedPost) => void
  onUnsave?: (p: SavedPost) => void
  onAddSeveral: () => void
  /** A recording on this device that still has no words */
  waitingRecording?: { at: string; seconds: number } | null
  onWaitingRecording?: () => void
  /** Left out while there is nothing to buy */
  onPaywall?: () => void
  badgeFlags?: BadgeFlags
  onAvatarUpload: (dataUrl: string) => void
  /** Morning question frequency, to ask the wake-up time once the first dream is in */
  reminderFrequency?: string
  onWakeTime?: (time: string) => void
}

function exportDreams(dreams: Dream[], userName?: string) {
  const data = {
    exportedAt: new Date().toISOString(),
    user: userName ?? 'Dreamer',
    totalDreams: dreams.length,
    dreams: dreams.map(d => ({
      date: d.createdAt,
      title: d.title,
      transcript: d.transcript,
      mood: d.mood,
      tags: d.tags,
      lucid: d.lucid,
      recurring: d.recurring,
      clarity: d.clarity,
      visibility: d.visibility,
      notes: d.notes ?? '',
    })),
  }
  const name = `my-dreams-${new Date().toISOString().slice(0, 10)}.json`
  const text = JSON.stringify(data, null, 2)
  // The iPhone app can't download a file, so it opens the share sheet: Save to Files, Mail, AirDrop
  if (Capacitor.isNativePlatform()) {
    navigator.share({ files: [new File([text], name, { type: 'application/json' })] })
      .catch(err => { if ((err as Error).name !== 'AbortError') console.error('[export] could not share the file:', err) })
    return
  }
  const blob = new Blob([text], { type: 'application/json' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function initials(name: string) {
  const p = name.trim().split(/\s+/)
  return (p.length > 1 ? p[0][0] + p[1][0] : name.slice(0, 2)).toUpperCase()
}

function Row({ label, detail, onClick }: { label: string; detail?: string; onClick: () => void }) {
  return (
    <button className="me-row" onClick={onClick}>
      <span>{label}{detail && <small>{detail}</small>}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
    </button>
  )
}

export function MeScreen({ user, hasAccount, dreams, readingIds, imagingIds, imageErrors, followingCount, followerCount, onPeople, onWrapped, pictureStyle, onOpenDream, onRecord, onSearch, onWhatsApp, onSignIn, onSettings, onInvite, onAddSeveral, waitingRecording, onWaitingRecording, onPaywall, badgeFlags, onAvatarUpload, saved = [], onOpenSaved, onUnsave, reminderFrequency = 'off', onWakeTime }: MeScreenProps) {
  // Stays up after "Ask me at" (to say it worked) until Done, even though it no longer qualifies
  const wakeEligible = shouldAskWakeTime(dreams.length, reminderFrequency)
  const [wakePinned, setWakePinned] = useState(false)
  const [wakeClosed, setWakeClosed] = useState(false)
  useEffect(() => { if (wakeEligible) setWakePinned(true) }, [wakeEligible])
  const [tab, setTab] = useState<'journal' | 'saved' | 'profile'>('journal')
  const journal = useRef<HTMLElement>(null)
  // The year's poster is over the journal until it is closed; then it is in the profile
  const wrapped = useMemo(() => buildWrapped(dreams), [dreams])
  const [closed, setClosed] = useState(closedPoster)
  const [justClosed, setJustClosed] = useState(false)
  const posterUp = posterIsUp(wrapped, closed)

  const earned = useMemo(
    () => getEarnedBadgeIds(dreams, badgeFlags ?? { viewedConstellation: false, createdCircle: false }),
    [dreams, badgeFlags]
  )
  const symbols = useMemo(() => {
    const counts: Record<string, number> = {}
    dreams.forEach(d => d.tags.forEach(tag => { counts[tag] = (counts[tag] ?? 0) + 1 }))
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10)
  }, [dreams])

  if (!user) return null

  // The star sign is only shown once there is a birthday to read it from
  const sign = user.dob ? user.zodiacSign.charAt(0).toUpperCase() + user.zodiacSign.slice(1) : null

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => { if (typeof reader.result === 'string') onAvatarUpload(reader.result) }
    reader.readAsDataURL(file)
  }

  return (
    <div className="me-screen">
      <button className="me-settings-btn glass glass-circle" onClick={onSettings} aria-label={t('Settings')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></svg>
      </button>

      <div className="me-scroll">
        <header className="me-head">
          <label className="me-avatar">
            {user.photoURL ? <img src={user.photoURL} alt="" /> : initials(user.name)}
            <input type="file" accept="image/*" onChange={handleAvatarChange} aria-label={t('Change your photo')} />
          </label>
          <h1>{user.name}</h1>
          {hasAccount && user.username && <p>@{user.username}</p>}
        </header>

        <div className="me-counts">
          <button onClick={() => { setTab('journal'); journal.current?.scrollIntoView({ behavior: 'smooth' }) }}><b>{dreams.length}</b>{dreams.length === 1 ? t('Dream') : t('Dreams')}</button>
          <button onClick={() => onPeople('following')}><b>{followingCount}</b>{t('Following')}</button>
          <button onClick={() => onPeople('followers')}><b>{followerCount}</b>{followerCount === 1 ? t('Follower') : t('Followers')}</button>
        </div>

        {posterUp && <WrappedPoster w={wrapped} pictureStyle={pictureStyle} onOpen={onWrapped}
          onClose={() => { closePoster(wrapped.year!); setClosed(String(wrapped.year)); setJustClosed(true) }} />}
        {justClosed && tab !== 'profile' && <p className="wp-moved" role="status">{t('It’s in your profile now.')}</p>}

        {onWakeTime && !wakeClosed && (wakeEligible || wakePinned) && (
          <WakeNudge onSave={onWakeTime} onClose={() => setWakeClosed(true)} />
        )}

        <div className="me-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'journal'} onClick={() => setTab('journal')}>{t('Journal')}</button>
          <button role="tab" aria-selected={tab === 'saved'} onClick={() => setTab('saved')}>{t('Saved')}</button>
          <button role="tab" aria-selected={tab === 'profile'} onClick={() => setTab('profile')}>{t('Profile')}</button>
        </div>

        {tab === 'journal' && (
          <section ref={journal}>
            <Journal dreams={dreams} readingIds={readingIds} imagingIds={imagingIds} imageErrors={imageErrors} onOpenDream={onOpenDream} onRecord={onRecord} onSearch={onSearch} onAddSeveral={onAddSeveral} waiting={waitingRecording} onWaiting={onWaitingRecording} />
          </section>
        )}

        {tab === 'saved' && (
          <div className="me-saved">
            <SavedList dreams={dreams} saved={saved} onOpenDream={onOpenDream} onOpenSaved={onOpenSaved} onUnsave={onUnsave} />
          </div>
        )}

        {tab === 'profile' && (
          <div className="me-profile">
            {dreams.length > 0 && !posterUp && <WrappedPoster w={wrapped} pictureStyle={pictureStyle} onOpen={onWrapped} />}

            {!hasAccount && (
              <section className="me-signin">
                <h2>{t('Keep your dreams safe')}</h2>
                <p>{canSignIn ? t('They are only on this phone. Sign in to back them up and to follow people you know.') : t('They are only on this phone for now. Signing in, to back them up and follow people, is coming soon.')}</p>
                {canSignIn && <button className="btn-primary" onClick={onSignIn}>{t('Sign in')}</button>}
              </section>
            )}

            {sign && (
              <section>
                <h2>{t(sign)}, {t(getZodiacElement(user.zodiacSign)).toLowerCase()}</h2>
                <p>{ZODIAC_DREAM_DESCRIPTIONS[user.zodiacSign]}</p>
              </section>
            )}

            {symbols.length > 0 && (
              <section>
                <h2>{t('What comes back')}</h2>
                <div className="me-symbols">
                  {symbols.map(([tag, count]) => <span key={tag}>{tag}{count > 1 && <b>{count}</b>}</span>)}
                </div>
              </section>
            )}

            <section>
              <h2>{t('Doors you have opened')}</h2>
              <p>{t('{n} of {total}', { n: earned.size, total: BADGES.length })}</p>
              <ul className="me-badges">
                {BADGES.map(b => (
                  <li key={b.id} className={earned.has(b.id) ? 'is-lit' : ''}>
                    <DoorMark size={52} lit={earned.has(b.id)} />
                    <span>{t(b.name)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="me-rows">
              {onWhatsApp && <Row label="WhatsApp" detail={t('Send your dreams as voice notes')} onClick={onWhatsApp} />}
              <Row label={t('Invite a friend')} detail={t('10 more readings and pictures for you both')} onClick={onInvite} />
              {onPaywall && <Row label="Premium" detail={t('A reading for every dream, all your patterns')} onClick={onPaywall} />}
              {dreams.length > 0 && <Row label={t('Export my dreams')} onClick={() => exportDreams(dreams, user.name)} />}
              <Row label={t('Settings')} onClick={onSettings} />
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
