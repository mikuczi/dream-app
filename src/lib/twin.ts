// Dream twins: two people whose dreams keep showing the same pictures.
//
// What leaves the phone: up to five picture names ("water", "a forest"), saved on the person's own profile,
// and only after they ask for a twin. They come only from dreams the person shared, never from private ones
// (see twinPictures). No dream, title or feeling is part of it, and personal pictures
// (someone who died, family, an ex) are left out. The comparing itself happens on this phone.
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { saveUserProfile } from './firestore'
import { THEMES } from '../data/themes'
import type { User } from '../types/dream'

export const TWIN_PREVIEW = import.meta.env.VITE_TWIN_PREVIEW === '1'

export interface Findable { uid: string; name: string; username: string; photoURL?: string; pictures: string[] }
export interface Twin extends Findable { shared: string[]; foundAt: number }
interface Kept { twin: Twin | null; passed: string[] }

const the = (id: string) => THEMES.find(t => t.id === id)?.the
/** "water", "water and a forest", "water, a forest and flying" */
export function inWords(ids: string[]): string {
  const w = ids.map(the).filter(Boolean) as string[]
  return w.length < 2 ? w[0] ?? '' : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`
}

/** Twins are for adults. Someone who gave no birthday is asked on the screen itself. */
export function oldEnough(user: User | null, now = new Date()): boolean {
  if (!user?.dob) return true
  const b = new Date(user.dob)
  return new Date(b.getFullYear() + 18, b.getMonth(), b.getDate()) <= now
}

/** Lets others be matched with you, or stops it */
export async function setFindable(uid: string, pictures: string[] | null): Promise<void> {
  if (TWIN_PREVIEW) return
  await saveUserProfile(uid, { twin: { on: Boolean(pictures?.length), pictures: pictures ?? [], at: Date.now() } })
}

async function people(): Promise<Findable[]> {
  if (TWIN_PREVIEW) return (await import('../data/twinPreview')).PEOPLE
  if (!db) throw new Error('offline')
  const snap = await getDocs(query(collection(db, 'users'), where('twin.on', '==', true), limit(300)))
  return snap.docs.map(d => {
    const p = d.data()
    return { uid: d.id, name: String(p.name ?? ''), username: String(p.username ?? ''), photoURL: p.photoURL || undefined, pictures: Array.isArray(p.twin?.pictures) ? p.twin.pictures : [] }
  }).filter(p => p.name)
}

/** How alike two lists are. A picture near the top of both counts most. */
export function alike(mine: string[], theirs: string[]): number {
  return mine.reduce((sum, id, i) => { const j = theirs.indexOf(id); return j < 0 ? sum : sum + 1 / (i + 1) + 1 / (j + 1) }, 0)
}

/** Somebody at random, but the more alike the dreams, the better the chance */
export function pickTwin(mine: string[], all: Findable[], skip: Set<string>, random = Math.random): Twin | null {
  const scored = all.filter(p => !skip.has(p.uid))
    .map(p => ({ p, shared: mine.filter(id => p.pictures.includes(id) && the(id)), score: alike(mine, p.pictures) }))
    .filter(x => x.shared.length)
  // One picture in common is a coincidence; only settle for it when nobody shares two
  const close = scored.filter(x => x.shared.length > 1)
  const pool = close.length ? close : scored
  let roll = random() * pool.reduce((s, x) => s + x.score, 0)
  const hit = pool.find(x => (roll -= x.score) <= 0) ?? pool[pool.length - 1]
  return hit ? { ...hit.p, shared: hit.shared, foundAt: Date.now() } : null
}

const key = (uid: string) => `dj_twin_${uid}`
export function keptTwin(uid: string): Kept {
  try { const k = JSON.parse(localStorage.getItem(key(uid)) ?? 'null'); if (k) return { twin: k.twin ?? null, passed: k.passed ?? [] } } catch { /* start again */ }
  return { twin: null, passed: [] }
}
function keep(uid: string, k: Kept) { localStorage.setItem(key(uid), JSON.stringify({ ...k, passed: k.passed.slice(-200) })) }
export function forgetTwin(uid: string) { localStorage.removeItem(key(uid)) }

/** The twin found earlier, or null once they stopped being findable or share none of the pictures any more */
export async function stillTwin(uid: string): Promise<Twin | null> {
  const { twin, passed } = keptTwin(uid)
  if (!twin || !db || TWIN_PREVIEW) return twin
  const theirs = (await getDoc(doc(db, 'users', twin.uid))).data()?.twin
  const shared = theirs?.on && Array.isArray(theirs.pictures) ? twin.shared.filter(id => theirs.pictures.includes(id)) : []
  const next = shared.length ? { ...twin, shared } : null
  keep(uid, { twin: next, passed: next ? passed : [...passed, twin.uid] })
  return next
}

/** Finds somebody new, never someone you blocked. Whoever was shown before is not shown again until everybody has been. */
export async function findTwin(uid: string, mine: string[], blocked: ReadonlySet<string>): Promise<Twin | null> {
  const { twin, passed } = keptTwin(uid)
  const all = (await people()).filter(p => !blocked.has(p.uid))
  const seen = twin ? [...passed, twin.uid] : passed
  const next = pickTwin(mine, all, new Set([uid, ...seen]))
  if (next) { keep(uid, { twin: next, passed: seen }); return next }
  // Everybody has been shown: start over, but not with the one on the screen
  const again = pickTwin(mine, all, new Set([uid, ...(twin ? [twin.uid] : [])]))
  if (again) { keep(uid, { twin: again, passed: twin ? [twin.uid] : [] }); return again }
  return twin && all.some(p => p.uid === twin.uid) ? twin : null
}
