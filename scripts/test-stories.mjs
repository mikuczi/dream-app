// Asks Firebase's real rules engine who can see a story, with the queries src/lib/firestore.ts sends.
// It runs on this Mac only, with made-up people, and never touches the live database. Needs Java:
//   firebase emulators:exec --only firestore --project demo-dreams "node scripts/test-stories.mjs"
import { initializeApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator, collection, query, where, orderBy, limit, getDocs, getDoc, doc, setDoc, updateDoc, deleteDoc, writeBatch, increment, setLogLevel, waitForPendingWrites } from 'firebase/firestore'

const at = process.env.FIRESTORE_EMULATOR_HOST
if (!at) { console.error('Start it with the command at the top of this file.'); process.exit(1) }
const [host, port] = at.split(':')
setLogLevel('silent')

const as = (uid, provider = 'google.com') => {
  const db = getFirestore(initializeApp({ projectId: 'demo-dreams', apiKey: 'x' }, uid))
  connectFirestoreEmulator(db, host, +port, { mockUserToken: { sub: uid, user_id: uid, email: `${uid}@example.com`, firebase: { sign_in_provider: provider } } })
  return db
}
// Writes past the rules, the way the server does
const value = v => Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v }
async function put(path, data) {
  const r = await fetch(`http://${at}/v1/projects/demo-dreams/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])) }) })
  if (!r.ok) throw new Error(await r.text())
}
const inHours = h => new Date(Date.now() + h * 3600e3).toISOString()
const story = (id, over) => put(`feed/${id}`, { id, authorId: 'ann', visibility: 'circle', audience: ['bo'], inStory: true, storyExpiresAt: inHours(20), createdAt: inHours(-4), ...over })

// Ann's circle has Bo in it. Eve follows Ann and Dan. Cy follows nobody. Rex follows Ann, who blocked them.
await Promise.all([
  story('live'), story('over', { storyExpiresAt: inHours(-3) }), story('quiet', { inStory: false }), story('gone', { visibility: 'hidden' }), story('all', { visibility: 'public' }),
  story('dan', { authorId: 'dan', audience: ['zoe'] }), put('feed/live/comments/c1', { userId: 'bo', text: 'x' }),
  put('users/ann/followers/eve', {}), put('users/dan/followers/eve', {}), put('users/ann/followers/rex', {}), put('users/ann/followers/p1', {}), put('users/ann/blocked/rex', {}),
])
const [ann, bo, eve, cy, rex, phone] = [as('ann'), as('bo'), as('eve'), as('cy'), as('rex'), as('p1', 'anonymous')]

let n = 0, bad = 0
async function is(want, what, ask) {
  n++
  let got
  try { const r = await ask(); got = r?.docs ? r.docs.map(d => d.id).sort().join() : 'ok' } catch (e) { got = e.code === 'permission-denied' ? 'refused' : `${e.code}: ${e.message}` }
  if (got !== want) { bad++; console.log(`✗ ${what}: wanted ${want}, got ${got}`) }
}
const live = (since = 0) => [where('inStory', '==', true), where('storyExpiresAt', '>', inHours(since)), orderBy('storyExpiresAt', 'desc'), limit(100)]
const circleStories = (db, author, since) => () => getDocs(query(collection(db, 'feed'), where('visibility', '==', 'circle'), where('authorId', '==', author), ...live(since)))

await is('live', 'a follower lists circle stories', circleStories(eve, 'ann'))
await is('dan', 'a follower, somebody else’s', circleStories(eve, 'dan'))
await is('refused', 'somebody who doesn’t follow', circleStories(cy, 'ann'))
await is('refused', 'a follower who was blocked', circleStories(rex, 'ann'))
await is('refused', 'a phone account', circleStories(phone, 'ann'))
await is('refused', 'a follower asks for stories that are over', circleStories(eve, 'ann', -48))
await is('refused', 'a follower asks for every circle dream', () => getDocs(query(collection(eve, 'feed'), where('visibility', '==', 'circle'), where('authorId', '==', 'ann'))))
await is('live', 'the circle lists it', () => getDocs(query(collection(bo, 'feed'), where('visibility', '==', 'circle'), where('audience', 'array-contains', 'bo'), ...live())))
await is('all', 'everyone lists public stories', () => getDocs(query(collection(cy, 'feed'), where('visibility', '==', 'public'), ...live())))
await is('all', 'a follower lists public stories', () => getDocs(query(collection(eve, 'feed'), where('visibility', '==', 'public'), where('authorId', 'in', ['ann', 'dan']), ...live())))
await is('all,gone,live', 'Ann lists her own', () => getDocs(query(collection(ann, 'feed'), where('authorId', '==', 'ann'), ...live())))
for (const [id, want] of [['live', 'ok'], ['all', 'ok'], ['over', 'refused'], ['quiet', 'refused'], ['gone', 'refused']]) await is(want, `a follower opens “${id}”`, async () => { await getDoc(doc(eve, 'feed', id)) })

await is('ok', 'a follower likes it', () => setDoc(doc(eve, 'feed/live/likes/eve'), { createdAt: inHours(0) }))
await is('ok', '…and it is counted', () => updateDoc(doc(eve, 'feed/live'), { likeCount: increment(1) }))
await is('ok', 'a follower replies', () => setDoc(doc(eve, 'feed/live/comments/c5'), { userId: 'eve', text: 'x' }))
await is('ok', '…and that is counted', () => updateDoc(doc(eve, 'feed/live'), { commentCount: increment(1) }))
await is('refused', '…reads what the circle wrote', () => getDocs(collection(eve, 'feed/live/comments')))
await is('c1,c5', 'Ann reads the replies', () => getDocs(collection(ann, 'feed/live/comments')))
await is('refused', 'a reply after the 24 hours', () => setDoc(doc(eve, 'feed/over/comments/c6'), { userId: 'eve', text: 'x' }))
await is('refused', 'a reply from somebody blocked', () => setDoc(doc(rex, 'feed/live/comments/c7'), { userId: 'rex', text: 'x' }))
await is('refused', 'a follower adds herself to the circle', () => updateDoc(doc(eve, 'feed/live'), { audience: ['bo', 'eve'] }))

// Cy starts following, the way the app saves it, and asks straight away; then stops again
const both = [doc(cy, 'users/cy/following/ann'), doc(cy, 'users/ann/followers/cy')]
const start = writeBatch(cy); start.set(both[0], { targetUid: 'ann' }); start.set(both[1], { followerUid: 'cy' }); start.commit()
await is('live', 'somebody who just followed', async () => { await waitForPendingWrites(cy); return circleStories(cy, 'ann')() })
await Promise.all(both.map(deleteDoc))
await is('refused', '…and stopped again', circleStories(cy, 'ann'))

console.log(bad ? `${bad} of ${n} went wrong` : `${n} of ${n} story checks pass on Firebase's own rules engine`)
process.exit(bad ? 1 : 0)
