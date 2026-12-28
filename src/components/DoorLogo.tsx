import { useEffect, useRef, useState } from 'react'
import { DOOR_LOGO_DOOR as D, DOOR_LOGO_MOTION, DOOR_LOGO_STILL, DOOR_LOGO_VIEWBOX as V, doorLogoWater } from './doorLogoShape'
import './DoorLogo.css'

const REDUCE = '(prefers-reduced-motion: reduce)'
const FRAME_MS = 1000 / 30 // the water moves slowly, 30 frames a second is plenty

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && window.matchMedia(REDUCE).matches)
  useEffect(() => {
    const mq = window.matchMedia(REDUCE)
    const on = () => setReduce(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduce
}

/**
 * The brand logo: a lit door over three slices of water (logo 3, "door reflection").
 * `animated` lets the water drift in a 7 s loop; the door itself never moves.
 * With "reduce motion" on, or `animated={false}`, it is the still logo.
 * `size` is the height in px. Colour comes from `currentColor` (lamp on night).
 */
export function DoorLogo({ size = 64, animated = true, label, className }: {
  size?: number
  animated?: boolean
  /** Read out by screen readers. Leave out when the name is written next to it. */
  label?: string
  className?: string
}) {
  const moving = animated && !useReducedMotion()
  const water = useRef<(SVGPathElement | null)[]>([])
  const svg = useRef<SVGSVGElement>(null)

  // Redraw the three slices straight on the paths (no React render per frame).
  // requestAnimationFrame stops by itself while the tab is hidden.
  useEffect(() => {
    const paths = water.current
    if (!moving) {
      paths.forEach((p, i) => p?.setAttribute('d', DOOR_LOGO_STILL[i]))
      return
    }
    const loop = DOOR_LOGO_MOTION.dur * 1000
    let raf = 0, last = -Infinity, seen = false
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      if (now - last < FRAME_MS) return
      last = now
      doorLogoWater((now % loop) / loop).forEach((d, i) => paths[i]?.setAttribute('d', d))
    }
    // A journal can hold a door for every dream, so only the ones on screen move
    const watch = new IntersectionObserver(entries => {
      const now = entries[entries.length - 1].isIntersecting
      if (now === seen) return
      seen = now
      cancelAnimationFrame(raf)
      if (seen) raf = requestAnimationFrame(draw)
    })
    if (svg.current) watch.observe(svg.current)
    return () => { watch.disconnect(); cancelAnimationFrame(raf) }
  }, [moving])

  return (
    <svg
      ref={svg}
      className={`door-logo${className ? ` ${className}` : ''}`}
      width={(size * V.w) / V.h}
      height={size}
      viewBox={`${V.x} ${V.y} ${V.w} ${V.h}`}
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect x={D.x} y={D.y} width={D.w} height={D.h} rx={D.r} />
      {DOOR_LOGO_STILL.map((d, i) => <path key={i} ref={el => { water.current[i] = el }} d={d} />)}
    </svg>
  )
}
