/** Who gets a reading: 3 free ones, then 1 each month; paid accounts up to 5 a day. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeHandler, readingsLeft } from '../analyzeRoute.js'
import { imageHandler } from '../imageRoute.js'
import { transcribeHandler } from '../transcribeRoute.js'

const on = (day, count = 1) => ({ day, count })

test('free: three readings, whenever they are used', () => {
  assert.equal(readingsLeft(null, [], '2026-12-23'), 3)
  assert.equal(readingsLeft(null, [on('2026-12-23', 2)], '2026-12-23'), 1)
  assert.equal(readingsLeft(null, [on('2026-10-01'), on('2026-11-01')], '2026-12-23'), 1)
})

test('free: after the first three, one each calendar month', () => {
  const three = [on('2026-12-20', 2), on('2026-12-31')]
  assert.equal(readingsLeft(null, three, '2026-12-31'), 0)
  assert.equal(readingsLeft(null, three, '2027-01-01'), 1)
  assert.equal(readingsLeft(null, [...three, on('2027-01-01')], '2027-01-31'), 0)
  assert.equal(readingsLeft(null, [...three, on('2027-01-01')], '2027-02-01'), 1)
  // Months without a reading don't add up
  assert.equal(readingsLeft(null, three, '2027-06-10'), 1)
})

test('paid: a daily limit only, for the old second plan too', () => {
  const lots = [on('2026-12-22', 5), on('2026-12-23', 4)]
  for (const tier of ['premium', 'ai']) {
    assert.equal(readingsLeft(tier, lots, '2026-12-23'), 1)
    assert.equal(readingsLeft(tier, lots, '2026-12-24'), 5)
  }
})

async function ask({ tier = null, used = [] }) {
  const days = [...used]
  let status = 200, body, read = 0
  const res = { status(s) { status = s; return this }, json(b) { body = b; return this } }
  await analyzeHandler({
    verifyToken: async () => ({ uid: 'u1' }), getTier: async () => tier,
    getUsage: async () => [...days], addUsage: async (_uid, day) => { days.push(on(day)) },
    interpret: async () => { read++; return { title: 'The lamp' } },
  })({ headers: { authorization: 'Bearer t' }, body: { transcript: 'The lamp was still on.' } }, res)
  return { status, body, read }
}

test('the route reads, counts, and says how many are left', async () => {
  const today = new Date().toISOString().slice(0, 10)
  assert.deepEqual(await ask({}), { status: 200, body: { title: 'The lamp', remaining: 2 }, read: 1 })
  assert.deepEqual(await ask({ used: [on(today, 2)] }), { status: 200, body: { title: 'The lamp', remaining: 0 }, read: 1 })
  assert.deepEqual(await ask({ used: [on(today, 3)] }), { status: 429, body: { error: 'free_limit' }, read: 0 })
  assert.deepEqual(await ask({ tier: 'premium', used: [on(today, 5)] }), { status: 429, body: { error: 'daily_limit' }, read: 0 })
  assert.equal((await ask({ tier: 'premium', used: [on(today, 3)] })).status, 200)
})

test('readings from inviting friends come on top of the free ones', async () => {
  assert.equal(readingsLeft(null, [on('2026-12-01', 3)], '2026-12-23', 10), 10)
  assert.equal(readingsLeft(null, [on('2026-12-01', 13)], '2026-12-23', 10), 0)
})

test('testers are never stopped: readings, pictures and writing down', async () => {
  const today = new Date().toISOString().slice(0, 10)
  assert.equal((await ask({ tier: 'tester', used: [on(today, 400)] })).status, 200)
  const run = async (handler, tier, body, more) => {
    let status = 200
    const res = { status(s) { status = s; return this }, json() { return this } }
    await handler({ verifyToken: async () => ({ uid: 'u1' }), getTier: async () => tier, getUsage: async () => 400, addUsage: async () => {}, ...more })({ headers: { authorization: 'Bearer t', 'content-type': 'audio/mp4' }, query: {}, body }, res)
    return status
  }
  const picture = { configured: () => true, generate: async () => 'https://x/y.jpg', keep: async u => u }
  const dream = { dreamId: 'd1', transcript: 'The lamp was still on.' }
  assert.equal(await run(imageHandler, 'tester', dream, picture), 200)
  assert.equal(await run(imageHandler, 'premium', dream, picture), 429)
  assert.equal(await run(transcribeHandler, 'tester', Buffer.alloc(500), { transcribe: async () => 'ok' }), 200)
  assert.equal(await run(transcribeHandler, null, Buffer.alloc(500), { transcribe: async () => 'ok' }), 429)
})

test('past the day’s pictures, one from inviting is used, and comes back if none was made', async () => {
  let left = 1, given = 0
  const go = async generate => {
    let status = 200
    await imageHandler({ configured: () => true, verifyToken: async () => ({ uid: 'u1' }), getUsage: async () => 5, addUsage: async () => {}, takeExtra: async () => left > 0 && Boolean(left--), returnExtra: async () => { left++; given++ }, generate, keep: async u => u })(
      { headers: { authorization: 'Bearer t' }, body: { dreamId: 'd1', transcript: 'The lamp was still on.' } }, { status(s) { status = s; return this }, json() { return this } })
    return status
  }
  assert.equal(await go(async () => { throw new Error('down') }), 500)
  assert.deepEqual([left, given], [1, 1])
  assert.equal(await go(async () => 'https://x/y.jpg'), 200)
  assert.equal(await go(async () => 'https://x/y.jpg'), 429)
})
