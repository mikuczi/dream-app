// Dreams wrapped: a year of someone's own journal, counted. Only what is in their dreams:
// nothing is made up, and a card whose numbers aren't there is left out.

import { t as tr } from './i18n.ts'
import type { Dream, DreamMood } from '../types/dream'
import { themesIn, type Theme } from '../data/themes.ts'
import { nightPicture } from '../data/pictureStyles.ts'
import { isBeing, isPlace } from '../data/tagKinds.ts'

/** Words a minute when a dream is said out loud at an easy pace */
export const WORDS_PER_MINUTE = 150

export interface Counted<T> { item: T; count: number }

export interface Personality { id: string; name: string; line: string }

export interface Wrapped {
  /** "2026", or null when the year was empty and all dreams are counted */
  year: number | null
  dreams: number
  nights: number
  words: number
  /** About this long to say them all out loud */
  minutes: number
  busiestMonth: { month: string; dreams: number } | null
  /** Dreams in each month, January first */
  months: number[]
  longest: { id: string; title: string; words: number } | null
  /** The clearest dream, only when clarity was really set (not every dream on the same default) */
  clearest: { id: string; title: string; clarity: number } | null
  /** The latest dreams in the order they were told, the longest one always among them */
  lines: { title: string; words: number; longest: boolean }[]
  /** Pictures made from the dreams themselves, oldest first */
  pictures: { url: string; title: string }[]
  /** With the picture of the latest dream it was in, when there is one */
  themes: (Counted<Theme> & { picture?: string })[]
  people: Counted<string>[]
  places: Counted<string>[]
  moods: Counted<DreamMood>[]
  /** Dreams that carried a mood */
  withMood: number
  /** A theme in 3 or more dreams, or dreams marked as recurring */
  recurring: { theme: Theme | null; dreams: number } | null
  bestStreak: number
  lucid: number
  personality: Personality
}

const LINES = 11
const PICTURES = 9

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}’']+/gu) ?? []).length
}

/** The local calendar day, so a dream at 6:40 counts for that morning */
function dayKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function top<T>(counts: Map<T, number>, n: number): Counted<T>[] {
  return [...counts].map(([item, count]) => ({ item, count })).sort((a, b) => b.count - a.count).slice(0, n)
}

function bump<T>(m: Map<T, number>, key: T) { m.set(key, (m.get(key) ?? 0) + 1) }

export function longestStreak(isoDates: string[]): number {
  const days = [...new Set(isoDates.map(dayKey))].sort()
  let best = 0, run = 0, prev: number | null = null
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number)
    const t = Date.UTC(y, m - 1, d) / 86400_000
    run = prev !== null && t - prev === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = t
  }
  return best
}

/** A dream that is really there: told, not failed or still on its way */
function counts(d: Dream): boolean {
  return Boolean(d.transcript?.trim()) && (!d.status || d.status === 'ready')
}

const TYPES: Record<string, Omit<Personality, 'id'>> = {
  lucid:    { name: 'The lucid one', line: 'You knew you were dreaming, and you stayed.' },
  water:    { name: 'The swimmer', line: 'You go under and come back up with something.' },
  flying:   { name: 'The flyer', line: 'When it gets heavy, you leave the ground.' },
  chased:   { name: 'The runner', line: 'Something keeps after you. You keep going.' },
  late:     { name: 'The runner', line: 'Always one train behind, never giving up.' },
  exam:     { name: 'The one who prepares', line: 'Even asleep, you check you’re ready.' },
  falling:  { name: 'The one who lets go', line: 'You fall, and you still wake up fine.' },
  lost:     { name: 'The night walker', line: 'Wrong turns, new doors. You keep walking.' },
  journey:  { name: 'The night walker', line: 'Always on the way somewhere at night.' },
  house:    { name: 'The keeper of rooms', line: 'You know every door in the house. Almost.' },
  mirror:   { name: 'The keeper of rooms', line: 'You keep looking twice at yourself.' },
  forest:   { name: 'The wild one', line: 'Trees, paths and things that live there.' },
  animal:   { name: 'The wild one', line: 'Animals find you, and you let them.' },
  fire:     { name: 'The fire watcher', line: 'Something burns, and you stay to look.' },
  teeth:    { name: 'The quiet speaker', line: 'Some words stay in. Your dreams notice.' },
  stranger: { name: 'The one with company', line: 'Your nights are full of people.' },
  family:   { name: 'The one with company', line: 'Your people come with you into the night.' },
  past:     { name: 'The one with company', line: 'People from before still visit.' },
  sky:      { name: 'The stargazer', line: 'You look up, even in your sleep.' },
  dark:     { name: 'The stargazer', line: 'You don’t mind the dark. You walk in.' },
}
const KEEPER: Omit<Personality, 'id'> = { name: 'The quiet keeper', line: 'Few words, kept well. Every one of them yours.' }
const TELLER: Omit<Personality, 'id'> = { name: 'The storyteller', line: 'You come back and tell it, night after night.' }

export function personalityOf(w: Pick<Wrapped, 'dreams' | 'lucid' | 'themes'>): Personality {
  const said = (id: string, p: Omit<Personality, 'id'>): Personality => ({ id, name: tr(p.name), line: tr(p.line) })
  if (w.dreams >= 3 && w.lucid / w.dreams >= 1 / 3) return said('lucid', TYPES.lucid)
  const lead = w.themes.find(t => TYPES[t.item.id])
  if (lead) return said(lead.item.id, TYPES[lead.item.id])
  return w.dreams >= 10 ? said('teller', TELLER) : said('keeper', KEEPER)
}

/**
 * Everything the wrapped cards show, from the person's own dreams.
 * Counts the given year; when that year has no dreams, counts all of them (year null).
 */
export function buildWrapped(all: Dream[], now: Date = new Date()): Wrapped {
  const told = all.filter(counts)
  const ofYear = (y: number) => told.filter(d => new Date(d.createdAt).getFullYear() === y)
  // All of January still looks back on the year that just ended
  const last = now.getMonth() === 0 && ofYear(now.getFullYear() - 1).length ? now.getFullYear() - 1 : now.getFullYear()
  const thisYear = ofYear(last)
  const year = thisYear.length ? last : null
  const dreams = year ? thisYear : told

  const words = dreams.reduce((s, d) => s + wordCount(d.transcript), 0)

  const byMonth = new Map<number, number>()
  dreams.forEach(d => bump(byMonth, new Date(d.createdAt).getMonth()))
  const [month] = top(byMonth, 1)

  const longest = dreams.reduce<Wrapped['longest']>((best, d) => {
    const n = wordCount(d.transcript)
    return !best || n > best.words ? { id: d.id, title: d.title || tr('Untitled dream'), words: n } : best
  }, null)

  const clarities = new Set(dreams.map(d => d.clarity).filter(c => typeof c === 'number'))
  const clearestDream = clarities.size > 1
    ? [...dreams].sort((a, b) => (b.clarity ?? 0) - (a.clarity ?? 0) || wordCount(b.transcript) - wordCount(a.transcript))[0]
    : null

  const inOrder = [...dreams].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const spoken = inOrder.filter(d => wordCount(d.transcript) > 0)
  const latest = spoken.slice(-LINES)
  if (longest && !latest.some(d => d.id === longest.id)) latest[0] = spoken.find(d => d.id === longest.id) ?? latest[0]
  const lines = latest.map(d => ({ title: d.title || tr('Untitled dream'), words: wordCount(d.transcript), longest: d.id === longest?.id }))

  // Only pictures made from the dream. One about something personal stays out, like its theme below.
  const pictured = inOrder.filter(d => d.imageUrl && !themesIn(d.transcript, d.tags).some(f => f.theme.personal))

  // Themes: each counted once per dream. Personal ones (someone who died, being seen...) stay out
  // of a card made to be shared; scenery only leads when nothing else came back as often.
  const themeCount = new Map<string, number>()
  const themeById = new Map<string, Theme>()
  dreams.forEach(d => new Set(themesIn(d.transcript, d.tags).map(f => f.theme)).forEach(t => {
    if (t.personal) return
    themeById.set(t.id, t); bump(themeCount, t.id)
  }))
  const themes = [...themeCount]
    .map(([id, count]) => ({ item: themeById.get(id)!, count }))
    .sort((a, b) => b.count - a.count || Number(Boolean(a.item.quiet)) - Number(Boolean(b.item.quiet)))
    .slice(0, 3)
    .map(t => ({ ...t, picture: [...pictured].reverse().find(d => themesIn(d.transcript, d.tags).some(f => f.theme.id === t.item.id))?.imageUrl }))

  const people = new Map<string, number>(), places = new Map<string, number>()
  dreams.forEach(d => new Set((d.tags ?? []).map(t => t.trim()).filter(Boolean)).forEach(tag => {
    if (isBeing(tag)) bump(people, tag)
    else if (isPlace(tag)) bump(places, tag)
  }))

  const moods = new Map<DreamMood, number>()
  dreams.forEach(d => { if (d.mood) bump(moods, d.mood) })
  const withMood = [...moods.values()].reduce((s, n) => s + n, 0)

  const marked = dreams.filter(d => d.recurring).length
  const again = themes.find(t => t.count >= 3)
  const recurring = again ? { theme: again.item, dreams: again.count } : marked ? { theme: null, dreams: marked } : null

  const lucid = dreams.filter(d => d.lucid).length
  const base = { dreams: dreams.length, lucid, themes }

  return {
    year,
    dreams: dreams.length,
    nights: new Set(dreams.map(d => dayKey(d.createdAt))).size,
    words,
    minutes: words ? Math.max(1, Math.round(words / WORDS_PER_MINUTE)) : 0,
    months: MONTHS.map((_, i) => byMonth.get(i) ?? 0),
    busiestMonth: month && dreams.length >= 3 ? { month: MONTHS[month.item], dreams: month.count } : null,
    longest: longest && longest.words > 0 ? longest : null,
    clearest: clearestDream ? { id: clearestDream.id, title: clearestDream.title || tr('Untitled dream'), clarity: clearestDream.clarity } : null,
    lines,
    pictures: pictured.slice(pictured.length === 7 ? -6 : -PICTURES).map(d => ({ url: d.imageUrl!, title: d.title || tr('Untitled dream') })),
    themes,
    people: top(people, 3),
    places: top(places, 3),
    moods: top(moods, 5),
    withMood,
    recurring,
    bestStreak: longestStreak(dreams.map(d => d.createdAt)),
    lucid,
    personality: personalityOf(base),
  }
}

// ── The poster over the journal ─────────────────────────────

const KEY_CLOSED = 'dj_wrapped_closed'   // the year whose poster was closed

/** Up in December and January, until it is closed. After that Wrapped is in the profile. */
export function posterIsUp(w: Pick<Wrapped, 'year' | 'dreams'>, closed: string | null, now: Date = new Date()): boolean {
  return w.year !== null && w.dreams > 0 && [11, 0].includes(now.getMonth()) && closed !== String(w.year)
}
export function closedPoster(): string | null { try { return localStorage.getItem(KEY_CLOSED) } catch { return null } }
export function closePoster(year: number): void { try { localStorage.setItem(KEY_CLOSED, String(year)) } catch { /* private mode: closed until the app is opened again */ } }

export type CardId = 'intro' | 'count' | 'words' | 'pictures' | 'themes' | 'cast' | 'moods' | 'again' | 'streak' | 'type' | 'summary'

/** Which cards to show: only the ones with something true to say */
export function cardsFor(w: Wrapped): CardId[] {
  if (w.dreams === 0) return ['intro']
  const cards: CardId[] = ['intro', 'count']
  if (w.words > 0) cards.push('words')
  if (w.pictures.length >= 2) cards.push('pictures')
  if (w.themes.length) cards.push('themes')
  if (w.people.length || w.places.length) cards.push('cast')
  if (w.withMood) cards.push('moods')
  if (w.recurring) cards.push('again')
  if (w.bestStreak >= 2 || w.lucid > 0) cards.push('streak')
  if (w.dreams >= 3) cards.push('type')
  cards.push('summary')
  return cards
}

/** The picture for what came back: from the person's own dream, else the one that comes with the app, in their look */
export const themePicture = (t?: Wrapped['themes'][number], style?: string): string => t?.picture ?? nightPicture(t?.item.picture ?? 'bed', style)

/** 12345 → "12,345" */
export function num(n: number): string {
  return n.toLocaleString('en-GB')
}
