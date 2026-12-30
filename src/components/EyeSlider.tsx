import { useId, useRef, useState } from 'react'
import './EyeSlider.css'
import { haptic } from '../lib/haptics'
import { t as tr } from '../lib/i18n'

// The curve the eye slides along, in a 340 × 170 picture. x grows evenly with t.
const P0 = { x: 46, y: 52 }, P1 = { x: 170, y: 120 }, P2 = { x: 294, y: 52 }
const CURVE = `M${P0.x} ${P0.y} Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`
function pointAt(t: number) {
  const u = 1 - t
  return { x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x, y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y }
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Drag the eye: asleep at one end, wide open at the other. */
export function EyeSlider({ value, onChange, answers, label }: {
  value: number | null
  onChange: (v: number) => void
  /** From fast asleep to wide open */
  answers: string[]
  label: string
}) {
  const last = answers.length - 1
  const pad = useRef<HTMLDivElement>(null)
  const clip = useId()
  const [drag, setDrag] = useState<number | null>(null) // 0–1 while a finger holds the eye
  const stop = useRef(value)
  const t = drag ?? (value === null ? 0.5 : value / last)
  const at = pointAt(t)

  function move(clientX: number) {
    const r = pad.current!.getBoundingClientRect()
    const x = ((clientX - r.left) / r.width) * 340
    const to = Math.min(1, Math.max(0, (x - P0.x) / (P2.x - P0.x)))
    setDrag(to)
    set(Math.round(to * last))
  }
  function set(v: number) {
    if (v < 0 || v > last || v === stop.current) return
    stop.current = v
    haptic('selection')
    onChange(v)
  }

  // Closed, both lids lie on the same line, bent down like in sleep. Open, they part.
  const upper = 15 - 37 * t ** 0.55, lower = mix(15, 22, t)
  const eye = `M-23 0 Q0 ${upper} 23 0 Q0 ${lower} -23 0 Z`

  return (
    <div
      ref={pad}
      className={`eye-slider ${drag !== null ? 'is-dragging' : ''}`}
      role="slider" tabIndex={0} aria-label={label}
      aria-valuemin={0} aria-valuemax={last} aria-valuenow={value ?? Math.round(last / 2)}
      aria-valuetext={value === null ? tr('Not answered yet') : answers[value]}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }}
      onPointerMove={e => { if (drag !== null) move(e.clientX) }}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={e => {
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0
        if (step) { e.preventDefault(); set((value ?? Math.round(last / 2)) + step) }
      }}
    >
      <svg viewBox="0 0 340 170" aria-hidden="true">
        <path className="eye-band" d={CURVE} />
        <path className="eye-line" d={CURVE} />
        {answers.map((a, i) => { const p = pointAt(i / last); return <circle key={a} className="eye-dot" cx={p.x} cy={p.y} r="4.5" /> })}
        <g className="eye-knob" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
          <circle className="eye-disc" r="43" />
          <g className="eye-blink">
            <clipPath id={clip}><path d={eye} /></clipPath>
            <circle className="eye-pupil" clipPath={`url(#${clip})`} cx={(t - 0.5) * 12} cy="1" r="8.5" />
            <path className="eye-lids" d={eye} />
          </g>
        </g>
        <text className="eye-end" x="6" y="150">{answers[0]}</text>
        <text className="eye-end" x="334" y="150" textAnchor="end">{answers[last]}</text>
      </svg>
    </div>
  )
}
