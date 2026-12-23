import { useEffect, useRef, useState } from 'react'
import { haptic } from '../lib/haptics'

export type ActiveView =
  | 'patterns' | 'gallery' | 'symbols' | 'characters' | 'places' | 'collections'
  | 'dashboard' | 'digest' | 'drafts' | 'bookmarks' | 'insights' | 'ask' | 'library'
  | 'social' | 'me' | 'circle' | 'constellation'

export type RootTab = 'patterns' | 'social' | 'me'

const TABS: { id: RootTab; label: string; icon: JSX.Element }[] = [
  {
    id: 'social', label: 'Home',
    icon: (
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10.8 12 4l8 6.8V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.2Z" />
        <path d="M9.5 20.5V15a2.5 2.5 0 0 1 5 0v5.5" />
      </svg>
    ),
  },
  {
    id: 'patterns', label: 'Patterns',
    icon: (
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M10 3c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" />
        <path d="M17.5 13.5c.3 1.9 1.2 2.8 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.2 2.7-1.1 3-3Z" />
      </svg>
    ),
  },
  {
    id: 'me', label: 'You',
    icon: (
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="10" r="3.1" />
        <path d="M6.3 18.6c1.3-2.2 3.3-3.4 5.7-3.4s4.4 1.2 5.7 3.4" />
      </svg>
    ),
  },
]

/** Which tab a screen belongs to */
export function tabOf(view: ActiveView): RootTab {
  if (view === 'social' || view === 'circle') return 'social'
  if (view === 'me') return 'me'
  return 'patterns'
}

interface BottomBarProps {
  active: ActiveView
  onSelect: (tab: RootTab) => void
  onRecord: () => void
  /** Small dot on Home when something new is waiting */
  homeBadge?: boolean
}

/** Floating liquid-glass tab bar with a separate round record button (iOS 26 style). */
export function BottomBar({ active, onSelect, onRecord, homeBadge }: BottomBarProps) {
  const current = tabOf(active)
  const index = TABS.findIndex(t => t.id === current)
  const [moving, setMoving] = useState(false)
  const last = useRef(index)

  useEffect(() => {
    if (last.current === index) return
    last.current = index
    setMoving(true)
    const t = setTimeout(() => setMoving(false), 520)
    return () => clearTimeout(t)
  }, [index])

  return (
    <>
      <div className="fnav-scrim" aria-hidden="true" />
      <nav className="fnav" aria-label="Main">
        <div className="fnav-pill glass" role="tablist">
          <span className={`fnav-lens ${moving ? 'is-moving' : ''}`} style={{ '--i': index } as React.CSSProperties} aria-hidden="true" />
          {TABS.map(t => (
            <button
              key={t.id}
              role="tab"
              aria-selected={t.id === current}
              className={`fnav-tab ${t.id === current ? 'active' : ''}`}
              onClick={() => { if (t.id !== current) haptic('selection'); onSelect(t.id) }}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.id === 'social' && homeBadge && <span className="fnav-badge" />}
            </button>
          ))}
        </div>
        <button className="fnav-record" onClick={() => { haptic('medium'); onRecord() }} aria-label="Record a dream">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
          </svg>
        </button>
      </nav>
    </>
  )
}
