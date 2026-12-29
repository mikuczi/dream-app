// Dream matches: "somebody dreamt something close to this".
//
// Compared on the phone. Your own dream never leaves it, private or not. It is held against dreams other
// people shared with everyone (the public wall) and nothing else: never circle posts, never journals.
// Left out: your own posts, people you blocked or who blocked you, posts hidden by moderation, and
// everybody who turned matching off (their posts carry noMatch). Personal pictures (someone who died,
// family, an ex, being naked) never count towards a match and are never named as the reason.
import { THEMES, themesIn } from '../data/themes.ts'
import type { Dream, DreamMood, FeedPost } from '../types/dream'

export interface DreamMatch {
  post: FeedPost
  /** Higher is closer */
  score: number
  /** The pictures you both had, as theme ids, most important first */
  shared: string[]
  /** Symbols you both named that aren't one of the pictures */
  sharedTags: string[]
  sameMood: boolean
}

// Common words in English, German and Polish that say nothing about a dream
const STOP = new Set(('the and was were with that this then there they them their have had what when where which into from just like '
  + 'about could would some very really because been being also only over again your mine felt feel dream dreamt dreamed '
  + 'ich und der die das war mit wie ein eine einen nicht auch dann aber wieder mich mein meine einem traum '
  + 'się nie jak był była było tak ale jest już tylko jeszcze który która które przez mnie mój moja moje sen śnił śniło').split(' '))

const PERSONAL = new Set(THEMES.filter(t => t.personal).map(t => t.id))
const QUIET = new Set(THEMES.filter(t => t.quiet).map(t => t.id))

/** The pictures in a dream that may be compared: everything except the personal ones */
export function comparable(text: string, tags: string[]): string[] {
  return [...new Set(themesIn(text, tags).map(f => f.theme.id))].filter(id => !PERSONAL.has(id))
}

/** Content words: lowercase, at least 4 letters, no common words, a plural "s" dropped */
export function words(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/\p{L}{4,}/gu) ?? []).filter(w => !STOP.has(w)).map(w => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w)))
}

const cleanTag = (t: string) => t.trim().toLowerCase()

export interface MatchOptions {
  me: string
  /** People I blocked, and people who blocked me */
  blocked: Set<string>
  /** At most this many, one per person (their closest dream) */
  max?: number
}

/** How close another person's shared dream is to mine, or null when it doesn't count at all */
export function closeness(mine: { text: string; tags: string[]; mood?: DreamMood }, post: FeedPost): Omit<DreamMatch, 'post'> | null {
  const a = comparable(mine.text, mine.tags)
  const b = comparable(`${post.title} ${post.transcript}`, post.tags ?? [])
  const shared = a.filter(id => b.includes(id))
  const sharedTags = [...new Set(mine.tags.map(cleanTag))]
    .filter(t => t && (post.tags ?? []).some(x => cleanTag(x) === t) && !shared.some(id => id === t || THEMES.find(th => th.id === id)?.the === t))
  const wa = words(mine.text), wb = words(`${post.title} ${post.transcript}`)
  const common = [...wa].filter(w => wb.has(w)).length
  const jaccard = wa.size && wb.size ? common / (wa.size + wb.size - common) : 0
  const sameMood = Boolean(mine.mood && post.mood === mine.mood)
  // A picture counts most; scenery (being on the way, the dark, the night sky) counts half
  const pictures = shared.reduce((s, id) => s + (QUIET.has(id) ? 1 : 2), 0)
  const score = pictures + sharedTags.length * 1.2 + jaccard * 6 + (sameMood ? 0.5 : 0)
  // Words alone only make a match closer, never make one: there has to be a picture or a symbol in common.
  // One quiet picture or one word in common is a coincidence, not a match.
  if (!shared.length && !sharedTags.length) return null
  if (score < 2.4) return null
  return { score: Math.round(score * 100) / 100, shared, sharedTags, sameMood }
}

export function findMatches(dream: Pick<Dream, 'id' | 'transcript' | 'notes' | 'tags' | 'mood' | 'title'>, posts: FeedPost[], opts: MatchOptions): DreamMatch[] {
  const mine = { text: `${dream.title} ${dream.transcript} ${dream.notes ?? ''}`, tags: dream.tags ?? [], mood: dream.mood }
  const best = new Map<string, DreamMatch>()
  for (const post of posts) {
    if (post.visibility !== 'public') continue // never circle posts, and never hidden ones
    if (post.noMatch) continue
    if (!post.authorId || post.authorId === opts.me || opts.blocked.has(post.authorId)) continue
    if (post.dreamId === dream.id) continue
    const c = closeness(mine, post)
    if (!c) continue
    const had = best.get(post.authorId)
    if (!had || c.score > had.score) best.set(post.authorId, { post, ...c })
  }
  return [...best.values()]
    .sort((x, y) => y.score - x.score || y.post.createdAt.localeCompare(x.post.createdAt))
    .slice(0, opts.max ?? 6)
}

/** "water and a house", "water, a house and flying"; falls back to the shared symbols */
export function matchWords(m: Pick<DreamMatch, 'shared' | 'sharedTags'>): string {
  const all = [...m.shared.map(id => THEMES.find(t => t.id === id)!.the), ...m.sharedTags].slice(0, 3)
  return all.length < 2 ? all[0] ?? '' : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`
}

/** The line under a match: "Ada dreamt of water and a house too." */
export function matchLine(m: DreamMatch): string {
  const what = matchWords(m)
  const name = m.post.authorName?.split(' ')[0] || 'Somebody'
  return what ? `${name} dreamt of ${what} too.` : `${name} dreamt something close to this.`
}
