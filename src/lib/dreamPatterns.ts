// The Patterns tab on a dream's page: what is in this dream, and in which of your other dreams it was too.
// Worked out on the phone from what was told. Nothing is sent anywhere.
import { themesIn } from '../data/themes.ts'
import type { Dream } from '../types/dream'

export interface DreamPattern {
  id: string
  label: string
  /** Your other dreams with the same thing in them, newest first */
  also: Dream[]
}

const clean = (tag: string) => tag.trim().toLowerCase()
const ready = (d: Dream) => d.status !== 'transcribing' && d.status !== 'failed'
const themeIds = (d: Dream) => themesIn(`${d.transcript.trim()} ${d.notes ?? ''}`, d.tags).map(f => f.theme.id)

/** Everything in this dream that can come back: its pictures, then its symbols that aren't one of them. Most often first. */
export function patternsOf(dream: Dream, all: Dream[]): DreamPattern[] {
  const others = all.filter(d => d.id !== dream.id && ready(d))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(d => ({ dream: d, themes: themeIds(d), tags: (d.tags ?? []).map(clean) }))
  const found = themesIn(`${dream.transcript.trim()} ${dream.notes ?? ''}`, dream.tags)
  const pictures = found.map(({ theme }) => ({
    id: theme.id, label: theme.label, quiet: Boolean(theme.quiet),
    also: others.filter(o => o.themes.includes(theme.id)).map(o => o.dream),
  }))
  // "ocean" next to Water would say the same thing twice
  const symbols = [...new Set((dream.tags ?? []).map(clean))].filter(tag => tag && !themesIn(tag, [tag]).length).map(tag => ({
    id: `tag-${tag}`, label: tag.charAt(0).toUpperCase() + tag.slice(1), quiet: false,
    also: others.filter(o => o.tags.includes(tag)).map(o => o.dream),
  }))
  return [...pictures, ...symbols]
    .sort((a, b) => b.also.length - a.also.length || Number(a.quiet) - Number(b.quiet))
    .map(({ id, label, also }) => ({ id, label, also }))
}
