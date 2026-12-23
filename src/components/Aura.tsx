import type { CSSProperties } from 'react'

/** Colour moods for the floating grainy gradients. Each is three colours that drift. */
export type AuraTone = 'night' | 'ember' | 'rose' | 'violet' | 'teal' | 'lime' | 'dawn' | 'pink'

export const AURA_TONES: Record<AuraTone, [string, string, string]> = {
  night:  ['#2b2160', '#0e3a3a', '#3a1630'],
  ember:  ['#c98a78', '#e8c9b6', '#7a2e22'],
  rose:   ['#e3a08e', '#f3d9cc', '#8e3b2c'],
  violet: ['#6b4dff', '#2fa58f', '#43205e'],
  teal:   ['#2fbf9f', '#1d4c7a', '#3a7a3a'],
  lime:   ['#c8d64e', '#3f8f7a', '#58612a'],
  dawn:   ['#f0a35e', '#6b4dff', '#8e3b2c'],
  pink:   ['#f07ab8', '#7b5cff', '#5a1f45'],
}

interface AuraProps {
  tone?: AuraTone
  /** blobs: three soft lights drifting. portal: a glowing frame with a dark heart. */
  variant?: 'blobs' | 'portal'
  /** 0–1, how strong the colour is */
  strength?: number
  className?: string
}

/** Animated grainy gradient background. Sits behind content (z-index 0). */
export function Aura({ tone = 'night', variant = 'blobs', strength, className = '' }: AuraProps) {
  const [a1, a2, a3] = AURA_TONES[tone]
  const style = {
    '--a1': a1, '--a2': a2, '--a3': a3,
    ...(strength !== undefined ? { '--aura-strength': strength } : {}),
  } as CSSProperties
  return (
    <div className={`aura ${className}`} style={style} aria-hidden="true">
      {variant === 'portal' ? (
        <div className="aura-portal" />
      ) : (
        <>
          <div className="aura-blob aura-blob-1" />
          <div className="aura-blob aura-blob-2" />
          <div className="aura-blob aura-blob-3" />
        </>
      )}
    </div>
  )
}
