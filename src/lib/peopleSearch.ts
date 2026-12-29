// People search, like on Instagram: the database side. The rules are in lib/people.ts and firestore.rules.
//
// Search reads only profiles/{uid}: a public card each person writes for themselves (name, username, photo,
// shared-dream count and pictures). It never reads users/{uid}, which also holds the email.
// Turning "Let people find me" off deletes the card, so the person can't be found or suggested.
import { collection, deleteDoc, doc, getDocs, limit, query, setDoc, where, orderBy } from 'firebase/firestore'
import { db } from './firebase'
import { publicCard, rankPeople, searchKey, similarPeople, suggestedPeople, type FoundPerson, type PublicCard, type RecentPerson, type SimilarPerson } from './people'
import type { Dream, FeedPost } from '../types/dream'

export const PEOPLE_PREVIEW = import.meta.env.VITE_PEOPLE_PREVIEW === '1'

const preview = () => import('../data/peoplePreview')

function toPerson(uid: string, p: Record<string, unknown>): FoundPerson | null {
  if (!p.name || p.disabled) return null
  return {
    uid,
    name: String(p.name),
    username: String(p.username ?? ''),
    photoURL: typeof p.photoURL === 'string' && p.photoURL ? p.photoURL : undefined,
    dreams: typeof p.dreams === 'number' ? p.dreams : 0,
    themes: Array.isArray(p.themes) ? p.themes.filter((t): t is string => typeof t === 'string') : [],
  }
}

// ── My own card ──

const KEY_CARD = (uid: string) => `dj_card_${uid}`

/** Saves my public card, only when something on it changed (so it's one small write now and then) */
export async function savePublicCard(uid: string, user: { name: string; username: string; photoURL?: string | null }, dreams: Dream[]): Promise<void> {
  if (PEOPLE_PREVIEW || !db || !user.name) return
  const card = publicCard(user, dreams)
  const sig = JSON.stringify(card)
  if (localStorage.getItem(KEY_CARD(uid)) === sig) return
  await setDoc(doc(db, 'profiles', uid), { ...card, updatedAt: Date.now() })
  localStorage.setItem(KEY_CARD(uid), sig)
}

/** "Let people find me" off: the card goes, so search and suggestions can't show me */
export async function removePublicCard(uid: string): Promise<void> {
  localStorage.removeItem(KEY_CARD(uid))
  if (PEOPLE_PREVIEW || !db) return
  await deleteDoc(doc(db, 'profiles', uid))
}

// ── Finding people ──

/** Leaves out me and anyone I blocked. (When blocking from the brand-kit branch is merged, also check
 * whether they blocked me, the way lib/matchFeed.ts does on astro-matches.) */
function withoutBlocked<P extends FoundPerson>(people: P[], me: string | undefined, blocked: Set<string>): P[] {
  return people.filter(p => p.uid !== me && !blocked.has(p.uid))
}

/** People whose name or username starts with what was typed */
export async function searchPeople(text: string, me: string | undefined, blocked: Set<string>, max = 20): Promise<FoundPerson[]> {
  const key = searchKey(text)
  if (!key) return []
  if (PEOPLE_PREVIEW) {
    const { PEOPLE } = await preview()
    await new Promise(r => setTimeout(r, 250)) // feels like the network, so the loading rows get seen
    return rankPeople(PEOPLE.filter(p => p.uid !== me && !blocked.has(p.uid)), text).slice(0, max)
  }
  if (!db) return []
  const cards = collection(db, 'profiles')
  const [byKey, byName] = await Promise.all([
    getDocs(query(cards, where('findable', 'array-contains', key), limit(max * 2))).catch(() => null),
    getDocs(query(cards, where('username', '>=', key), where('username', '<=', key + ''), limit(max))).catch(() => null),
  ])
  if (!byKey && !byName) throw new Error('search failed')
  const found = new Map<string, FoundPerson>()
  for (const snap of [byKey, byName]) snap?.docs.forEach(d => { const p = toPerson(d.id, d.data()); if (p) found.set(d.id, p) })
  return withoutBlocked(rankPeople([...found.values()], text).slice(0, max), me, blocked)
}

/** People who shared dreams with the same pictures as mine. Up to 200 cards are compared on the phone. */
export async function suggestPeople(myThemes: string[], me: string | undefined, skip: Set<string>, max = 6): Promise<SimilarPerson[]> {
  if (!myThemes.length) return []
  let pool: FoundPerson[]
  if (PEOPLE_PREVIEW) pool = (await preview()).PEOPLE
  else {
    if (!db) return []
    const snap = await getDocs(query(collection(db, 'profiles'), where('dreams', '>', 0), orderBy('dreams', 'desc'), limit(200)))
    pool = snap.docs.map(d => toPerson(d.id, d.data())).filter((p): p is FoundPerson => p !== null)
  }
  const near = similarPeople(myThemes, pool, new Set([...skip, ...(me ? [me] : [])]), max + 4)
  return withoutBlocked(near, me, new Set()).slice(0, max)
}

/**
 * Suggested for you, shown before anything is typed: people who dream like me first, then everyone else
 * who made a card lately. One read of up to 200 cards; never empty while anyone else is in the app.
 */
export async function suggestForMe(myThemes: string[], me: string | undefined, skip: Set<string>, max = 12): Promise<SimilarPerson[]> {
  let pool: FoundPerson[]
  if (PEOPLE_PREVIEW) pool = (await preview()).PEOPLE
  else {
    if (!db) return []
    const cards = collection(db, 'profiles')
    const snap = await getDocs(query(cards, orderBy('updatedAt', 'desc'), limit(200)))
      .catch(() => getDocs(query(cards, limit(200))))
    pool = snap.docs.map(d => toPerson(d.id, d.data())).filter((p): p is FoundPerson => p !== null)
  }
  return suggestedPeople(myThemes, pool, new Set([...skip, ...(me ? [me] : [])]), max)
}

// ── A person's profile ──

export interface ProfileCard { name: string; username: string; photoURL?: string; zodiacSign?: string }

/** Preview people: their card and shared dreams, for the profile screen */
export async function previewProfile(uid: string): Promise<{ profile: ProfileCard; dreams: FeedPost[] } | null> {
  if (!PEOPLE_PREVIEW) return null
  const { PEOPLE, POSTS } = await preview()
  const p = PEOPLE.find(x => x.uid === uid)
  if (!p) return null
  return { profile: { name: p.name, username: p.username, photoURL: p.photoURL, zodiacSign: p.sign }, dreams: POSTS.filter(d => d.authorId === uid) }
}

/** Everything this person shared with everyone, newest first. Never circle posts. */
export async function fetchSharedDreams(uid: string, max = 60): Promise<FeedPost[]> {
  if (!db) return []
  const snap = await getDocs(query(collection(db, 'feed'), where('authorId', '==', uid), where('visibility', '==', 'public'), limit(max)))
  return snap.docs.map(d => d.data() as FeedPost).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

// ── Recent searches, on this phone only ──

const KEY_RECENT = (uid: string) => `dj_recent_people_${uid}`

export function loadRecent(uid: string): RecentPerson[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_RECENT(uid)) ?? '[]')
    return Array.isArray(raw) ? raw.filter(r => r && typeof r.uid === 'string' && typeof r.name === 'string') : []
  } catch { return [] }
}

export function storeRecent(uid: string, list: RecentPerson[]) {
  if (list.length) localStorage.setItem(KEY_RECENT(uid), JSON.stringify(list))
  else localStorage.removeItem(KEY_RECENT(uid))
}

export type { PublicCard }
