import { useMemo, useRef, useState } from 'react'
import './SunDial.css'
import { DOOR_LOGO_STILL } from './doorLogoShape'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'

const FROM = 5 * 60, TO = 11 * 60, STEP = 15 // minutes
const LEFT = 34, RIGHT = 306, HORIZON = 158, R = 30

const share = (minutes: number) => (minutes - FROM) / (TO - FROM)
/** Where the sun stands: half in the water at five, high at eleven */
const place = (p: number) => ({ x: LEFT + (RIGHT - LEFT) * p, y: HORIZON - 4 - 116 * Math.sin((p * Math.PI) / 2) })
const PATH = Array.from({ length: 41 }, (_, i) => { const { x, y } = place(i / 40); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` }).join('')

const toMinutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** Drag the sun to the time you wake up. When it is down (off), nobody gets woken. */
export function SunDial({ time, off, onChange }: { time: string; off: boolean; onChange: (time: string) => void }) {
  const pad = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const minutes = Math.min(TO, Math.max(FROM, toMinutes(time)))
  const latest = useRef(minutes)
  latest.current = minutes
  const sun = place(drag ?? share(minutes))
  const y = off && drag === null ? HORIZON + R + 6 : sun.y
  const hours = useMemo(() => Array.from({ length: (TO - FROM) / 60 + 1 }, (_, i) => FROM / 60 + i), [])

  function set(to: number) {
    const next = Math.min(TO, Math.max(FROM, to))
    if (next === latest.current && !off) return
    latest.current = next
    haptic('selection')
    onChange(toTime(next))
  }
  function move(clientX: number) {
    const r = pad.current!.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (((clientX - r.left) / r.width) * 340 - LEFT) / (RIGHT - LEFT)))
    setDrag(p)
    set(Math.round((FROM + p * (TO - FROM)) / STEP) * STEP)
  }

  return (
    <div
      ref={pad}
      className={`sun-dial ${drag !== null ? 'is-dragging' : ''} ${off ? 'is-off' : ''}`}
      role="slider" tabIndex={0} aria-label={t('The time you wake up')}
      aria-valuemin={FROM} aria-valuemax={TO} aria-valuenow={minutes} aria-valuetext={off ? t('No reminders') : toTime(minutes).replace(/^0/, '')}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }}
      onPointerMove={e => { if (drag !== null) move(e.clientX) }}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={e => {
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -STEP : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? STEP : 0
        if (step) { e.preventDefault(); set(minutes + step) }
      }}
    >
      <svg viewBox="0 0 340 220" aria-hidden="true">
        <clipPath id="sun-sky"><rect x="-20" y="-40" width="380" height={HORIZON + 40} /></clipPath>
        <path className="sun-path" d={PATH} />
        <g clipPath="url(#sun-sky)">
          <circle className="sun-disc" r={R} style={{ transform: `translate(${sun.x}px, ${y}px)` }} />
        </g>
        <line className="sun-horizon" x1="0" x2="340" y1={HORIZON} y2={HORIZON} />
        {/* Its light on the water: the three slices of the logo */}
        <g className="sun-water" style={{ transform: `translateX(${sun.x}px)` }}>
          <g transform={`translate(-54 ${HORIZON - 96}) scale(1.8)`}>{DOOR_LOGO_STILL.map(d => <path key={d} d={d} />)}</g>
        </g>
        {hours.map(h => <text key={h} className="sun-hour" x={place(share(h * 60)).x} y="216" textAnchor="middle">{h}</text>)}
      </svg>
    </div>
  )
}
