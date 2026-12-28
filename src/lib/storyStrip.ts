// The story strip on the wall: who has a dream story out right now, and in what order.
// People you follow come first, then everybody else with a public story. Blocked people never show.
import type { FeedPost } from '../types/dream'

export interface StoryAuthor {
  uid: string
  name: string
  photo?: string
  followed: boolean
  /** This person's live stories, oldest first (the order they are played in). */
  posts: FeedPost[]
}

interface StripOptions {
  me?: string
  following: Set<string>
  blocked: Set<string>
  /** Ids never shown as real people (the demo build's example people). */
  skip?: Set<string>
  now?: number
}

const time = (iso?: string) => (iso ? new Date(iso).getTime() : 0)

export function canSeeStory(p: FeedPost, o: StripOptions): boolean {
  const now = o.now ?? Date.now()
  if (!p.inStory || time(p.storyExpiresAt) <= now) return false
  if ((p.visibility as string) === 'hidden') return false
  if (p.authorId === o.me || o.blocked.has(p.authorId) || o.skip?.has(p.authorId)) return false
  // A circle story is for the circle and for the people who follow the author (Miki, 28 Dec 2026).
  // firestore.rules decides the same way, and closes it for followers when the 24 hours are over.
  return p.visibility === 'public'
    || (p.visibility === 'circle' && !!o.me && ((p.audience ?? []).includes(o.me) || o.following.has(p.authorId)))
}

export function buildStoryStrip(posts: FeedPost[], o: StripOptions): StoryAuthor[] {
  const seen = new Set<string>()
  const byAuthor = new Map<string, StoryAuthor>()
  for (const p of posts) {
    if (seen.has(p.id) || !canSeeStory(p, o)) continue
    seen.add(p.id)
    const a = byAuthor.get(p.authorId)
      ?? { uid: p.authorId, name: p.authorName || 'Dreamer', photo: p.authorPhoto, followed: o.following.has(p.authorId), posts: [] }
    a.posts.push(p)
    byAuthor.set(p.authorId, a)
  }
  const authors = [...byAuthor.values()]
  for (const a of authors) a.posts.sort((x, y) => time(x.createdAt) - time(y.createdAt))
  const newest = (a: StoryAuthor) => time(a.posts[a.posts.length - 1]?.createdAt)
  return authors.sort((a, b) => Number(b.followed) - Number(a.followed) || newest(b) - newest(a))
}
