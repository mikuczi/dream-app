/** Who gets a reading: 3 free ones, then 1 each month; paid accounts up to 30 a day. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeHandler, readingsLeft } from '../analyzeRoute.js'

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
  const lots = [on('2026-12-22', 30), on('2026-12-23', 29)]
  for (const tier of ['premium', 'ai']) {
    assert.equal(readingsLeft(tier, lots, '2026-12-23'), 1)
    assert.equal(readingsLeft(tier, lots, '2026-12-24'), 30)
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
  assert.deepEqual(await ask({ tier: 'premium', used: [on(today, 30)] }), { status: 429, body: { error: 'daily_limit' }, read: 0 })
  assert.equal((await ask({ tier: 'premium', used: [on(today, 3)] })).status, 200)
})
