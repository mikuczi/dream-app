import type { CSSProperties } from 'react'
import './DoorMark.css'

const FLOOR = ['M5 27h10v2H5z', 'M6 31h8v1.6H6z', 'M7.2 34.6h5.6v1.2H7.2z', 'M8.4 38h3.2v1H8.4z']

/** The brand mark: a lit door and its light on the floor. Not lit = the door is only ajar. Opening = it opens and closes while something is being made. Open = how far it stands open, 0 to 1. */
export function DoorMark({ size = 28, lit = true, opening = false, open }: { size?: number; lit?: boolean; opening?: boolean; open?: number }) {
  if (opening || open !== undefined) return (
    <svg className={opening ? 'door-opening' : 'door-set'} style={{ '--open': open } as CSSProperties} width={size / 2} height={size} viewBox="0 0 20 40" fill="currentColor" aria-hidden="true">
      <path d="M5 0h10v25H5z" opacity=".16" />
      <path className="door-light" d="M5 0h10v25H5z" />
      {FLOOR.map((d, i) => <path key={d} className="door-floor" d={d} style={{ '--i': i } as CSSProperties} />)}
    </svg>
  )
  return (
    <svg width={size / 2} height={size} viewBox="0 0 20 40" fill="currentColor" aria-hidden="true">
      {lit
        ? <><path d="M5 0h10v25H5z" /><path d="M5 27h10v2H5zM6 31h8v1.6H6zM7.2 34.6h5.6v1.2H7.2zM8.4 38h3.2v1H8.4z" opacity=".7" /></>
        : <><path d="M5 0h10v25H5z" opacity=".16" /><path d="M13.6 0H15v25h-1.4z" /><path d="M13.8 27h1.4v2h-1.4zM14.2 31h1.2v1.6h-1.2zM14.6 34.6h1v1.2h-1z" opacity=".5" /></>}
    </svg>
  )
}
