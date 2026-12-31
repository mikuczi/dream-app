// "What do your last dreams mean": worked out on the phone from what was told. Nothing is sent anywhere.
import { t as tr, uiLang } from './i18n.ts'
import type { Dream, DreamMood } from '../types/dream'
import { themesIn, type Found, type Theme } from '../data/themes.ts'

const LAST = 7
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
/** "three" in English, "3" in Polish (the words change with the noun there) */
const num = (n: number) => uiLang() === 'pl' ? String(n) : NUMBERS[n]
const FELT: Record<DreamMood, string> = { peaceful: 'peaceful', joyful: 'joyful', anxious: 'uneasy', scary: 'frightening', strange: 'strange' }
// "Było spokojnie": in Polish the feeling is said as an adverb
const FELT_PL: Record<DreamMood, string> = { peaceful: 'spokojnie', joyful: 'radośnie', anxious: 'niespokojnie', scary: 'strasznie', strange: 'dziwnie' }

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
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString(uiLang() === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' })

/** "Last night", "On Monday", "On 12 December" */
export function whenTold(iso: string, now = new Date()): string {
  const n = nightsAgo(iso, now)
  if (n <= 0) return tr('Last night')
  if (n < 7) return tr('On {day}', { day: new Date(iso).toLocaleDateString(uiLang() === 'pl' ? 'pl-PL' : 'en-GB', { weekday: 'long' }) })
  return tr('On {date}', { date: shortDate(iso) })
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
  const feel = (m?: DreamMood) => uiLang() === 'pl' ? FELT_PL[m!] : FELT[m!]
  if (felt.length === 1) return tr('It felt {how}.', { how: feel(last.mood) })
  if (felt.every(t => t.dream.mood === first.mood)) return tr('It felt {how} every time.', { how: feel(first.mood) })
  return tr('{when} it felt {how}. {when2} it felt {how2}.', { when: whenTold(first.createdAt, now), how: feel(first.mood), when2: whenTold(last.createdAt, now), how2: feel(last.mood) })
}

export function readLastDreams(dreams: Dream[], now = new Date()): Reading | null {
  const last = told(dreams).slice(0, LAST)
  if (!last.length) return null
  const all = returning(last)
  const lead = all[0] ?? null
  const base = { last: [...last].reverse(), since: shortDate(last[last.length - 1].dream.createdAt) }

  // A dream with a crisis in it gets care, not a headline
  const hard = last.find(t => t.dream.supportNote)
  if (hard) return { ...base, lead: null, headline: tr('You told a hard one.'), facts: '', means: hard.dream.supportNote!, ask: '', take: [], leave: [] }

  if (!lead) {
    const moods = last.map(t => t.dream.mood).filter(Boolean) as DreamMood[]
    const most = [...new Set(moods)].sort((a, b) => moods.filter(m => m === b).length - moods.filter(m => m === a).length)[0]
    return { ...base, lead: null, take: [], leave: [],
      headline: most && moods.filter(m => m === most).length > 1 ? tr('Mostly {how}, lately.', { how: uiLang() === 'pl' ? FELT_PL[most] : FELT[most] }) : tr('Nothing has come back yet.'),
      facts: last.length === 1 ? tr('One dream is a picture. A few more start to look like a pattern.') : tr('Your last {n} dreams were all about different things.', { n: num(last.length) }),
      means: tr('Look at how they ended instead. Dreams that share nothing else often stop in the same place.'),
      ask: tr('What happened just before you woke up?') }
  }

  const n = lead.in.length, of = last.length, { theme } = lead
  const count = of === 1 ? tr('One dream is a picture. A few more start to look like a pattern.')
    : n === 1 ? tr('{what} came up once. Nothing has come back twice yet.', { what: theme.label })
    : n === of ? (of === 2 ? tr('{what} came up in both of your last dreams.', { what: theme.label }) : tr('{what} came up in all of your last {of} dreams.', { what: theme.label, of: num(of) }))
    : tr('{what} came up in {n} of your last {of} dreams.', { what: theme.label, n: num(n), of: num(of) })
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
