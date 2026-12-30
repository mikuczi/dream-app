// The dashboard inside Patterns: which nights were remembered, one finding about them in a sentence,
// and the symbols that keep showing up, as words. Worked out on the phone from the journal.
import { t, plural } from './i18n.ts'
import type { Dream } from '../types/dream'

const DAY = 864e5
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const isReady = (d: Dream) => d.status !== 'transcribing' && d.status !== 'failed'

/** The dreams of every night, newest first inside a night */
function byNight(dreams: Dream[]): Map<string, Dream[]> {
  const m = new Map<string, Dream[]>()
  for (const d of [...dreams].filter(isReady).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))) {
    const k = key(new Date(d.createdAt))
    m.set(k, [...(m.get(k) ?? []), d])
  }
  return m
}

/** Nights in a row with a dream, up to today. This morning may still be empty: then it counts up to yesterday. */
export function nightsInARow(dreams: Dream[], now = new Date()): number {
  const nights = byNight(dreams)
  const has = (back: number) => nights.has(key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)))
  let from = has(0) ? 0 : 1, n = 0
  while (n < 3660 && has(from + n)) n++
  return n
}

export interface Night {
  date: Date
  /** Not part of this month: the cell stays empty */
  out: boolean
  today: boolean
  ahead: boolean
  dreams: Dream[]
}

/** A month as weeks, Monday first. Days of the months before and after are marked out. */
export function monthOfNights(dreams: Dream[], year: number, month: number, now = new Date()): Night[][] {
  const nights = byNight(dreams)
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const weeks: Night[][] = []
  for (let i = -lead; i < days || weeks[weeks.length - 1].length < 7; i++) {
    if (!weeks.length || weeks[weeks.length - 1].length === 7) weeks.push([])
    const date = new Date(year, month, i + 1)
    const out = i < 0 || i >= days
    weeks[weeks.length - 1].push({ date, out, today: midnight(date) === midnight(now), ahead: midnight(date) > midnight(now), dreams: out ? [] : nights.get(key(date)) ?? [] })
  }
  return weeks
}

/** "Mon" to "Sun", in the person's language */
export function weekdayNames(locale: string): string[] {
  // 1 January 2024 was a Monday
  return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }).replace(/\.$/, ''))
}

/** The symbols that show up most, as the words themselves. "Bear" and "bear" are one; the newest spelling is shown. */
export function topSymbols(dreams: Dream[], max = 6): { word: string; n: number }[] {
  const by = new Map<string, { word: string; n: number; newest: number }>()
  for (const d of dreams.filter(isReady)) {
    const at = Date.parse(d.createdAt)
    for (const w of new Set((d.tags ?? []).map(x => x.trim().toLowerCase()).filter(Boolean))) {
      const s = by.get(w)
      if (s) { s.n++; s.newest = Math.max(s.newest, at) } else by.set(w, { word: w, n: 1, newest: at })
    }
  }
  return [...by.values()].sort((a, b) => b.n - a.n || b.newest - a.newest || a.word.localeCompare(b.word)).slice(0, max).map(({ word, n }) => ({ word, n }))
}

// "You remember most on Mondays.": one whole sentence a day, because Polish says "w poniedziałki" but "we wtorki"
const MOST_ON = [
  'You remember most on Sundays.', 'You remember most on Mondays.', 'You remember most on Tuesdays.', 'You remember most on Wednesdays.',
  'You remember most on Thursdays.', 'You remember most on Fridays.', 'You remember most on Saturdays.',
]

/** One finding about the nights, in a sentence. Empty when there is no dream yet. */
export function nightsFinding(dreams: Dream[], now = new Date()): string {
  const ready = dreams.filter(isReady)
  if (!ready.length) return ''
  const row = nightsInARow(ready, now)
  if (row >= 3) return plural(row, '{n} night in a row.', '{n} nights in a row.')

  // A day of the week that clearly leads, over the last eight weeks
  const days = [0, 0, 0, 0, 0, 0, 0]
  const recent = [...byNight(ready.filter(d => midnight(now) - midnight(new Date(d.createdAt)) < 56 * DAY)).values()]
  recent.forEach(ds => { days[new Date(ds[0].createdAt).getDay()]++ })
  const ranked = days.map((n, day) => ({ n, day })).sort((a, b) => b.n - a.n)
  if (recent.length >= 6 && ranked[0].n >= 3 && ranked[0].n >= ranked[1].n + 2) return t(MOST_ON[ranked[0].day])

  const nights = byNight(ready)
  let n = 0
  for (let back = 0; back < 14; back++) if (nights.has(key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)))) n++
  if (n >= 2) return t('You remembered {n} of the last 14 nights.', { n })
  if (n === 1) return t('One night remembered in the last two weeks.')
  const quiet = Math.round((midnight(now) - Math.max(...ready.map(d => midnight(new Date(d.createdAt))))) / DAY)
  return plural(quiet, 'It has been quiet for {n} night.', 'It has been quiet for {n} nights.')
}

/** The numbers worth a line under the calendar. A number that is nothing is left out. */
export function nightFacts(dreams: Dream[], now = new Date()): string[] {
  const ready = dreams.filter(isReady)
  const row = nightsInARow(ready, now)
  const lucid = ready.filter(d => d.lucid).length
  return [
    ready.length > 0 ? plural(ready.length, '{n} dream', '{n} dreams') : '',
    row >= 2 ? plural(row, '{n} night in a row', '{n} nights in a row') : '',
    lucid > 0 ? plural(lucid, '{n} lucid', '{n} lucid') : '',
  ].filter(Boolean)
}
