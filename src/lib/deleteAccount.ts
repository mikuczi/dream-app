// Deleting your own account, from Settings. With a server it asks backend/ownAccount.js, which also
// takes what the rules don't let a person touch: comments under other people's dreams, reports and
// invites. Without one (the website) it does what it can against Firebase itself.
import { forgetAllKept } from './keptRecording'
import { forgetAllDreamVoices } from './dreamVoice'
import {
  GoogleAuthProvider, deleteUser, reauthenticateWithPopup, type User as FBUser,
} from 'firebase/auth'
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, updateDoc, where, arrayRemove,
  type DocumentReference, type Firestore,
} from 'firebase/firestore'
import { Capacitor } from '@capacitor/core'
import { auth, db } from './firebase'
import { confirmNative } from './nativeSignIn'
import { forgetMyInvites } from './invites'

/** Every subcollection the app writes under users/{uid}. */
const OWN = ['dreams', 'chatHistory', 'patterns', 'symbols', 'notifications', 'invitations',
  'circles', 'circleMemberships', 'following', 'followers', 'blocked', 'fcmTokens', 'private'] as const

export type DeleteResult = 'deleted' | 'cancelled' | 'sign-in-again' | 'failed'

/** Firebase wants a recent sign-in before it deletes an account (about five minutes). */
const RECENT_MS = 4 * 60 * 1000

async function removeAll(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += 20) {
    await Promise.all(refs.slice(i, i + 20).map(r => deleteDoc(r).catch(err => {
      console.warn('[delete account] could not delete', r.path, err?.code ?? err)
    })))
  }
}

async function wipeData(store: Firestore, user: FBUser) {
  const uid = user.uid
  const member = !user.isAnonymous
  const me = doc(store, 'users', uid)

  // What points into other people's data, read before it goes.
  const [following, memberships, profile] = await Promise.all([
    getDocs(collection(me, 'following')).catch(() => null),
    getDocs(collection(me, 'circleMemberships')).catch(() => null),
    getDoc(me).catch(() => null),
  ])

  if (member) {
    // Off other people's follower lists.
    await removeAll(following?.docs.map(d => doc(store, 'users', d.id, 'followers', uid)) ?? [])
    // Out of the circles I joined.
    await Promise.all((memberships?.docs ?? []).map(d => {
      const owner = d.data().ownerUid as string | undefined
      const circleId = (d.data().circleId as string | undefined) ?? d.id
      if (!owner) return null
      return updateDoc(doc(store, 'users', owner, 'circles', circleId), { memberIds: arrayRemove(uid) }).catch(() => {})
    }))
    // My posts on the wall, with their comments.
    const posts = await getDocs(query(collection(store, 'feed'), where('authorId', '==', uid))).catch(() => null)
    for (const post of posts?.docs ?? []) {
      const comments = await getDocs(collection(post.ref, 'comments')).catch(() => null)
      await removeAll(comments?.docs.map(c => c.ref) ?? [])
    }
    await removeAll(posts?.docs.map(p => p.ref) ?? [])
    // My own likes on them go once the posts are gone (the rules only let a like go with its count, or with its post)
    for (const post of posts?.docs ?? []) await deleteDoc(doc(post.ref, 'likes', uid)).catch(() => {})
    // My username, so someone else can have it.
    const name = profile?.data()?.username
    if (typeof name === 'string' && name) {
      const claim = await getDoc(doc(store, 'usernames', name)).catch(() => null)
      if (claim?.data()?.uid === uid) await deleteDoc(claim.ref).catch(() => {})
    }
  }

  // Everything under users/{uid}, then the profile itself.
  for (const sub of OWN) {
    const snap = await getDocs(collection(me, sub)).catch(() => null)
    await removeAll(snap?.docs.map(d => d.ref) ?? [])
  }
  if (user.email) await deleteDoc(doc(store, 'emails', user.email.toLowerCase())).catch(() => {})
  await deleteDoc(me)
}

/**
 * Deletes the signed-in person's dreams, posts, profile and login. Asks Google or Apple to confirm
 * who it is first when the last sign-in is not recent, because Firebase refuses otherwise.
 * Apple is always asked: that is also how its link with this app is cut, which Apple requires.
 */
export async function deleteMyAccount(): Promise<DeleteResult> {
  const user = auth?.currentUser
  // A journal kept only on this phone has nothing on our side to delete.
  if (!auth || !user) return 'deleted'

  if (!user.isAnonymous) {
    const last = Date.parse(user.metadata.lastSignInTime ?? '') || 0
    const apple = user.providerData.some(p => p?.providerId === 'apple.com')
    if (Date.now() - last > RECENT_MS || (apple && Capacitor.isNativePlatform())) {
      try {
        if (Capacitor.isNativePlatform()) await confirmNative(user)
        else await reauthenticateWithPopup(user, new GoogleAuthProvider())
      } catch (err: any) {
        const code = err?.code ?? ''
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'cancelled' || code === 'busy') return 'cancelled'
        console.warn('[delete account] confirm sign-in failed:', code)
        return 'sign-in-again'
      }
    }
  }

  const server = import.meta.env.VITE_BACKEND_URL as string | undefined
  if (server) {
    try {
      const res = await fetch(`${server}/account/delete`, { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken(true)}` } })
      if (res.ok) { await auth.signOut().catch(() => {}); return 'deleted' }
      if (res.status === 403) return 'sign-in-again'
    } catch { /* no connection to the server: do it from here */ }
  }

  try {
    if (!user.isAnonymous) await forgetMyInvites().catch(err => console.warn('[delete account] invites:', err))
    if (db) await wipeData(db, user)
    await deleteUser(user)
    return 'deleted'
  } catch (err: any) {
    console.error('[delete account] failed:', err?.code ?? err)
    return err?.code === 'auth/requires-recent-login' ? 'sign-in-again' : 'failed'
  }
}

/** Removes what this browser or phone keeps about the account. */
export function forgetOnThisDevice(uid: string | null) {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && (k.startsWith('dj_') || k.startsWith('dream-journal-') || (uid && k.includes(uid)))) keys.push(k)
  }
  keys.forEach(k => localStorage.removeItem(k))
  sessionStorage.clear()
  void forgetAllKept()
  void forgetAllDreamVoices()
}
