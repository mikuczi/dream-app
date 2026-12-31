// The dreamer's earlier dreams, counted on the phone for a reading: numbers, titles and symbols, never the words
// of those dreams. The reader may only say "this keeps coming back" when it is counted here (backend/series.js).
import type { Dream, DreamMood } from '../types/dream'
import { returning, told } from './reading.ts'

/** From here on a comparison means something; under it the reader says it is only a hint */
export const ENOUGH_DREAMS = 10

export interface DreamSeries {
  /** Earlier dreams, not counting this one */
  total: number
  /** From the oldest of them to this one */
  days: number
  /** What is in this dream and was in earlier ones too, this one counted */
  back: { label: string; n: number }[]
  moods: Partial<Record<DreamMood, number>>
  /** The newest few */
  last: { date: string; title: string; mood?: DreamMood; tags: string[] }[]
}

/** Undefined when this is the first dream. `dreams` are the ones patterns may use (the free plan: 30 days). */
export function seriesOf(dream: Dream, dreams: Dream[]): DreamSeries | undefined {
  const at = new Date(dream.createdAt).getTime()
  // Dreams with a crisis in them stay out: nobody wants those counted back at them
  const earlier = dreams.filter(d => d.id !== dream.id && !d.supportNote && new Date(d.createdAt).getTime() <= at)
  const list = told(earlier)
  if (!list.length) return undefined

  const all = told([dream, ...earlier])
  const themes = returning(all).filter(r => r.in.length > 1 && r.in.some(t => t.dream.id === dream.id)).map(r => ({ label: r.theme.the, n: r.in.length }))
  // Their own symbols too, when a dream has the same one word for word
  const tags = [...new Set(dream.tags.map(t => t.toLowerCase()))]
    .map(tag => ({ label: tag, n: 1 + list.filter(t => t.dream.tags.some(x => x.toLowerCase() === tag)).length }))
    .filter(t => t.n > 1 && !themes.some(x => x.label.includes(t.label)))
  const moods: DreamSeries['moods'] = {}
  for (const { dream: d } of list) if (d.mood) moods[d.mood] = (moods[d.mood] ?? 0) + 1

  return {
    total: list.length,
    days: Math.max(1, Math.round((at - new Date(list[list.length - 1].dream.createdAt).getTime()) / 864e5)),
    back: [...themes, ...tags].sort((a, b) => b.n - a.n).slice(0, 8),
    moods,
    last: list.slice(0, 6).map(({ dream: d }) => ({ date: d.createdAt.slice(0, 10), title: d.title.slice(0, 80), ...(d.mood ? { mood: d.mood } : {}), tags: d.tags.slice(0, 6) })),
  }
}
