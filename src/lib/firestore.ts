// Firestore helpers
//
// Schema:
//   users/{uid}                      — User profile
//   users/{uid}/dreams/{dreamId}     — Dreams (private by default)
//   users/{uid}/circles/{circleId}   — Dream circles
//   users/{uid}/chatHistory/{msgId}  — AI chat messages
//   users/{uid}/patterns/{id}        — Recurring dream patterns
//   users/{uid}/symbols/{id}         — Recurring dream symbols
//   feed/{postId}                    — Denormalised public/circle posts

import type { Dream, FeedPost, AppNotification, CircleInvitation, CircleMembership, Comment } from '../types/dream'
import { deleteField, waitForPendingWrites, runTransaction, getCountFromServer } from 'firebase/firestore'
import {
  db, doc, setDoc, collection, query,
  getDocs, deleteDoc, onSnapshot, serverTimestamp, orderBy, where, limit,
  getDoc, updateDoc, increment, arrayUnion, writeBatch,
} from './firebase'
import { canFollow, repairPlan } from './followGraph'
import { fold, findableKeys, rankPeople, searchKey, type FoundPerson } from './people'
import type { QueryConstraint, Unsubscribe } from 'firebase/firestore'
import { newestFirst, type SavedPost } from './savedPosts'
import { DEMO_WALL } from '../data/mockCommunity'

// ── User profile ──────────────────────────────────────────

export async function saveUserProfile(uid: string, profile: Record<string, unknown>): Promise<void> {
  if (!db) return
  // Every member can read profiles. The email used to be in here; it isn't any more.
  await setDoc(doc(db, 'users', uid), { ...profile, email: deleteField(), _updatedAt: serverTimestamp() }, { merge: true })
}

/** Lets friends who know this address invite it to their circle. Nobody can look through the addresses. */
export async function saveFindableEmail(uid: string, email: string): Promise<void> {
  if (!db || !email) return
  await setDoc(doc(db, 'emails', email.toLowerCase().trim()), { uid })
}

// ── Dreams ────────────────────────────────────────────────

function dreamsCol(uid: string) {
  if (!db) throw new Error('Firestore not initialised')
  return collection(db, 'users', uid, 'dreams')
}

export async function saveDream(uid: string, dream: Dream): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'dreams', dream.id), { ...dream, _updatedAt: serverTimestamp() }, { merge: true })
}

export async function deleteDream(uid: string, dreamId: string): Promise<void> {
  if (!db) return
  await deleteDoc(doc(db, 'users', uid, 'dreams', dreamId))
}

export function subscribeDreams(uid: string, onUpdate: (dreams: Dream[]) => void): Unsubscribe {
  if (!db) return () => {}
  const q = query(dreamsCol(uid), orderBy('createdAt', 'desc'))
  return onSnapshot(q,
    snap => { onUpdate(snap.docs.map(d => d.data() as Dream)) },
    err  => { console.error('[subscribeDreams] Firestore error (check rules):', err.code, err.message) }
  )
}

// ── Feed (public / circle posts) ──────────────────────────

export async function saveFeedPost(post: FeedPost): Promise<void> {
  if (!db) return
  const storyExpiresAt = post.inStory
    ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    : undefined
  await setDoc(doc(db, 'feed', post.id), { ...post, storyExpiresAt, _updatedAt: serverTimestamp() }, { merge: true })
}

/** Puts a dream's pictures on its feed post. Only updates: a post that doesn't exist is never created here. */
export async function setFeedPostPicture(dreamId: string, imageUrl: string, moreImages: string[] = []): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'feed', dreamId), { imageUrl, moreImages })
}

/** The same for the title its reading gave it. */
export async function setFeedPostTitle(dreamId: string, title: string): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'feed', dreamId), { title })
}

/** Stories still within their 24 hours: public ones, and those shared with a circle I'm in. */
export async function fetchActiveStories(uid: string | undefined, count = 20): Promise<FeedPost[]> {
  if (!db) return []
  const live = [where('inStory', '==', true), where('storyExpiresAt', '>', new Date().toISOString()), orderBy('storyExpiresAt', 'desc'), limit(count)]
  const feed = collection(db, 'feed')
  const found = await Promise.all([
    getDocs(query(feed, where('visibility', '==', 'public'), ...live)),
    uid ? getDocs(query(feed, where('visibility', '==', 'circle'), where('audience', 'array-contains', uid), ...live)) : null,
  ])
  return found.flatMap(snap => snap?.docs.map(d => d.data() as FeedPost) ?? [])
    .sort((a, b) => (b.storyExpiresAt ?? '').localeCompare(a.storyExpiresAt ?? '')).slice(0, count)
}

/**
 * Live stories of the people you follow, however many stories everybody else has out: the ones they
 * shared with everyone, and the ones for their circle. Followers see both for their 24 hours.
 * Needs the feed index (visibility, authorId, inStory, storyExpiresAt). While that one is still being
 * built, asks in a way Firestore can answer without it and drops expired stories here.
 */
export async function fetchFollowedStories(followingUids: string[]): Promise<FeedPost[]> {
  if (!db || followingUids.length === 0) return []
  const batches: string[][] = []
  for (let i = 0; i < followingUids.length; i += 30) batches.push(followingUids.slice(i, i + 30))
  const forEveryone = batches.map(ids => liveStories([where('visibility', '==', 'public'), where('authorId', 'in', ids)]))
  // The database checks for each author that you follow them, so a follow made a moment ago has to be
  // saved first. Asked one person at a time: somebody who blocked you is refused, and that must not
  // take everybody else's stories with it.
  await Promise.race([waitForPendingWrites(db), new Promise(done => setTimeout(done, 3000))])
  const forTheirCircle = followingUids.map(uid =>
    liveStories([where('visibility', '==', 'circle'), where('authorId', '==', uid)]).catch(() => [] as FeedPost[]))
  return (await Promise.all([...forEveryone, ...forTheirCircle])).flat()
}

/** My own stories still within their 24 hours, whoever they are for. */
export async function fetchMyStories(uid: string): Promise<FeedPost[]> {
  return liveStories([where('authorId', '==', uid)])
}

async function liveStories(whose: QueryConstraint[]): Promise<FeedPost[]> {
  if (!db) return []
  const nowIso = new Date().toISOString()
  const feed = collection(db, 'feed')
  const all = [...whose, where('inStory', '==', true)]
  try {
    const snap = await getDocs(query(feed, ...all, where('storyExpiresAt', '>', nowIso), orderBy('storyExpiresAt', 'desc'), limit(100)))
    return snap.docs.map(d => d.data() as FeedPost)
  } catch (err) {
    if ((err as { code?: string })?.code !== 'failed-precondition') throw err // not a missing index
    console.warn('[liveStories] using the fallback query: the index is not ready')
    const snap = await getDocs(query(feed, ...all))
    return snap.docs.map(d => d.data() as FeedPost).filter(p => (p.storyExpiresAt ?? '') > nowIso)
  }
}

export async function removeFeedPost(dreamId: string): Promise<void> {
  if (!db) return
  await deleteDoc(doc(db, 'feed', dreamId))
}

export async function fetchPublicFeed(count = 30): Promise<FeedPost[]> {
  if (!db) return DEMO_WALL.slice(0, count)
  const q = query(
    collection(db, 'feed'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'desc'),
    limit(count),
  )
  const snap = await getDocs(q)
  // Posts hidden by moderation never show, even when a query can't exclude them
  return snap.docs.map(d => d.data() as FeedPost).filter(p => (p.visibility as string) !== 'hidden')
}

export function subscribePublicFeed(
  count = 30,
  onUpdate: (posts: FeedPost[]) => void,
): Unsubscribe {
  if (!db) { onUpdate(DEMO_WALL.slice(0, count)); return () => {} }
  let loaded = false
  const q = query(
    collection(db, 'feed'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'desc'),
    limit(count),
  )
  return onSnapshot(q,
    snap => { loaded = true; onUpdate(snap.docs.map(d => d.data() as FeedPost)) },
    err  => {
      console.error('[subscribePublicFeed] Firestore error (check rules):', err.code, err.message)
      // Never leave the feed loading forever; keep posts that already arrived
      if (!loaded) onUpdate([])
    }
  )
}

/** Dreams people shared with a circle I'm in, and the ones I shared with mine. */
export async function fetchCircleFeed(uid: string, count = 30): Promise<FeedPost[]> {
  if (!db) return []
  const circle = [where('visibility', '==', 'circle')]
  const newest = [orderBy('createdAt', 'desc'), limit(count)]
  const feed = collection(db, 'feed')
  const [theirs, mine] = await Promise.all([
    getDocs(query(feed, ...circle, where('audience', 'array-contains', uid), ...newest)),
    getDocs(query(feed, ...circle, where('authorId', '==', uid), ...newest)),
  ])
  return [...theirs.docs, ...mine.docs].map(d => d.data() as FeedPost)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, count)
}

/** My circle dreams are for the people in my circle now: a new one sees them, one who left doesn't. */
export async function syncAudience(uid: string, memberIds: string[]): Promise<void> {
  if (!db) return
  const mine = await getDocs(query(collection(db, 'feed'), where('visibility', '==', 'circle'), where('authorId', '==', uid), limit(300)))
  const want = [...memberIds].sort().join()
  await Promise.all(mine.docs
    .filter(d => [...((d.data() as FeedPost).audience ?? ['?'])].sort().join() !== want)
    .map(d => updateDoc(d.ref, { audience: memberIds })))
}

// ── Circles ───────────────────────────────────────────────

// Each user has one primary circle stored at circles/default
export async function saveDefaultCircle(
  uid: string,
  circle: { name: string; color: string; memberIds: string[] },
): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'circles', 'default'), { ...circle, _updatedAt: serverTimestamp() }, { merge: true })
}

// Adds a member UID to an owner's default circle using arrayUnion (atomic, no overwrite).
// Called by the invitee when they accept a circle invitation.
export async function addMemberToCircle(ownerUid: string, newMemberUid: string): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'users', ownerUid, 'circles', 'default'), {
    memberIds: arrayUnion(newMemberUid),
    _updatedAt: serverTimestamp(),
  })
}

export function subscribeDefaultCircle(
  uid: string,
  onUpdate: (circle: { name: string; color: string; memberIds: string[] }) => void,
): Unsubscribe {
  if (!db) return () => {}
  return onSnapshot(doc(db, 'users', uid, 'circles', 'default'), snap => {
    if (!snap.exists()) return
    const d = snap.data()
    onUpdate({ name: d.name ?? 'Inner Circle', color: d.color ?? '#f1e3cc', memberIds: d.memberIds ?? [] })
  })
}

// ── AI chat history ───────────────────────────────────────

// ── Patterns ──────────────────────────────────────────────

// ── Symbols ───────────────────────────────────────────────

// ── Follow graph ───────────────────────────────────────────
//   users/{uid}/following/{targetUid}  — who this user follows
//   users/{uid}/followers/{fromUid}    — who follows this user

export async function followUser(
  myUid: string,
  myName: string,
  target: { uid: string; name: string; username: string; photoURL?: string },
): Promise<void> {
  if (!db) return
  if (!canFollow(myUid, target.uid)) throw new Error('cannot_follow_self')
  const now = new Date().toISOString()
  // One batch: either both sides are saved or neither, so a follow can't exist only on my side
  // (that was the bug: my side saved, their followers list refused, the error swallowed).
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', myUid, 'following', target.uid), {
    targetUid: target.uid, targetName: target.name,
    targetUsername: target.username, targetPhoto: target.photoURL ?? null,
    createdAt: now, _updatedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', target.uid, 'followers', myUid), {
    followerUid: myUid, followerName: myName,
    createdAt: now, _updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function unfollowUser(myUid: string, targetUid: string): Promise<void> {
  if (!db) return
  const batch = writeBatch(db)
  batch.delete(doc(db, 'users', myUid, 'following', targetUid))
  batch.delete(doc(db, 'users', targetUid, 'followers', myUid))
  await batch.commit()
}

/**
 * Puts back my entry in the followers list of everyone I follow, when it is missing
 * (follows from before the followers rule went live), and removes a follow of myself.
 * Writes are idempotent; failures are logged, never shown.
 */
export async function repairFollowGraph(myUid: string, myName: string, followingUids: string[], done: Set<string>): Promise<void> {
  if (!db) return
  const plan = repairPlan(myUid, followingUids, done)
  if (plan.dropSelf) {
    await unfollowUser(myUid, myUid).catch(err => console.warn('[follow] self-follow cleanup failed:', err?.code ?? err))
  }
  for (const uid of plan.mirror) {
    done.add(uid)
    const snap = await getDoc(doc(db, 'users', myUid, 'following', uid)).catch(() => null)
    const createdAt = (snap?.data()?.createdAt as string | undefined) ?? new Date().toISOString()
    await setDoc(doc(db, 'users', uid, 'followers', myUid), {
      followerUid: myUid, followerName: myName, createdAt, _updatedAt: serverTimestamp(),
    }, { merge: true }).catch(err => console.warn('[follow] could not repair follower entry:', err?.code ?? err))
  }
}

export function subscribeFollowing(uid: string, onUpdate: (uids: string[]) => void): Unsubscribe {
  if (!db) return () => {}
  return onSnapshot(collection(db, 'users', uid, 'following'), snap => {
    onUpdate(snap.docs.map(d => d.id))
  }, err => console.warn('[following] could not load:', err.code))
}

export function subscribeFollowers(uid: string, onUpdate: (uids: string[]) => void): Unsubscribe {
  if (!db) return () => {}
  return onSnapshot(collection(db, 'users', uid, 'followers'), snap => {
    onUpdate(snap.docs.map(d => d.id).filter(id => id !== uid))
  }, err => console.warn('[followers] could not load:', err.code))
}

// ── Comments subcollection ────────────────────────────────
//   feed/{postId}/comments/{commentId}

export async function addComment(postId: string, comment: Comment): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'feed', postId, 'comments', comment.id), {
    ...comment, _updatedAt: serverTimestamp(),
  })
  // Keep denormalized count in sync
  await updateDoc(doc(db, 'feed', postId), { commentCount: increment(1) }).catch(() => {})
}

// ── Likes subcollection ───────────────────────────────────
//   feed/{postId}/likes/{uid}   (doc existence = liked)

/**
 * Like or unlike, once per person. The like and the count move together in one transaction, and
 * only when the like really changes: a second tap from another device, or after a reload, can't
 * count twice. firestore.rules checks the same thing on the server.
 */
export function setLike(postId: string, uid: string, liked: boolean, who?: { name?: string; photo?: string }): Promise<void> {
  const saved = (likesInLine.get(postId) ?? Promise.resolve()).catch(() => {}).then(() => saveLike(postId, uid, liked, who))
  likesInLine.set(postId, saved)
  return saved
}

/** Quick taps on one heart are saved one after the other, so the last one wins */
const likesInLine = new Map<string, Promise<void>>()

async function saveLike(postId: string, uid: string, liked: boolean, who?: { name?: string; photo?: string }): Promise<void> {
  if (!db) return
  const store = db
  const postRef = doc(store, 'feed', postId)
  const likeRef = doc(store, 'feed', postId, 'likes', uid)
  await runTransaction(store, async tx => {
    const [post, mine] = await Promise.all([tx.get(postRef), tx.get(likeRef)])
    if (mine.exists() === liked) return            // already so: nothing to change
    if (liked) {
      if (!post.exists()) return
      tx.set(likeRef, {
        uid, createdAt: new Date().toISOString(), _updatedAt: serverTimestamp(),
        // Who liked it, so the list of likers shows without a lookup (older likes are looked up)
        ...(who?.name ? { name: who.name } : {}),
        ...(who?.photo && !who.photo.startsWith('data:') ? { photo: who.photo } : {}),
      })
      tx.update(postRef, { likeCount: increment(1) })
    } else {
      tx.delete(likeRef)
      if (post.exists()) tx.update(postRef, { likeCount: increment(-1) })
    }
  })
}

/**
 * Did I like these shared dreams, and how many people really did (counted from the likes, not the saved number).
 * No count: a follower may see somebody's circle story, but not who liked it, so there the saved number counts.
 */
export async function fetchLikeStates(postIds: string[], uid: string): Promise<Record<string, { on: boolean; count?: number }>> {
  if (!db || !uid || postIds.length === 0) return {}
  const store = db
  const pairs = await Promise.all(postIds.map(async id => {
    try {
      const [mine, total] = await Promise.all([
        getDoc(doc(store, 'feed', id, 'likes', uid)),
        getCountFromServer(collection(store, 'feed', id, 'likes')).then(c => c.data().count, () => undefined),
      ])
      return [id, { on: mine.exists(), count: total }] as const
    } catch { return null }
  }))
  return Object.fromEntries(pairs.filter((p): p is NonNullable<typeof p> => p !== null))
}

// ── Saved (bookmarked) dreams from the wall ───────────────
//   users/{uid}/saved/{postId}   (a small copy of the post; the owner-only subcollection rule covers it)

export async function setSavedPost(uid: string, postId: string, post: SavedPost | null): Promise<void> {
  if (!db) return
  if (post) await setDoc(doc(db, 'users', uid, 'saved', postId), { ...post, _updatedAt: serverTimestamp() })
  else await deleteDoc(doc(db, 'users', uid, 'saved', postId))
}

/** My saved dreams from the wall, newest first, live */
export function subscribeSavedPosts(uid: string, onUpdate: (posts: SavedPost[]) => void): Unsubscribe {
  if (!db) { onUpdate([]); return () => {} }
  return onSnapshot(query(collection(db, 'users', uid, 'saved'), limit(500)), snap => {
    onUpdate(newestFirst(snap.docs.map(d => {
      const s = d.data()
      return {
        id: d.id, authorId: s.authorId ?? '', authorName: s.authorName || 'Dreamer', authorPhoto: s.authorPhoto,
        title: s.title || 'A dream', text: s.text ?? '', mood: s.mood, imageUrl: s.imageUrl, savedAt: s.savedAt ?? '',
      } as SavedPost
    })))
  }, err => { console.warn('[saved] could not load:', err.code); onUpdate([]) })
}

/** One shared dream by id, when I may still see it (null when it was removed or made private) */
export async function fetchFeedPost(postId: string): Promise<FeedPost | null> {
  if (!db) return DEMO_WALL.find(p => p.id === postId) ?? null
  const snap = await getDoc(doc(db, 'feed', postId)).catch(() => null)
  const p = snap?.exists() ? (snap.data() as FeedPost) : null
  return p && (p.visibility as string) !== 'hidden' ? p : null
}

/** One like on a shared dream: the liker's uid is the id */
export interface PostLike { uid: string; createdAt: string; name?: string; photo?: string }

/** The comments on a shared dream, oldest first, live */
export function subscribePostComments(postId: string, onUpdate: (comments: Comment[]) => void): Unsubscribe {
  if (!db) return () => {}
  return onSnapshot(query(collection(db, 'feed', postId, 'comments'), orderBy('createdAt', 'asc'), limit(300)), snap => {
    onUpdate(snap.docs.map(d => {
      const c = d.data()
      return { id: d.id, userId: c.userId ?? '', userName: c.userName || 'Dreamer', userPhoto: c.userPhoto, text: c.text ?? '', createdAt: c.createdAt ?? '' }
    }))
  }, err => console.warn('[comments] could not load:', err.code))
}

/** What I wrote under a shared dream, oldest first. Empty where the comments are only for the author's circle. */
export async function fetchMyComments(postId: string, uid: string): Promise<Comment[]> {
  if (!db) return []
  const snap = await getDocs(query(collection(db, 'feed', postId, 'comments'), where('userId', '==', uid), limit(50))).catch(() => null)
  return (snap?.docs ?? [])
    .map(d => { const c = d.data(); return { id: d.id, userId: uid, userName: c.userName || 'You', text: c.text ?? '', createdAt: c.createdAt ?? '' } })
    .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
}

/** Who liked a shared dream, newest first, live */
export function subscribePostLikes(postId: string, onUpdate: (likes: PostLike[]) => void): Unsubscribe {
  if (!db) return () => {}
  return onSnapshot(collection(db, 'feed', postId, 'likes'), snap => {
    const likes: PostLike[] = snap.docs.map(d => {
      const l = d.data()
      return { uid: d.id, createdAt: l.createdAt ?? '', name: l.name, photo: l.photo }
    })
    onUpdate(likes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }, err => console.warn('[likes] could not load:', err.code))
}

// ── Notifications subcollection ───────────────────────────
//   users/{uid}/notifications/{notifId}

export async function createNotification(targetUid: string, notif: AppNotification): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', targetUid, 'notifications', notif.id), {
    ...notif, _updatedAt: serverTimestamp(),
  })
}

export function subscribeNotifications(uid: string, onUpdate: (notifs: AppNotification[]) => void): Unsubscribe {
  if (!db) return () => {}
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(50),
  )
  return onSnapshot(q, snap => {
    onUpdate(snap.docs.map(d => d.data() as AppNotification))
  })
}

export async function markAllNotificationsRead(uid: string): Promise<void> {
  if (!db) return
  const snap = await getDocs(collection(db, 'users', uid, 'notifications'))
  const unread = snap.docs.filter(d => !d.data().read)
  await Promise.all(unread.map(d => updateDoc(d.ref, { read: true })))
}

export async function clearNotificationsCollection(uid: string): Promise<void> {
  if (!db) return
  const snap = await getDocs(collection(db, 'users', uid, 'notifications'))
  await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
}

// ── Email whitelist ───────────────────────────────────────
// Create a Firestore document at config/whitelist with field:
//   emails: ["user@example.com", ...]
// If the document doesn't exist or emails is empty, ALL users are allowed.

// Nobody can read the list, because it holds other people's emails. Reading /access/{my email} is
// allowed only for people who may come in (firestore.rules); there is nothing stored there.

export async function checkWhitelisted(email: string): Promise<boolean> {
  if (!db) return true // if Firestore not configured, allow everyone
  const mine = email.toLowerCase().trim()
  if (!mine) return true
  try {
    await getDoc(doc(db, 'access', mine))
    return true
  } catch (err: any) {
    if (err?.code !== 'permission-denied') return true // offline: don't lock people out
  }
  // Until the new rules are live, the list itself can still be read
  try {
    const emails: string[] = (await getDoc(doc(db, 'config', 'whitelist'))).data()?.emails ?? []
    return emails.length === 0 || emails.map(e => e.toLowerCase().trim()).includes(mine)
  } catch (err: any) {
    return err?.code !== 'permission-denied'
  }
}

// ── User discovery ────────────────────────────────────────

export async function lookupUserByEmail(
  email: string,
): Promise<{ uid: string; name: string; username: string; photoURL?: string } | null> {
  if (!db) return null
  const uid = (await getDoc(doc(db, 'emails', email.toLowerCase().trim()))).data()?.uid as string | undefined
  const found = uid ? await fetchPublicProfile(uid) : null
  return uid && found ? { uid, name: found.name, username: found.username, photoURL: found.photoURL } : null
}

export async function lookupUserByUsername(
  username: string,
): Promise<{ uid: string; name: string; username: string; photoURL?: string } | null> {
  if (!db) return null
  const q = query(collection(db, 'users'), where('username', '==', username), limit(1))
  const snap = await getDocs(q)
  if (snap.empty) return null
  const d = snap.docs[0]
  return { uid: d.id, name: d.data().name, username: d.data().username ?? '', photoURL: d.data().photoURL }
}

export type { FoundPerson }
export { fold, findableKeys }

/**
 * People whose name or username starts with what was typed. Reads only public profile fields
 * (name, username, photo). Emails are not on profiles (firestore.rules), so they can't be found or shown.
 */
export async function searchPeople(text: string, max = 20): Promise<FoundPerson[]> {
  if (!db) return []
  const key = searchKey(text)
  if (!key) return []
  const users = collection(db, 'users')
  const [byKey, byName] = await Promise.all([
    getDocs(query(users, where('findable', 'array-contains', key), limit(max))).catch(() => null),
    // Profiles saved before findable existed: their username still matches from the start
    getDocs(query(users, where('username', '>=', key), where('username', '<=', key + '\uf8ff'), limit(max))).catch(() => null),
  ])
  const found = new Map<string, FoundPerson>()
  for (const snap of [byKey, byName]) snap?.docs.forEach(d => {
    const p = d.data()
    if (!p.name || p.disabled) return
    found.set(d.id, { uid: d.id, name: String(p.name), username: String(p.username ?? ''), photoURL: p.photoURL || undefined })
  })
  return rankPeople([...found.values()], text).slice(0, max)
}

export async function fetchPublicProfile(
  uid: string,
): Promise<{ name: string; username: string; photoURL?: string; zodiacSign?: string; tier?: string } | null> {
  if (!db) return null
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return null
  const d = snap.data()
  return { name: d.name || 'Dreamer', username: d.username ?? '', photoURL: d.photoURL, zodiacSign: d.zodiacSign, tier: d.tier }
}

// ── Circle invitations ────────────────────────────────────
//   users/{toUid}/invitations/{inviteId}

export async function sendCircleInvitation(toUid: string, invitation: CircleInvitation): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', toUid, 'invitations', invitation.id), {
    ...invitation, _updatedAt: serverTimestamp(),
  })
}

export async function respondToInvitation(
  uid: string,
  inviteId: string,
  status: 'accepted' | 'rejected',
): Promise<void> {
  if (!db) return
  await updateDoc(doc(db, 'users', uid, 'invitations', inviteId), {
    status, _updatedAt: serverTimestamp(),
  })
}

export function subscribeInvitations(
  uid: string,
  onUpdate: (invitations: CircleInvitation[]) => void,
): Unsubscribe {
  if (!db) return () => {}
  const q = query(collection(db, 'users', uid, 'invitations'), orderBy('createdAt', 'desc'))
  return onSnapshot(q, snap => {
    onUpdate(snap.docs.map(d => d.data() as CircleInvitation))
  })
}

// ── Circle memberships (reverse-index) ───────────────────
//   users/{uid}/circleMemberships/{circleId}

export async function addCircleMembership(uid: string, membership: CircleMembership): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'circleMemberships', membership.circleId), {
    ...membership, _updatedAt: serverTimestamp(),
  })
}

// ── FCM tokens ────────────────────────────────────────────
//   users/{uid}/fcmTokens/{token}

export async function saveFcmToken(uid: string, token: string): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'fcmTokens', token), {
    token,
    createdAt: new Date().toISOString(),
    _updatedAt: serverTimestamp(),
  })
}

// ── Personalized feed ─────────────────────────────────────
// Queries feed/ where authorId is in the list of followed UIDs.
// Firestore 'in' supports up to 30 values per query.
// NOTE: requires Firestore composite index on feed: (authorId ASC, createdAt DESC)

export async function fetchFollowingFeed(followingUids: string[], count = 30): Promise<FeedPost[]> {
  if (!db || followingUids.length === 0) return []
  const batch = followingUids.slice(0, 30)
  const q = query(
    collection(db, 'feed'),
    where('visibility', '==', 'public'),
    where('authorId', 'in', batch),
    orderBy('createdAt', 'desc'),
    limit(count),
  )
  const snap = await getDocs(q)
  // Posts hidden by moderation never show, even when a query can't exclude them
  return snap.docs.map(d => d.data() as FeedPost).filter(p => (p.visibility as string) !== 'hidden')
}
