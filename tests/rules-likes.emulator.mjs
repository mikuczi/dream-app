// Database rules for likes, run against the Firestore emulator (needs Java):
//   npx firebase emulators:exec --only firestore --project demo-likes "node tests/rules-likes.emulator.mjs"
import { initializeApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, deleteDoc, updateDoc, increment, runTransaction, getCountFromServer, collection, writeBatch, getDoc } from 'firebase/firestore'
const P = 'demo-likes'
let n = 0
function client(uid) {
  const app = initializeApp({ projectId: P, apiKey: 'x' }, 'a' + (n++))
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8085, { mockUserToken: { sub: uid, user_id: uid, firebase: { sign_in_provider: 'google.com' } } })
  return db
}
async function seed(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]))
  const r = await fetch(`http://127.0.0.1:8085/v1/projects/${P}/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) })
  if (!r.ok) throw new Error(await r.text())
}
async function setLike(db, postId, uid, liked) {
  const postRef = doc(db, 'feed', postId), likeRef = doc(db, 'feed', postId, 'likes', uid)
  await runTransaction(db, async tx => {
    const [post, mine] = await Promise.all([tx.get(postRef), tx.get(likeRef)])
    if (mine.exists() === liked) return
    if (liked) { tx.set(likeRef, { uid, createdAt: new Date().toISOString() }); tx.update(postRef, { likeCount: increment(1) }) }
    else { tx.delete(likeRef); if (post.exists()) tx.update(postRef, { likeCount: increment(-1) }) }
  })
}
let fails = 0
async function expect(name, p, ok) {
  try { await p; console.log(ok ? 'PASS' : 'FAIL (allowed)', name); if (!ok) fails++ }
  catch (e) { console.log(ok ? 'FAIL ' + e.code : 'PASS (denied)', name); if (ok) fails++ }
}
const count = async (db, id) => (await getDoc(doc(db, 'feed', id))).data().likeCount
await seed('feed/p1', { authorId: 'bob', visibility: 'public', likeCount: 0, title: 't' })
const alice = client('alice'), bob = client('bob')
await expect('alice likes', setLike(alice, 'p1', 'alice', true), true)
await expect('alice likes again (no-op)', setLike(alice, 'p1', 'alice', true), true)
console.log('count after 2 taps:', await count(alice, 'p1'), 'likes:', (await getCountFromServer(collection(alice, 'feed', 'p1', 'likes'))).data().count)
await expect('alice bumps count alone', updateDoc(doc(alice, 'feed', 'p1'), { likeCount: increment(1) }), false)
await expect('alice rewrites her like', setDoc(doc(alice, 'feed', 'p1', 'likes', 'alice'), { createdAt: 'x' }), false)
await expect('alice like doc for carol', setDoc(doc(alice, 'feed', 'p1', 'likes', 'carol'), { createdAt: 'x' }), false)
{ const b = writeBatch(alice); b.set(doc(alice, 'feed', 'p1', 'likes', 'alice'), { x: 1 }); b.update(doc(alice, 'feed', 'p1'), { likeCount: increment(1) }); await expect('alice batch second like +1', b.commit(), false) }
await expect('author bumps own count', updateDoc(doc(bob, 'feed', 'p1'), { likeCount: increment(1) }), false)
await expect('bob likes own post', setLike(bob, 'p1', 'bob', true), true)
await expect('alice deletes like without count', deleteDoc(doc(alice, 'feed', 'p1', 'likes', 'alice')), false)
await expect('alice unlikes', setLike(alice, 'p1', 'alice', false), true)
await expect('alice unlikes again (no-op)', setLike(alice, 'p1', 'alice', false), true)
console.log('final count:', await count(alice, 'p1'))
await expect('bob still edits title', updateDoc(doc(bob, 'feed', 'p1'), { title: 'new' }), true)
await expect('alice still comments count', updateDoc(doc(alice, 'feed', 'p1'), { commentCount: increment(1) }), true)
// Post gone: removing my like is allowed
await seed('feed/p2', { authorId: 'alice', visibility: 'public', likeCount: 0 })
await setLike(alice, 'p2', 'alice', true)
await deleteDoc(doc(alice, 'feed', 'p2'))
await expect('delete like on removed post', deleteDoc(doc(alice, 'feed', 'p2', 'likes', 'alice')), true)
console.log(fails ? `${fails} FAILED` : 'ALL OK'); process.exit(fails ? 1 : 0)
