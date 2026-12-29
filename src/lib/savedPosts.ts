// Saved (bookmarked) dreams from the wall. Kept in users/{uid}/saved/{postId} with a small copy of the
// post, so the Bookmarks page can list them without loading the wall. Pure, so tests/savedPosts.test.ts
// can check them.

export interface SavedPost {
  /** The feed post id (same as the dream id) */
  id: string
  authorId: string
  authorName: string
  authorPhoto?: string
  title: string
  /** The start of the dream, for the list */
  text: string
  mood?: string
  /** The dream's picture, a web address or a path on this site only (never a data: URL, it would not fit) */
  imageUrl?: string
  savedAt: string
}

/** What a post on the wall gives to be saved */
export interface SaveablePost {
  id: string
  userId: string
  title: string
  text: string
  mood?: string
  authorName?: string
  authorPhoto?: string
  /** The CSS background of the card: the picture's URL is taken out of it */
  visual?: string
}

const PICTURE = /url\((?:"([^"]+)"|([^")]+))\)/
const realUrl = (u: string | undefined) => (u && /^(https?:\/\/|\/[^/])/.test(u) ? u : undefined)

/** The copy of a post that goes into the saved list */
export function toSaved(post: SaveablePost, savedAt = new Date().toISOString()): SavedPost {
  const picture = post.visual?.match(PICTURE)?.slice(1).find(Boolean)
  const text = post.text.length > 220 ? post.text.slice(0, 220).trimEnd() + '…' : post.text
  const s: SavedPost = {
    id: post.id,
    authorId: post.userId,
    authorName: post.authorName || 'Dreamer',
    title: post.title || 'A dream',
    text,
    savedAt,
  }
  const photo = realUrl(post.authorPhoto)
  const image = realUrl(picture)
  if (photo) s.authorPhoto = photo
  if (image) s.imageUrl = image
  if (post.mood) s.mood = post.mood
  return s
}

/** Newest saved first */
export function newestFirst(list: SavedPost[]): SavedPost[] {
  return [...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

/** "3 saved dreams", "1 saved dream" */
export function savedCount(n: number): string {
  return `${n} saved dream${n === 1 ? '' : 's'}`
}
