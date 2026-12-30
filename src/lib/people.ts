// Finding people, like on Instagram. Pure helpers (no database), tested in tests/people.test.ts.
//
// What other people can find: the public card in profiles/{uid} (lib/peopleSearch.ts). It holds only what a
// profile already shows (name, username, photo) plus how many dreams the person shared with everyone and the
// pictures in those dreams. Never an email, a birthday, a private or circle dream, or a personal picture.
import { t, plural, uiLang } from './i18n.ts'
import { THEMES, themesIn } from '../data/themes.ts'
import type { Dream } from '../types/dream'

/** A person as search shows them */
export interface FoundPerson {
  uid: string
  name: string
  username: string
  photoURL?: string
  /** Dreams they shared with everyone */
  dreams?: number
  /** Pictures in those dreams (theme ids), most frequent first */
  themes?: string[]
}

/** The public card saved for each person who can be found */
export interface PublicCard {
  name: string
  username: string
  photoURL: string | null
  findable: string[]
  dreams: number
  themes: string[]
}

/** Lowercase, no accents: how names are compared when people search */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[łŁ]/g, 'l').toLowerCase().trim()
}

/**
 * The beginnings of every word of a name and username ("ja", "jan", "ko", "kow"…), stored on the card so
 * people can be found as they type. Only words already shown on the profile.
 */
export function findableKeys(name: string, username: string): string[] {
  const n = fold(name)
  const words = [...n.split(/[^a-z0-9]+/), fold(username), n.replace(/[^a-z0-9]/g, '')]
  const keys = new Set<string>()
  for (const w of words) for (let i = 1; i <= Math.min(w.length, 20); i++) keys.add(w.slice(0, i))
  return [...keys].slice(0, 120)
}

/** The first typed word, as a findable key */
export function searchKey(text: string): string {
  return fold(text).replace(/^@/, '').split(/\s+/)[0].replace(/[^a-z0-9_]/g, '').slice(0, 20)
}

/** Keeps people matching every typed word (from the start of a word), best matches first */
export function rankPeople<P extends FoundPerson>(people: P[], text: string): P[] {
  const q = fold(text).replace(/^@/, '')
  const words = q.split(/\s+/).map(w => w.replace(/[^a-z0-9_]/g, '')).filter(Boolean)
  const key = words[0] ?? ''
  const parts = (p: FoundPerson) => [fold(p.username), ...fold(p.name).split(/[^a-z0-9]+/), fold(p.name).replace(/[^a-z0-9]/g, '')]
  const score = (p: FoundPerson) => (fold(p.username).startsWith(key) ? 0 : 1) + (fold(p.name).startsWith(q) ? 0 : 1)
  return people
    .filter(p => words.length > 0 && words.every(w => parts(p).some(part => part.startsWith(w))))
    .sort((a, b) => score(a) - score(b) || (b.dreams ?? 0) - (a.dreams ?? 0) || a.name.localeCompare(b.name))
}

const PERSONAL = new Set(THEMES.filter(t => t.personal).map(t => t.id))
const the = (id: string) => THEMES.find(t => t.id === id)?.the
/** On its own after the count: "water" (in Polish the name, not the "o wodzie" form) */
const named = (id: string) => uiLang() === 'pl' ? THEMES.find(t => t.id === id)?.label.toLowerCase() : the(id)

/** The pictures in some dreams, most frequent first. Personal ones (someone who died, an ex…) never count. */
export function topThemes(dreams: Pick<Dream, 'title' | 'transcript' | 'tags'>[], max = 5): string[] {
  const count = new Map<string, number>()
  for (const d of dreams) {
    const ids = new Set(themesIn(`${d.title} ${d.transcript}`, d.tags ?? []).map(f => f.theme.id))
    ids.forEach(id => { if (!PERSONAL.has(id)) count.set(id, (count.get(id) ?? 0) + 1) })
  }
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, max).map(([id]) => id)
}

/** The card other people can find. Built only from dreams shared with everyone. */
export function publicCard(user: { name: string; username: string; photoURL?: string | null }, dreams: Dream[]): PublicCard {
  const shared = dreams.filter(d => d.visibility === 'public')
  return {
    name: user.name.slice(0, 60),
    username: user.username.slice(0, 20),
    // A web address only: a photo kept inside the app (data:) is too big for a card and stays on the phone
    photoURL: user.photoURL && /^https?:\/\//.test(user.photoURL) ? user.photoURL : null,
    findable: findableKeys(user.name, user.username),
    dreams: shared.length,
    themes: topThemes(shared),
  }
}

/** "water", "water and flying", "water, a house and flying" */
export function themeWords(ids: string[], max = 2): string {
  const w = ids.slice(0, max).map(the).filter(Boolean) as string[]
  return w.length < 2 ? w[0] ?? '' : t('{list} and {last}', { list: w.slice(0, -1).join(', '), last: w[w.length - 1] })
}

/** The short line under a name: "12 dreams · water, flying" */
export function personLine(p: Pick<FoundPerson, 'dreams' | 'themes'>): string {
  const n = p.dreams ?? 0
  const count = n === 0 ? t('No shared dreams yet') : plural(n, '{n} dream', '{n} dreams')
  const pics = (p.themes ?? []).slice(0, 2).map(named).filter(Boolean).join(', ')
  return pics ? `${count} · ${pics}` : count
}

export interface SimilarPerson extends FoundPerson { shared: string[]; score: number }

/**
 * People whose shared dreams have the same pictures as mine. Compared on this phone: my own pictures
 * (from all my dreams, private included) never leave it. A picture high on both lists counts most.
 * One picture in common is a coincidence, so it takes two, unless nobody shares two.
 */
export function similarPeople(mine: string[], people: FoundPerson[], skip: Set<string>, max = 6): SimilarPerson[] {
  const scored = people
    .filter(p => !skip.has(p.uid) && (p.dreams ?? 0) > 0)
    .map(p => {
      const theirs = p.themes ?? []
      const shared = mine.filter(id => theirs.includes(id))
      const score = mine.reduce((s, id, i) => { const j = theirs.indexOf(id); return j < 0 ? s : s + 1 / (i + 1) + 1 / (j + 1) }, 0)
      return { ...p, shared, score }
    })
    .filter(p => p.shared.length > 0)
  const close = scored.filter(p => p.shared.length > 1)
  return (close.length ? close : scored).sort((a, b) => b.score - a.score || (b.dreams ?? 0) - (a.dreams ?? 0)).slice(0, max)
}

/**
 * Suggested for you, like on Instagram: shown before anything is typed. People who dream like me come
 * first; the rest of the list is filled with people who share the most, then those with a photo, so the
 * list is never empty while there is anyone else in the app.
 */
export function suggestedPeople(mine: string[], people: FoundPerson[], skip: Set<string>, max = 12): SimilarPerson[] {
  const near = mine.length ? similarPeople(mine, people, skip, max) : []
  const taken = new Set([...skip, ...near.map(p => p.uid)])
  const rest = people
    .filter(p => !taken.has(p.uid))
    .sort((a, b) => (b.dreams ?? 0) - (a.dreams ?? 0) || Number(!!b.photoURL) - Number(!!a.photoURL) || a.name.localeCompare(b.name))
    .map(p => ({ ...p, shared: [] as string[], score: 0 }))
  return [...near, ...rest].slice(0, max)
}

/** The small line under a suggested person */
export function suggestionLine(p: SimilarPerson): string {
  if (p.shared.length) return t('Also dreams of {what}', { what: themeWords(p.shared, 2) })
  return (p.dreams ?? 0) > 0 ? personLine(p) : t('New on Speak with Dreams')
}

// ── Recent searches: kept on this phone only, like Instagram's "Recent" ──

export interface RecentPerson { uid: string; name: string; username: string; photoURL?: string }

export const RECENT_MAX = 12

/** Puts someone on top of the recent list (once) */
export function addRecent(list: RecentPerson[], p: RecentPerson): RecentPerson[] {
  const { uid, name, username, photoURL } = p
  return [{ uid, name, username, ...(photoURL ? { photoURL } : {}) }, ...list.filter(r => r.uid !== uid)].slice(0, RECENT_MAX)
}

export function removeRecent(list: RecentPerson[], uid: string): RecentPerson[] {
  return list.filter(r => r.uid !== uid)
}
