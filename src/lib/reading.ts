// "What do your last dreams mean": worked out on the phone from what was told. Nothing is sent anywhere.
import type { Dream, DreamMood } from '../types/dream'
import { themesIn, type Found, type Theme } from '../data/themes'

const LAST = 7
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
const FELT: Record<DreamMood, string> = { peaceful: 'peaceful', joyful: 'joyful', anxious: 'uneasy', scary: 'frightening', strange: 'strange' }

export interface Told { dream: Dream; found: Found[] }
export interface Returning { theme: Theme; in: Told[] }

export interface Reading {
  /** The last seven dreams, oldest first */
  last: Told[]
  since: string
  lead: Returning | null
  headline: string
  /** How often, and how it felt */
  facts: string
  means: string
  ask: string
  take: string[]
  leave: string[]
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const nightsAgo = (iso: string, now: Date) => Math.round((midnight(now) - midnight(new Date(iso))) / 864e5)
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })

/** "Last night", "On Monday", "On 12 December" */
export function whenTold(iso: string, now = new Date()): string {
  const n = nightsAgo(iso, now)
  if (n <= 0) return 'Last night'
  if (n < 7) return `On ${new Date(iso).toLocaleDateString('en-GB', { weekday: 'long' })}`
  return `On ${shortDate(iso)}`
}

export const isReady = (d: Dream) => d.status !== 'transcribing' && d.status !== 'failed'

export function told(dreams: Dream[]): Told[] {
  return dreams.filter(isReady)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(dream => ({ dream, found: themesIn(`${dream.transcript.trim()} ${dream.notes ?? ''}`, dream.tags) }))
}

/** Everything that came back, most often first. On a tie: the newer one, then the one told first. */
export function returning(list: Told[]): Returning[] {
  const by = new Map<string, Returning & { newest: number; order: number }>()
  list.forEach((t, i) => t.found.forEach((f, order) => {
    const r = by.get(f.theme.id)
    if (r) r.in.push(t)
    else by.set(f.theme.id, { theme: f.theme, in: [t], newest: i, order })
  }))
  const quiet = (r: Returning) => (r.theme.quiet ? 1 : 0)
  return [...by.values()].sort((a, b) =>
    b.in.length - a.in.length || quiet(a) - quiet(b) || a.newest - b.newest || a.order - b.order)
}

/** Their own words around what came up, cut to a line or two */
export function ownWords(t: Told, theme?: Theme): string {
  const said = t.dream.transcript.trim()
  const f = theme && t.found.find(x => x.theme.id === theme.id)
  const at = f && f.at >= 0 && f.at < said.length ? f.at : 0
  const MAX = 96
  let from = Math.max(said.lastIndexOf('.', at), said.lastIndexOf('!', at), said.lastIndexOf('?', at)) + 1
  const ends = ['.', '!', '?'].map(c => said.indexOf(c, at)).filter(i => i >= 0)
  let to = ends.length ? Math.min(...ends) : said.length
  if (to - from > MAX) {
    if (at - from > 40) from = said.indexOf(' ', at - 40) + 1
    if (to - from > MAX) to = said.lastIndexOf(' ', from + MAX)
  }
  const cutStart = from > 0 && !/[.!?]\s*$/.test(said.slice(0, from))
  const cutEnd = to < said.length && !/[.!?]/.test(said[to])
  return `${cutStart ? '…' : ''}${said.slice(from, to).trim().replace(/[,;:]$/, '')}${cutEnd ? '…' : ''}`
}

function howItFelt(list: Told[], now: Date): string {
  const felt = list.filter(t => t.dream.mood).reverse() // oldest first
  if (!felt.length) return ''
  const first = felt[0].dream, last = felt[felt.length - 1].dream
  if (felt.length === 1) return `It felt ${FELT[last.mood!]}.`
  if (felt.every(t => t.dream.mood === first.mood)) return `It felt ${FELT[first.mood!]} every time.`
  return `${whenTold(first.createdAt, now)} it felt ${FELT[first.mood!]}. ${whenTold(last.createdAt, now)} it felt ${FELT[last.mood!]}.`
}

export function readLastDreams(dreams: Dream[], now = new Date()): Reading | null {
  const last = told(dreams).slice(0, LAST)
  if (!last.length) return null
  const all = returning(last)
  const lead = all[0] ?? null
  const base = { last: [...last].reverse(), since: shortDate(last[last.length - 1].dream.createdAt) }

  // A dream with a crisis in it gets care, not a headline
  const hard = last.find(t => t.dream.supportNote)
  if (hard) return { ...base, lead: null, headline: 'You told a hard one.', facts: '', means: hard.dream.supportNote!, ask: '', take: [], leave: [] }

  if (!lead) {
    const moods = last.map(t => t.dream.mood).filter(Boolean) as DreamMood[]
    const most = [...new Set(moods)].sort((a, b) => moods.filter(m => m === b).length - moods.filter(m => m === a).length)[0]
    return { ...base, lead: null, take: [], leave: [],
      headline: most && moods.filter(m => m === most).length > 1 ? `Mostly ${FELT[most]}, lately.` : 'Nothing has come back yet.',
      facts: last.length === 1 ? 'One dream is a picture. A few more start to look like a pattern.' : `Your last ${NUMBERS[last.length]} dreams were all about different things.`,
      means: 'Look at how they ended instead. Dreams that share nothing else often stop in the same place.',
      ask: 'What happened just before you woke up?' }
  }

  const n = lead.in.length, of = last.length, { theme } = lead
  const count = of === 1 ? 'One dream is a picture. A few more start to look like a pattern.'
    : n === 1 ? `${theme.label} came up once. Nothing has come back twice yet.`
    : n === of ? `${theme.label} came up in ${of === 2 ? 'both of your last dreams' : `all of your last ${NUMBERS[of]} dreams`}.`
    : `${theme.label} came up in ${NUMBERS[n]} of your last ${NUMBERS[of]} dreams.`
  const three = all.filter(r => r === lead || !r.theme.quiet).slice(0, 3)
  return {
    ...base, lead,
    headline: n > 1 ? theme.again : theme.once,
    facts: [count, howItFelt(lead.in, now)].filter(Boolean).join(' '),
    means: theme.means,
    // The reading of the newest dream may already hold a better question than ours
    ask: lead.in[0].dream.reflection ?? theme.ask,
    take: three.map(r => r.theme.take), leave: three.map(r => r.theme.leave),
  }
}

/** What a dream twin may see: up to five pictures from dreams they shared. Never from a private dream, never the personal ones. */
export function twinPictures(dreams: Dream[]): string[] {
  return returning(told(dreams.filter(d => d.visibility === 'circle' || d.visibility === 'public')).slice(0, 30)).filter(r => !r.theme.personal).slice(0, 5).map(r => r.theme.id)
}
