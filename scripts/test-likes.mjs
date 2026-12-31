// Likes and replies, with the app's own code (src/lib/firestore.ts) and rules, on Firebase's local engine.
// It runs on this Mac only, with made-up people, and never touches the live database. Needs Java:
//   firebase emulators:exec --only firestore --project demo-dreams "node scripts/test-likes.mjs"
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const at = process.env.FIRESTORE_EMULATOR_HOST
if (!at) { console.error('Start it with the command at the top of this file.'); process.exit(1) }
const [host, port] = at.split(':')

// The app's firebase.ts reads the web address and the phone; here it is only the database, signed in as one person
const out = mkdtempSync(join(process.cwd(), '.likes-'))
await build({
  entryPoints: ['src/lib/firestore.ts'], outfile: join(out, 'app.mjs'), bundle: true, format: 'esm', platform: 'node', packages: 'external', define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'local-database', setup(b) {
    b.onResolve({ filter: /^\.\/firebase$/ }, () => ({ path: 'db', namespace: 'local' }))
    b.onLoad({ filter: /.*/, namespace: 'local' }, () => ({ resolveDir: process.cwd(), contents: `
      import { initializeApp } from 'firebase/app'
      import { getFirestore, connectFirestoreEmulator, setLogLevel } from 'firebase/firestore'
      export * from 'firebase/firestore'
      setLogLevel('silent')
      const uid = new URL(import.meta.url).searchParams.get('uid')
      export const db = getFirestore(initializeApp({ projectId: 'demo-dreams', apiKey: 'x' }, uid))
      connectFirestoreEmulator(db, '${host}', ${port}, { mockUserToken: { sub: uid, user_id: uid, email: uid + '@example.com', firebase: { sign_in_provider: 'google.com' } } })
    ` }))
  } }],
})
const as = async uid => { const m = await import(`${pathToFileURL(join(out, 'app.mjs'))}?uid=${uid}`)
  return { ...m, state: async (id, u) => (await m.fetchLikeStates([id], u))[id] ?? null } }
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
const url = path => `http://${at}/v1/projects/demo-dreams/databases/(default)/documents/${path}`
const value = v => Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v }
const put = (path, data) => fetch(url(path), { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])) }) })
const number = async (path, field) => Number((await (await fetch(url(path), { headers: owner })).json()).fields?.[field]?.integerValue ?? 0)

let n = 0, bad = 0
function is(want, got, what) { n++; if (JSON.stringify(want) !== JSON.stringify(got)) { bad++; console.log(`✗ ${what}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(got)}`) } }

try {
  const soon = new Date(Date.now() + 20 * 3600e3).toISOString()
  await Promise.all([
    put('feed/likes-pub', { id: 'likes-pub', authorId: 'ann', visibility: 'public', createdAt: soon }),
    put('feed/likes-story', { id: 'likes-story', authorId: 'ann', visibility: 'circle', audience: ['cy'], inStory: true, storyExpiresAt: soon, createdAt: soon }),
    put('users/ann/followers/eve', {}),
  ])
  const [bo, eve] = await Promise.all([as('bo'), as('eve')])

  is({ on: false, count: 0 }, await bo.state('likes-pub', 'bo'), 'not liked yet')
  await bo.setLike('likes-pub', 'bo', true)
  is({ on: true, count: 1 }, await bo.state('likes-pub', 'bo'), 'the first like is remembered')
  for (let i = 0; i < 3; i++) await bo.setLike('likes-pub', 'bo', true)
  is(1, await number('feed/likes-pub', 'likeCount'), 'one person, one like, also after coming back three times')
  await eve.setLike('likes-pub', 'eve', true)
  is([2, { on: true, count: 2 }], [await number('feed/likes-pub', 'likeCount'), await bo.state('likes-pub', 'bo')], 'somebody else counts too')
  await bo.setLike('likes-pub', 'bo', false); await bo.setLike('likes-pub', 'bo', false)
  is(1, await number('feed/likes-pub', 'likeCount'), 'taking it back counts once')
  for (let round = 0; round < 10; round++) {
    await Promise.allSettled([true, false, true, false, true].map(on => bo.setLike('likes-pub', 'bo', on)))
    is([{ on: true, count: 2 }, 2], [await bo.state('likes-pub', 'bo'), await number('feed/likes-pub', 'likeCount')], 'five quick taps end where the last one was, round ' + round)
    await bo.setLike('likes-pub', 'bo', false)
  }
  await eve.setLike('likes-story', 'eve', true)
  is(1, await number('feed/likes-story', 'likeCount'), 'a follower likes a circle story')
  is({ on: true }, await eve.state('likes-story', 'eve'), 'and the heart is still filled when the follower comes back')
  const say = (id, userId, text, createdAt) => ({ id, userId, userName: userId, text, createdAt })
  await bo.addComment('likes-pub', say('c2', 'bo', 'second', '2026-12-30T08:01:00.000Z'))
  await bo.addComment('likes-pub', say('c1', 'bo', 'first', '2026-12-30T08:00:00.000Z'))
  await eve.addComment('likes-pub', say('c3', 'eve', 'hers', '2026-12-30T08:02:00.000Z'))
  is(['first', 'second'], (await bo.fetchMyComments('likes-pub', 'bo')).map(c => c.text), 'my own replies, oldest first')
  await eve.addComment('likes-story', say('c4', 'eve', 'x', '2026-12-30T08:02:00.000Z'))
  is([], await eve.fetchMyComments('likes-story', 'eve'), 'a follower can’t read under a circle dream, and nothing breaks')
} finally { rmSync(out, { recursive: true, force: true }) }

console.log(bad ? `${bad} of ${n} went wrong` : `${n} of ${n} like and reply checks pass on Firebase's own rules engine`)
process.exit(bad ? 1 : 0)
