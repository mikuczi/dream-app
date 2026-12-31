// Logo 3, "door reflection": a lit door standing over three slices of water.
// The door never moves. Each water slice is drawn from a few sines, so the same
// numbers give the still logo and every moment of the slow loop.
// Ported from dream-logos/v3-motion/build_motion.py (the "slow" option, 9 s).

const TAU = Math.PI * 2
const CX = 30

/** Tight box around the door and the water, with room for the drift. */
export const DOOR_LOGO_VIEWBOX = { x: 17.5, y: 5, w: 25, h: 70.5 }
/** The water alone */
export const DOOR_LOGO_WATERBOX = { x: 17.5, y: 56, w: 25, h: 19.5 }
export const DOOR_LOGO_DOOR = { x: 20, y: 6, w: 20, h: 46, r: 0.8 }

/** The slow loop: seconds per loop and how far each part moves. */
export const DOOR_LOGO_MOTION = { dur: 7, drift: 0.5, wid: 0.3, thick: 0.06, wave: 0.2 }

interface Slice { x0: number; x1: number; yc: number; th: number; amp: number; k: number; ph: number; taper: number }

const SLICES: Slice[] = ([[22, 4.2], [15, 3.4], [8, 2.6]] as const).map(([w, th], i) => ({
  x0: CX - w / 2, x1: CX + w / 2, yc: 60 + i * 6.2, th, amp: 0.5, k: 1.5, ph: 0.8 + i * 2.4, taper: 0.35,
}))

const n2 = (v: number) => {
  const s = v.toFixed(2).replace(/\.?0+$/, '')
  return s === '-0' ? '0' : s
}

/** Closed smooth outline through the points (Catmull-Rom as cubic Béziers). */
function outline(pts: [number, number][]) {
  const n = pts.length
  let d = `M${n2(pts[0][0])} ${n2(pts[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    const c = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]]
    d += 'C' + c.map(n2).join(' ')
  }
  return d + 'Z'
}

/** One wavy slice, pointed at both ends. The point count comes from the resting width so frames morph cleanly. */
function slicePoints(s: Slice, baseW: number) {
  const { x0, x1, yc, th, ph, taper } = s
  const k = Math.min(s.k, Math.max(0.75, Math.round((baseW / 7) * 2) / 2))
  const amp = s.amp * Math.min(1, 0.35 + baseW / 18)
  const n = Math.max(6, Math.min(11, Math.round(baseW / 1.8)))
  const top: [number, number][] = [], bot: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const x = x0 + (x1 - x0) * u
    const e = Math.max(Math.sin(Math.PI * u), 0) ** taper
    const t = yc - (th / 2) * e + amp * Math.sin(TAU * k * u + ph)
    const b = Math.max(yc + (th / 2) * e + amp * Math.sin(TAU * k * u + ph + 0.9), t + 0.15 * e * th)
    top.push([x, t]); bot.push([x, b])
  }
  return top.concat(bot.slice(1, -1).reverse())
}

/** Slice `row` at loop position t in [0, 1). Each slice is a beat behind the one above. */
function sliceAt(row: number, t: number) {
  const p = SLICES[row], m = DOOR_LOGO_MOTION
  const a = TAU * t, st = row * 2.1
  const drift = m.drift * (1 + 0.25 * row) * Math.sin(a + st)
  const wid = m.wid * Math.sin(a + st + 1.3)
  return outline(slicePoints({
    ...p,
    x0: p.x0 + drift - wid,
    x1: p.x1 + drift + wid,
    th: p.th * (1 + m.thick * Math.sin(a + st + 2.6)),
    amp: p.amp * (1 + m.wave * Math.sin(a + st + 0.7)),
    ph: p.ph - a, // the waves roll one wavelength to the right per loop
  }, p.x1 - p.x0))
}

/** The still logo: the three slices at rest. */
export const DOOR_LOGO_STILL: string[] = SLICES.map(p => outline(slicePoints(p, p.x1 - p.x0)))

/** The three slices at loop position t in [0, 1). t = 0 and t = 1 are the same shape, so the loop has no seam. */
export function doorLogoWater(t: number): string[] {
  return SLICES.map((_, row) => sliceAt(row, t))
}
