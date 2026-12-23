import type { DreamMood } from '../types/dream'

const PATHS: Record<DreamMood, JSX.Element> = {
  peaceful: <path d="M2.5 12c3.2-4 6.3-4 9.5 0s6.3 4 9.5 0" />,
  joyful:   <><circle cx="12" cy="12" r="3.6" /><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" /></>,
  anxious:  <path d="M2.5 13.5 6 8l4 9 4-10 4 8 3.5-5" />,
  scary:    <path d="M12 3.5 21 19.5H3L12 3.5Z" />,
  strange:  <path d="M12 12.2c0-1 1.6-1 1.6.6 0 2.2-3.9 2.2-3.9-.9 0-3.7 6.4-3.7 6.4 1.2 0 5.4-9.2 5.4-9.2-1.4C6.9 4.6 17.5 4.2 19 11" />,
}

/** One line drawing per feeling, the same everywhere in the app. A plain line when no feeling was named. */
export function MoodMark({ mood, size = 18 }: { mood?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[mood as DreamMood] ?? <path d="M6 12h12" />}
    </svg>
  )
}

/** Who can see a dream: a lock, two people, a globe */
export function VisibilityMark({ who, size = 18 }: { who: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {who === 'public' ? <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" /></>
        : who === 'circle' ? <><circle cx="9" cy="9" r="3.2" /><path d="M3 19c.6-3 3-4.6 6-4.6s5.4 1.6 6 4.6M15.5 6.2a3.2 3.2 0 0 1 0 5.6M17.5 14.9c1.9.6 3.1 2 3.5 4.1" /></>
        : <><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>}
    </svg>
  )
}
