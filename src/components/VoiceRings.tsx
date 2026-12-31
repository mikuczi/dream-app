import { useEffect, useRef, type MutableRefObject } from 'react'

interface Props {
  /** 0–1 loudness, updated from outside many times a second */
  level: MutableRefObject<number>
  active: boolean
  /** Where the middle sits, as a share of the height */
  centerY?: number
  rings?: number
  className?: string
}

/** How loud the voice was `age` frames ago, smoothly between samples */
function at(history: Float32Array, head: number, age: number) {
  const n = history.length, i = Math.floor(age), f = age - i
  const a = history[(head - i + n * 2) % n], b = history[(head - i - 1 + n * 2) % n]
  return a + (b - a) * f
}

/**
 * A voice on still water. Thin circles travel out from the middle; each one carries the loudness of
 * the moment it left, so a sentence can be seen moving outward. Silence leaves calm, even circles.
 */
export function VoiceRings({ level, active, centerY = 0.5, rings = 20, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const on = useRef(active)
  on.current = active

  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const history = new Float32Array(400)
    let head = 0, smooth = 0, presence = 0, travel = 0, t = 0, frame = 0, last = performance.now()
    let w = 0, h = 0, dpr = 1

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = w * dpr; canvas.height = h * dpr
    }
    const watch = new ResizeObserver(resize)
    watch.observe(canvas)
    resize()

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 16.67, 3)
      last = now
      t += dt
      const target = on.current ? level.current : 0
      smooth += (target - smooth) * (target > smooth ? 0.35 : 0.1) * dt
      smooth = Math.min(Math.max(smooth, 0), 1)
      presence += ((on.current ? 1 : 0.35) - presence) * 0.05 * dt
      head = (head + 1) % history.length
      history[head] = smooth
      if (!still) travel = (travel + 0.007 * dt) % 1

      // On every frame: Android wipes a canvas and its scale while the app is in the background. Without this only
      // a quarter was cleared afterwards, and old rings piled up into a bright half disc (31 Dec 2026).
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2, cy = h * centerY
      const core = Math.min(w, h) * 0.035
      const gap = (Math.hypot(w / 2, Math.max(cy, h - cy)) * 0.86 - core) / rings
      for (let i = 0; i < rings; i++) {
        const p = i + travel                       // 0 at the middle, `rings` at the edge
        const a = at(history, head, p * 7)
        const edge = Math.min(p / 1.2, 1) * (1 - p / rings) ** 1.3
        const alpha = edge * presence * (0.16 + a * 0.8)
        if (alpha < 0.004) continue
        const radius = core + (p + 0.6) * gap
        const bend = still ? 0 : a * gap * (0.5 + Math.min(p, 5) * 0.16) // softer near the middle
        ctx.beginPath()
        for (let k = 0; k <= 120; k++) {
          const th = (k / 120) * Math.PI * 2
          const wave = Math.sin(th * 3 + t * 0.021 - p * 0.42) * 0.5
            + Math.sin(th * 5 - t * 0.017 + p * 0.31) * 0.32
            + Math.sin(th * 9 + t * 0.034 - p * 0.77) * 0.18
          const r = radius + wave * bend
          ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r)
        }
        ctx.strokeStyle = `rgba(243,236,225,${alpha.toFixed(3)})`
        ctx.lineWidth = 0.8 + a * 1.1
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.arc(cx, cy, core * (0.55 + smooth * 0.75), 0, Math.PI * 2)
      ctx.fillStyle = on.current ? '#f1e3cc' : 'rgba(243,236,225,0.35)'
      ctx.fill()
    }
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [level, centerY, rings])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
