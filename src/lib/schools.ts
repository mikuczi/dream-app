// Which school of dream reading suits this dream and this person, and what it still has to ask.
// How each school works is in backend/schools/<name>/SKILL.md; here is only the choosing. Nothing is sent anywhere.
import { SCHOOL_SKILLS, type SchoolSkill } from '../data/schoolSkills.ts'
import { themesIn } from '../data/themes.ts'
import type { Dream, DreamChatMessage, Framework } from '../types/dream'
import { answersOf, type DreamerProfile, type Fit } from './dreamerProfile.ts'
import { ENOUGH_DREAMS, type DreamSeries } from './series.ts'
import { t as tr } from './i18n.ts'

export type School = Framework | 'stars'
export const SCHOOLS = SCHOOL_SKILLS.map(s => s.id as School)
const BY_ID = new Map(SCHOOL_SKILLS.map(s => [s.id, s]))
export const skillOf = (id: School): SchoolSkill => BY_ID.get(id)!

export interface Suggestion {
  school: School
  score: number
  /** Why this one, for this dream: shown on the button */
  why?: string
}

export interface Known {
  dream: Pick<Dream, 'transcript' | 'tags' | 'mood' | 'recurring'>
  profile?: DreamerProfile
  series?: DreamSeries
  /** A birthday is known, so the stars can be read */
  born?: boolean
  /** How much they already told the reader about this dream */
  answers?: number
}

/** Answers under a school's readings before its record counts for anything */
const ENOUGH_ANSWERS = 3

/** Every school for this dream, the best one first */
export function rankSchools({ dream, profile, series, born, answers = 0 }: Known): Suggestion[] {
  const themes = new Set(themesIn(dream.transcript, dream.tags).map(f => f.theme.id))
  const has = (...ids: string[]) => ids.some(id => themes.has(id))
  const hard = dream.mood === 'scary' || dream.mood === 'anxious'
  const comesBack = Boolean(dream.recurring || profile?.themes?.some(t => themes.has(THEME_OF[t] ?? t)))
  const long = dream.transcript.length > 500

  const score = new Map<School, { n: number; why?: string }>(SCHOOLS.map(s => [s, { n: 0 }]))
  const add = (school: School, n: number, why?: string) => {
    const s = score.get(school)
    if (!s) return
    s.n += n
    // The strongest reason is the one worth saying
    if (why && !s.why) s.why = tr(why)
  }

  // What is in the dream
  if (dream.mood === 'scary') add('nightmare', 6, comesBack ? 'It keeps coming back and it’s frightening' : 'It was a frightening one')
  else if (dream.mood === 'anxious' && comesBack) add('nightmare', 4, 'It keeps coming back')
  if (comesBack) add('jungian', 3, 'It keeps coming back')
  if (has('animal', 'stranger', 'mirror', 'child', 'forest')) add('jungian', 2, 'Somebody or something is in it that you don’t know yet')
  if (has('stranger', 'animal', 'mirror', 'house')) add('gestalt', 3, 'Something in it has a side of its own')
  // Giving a voice to terror or to somebody they lost can hurt, and nobody sits next to them (docs/dream-research)
  if (dream.mood === 'scary' || has('gone', 'ending')) add('gestalt', -10)
  // Somebody they lost: about the two of them, not about what a dead person means in an old list
  if (has('gone')) { add('jungian', 4, 'Somebody you miss is in it'); add('continuity', 6, 'You carry them with you in the day'); add('symbolic', -4) }
  if (has('exam', 'late', 'falling', 'chased')) add('adlerian', 3, 'It looks like a rehearsal')
  if (has('lost', 'house', 'flying', 'journey', 'dark')) add('existential', 3, 'The place says a lot in this one')
  if (has('teeth', 'water', 'flying', 'falling', 'fire', 'animal', 'naked', 'ending')) add('symbolic', 3, 'The old books knew these pictures')
  if (has('teeth', 'falling', 'chased', 'exam')) add('neuroscience', 2, 'Almost everybody has this one')
  if (has('past', 'naked', 'family')) add('freudian', 2, 'There’s somebody in it who matters')
  if (long) add('narrative', 2, 'It’s a long one, with a turn in it')

  // What is known about them
  if (answers >= 2) add('freudian', 2, 'You’ve told me what it reminds you of')
  if (profile?.onMind) { add('continuity', 1); add('adlerian', 1) }
  if (series) {
    if (series.back.length) add('continuity', 3, tr('{what}: {n} times now', { what: `${series.back[0].label[0].toUpperCase()}${series.back[0].label.slice(1)}`, n: series.back[0].n }))
    add('continuity', series.total >= ENOUGH_DREAMS ? 2 : 0)
  } else add('continuity', -4) // nothing to count yet
  if (!answers && !profile?.about) add('group', 2, 'I don’t know you yet, and it doesn’t need to')
  if (!born) add('stars', -2)
  if (!hard && !comesBack) add('nightmare', -8) // nothing to repair

  // What they like, and what has been right about them so far
  if (profile?.lens) add(profile.lens, 2, 'The way you picked')
  for (const [school, f] of Object.entries(profile?.fits ?? {}) as [Framework, Fit][]) {
    const of = answersOf(f)
    if (of >= ENOUGH_ANSWERS) add(school, (f.yes / of - 0.5) * 6, f.yes / of > 0.6 ? tr('Right about you {yes} of {of} times', { yes: f.yes, of }) : undefined)
  }

  const order = new Map(SCHOOLS.map((s, i) => [s, i]))
  return SCHOOLS.map(school => ({ school, score: score.get(school)!.n, why: score.get(school)!.why }))
    .sort((a, b) => b.score - a.score || order.get(a.school)! - order.get(b.school)!)
}

/** The portrait's word for a dream that comes back, and the theme that finds it in a dream */
const THEME_OF: Record<string, string> = { dead: 'gone', late: 'late' }

/** The one thing a school has to ask first. Null when they already talked about this dream, or it needs nothing. */
export function askFirst(school: School, answers: number): NonNullable<SchoolSkill['first']> | null {
  // The safety question of a nightmare is always asked: it isn't about reading better
  if (answers > 0 && school !== 'nightmare') return null
  return skillOf(school).first ?? null
}

/** The answer after which a school leaves the dream alone, in English or in the language it was tapped in */
export const isStop = (school: Framework, text: string): boolean => {
  const on = skillOf(school).first?.stop?.on
  return Boolean(on && (text === on || text === tr(on)))
}

/** They said it really happened, so this dream isn't read at all: no school is offered under it any more */
export const leftAlone = (chat: Pick<DreamChatMessage, 'role' | 'text' | 'waitsFor'>[]): boolean => chat.some((m, i) => {
  const asked = chat[i - 1]?.waitsFor
  return Boolean(m.role === 'user' && asked && isStop(asked, m.text))
})

/**
 * What they were asked about themselves lately, so the reader doesn't ask it again in the next chat.
 * What is on somebody's mind goes stale in weeks, a home or a family in half a year (docs/dream-research/e-person.md).
 */
export function askedLately(dreams: Pick<Dream, 'chat'>[], now = Date.now()): string[] {
  const fresh = (id: string, at: string) => now - new Date(at).getTime() < (id === 'on_mind' ? 21 : 180) * 864e5
  return [...new Set(dreams.flatMap(d => (d.chat ?? []).flatMap(m => (m.question && fresh(m.question, m.at) ? m.question : []))))]
}
