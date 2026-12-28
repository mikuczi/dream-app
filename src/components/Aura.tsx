import type { CSSProperties } from 'react'

/** The light of an hour: three colours that drift. From deep night to the morning. */
export type AuraTone = 'night' | 'water' | 'dusk' | 'dawn' | 'morning'

const TONES: Record<AuraTone, [string, string, string]> = {
  night:   ['--light-indigo', '--light-sea', '--light-plum'],
  water:   ['--light-sea', '--light-blue', '--light-indigo'],
  dusk:    ['--light-pink', '--light-blue', '--light-plum'],
  dawn:    ['--light-gold', '--light-blue', '--light-rust'],
  morning: ['--light-day', '--light-gold', '--light-pink'],
}

interface AuraProps {
  tone?: AuraTone
  /** blobs: three soft lights drifting. portal: a glowing frame with a dark heart. */
  variant?: 'blobs' | 'portal'
  /** 0–1, how strong the colour is */
  strength?: number
}

/** Grainy light that drifts slowly behind the welcome screens. The colours change softly with the tone. */
export function Aura({ tone = 'night', variant = 'blobs', strength = 0.62 }: AuraProps) {
  const [a1, a2, a3] = TONES[tone].map(c => `var(${c})`)
  return (
    <div className="aura" style={{ '--a1': a1, '--a2': a2, '--a3': a3, '--aura-strength': strength } as CSSProperties} aria-hidden="true">
      {variant === 'portal'
        ? <div className="aura-portal" />
        : <><div className="aura-blob aura-blob-1" /><div className="aura-blob aura-blob-2" /><div className="aura-blob aura-blob-3" /></>}
    </div>
  )
}
