// The dream map in three dimensions. Nothing is drawn here.
//
//   depth    time: the newest dream stands in front, older ones further back
//   strands  each theme that gathers dreams has its own side of the space
//   threads  one line per shared mark, through every dream it is in, from the newest to the oldest
//   rings    where a month (or a week, when the map is young) begins
import type { DreamMap, Mark } from './dreamMap.ts'

export interface Card { x: number; y: number; z: number; w: number; h: number; turn: number; tilt: number; loose: boolean }
export interface Thread {
  mark: Mark
  /** Newest first */
  dreams: number[]
  /** Which of the dream colours it has */
  tone: number
  /** One of the strands: always lit. The others light up with a chosen dream. */
  strand: boolean
}
export interface Ring { z: number; date: string; kind: 'month' | 'week' }
export interface Space { cards: Card[]; threads: Thread[]; rings: Ring[]; back: number; gap: number }

export const CARD_W = 128, CARD_H = 160
/** Half the width and height of the ring of strands */
export const REACH_X = 104, REACH_Y = 122
/** Most strands with a side of their own. More than this can't be told apart. */
export const STRANDS = 6
const MOST_THREADS = 28

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967296
}

export function buildSpace(map: DreamMap): Space {
  const n = map.nodes.length
  // A long journal stands closer together, so its beginning isn't out of reach
  const gap = n > 24 ? Math.max(72, (150 * 24) / n) : 150
  const groups = map.groups.filter(g => g.members.length > 1)
  const sides = Math.min(Math.max(groups.length, 1), STRANDS)
  const seen = groups.map(() => 0)

  const cards = map.nodes.map((node, i): Card => {
    const g = groups.findIndex(x => x.members.includes(i))
    const loose = g < 0 && !map.scattered
    const j = hash(node.id)
    let angle: number, far: number
    if (n === 1) { angle = 0; far = 0 }
    else if (g < 0) { angle = i * 2.4 + j; far = map.scattered ? 0.55 + 0.45 * j : 1.42 + 0.3 * j }
    else if (sides === 1) { angle = 2.5 + seen[g]++ * 2.0; far = 0.8 + 0.25 * j }
    else {
      const slot = (Math.PI * 2) / sides
      const turn = seen[g]++
      angle = 2.55 + (g % sides) * slot + ((turn % 2 ? 1 : -1) * 0.2 + (j - 0.5) * 0.24) * Math.min(slot, 1.7)
      far = 0.86 + 0.3 * hash(node.id + 'r')
    }
    const x = Math.cos(angle) * REACH_X * far, y = Math.sin(angle) * REACH_Y * far
    const s = loose && n > 1 ? 0.6 : 0.84 + 0.26 * node.size
    return { x, y, z: -i * gap, w: CARD_W * s, h: CARD_H * s, turn: (-x / REACH_X) * 0.3, tilt: (y / REACH_Y) * 0.1, loose }
  })

  // Every mark two dreams share gets a thread. The strands first, then what comes back most.
  const byKey = new Map<string, { mark: Mark; dreams: number[] }>()
  map.nodes.forEach((node, i) => node.marks.forEach(m => {
    const t = byKey.get(m.key)
    if (t) t.dreams.push(i); else byKey.set(m.key, { mark: m, dreams: [i] })
  }))
  const strand = (key: string) => groups.findIndex(g => g.mark.key === key)
  const threads = [...byKey.values()].filter(t => t.dreams.length > 1)
    .sort((a, b) => {
      const sa = strand(a.mark.key), sb = strand(b.mark.key)
      return (sa < 0 ? 99 : sa) - (sb < 0 ? 99 : sb) || b.dreams.length - a.dreams.length || a.mark.key.localeCompare(b.mark.key)
    })
    .slice(0, MOST_THREADS)
    .map((t): Thread => {
      const g = strand(t.mark.key)
      return { ...t, tone: g >= 0 ? groups[g].tone : 4, strand: g >= 0 && g < STRANDS }
    })

  return { cards, threads, rings: ringsOf(map, gap), back: -Math.max(n - 1, 0) * gap, gap }
}

/** A ring between two dreams when a new month begins there, or a new week when everything is from the last six weeks */
export function ringsOf(map: DreamMap, gap: number): Ring[] {
  const days = map.nodes.map(d => new Date(d.dream.createdAt))
  if (days.length < 2) return []
  const kind = days[0].getTime() - days[days.length - 1].getTime() <= 45 * 86400_000 ? 'week' : 'month'
  const part = (d: Date) => {
    if (kind === 'month') return `${d.getFullYear()}-${d.getMonth()}`
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
    return monday.toDateString()
  }
  const rings: Ring[] = []
  for (let i = 1; i < days.length; i++) {
    if (part(days[i]) !== part(days[i - 1])) rings.push({ z: -(i - 0.5) * gap, date: map.nodes[i].dream.createdAt, kind })
  }
  return rings
}

// ── The camera ──────────────────────────────────────────────

/** Looks at the point (x, y, z) from `away`, turned round it. One unit is one pixel at distance LENS. */
export interface Eye { x: number; y: number; z: number; away: number; yaw: number; pitch: number }
export const LENS = 900
export const NEAR = 60, FAR = 7000

export type M4 = Float32Array

/** World to eye, column by column. The eye looks down its own -z. */
export function viewOf(e: Eye): M4 {
  const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw), cp = Math.cos(e.pitch), sp = Math.sin(e.pitch)
  const r = [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy] // columns of Rx(pitch) * Ry(yaw)
  const t = (row: number) => -(r[row] * e.x + r[3 + row] * e.y + r[6 + row] * e.z)
  return new Float32Array([r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, t(0), t(1), t(2) - e.away, 1])
}

/** Eye to screen. `mid` is how far below the middle of the screen the picture is centred, in px. */
export function lensOf(w: number, h: number, mid: number, zoom = 1): M4 {
  const f = LENS * zoom
  return new Float32Array([(2 * f) / w, 0, 0, 0, 0, (2 * f) / h, 0, 0, 0, (2 * mid) / h, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0])
}

export function times(a: M4, b: M4): M4 {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}

/** A card's own place: turned a little, standing at (x, y, z) */
export function placeOf(x: number, y: number, z: number, turn: number, tilt: number, scale: number): M4 {
  const cy = Math.cos(turn) , sy = Math.sin(turn), cx = Math.cos(tilt), sx = Math.sin(tilt), s = scale
  return new Float32Array([cy * s, 0, -sy * s, 0, sy * sx * s, cx * s, cy * sx * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, x, y, z, 1])
}

/** Where a point is on the screen in px, and how far from the eye */
export function onScreen(m: M4, w: number, h: number, x: number, y: number, z: number): { x: number; y: number; far: number } {
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]
  return { x: (cx / cw / 2 + 0.5) * w, y: (0.5 - cy / cw / 2) * h, far: cw }
}

/** Where a card hangs from its thread: the middle of its upper edge */
export const hook = (c: Card) => ({ x: c.x, y: c.y + c.h / 2 + 5, z: c.z })

/** Points along a thread, smooth through every dream it is in */
export function lineThrough(points: { x: number; y: number; z: number }[], steps = 22): number[][] {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]
  const out: number[][] = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2)
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t
      const mix = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t2 + (3 * q - p - 3 * r + s) * t3)
      out.push([mix(a.x, b.x, c.x, d.x), mix(a.y, b.y, c.y, d.y), mix(a.z, b.z, c.z, d.z)])
    }
  }
  return out
}
