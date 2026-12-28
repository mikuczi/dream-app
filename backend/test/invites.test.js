import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { FakeFirestore } from '../admin/fakes.js'
import { createInvites, forgetInvites, MAX_FRIENDS, REWARD } from '../invites.js'
import { closeOwnAccount } from '../ownAccount.js'
import { readingsLeft } from '../analyzeRoute.js'

const NOW = Date.parse('2026-12-23T08:00:00Z')
const DAY = 864e5
let db, invites, joined, usage

beforeEach(async () => {
  db = new FakeFirestore()
  joined = {}
  usage = {}
  invites = createInvites({
    db, now: () => NOW,
    // The token is "uid" for a real account and "anon:uid" for one the phone made itself
    verifyToken: async t => {
      if (t === 'forged') throw new Error('bad token')
      return { uid: t.replace('anon:', ''), firebase: { sign_in_provider: t.startsWith('anon:') ? 'anonymous' : 'google.com' } }
    },
    joinedAt: async uid => joined[uid] ?? NOW - DAY,
    getUsage: async uid => usage[uid] ?? [],
  })
  for (const n of ['miki', 'ola', 'bo']) await person(n)
})

async function person(name) {
  await db.collection('users').doc(name).set({ name: name[0].toUpperCase() + name.slice(1) })
  await db.collection('usernames').doc(name).set({ uid: name })
}
const dream = (uid, transcript = 'I swam in a warm lake') => db.collection('users').doc(uid).collection('dreams').doc('d1').set({ transcript })

async function call(handler, token, body) {
  const res = { code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await handler({ headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res)
  return res
}
const say = (who, from) => call(invites.say, who, { from })
const show = who => call(invites.show, who)

test('nothing is given for only signing up', async () => {
  const r = await say('ola', '@Miki')
  assert.equal(r.code, 200)
  assert.deepEqual(r.body.invitedBy, { name: 'Miki', done: false })
  assert.equal(r.body.extra, 0)
  const m = (await show('miki')).body
  assert.equal(m.waiting, 1)
  assert.equal(m.extra, 0)
})

test('a first dream gives both of them readings, once, and tells the inviter', async () => {
  await say('ola', 'miki')
  await dream('ola')
  const o = (await show('ola')).body
  assert.equal(o.extra, REWARD)
  assert.equal(o.invitedBy.done, true)
  await show('ola'); await invites.settle('ola')
  const m = (await show('miki')).body
  assert.deepEqual([m.extra, m.friends, m.waiting], [REWARD, 1, 0])
  const told = await db.collection('users').doc('miki').collection('notifications').get()
  assert.equal(told.docs.length, 1)
  assert.equal(told.docs[0].data().type, 'invite_done')
})

test('a dream with next to nothing in it does not count', async () => {
  await say('ola', 'miki')
  await dream('ola', 'x y')
  assert.equal((await show('ola')).body.extra, 0)
})

test('two requests at the same moment pay only once', async () => {
  await say('ola', 'miki')
  await dream('ola')
  await Promise.all([invites.settle('ola'), invites.settle('ola'), show('ola')])
  assert.equal((await show('miki')).body.extra, REWARD)
})

test('someone who used up the free ones still gets the whole reward', async () => {
  usage.miki = [{ day: '2026-10-01', count: 3 }, { day: '2026-11-02', count: 1 }, { day: '2026-12-02', count: 1 }]
  assert.equal(readingsLeft(null, usage.miki, '2026-12-23', 0), 0)
  await say('ola', 'miki')
  await dream('ola')
  await show('ola')
  assert.equal(readingsLeft(null, usage.miki, '2026-12-23', await invites.extra('miki')), REWARD)
})

test('who may not say they were invited', async () => {
  assert.equal((await say(null, 'miki')).code, 401)
  assert.equal((await say('forged', 'miki')).code, 401)
  assert.equal((await say('anon:ola', 'miki')).code, 401)
  assert.equal((await say('miki', 'miki')).body.error, 'yourself')
  assert.equal((await say('ola', 'nobody_here')).body.error, 'nobody')
  assert.equal((await say('ola', '../users/miki')).body.error, 'bad_name')
  joined.ola = NOW - 15 * DAY
  assert.equal((await say('ola', 'miki')).body.error, 'not_new')
  assert.equal((await show('ola')).body.canSay, false)
})

test('one inviter each, and not each other', async () => {
  await say('ola', 'miki')
  assert.equal((await say('ola', 'bo')).body.error, 'already')
  assert.equal((await say('miki', 'ola')).body.error, 'each_other')
})

test('rewards stop after the limit, but the new friend still gets theirs', async () => {
  for (let i = 0; i <= MAX_FRIENDS; i++) {
    await person(`friend${i}`)
    await say(`friend${i}`, 'miki')
    await dream(`friend${i}`)
    assert.equal((await show(`friend${i}`)).body.extra, REWARD)
  }
  const m = (await show('miki')).body
  assert.deepEqual([m.friends, m.extra], [MAX_FRIENDS, MAX_FRIENDS * REWARD])
})

test('deleting an account takes its invites along', async () => {
  await say('ola', 'miki'); await say('bo', 'ola')
  await dream('ola'); await show('ola')
  await forgetInvites(db, 'ola')
  assert.equal((await db.collection('invites').get()).docs.length, 0)
  assert.equal((await db.collection('reading_bonus').doc('ola').get()).exists, false)
  assert.equal((await show('miki')).body.extra, REWARD)
})

test('the reward is 10 readings and 10 pictures, for each of the two', async () => {
  assert.equal(REWARD, 10)
  await say('ola', 'miki')
  await dream('ola')
  await show('ola')
  for (const who of ['ola', 'miki']) assert.deepEqual([(await show(who)).body.extra, (await show(who)).body.pictures], [10, 10], who)
})

test('extra pictures are used one by one, come back when nothing was made, and run out', async () => {
  assert.equal(await invites.takePicture('miki'), false)
  await say('ola', 'miki')
  await dream('ola')
  await show('ola')
  assert.equal(await invites.takePicture('miki'), true)
  await invites.returnPicture('miki')
  for (let i = 0; i < REWARD; i++) assert.equal(await invites.takePicture('miki'), true)
  assert.equal(await invites.takePicture('miki'), false)
  assert.equal((await show('miki')).body.friends, 1)
})

test('forgetting is only for yourself', async () => {
  await say('ola', 'miki')
  assert.equal((await call(invites.forget, null)).code, 401)
  await call(invites.forget, 'bo', { uid: 'ola' })
  assert.equal((await db.collection('invites').doc('ola').get()).exists, true)
  await call(invites.forget, 'ola')
  assert.equal((await db.collection('invites').doc('ola').get()).exists, false)
})

test('deleting your own account needs a fresh sign-in and only ever deletes yourself', async () => {
  const gone = []
  const s = NOW / 1000
  const tokens = {
    fresh: { uid: 'ola', auth_time: s - 60, firebase: { sign_in_provider: 'apple.com' } },
    old: { uid: 'ola', auth_time: s - 3600, firebase: { sign_in_provider: 'google.com' } },
    phone: { uid: 'p1', auth_time: s - 9e6, firebase: { sign_in_provider: 'anonymous' } },
  }
  const handler = closeOwnAccount({ now: () => NOW, verifyToken: async t => tokens[t] ?? Promise.reject(new Error('no')), remove: async uid => { gone.push(uid) } })
  assert.equal((await call(handler, null)).code, 401)
  assert.equal((await call(handler, 'forged')).code, 401)
  assert.equal((await call(handler, 'old', { uid: 'miki' })).code, 403)
  assert.equal((await call(handler, 'fresh', { uid: 'miki' })).code, 200)
  assert.equal((await call(handler, 'phone')).code, 200)
  assert.deepEqual(gone, ['ola', 'p1'])
})
