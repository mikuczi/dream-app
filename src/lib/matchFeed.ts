// Where dream matches come from: the public wall, read like the wall reads it. See lib/matches.ts for the rules.
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { findMatches, type DreamMatch } from './matches'
import type { Dream, FeedPost } from '../types/dream'

export const MATCH_PREVIEW = import.meta.env.VITE_MATCH_PREVIEW === '1'

const POOL_SIZE = 200
const FRESH_MS = 5 * 60 * 1000
let pool: { at: number; posts: FeedPost[] } | null = null

/** The newest dreams shared with everyone. Kept for five minutes, so opening dreams doesn't read the wall each time. */
async function publicPool(): Promise<FeedPost[]> {
  if (MATCH_PREVIEW) return (await import('../data/matchPreview')).PREVIEW_POSTS
  if (!db) return []
  if (pool && Date.now() - pool.at < FRESH_MS) return pool.posts
  // Uses the feed index (visibility, createdAt) that the wall already uses
  const snap = await getDocs(query(collection(db, 'feed'), where('visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(POOL_SIZE)))
  pool = { at: Date.now(), posts: snap.docs.map(d => d.data() as FeedPost) }
  return pool.posts
}

/**
 * Did this person block me? Needs the rule that lets me check my own entry in their blocked list
 * (firestore.rules, users/{uid}/blocked/{bid}). If the answer can't be read, they count as blocked:
 * nobody is ever offered to someone they shut out.
 */
async function blockedMe(them: string, me: string): Promise<boolean> {
  if (MATCH_PREVIEW || !db) return false
  try {
    return (await getDoc(doc(db, 'users', them, 'blocked', me))).exists()
  } catch {
    return true
  }
}

export async function loadMatches(dream: Dream, me: string, blocked: Set<string>, max = 6): Promise<DreamMatch[]> {
  const posts = await publicPool()
  // A few extra, in case some of them blocked me
  const near = findMatches(dream, posts, { me, blocked, max: max + 4 })
  const shut = await Promise.all(near.map(m => blockedMe(m.post.authorId, me)))
  return near.filter((_, i) => !shut[i]).slice(0, max)
}

/** Turning matching off (or on again) also marks every dream I already shared, so nobody gets them as a match. */
export async function setMatchable(uid: string, on: boolean): Promise<void> {
  if (MATCH_PREVIEW || !db) return
  const mine = await getDocs(query(collection(db, 'feed'), where('authorId', '==', uid)))
  for (let i = 0; i < mine.docs.length; i += 400) {
    const batch = writeBatch(db)
    mine.docs.slice(i, i + 400).forEach(d => batch.update(d.ref, { noMatch: !on }))
    await batch.commit()
  }
  pool = null
}
