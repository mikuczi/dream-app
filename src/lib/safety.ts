// Keeping the shared part of the app safe: report a dream, block a person, and stop the worst words
// before they are shared. Reports are read in the admin dashboard (Wall → Reported).
import { translatedFields } from './i18nFields.ts'
import { arrayRemove, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore'
import { db } from './firebase'
import { unfollowUser } from './firestore'

export const REPORT_REASONS = [
  { id: 'hate', label: 'Hateful or threatening' },
  { id: 'sexual', label: 'Sexual' },
  { id: 'harassment', label: 'About a real person, or harassing' },
  { id: 'self-harm', label: 'Someone may be in danger' },
  { id: 'spam', label: 'Spam or fake' },
  { id: 'other', label: 'Something else' },
] as const
translatedFields([...REPORT_REASONS], ['label'])
export type ReportReason = typeof REPORT_REASONS[number]['id']

/** One report per person and post (or person), so sending it again changes nothing. */
export async function report(from: string, about: { authorId: string; postId?: string }, reason: ReportReason): Promise<void> {
  if (!db) throw new Error('offline')
  await setDoc(doc(db, 'reports', `${about.postId ?? about.authorId}_${from}`), {
    reporterId: from,
    authorId: about.authorId,
    postId: about.postId ?? null,
    reason,
    status: 'open',
    createdAt: new Date().toISOString(),
  })
}

/** Blocked people's dreams disappear from yours, you stop following each other, and you leave their circle. */
export async function block(me: string, them: string): Promise<void> {
  if (!db) throw new Error('offline')
  await setDoc(doc(db, 'users', me, 'blocked', them), { createdAt: new Date().toISOString() })
  await unfollowUser(me, them).catch(() => {})
  await deleteDoc(doc(db, 'users', me, 'followers', them)).catch(() => {})
  await updateDoc(doc(db, 'users', them, 'circles', 'default'), { memberIds: arrayRemove(me) }).catch(() => {})
}

export async function unblock(me: string, them: string): Promise<void> {
  if (db) await deleteDoc(doc(db, 'users', me, 'blocked', them))
}

export function subscribeBlocked(me: string, onUpdate: (uids: Set<string>) => void): () => void {
  if (!db) return () => {}
  return onSnapshot(collection(db, 'users', me, 'blocked'),
    snap => onUpdate(new Set(snap.docs.map(d => d.id))),
    err => console.warn('[blocked] could not load:', err.code))
}

// Slurs, and sexual words next to children. English, German and Polish. Only checked when something
// is shared; a private dream can hold any word. Reports catch what this misses.
const NEVER = /\b(n[i1]gg(er|a)s?|f[a4]gg?ots?|k[i1]kes?|sp[i1]cs?|ch[i1]nks?|tr[a4]nn(y|ies)|kanaken?|neger|judensau|schwuchteln?|peda[lł]y?|czarnuchy?|[zż]ydki)\b/iu
const CHILD = /\b(child(ren)?|kids?|minors?|toddlers?|kind(er)?|dzieck\w*|dzieci\w*|underage|minderj[aä]hrig\w*|nieletni\w*)\b/iu
const SEXUAL = /\b(sex\w*|porn\w*|nudes?|rap(e|ed|ing)|fuck\w*|fick\w*|vergewaltig\w*|gwa[lł]\w*|seks\w*)\b/iu

export const okToShare = (...texts: string[]) => {
  const all = texts.join(' ')
  return !NEVER.test(all) && !(CHILD.test(all) && SEXUAL.test(all))
}
export const NOT_SHARED = 'This can’t be shared with other people. It stays in your journal.'
