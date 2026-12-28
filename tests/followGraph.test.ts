import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canFollow, repairPlan, followerLabel } from '../src/lib/followGraph.ts'

test('you can never follow yourself', () => {
  assert.equal(canFollow('a', 'a'), false)
  assert.equal(canFollow('a', 'me'), false)
  assert.equal(canFollow(undefined, 'b'), false)
  assert.equal(canFollow('a', ''), false)
  assert.equal(canFollow('a', 'b'), true)
})

test('repair: every follow gets its follower entry back, once', () => {
  const done = new Set<string>()
  const plan = repairPlan('me1', ['b', 'c', 'b'], done)
  assert.deepEqual(plan, { mirror: ['b', 'c'], dropSelf: false })
  plan.mirror.forEach(u => done.add(u))
  assert.deepEqual(repairPlan('me1', ['b', 'c', 'd'], done).mirror, ['d'])
})

test('repair: a follow of yourself is removed, not mirrored', () => {
  assert.deepEqual(repairPlan('me1', ['me1', 'b']), { mirror: ['b'], dropSelf: true })
})

test('label', () => {
  assert.equal(followerLabel(1), 'Follower')
  assert.equal(followerLabel(0), 'Followers')
})
