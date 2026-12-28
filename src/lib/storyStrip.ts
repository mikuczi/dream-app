// The story strip on the wall: whose dreams you can play as stories, and in what order.
// People you follow come first, then people who follow you, then everybody else. Somebody without
// a story out right now shows up with the dreams they shared with everyone. Blocked people never show.
import type { FeedPost } from '../types/dream'

export interface StoryAuthor {
  uid: string
  name: string
  photo?: string
  followed: boolean
  /** This person's stories, or else dreams they shared with everyone. Oldest first, the order they are played in. */
  posts: FeedPost[]
}

interface StripOptions {
  me?: string
  following: Set<string>
  /** People who follow this viewer: right after the ones they follow. */
  followers?: Set<string>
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

/** Dreams played for somebody without a story out: only the newest few */
const SHARED_EACH = 5

/** `shared` are dreams from the wall. Only the ones shared with everyone are used, and only for people without a live story. */
export function buildStoryStrip(posts: FeedPost[], o: StripOptions, shared: FeedPost[] = []): StoryAuthor[] {
  const seen = new Set<string>()
  const byAuthor = new Map<string, StoryAuthor>()
  const add = (p: FeedPost) => {
    if (seen.has(p.id)) return
    seen.add(p.id)
    const a = byAuthor.get(p.authorId)
      ?? { uid: p.authorId, name: p.authorName || 'Dreamer', photo: p.authorPhoto, followed: o.following.has(p.authorId), posts: [] }
    a.posts.push(p)
    byAuthor.set(p.authorId, a)
  }
  posts.filter(p => canSeeStory(p, o)).forEach(add)
  const live = new Set(byAuthor.keys())
  shared
    .filter(p => p.visibility === 'public' && !live.has(p.authorId) && p.authorId !== o.me && !o.blocked.has(p.authorId) && !o.skip?.has(p.authorId))
    .sort((x, y) => time(y.createdAt) - time(x.createdAt))
    .forEach(p => { if ((byAuthor.get(p.authorId)?.posts.length ?? 0) < SHARED_EACH) add(p) })
  const authors = [...byAuthor.values()]
  for (const a of authors) a.posts.sort((x, y) => time(x.createdAt) - time(y.createdAt))
  const newest = (a: StoryAuthor) => time(a.posts[a.posts.length - 1]?.createdAt)
  const rank = (a: StoryAuthor) => (a.followed ? 0 : o.followers?.has(a.uid) ? 2 : 4) + (live.has(a.uid) ? 0 : 1)
  return authors.sort((a, b) => rank(a) - rank(b) || newest(b) - newest(a))
}
