// The dream map, worked out on the phone: which dreams share something, what that something is called,
// which dreams belong together and where each one stands. Nothing is drawn here and nothing is sent anywhere.
//
//   marks   what is in a dream: the themes found in its words ("being chased") and its own symbols ("bear")
//   links   two dreams that share a mark. Every link has a name: the most telling thing the two share
//   groups  dreams gathered around the mark that comes back most often in them
//   loose   dreams that share nothing yet: they stand at the edge as stars
import type { Dream } from '../types/dream'
import { themesIn, type Theme } from '../data/themes.ts'
import { uiLang } from './i18n.ts'

/** The newest dreams the map shows. More than this stops being a map. */
export const MAP_MAX = 150
/** Lines a dream keeps on the quiet map: fewer when the map is full. The rest show when it is chosen. */
const keepFor = (dreams: number) => (dreams > 60 ? 1 : dreams > 30 ? 2 : 3)

export interface Mark {
  /** "theme:water", "symbol:bear" */
  key: string
  kind: 'theme' | 'symbol'
  theme?: Theme
  /** A symbol in the dreamer's own word, lower case */
  word?: string
}

export interface MapNode {
  id: string
  dream: Dream
  marks: Mark[]
  /** Index in groups, or -1 for a dream that shares nothing yet */
  group: number
  x: number
  y: number
  /** 0 to 1: bigger when what is in it comes back more often */
  size: number
  /** How many dreams it is linked to */
  degree: number
}

export interface MapLink {
  id: string
  a: number
  b: number
  /** What the two share, the most telling first */
  shared: Mark[]
  /** The line's name: shared[0] */
  mark: Mark
  /** Not drawn until one of its dreams is chosen, so a full map stays readable */
  quiet: boolean
}

export interface MapGroup {
  mark: Mark
  members: number[]
  x: number
  y: number
  r: number
  /** Which of the dream colours its light has */
  tone: number
}

export interface DreamMap {
  nodes: MapNode[]
  links: MapLink[]
  groups: MapGroup[]
  /** What comes back most often on this map */
  lead: { mark: Mark; n: number } | null
  /** In how many dreams each mark is */
  counts: Map<string, number>
  bounds: { x0: number; y0: number; x1: number; y1: number }
  /** Nothing is linked: the dreams stand together in the middle instead of at the edge */
  scattered: boolean
}

/** Inside a sentence or on a line: "being chased", "bear". Polish has cases, so there it is the plain name ("ucieczka", not "ucieczce"). */
export const markName = (m: Mark): string => (m.theme ? (uiLang() === 'pl' ? m.theme.label.charAt(0).toLowerCase() + m.theme.label.slice(1) : m.theme.the) : m.word ?? '')
/** Starting a sentence or over a group: "Being chased", "Bear" */
export const markLabel = (m: Mark): string => {
  const s = m.theme ? m.theme.label : m.word ?? ''
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// ── What is in a dream ──────────────────────────────────────
const bare = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(?:a|an|the|your|my)\s+/, '')

const isReady = (d: Dream) => d.status !== 'transcribing' && d.status !== 'failed'

export function marksOf(dream: Dream): Mark[] {
  const tags = dream.tags ?? []
  const themes = new Map<string, Theme>()
  for (const f of themesIn(`${dream.transcript.trim()} ${dream.notes ?? ''}`, tags)) themes.set(f.theme.id, f.theme)
  // A tag can name a theme the words didn't ("ocean" is water)
  for (const tag of tags) for (const f of themesIn(tag, [tag])) themes.set(f.theme.id, f.theme)

  const marks: Mark[] = [...themes.values()].map(theme => ({ key: `theme:${theme.id}`, kind: 'theme' as const, theme }))
  // The dreamer's own symbols, unless one only repeats a theme ("water" next to the theme Water)
  const said = new Set<string>()
  for (const theme of themes.values()) { said.add(bare(theme.the)); said.add(bare(theme.label)); said.add(theme.id) }
  const seen = new Set<string>()
  for (const tag of tags) {
    const word = tag.trim().toLowerCase().replace(/\s+/g, ' ')
    if (!word || seen.has(word) || said.has(bare(word))) continue
    seen.add(word)
    marks.push({ key: `symbol:${word}`, kind: 'symbol', word })
  }
  return marks
}

// ── Steady numbers from a name, so the map looks the same every time ──
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967296
}
const GOLD = Math.PI * (3 - Math.sqrt(5))
const SPACE = 124          // between neighbours in a group
const NEAR_X = 104, NEAR_Y = 132   // two doors never stand closer than this

export function buildDreamMap(all: Dream[]): DreamMap {
  const dreams = all.filter(isReady)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAP_MAX)

  const marks = dreams.map(marksOf)
  const counts = new Map<string, number>()
  const byKey = new Map<string, Mark>()
  marks.forEach(ms => ms.forEach(m => { counts.set(m.key, (counts.get(m.key) ?? 0) + 1); byKey.set(m.key, m) }))
  const n = (m: Mark) => counts.get(m.key) ?? 0
  const quiet = (m: Mark) => (m.theme?.quiet ? 1 : 0)

  // ── Links, each with its name ─────────────────────────────
  // The most telling thing two dreams share is the rarest one: "bear" says more than "water" when water is everywhere
  const telling = (a: Mark, b: Mark) => n(a) - n(b) || (a.kind === 'symbol' ? 0 : 1) - (b.kind === 'symbol' ? 0 : 1) || quiet(a) - quiet(b) || a.key.localeCompare(b.key)
  const links: MapLink[] = []
  const keys = marks.map(ms => new Set(ms.map(m => m.key)))
  for (let a = 0; a < dreams.length; a++) {
    if (!marks[a].length) continue
    for (let b = a + 1; b < dreams.length; b++) {
      const shared = marks[a].filter(m => keys[b].has(m.key))
      if (!shared.length) continue
      shared.sort(telling)
      links.push({ id: `${dreams[a].id}--${dreams[b].id}`, a, b, shared, mark: shared[0], quiet: false })
    }
  }
  const degree = dreams.map(() => 0)
  const mine: MapLink[][] = dreams.map(() => [])
  links.forEach(l => { degree[l.a]++; degree[l.b]++; mine[l.a].push(l); mine[l.b].push(l) })

  // A dream keeps its few strongest lines; a line stays when either end keeps it
  const strong = (x: MapLink, y: MapLink) => y.shared.length - x.shared.length || n(x.mark) - n(y.mark) || x.id.localeCompare(y.id)
  const kept = new Set<string>()
  mine.forEach(ls => [...ls].sort(strong).slice(0, keepFor(dreams.length)).forEach(l => kept.add(l.id)))
  links.forEach(l => { l.quiet = !kept.has(l.id) })

  // ── Groups: each dream goes with what comes back most often in it ──
  const leading = (a: Mark, b: Mark) => n(b) - n(a) || quiet(a) - quiet(b) || (a.kind === 'theme' ? 0 : 1) - (b.kind === 'theme' ? 0 : 1) || a.key.localeCompare(b.key)
  const home: (string | null)[] = marks.map(ms => [...ms].filter(m => n(m) >= 2).sort(leading)[0]?.key ?? null)
  // A dream alone in its group moves in with the dream it shares most with
  for (let pass = 0; pass < 3; pass++) {
    const size = new Map<string, number>()
    home.forEach(k => { if (k) size.set(k, (size.get(k) ?? 0) + 1) })
    let moved = false
    home.forEach((k, i) => {
      if (!k || (size.get(k) ?? 0) > 1) return
      const to = [...mine[i]].sort(strong).map(l => home[l.a === i ? l.b : l.a]).find(h => h && h !== k && (size.get(h) ?? 0) > 1)
      if (to) { home[i] = to; moved = true }
    })
    if (!moved) break
  }
  const members = new Map<string, number[]>()
  home.forEach((k, i) => { if (k) members.set(k, [...(members.get(k) ?? []), i]) })
  const order = [...members.entries()].sort((a, b) => b[1].length - a[1].length || n(byKey.get(b[0])!) - n(byKey.get(a[0])!) || a[0].localeCompare(b[0]))

  // ── Where everything stands ───────────────────────────────
  const at = dreams.map(() => ({ x: 0, y: 0 }))
  const groups: MapGroup[] = []
  const placed: { x: number; y: number; r: number }[] = []
  order.forEach(([key, list], gi) => {
    // The most linked dream stands in the middle, the others around it like seeds in a sunflower
    const inside = [...list].sort((a, b) => degree[b] - degree[a] || a - b)
    const turn = hash(key) * Math.PI * 2
    const local = inside.map((_, i) => ({ x: Math.cos(turn + i * GOLD) * SPACE * Math.sqrt(i) * 0.92, y: Math.sin(turn + i * GOLD) * SPACE * Math.sqrt(i) * 0.92 }))
    spread(local)
    const r = Math.max(...local.map(p => Math.hypot(p.x, p.y))) + 78
    // Groups sit as close to the middle as they can without touching
    let cx = 0, cy = 0
    if (placed.length) {
      const start = hash(key + '~') * Math.PI * 2
      for (let k = 1; k < 4000; k++) {
        cx = Math.cos(start + k * 0.37) * k * 9; cy = Math.sin(start + k * 0.37) * k * 9
        if (placed.every(p => Math.hypot(p.x - cx, p.y - cy) >= p.r + r + 28)) break
      }
    }
    placed.push({ x: cx, y: cy, r })
    inside.forEach((i, j) => { at[i] = { x: cx + local[j].x, y: cy + local[j].y } })
    groups.push({ mark: byKey.get(key)!, members: inside, x: cx, y: cy, r, tone: gi % 4 })
  })

  const groupOf = dreams.map((_, i) => (home[i] ? order.findIndex(([k]) => k === home[i]) : -1))
  const loose = dreams.map((_, i) => i).filter(i => groupOf[i] < 0)
  const scattered = groups.length === 0
  if (scattered) {
    // Nothing is linked yet: the dreams stand together
    const local = loose.map((_, i) => ({ x: Math.cos(i * GOLD) * 150 * Math.sqrt(i), y: Math.sin(i * GOLD) * 150 * Math.sqrt(i) }))
    spread(local)
    loose.forEach((i, j) => { at[i] = local[j] })
  } else {
    // Stars on a ring outside everything, in more rings when there are many
    const reach = Math.max(...placed.map(p => Math.hypot(p.x, p.y) + p.r))
    let ring = reach + 70, next = 0
    let start = hash(dreams[loose[0] ?? 0]?.id ?? 'ring') * Math.PI * 2
    while (next < loose.length) {
      const here = Math.min(Math.max(6, Math.floor((2 * Math.PI * ring) / 84)), loose.length - next)
      const step = (Math.PI * 2) / here
      for (let u = 0; u < here; u++, next++) {
        const i = loose[next]
        const a = start + u * step + (hash(dreams[i].id) - 0.5) * 0.5 * step
        const rr = ring + (hash(dreams[i].id + 'r') - 0.5) * 44
        at[i] = { x: Math.cos(a) * rr, y: Math.sin(a) * rr }
      }
      ring += 78; start += 0.4
    }
  }

  // ── Size: bigger when what is in the dream comes back more often ──
  const most = Math.max(2, ...counts.values())
  const mostLinks = Math.max(1, ...degree)
  const nodes: MapNode[] = dreams.map((dream, i) => {
    const back = Math.max(1, ...marks[i].map(n))
    const size = groupOf[i] < 0 ? 0 : 0.75 * ((back - 1) / (most - 1)) + 0.25 * (degree[i] / mostLinks)
    return { id: dream.id, dream, marks: marks[i], group: groupOf[i], x: at[i].x, y: at[i].y, size: Math.min(1, Math.max(0, size)), degree: degree[i] }
  })

  const lead = order.length ? { mark: byKey.get(order[0][0])!, n: n(byKey.get(order[0][0])!) } : null
  // Room round every door; a star needs much less
  const pad = (p: MapNode) => (p.group < 0 && !scattered ? 26 : 80)
  const bounds = nodes.length
    ? { x0: Math.min(...nodes.map(p => p.x - pad(p))), y0: Math.min(...nodes.map(p => p.y - pad(p))), x1: Math.max(...nodes.map(p => p.x + pad(p))), y1: Math.max(...nodes.map(p => p.y + pad(p))) }
    : { x0: -80, y0: -80, x1: 80, y1: 80 }
  return { nodes, links, groups, lead, counts, bounds, scattered }
}

/** Pushes doors apart until none stands on another. The first one stays where it is. */
function spread(points: { x: number; y: number }[]): void {
  for (let pass = 0; pass < 60; pass++) {
    let moved = false
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[j].x - points[i].x, dy = points[j].y - points[i].y
        const ox = NEAR_X - Math.abs(dx), oy = NEAR_Y - Math.abs(dy)
        if (ox <= 0 || oy <= 0) continue
        moved = true
        // Out along the side that needs the smaller step
        const along = ox < oy
        const step = (along ? ox : oy) + 0.5
        const dir = (along ? dx : dy) >= 0 ? 1 : -1
        const share = i === 0 ? 1 : 0.5
        if (along) { points[j].x += dir * step * share; if (i) points[i].x -= dir * step * 0.5 }
        else { points[j].y += dir * step * share; if (i) points[i].y -= dir * step * 0.5 }
      }
    }
    if (!moved) break
  }
}

/** The dreams one dream is linked to, the closest first */
export function linksOf(map: DreamMap, index: number): { link: MapLink; other: number }[] {
  return map.links.filter(l => l.a === index || l.b === index)
    .sort((x, y) => y.shared.length - x.shared.length || x.a + x.b - (y.a + y.b))
    .map(link => ({ link, other: link.a === index ? link.b : link.a }))
}

/** What a dream shares with the ones it is linked to, and with how many of them: the most shared first */
export function sharedWith(map: DreamMap, index: number): { mark: Mark; n: number }[] {
  const by = new Map<string, { mark: Mark; n: number }>()
  for (const { link } of linksOf(map, index)) for (const m of link.shared) {
    const s = by.get(m.key)
    if (s) s.n++; else by.set(m.key, { mark: m, n: 1 })
  }
  return [...by.values()].sort((a, b) => b.n - a.n || a.mark.key.localeCompare(b.mark.key))
}
