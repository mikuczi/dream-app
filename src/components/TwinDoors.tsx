import type { CSSProperties } from 'react'
import './TwinDoors.css'
import { THEMES } from '../data/themes'

/** Two doors onto the same dream. The second one stays dark until somebody is found. */
export function TwinDoors({ shows, state, height }: { shows?: string; state: 'alone' | 'looking' | 'met'; height: number }) {
  const picture = THEMES.find(t => t.id === shows)?.picture ?? 'forest'
  return (
    <div className={`twin-doors is-${state}`} style={{ '--h': `${height}px`, '--pic': `url(/photos/night/${picture}.jpg)` } as CSSProperties} aria-hidden="true">
      <i /><i />
    </div>
  )
}
