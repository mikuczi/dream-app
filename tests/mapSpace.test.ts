import test from 'node:test'
import assert from 'node:assert/strict'
import { buildDreamMap } from '../src/lib/dreamMap.ts'
import { buildSpace, hook, lensOf, lineThrough, onScreen, times, viewOf, STRANDS } from '../src/lib/mapSpace.ts'

const DAY = 86400_000
const dream = (id: string, ago: number, text: string, tags: string[] = []) => ({
  id, createdAt: new Date(Date.UTC(2026, 11, 28, 7) - ago * DAY).toISOString(), title: id, transcript: text, tags,
  mood: 'strange', lucid: false, clarity: 3, recurring: false, sleepQuality: 3,
}) as never
const some = () => buildDreamMap([
  dream('old', 60, 'The sea came in and I was swimming in it.'),
  dream('new', 0, 'I was in the house and the sea came in.'),
  dream('mid', 20, 'Somebody chased me through a house.'),
  dream('alone', 40, 'I sat an exam and had no pen.'),
])

test('the newest dream stands in front and time runs backwards into the space', () => {
  const map = some(), space = buildSpace(map)
  assert.equal(map.nodes[0].id, 'new')
  assert.ok(space.cards[0].z === 0 || Object.is(space.cards[0].z, -0))
  for (let i = 1; i < space.cards.length; i++) assert.ok(space.cards[i].z < space.cards[i - 1].z)
  assert.equal(space.back, space.cards[space.cards.length - 1].z)
})

test('a thread runs through every dream with that theme, the newest first, and never through one dream alone', () => {
  const map = some(), space = buildSpace(map)
  const water = space.threads.find(t => t.mark.key === 'theme:water')!
  assert.deepEqual(water.dreams.map(i => map.nodes[i].id), ['new', 'old'])
  assert.ok(space.threads.every(t => t.dreams.length > 1))
  assert.ok(space.threads.filter(t => t.strand).length <= STRANDS)
  const line = lineThrough(water.dreams.map(i => hook(space.cards[i])))
  const [first, last] = [line[0], line[line.length - 1]]
  const a = hook(space.cards[water.dreams[0]]), b = hook(space.cards[water.dreams[1]])
  assert.ok(Math.hypot(first[0] - a.x, first[1] - a.y, first[2] - a.z) < 0.01)
  assert.ok(Math.hypot(last[0] - b.x, last[1] - b.y, last[2] - b.z) < 0.01)
})

test('one dream stands in the middle; an empty map is an empty space', () => {
  const one = buildSpace(buildDreamMap([dream('a', 0, 'A quiet room.')]))
  assert.deepEqual([one.cards[0].x, one.cards[0].y].map(Math.abs), [0, 0])
  assert.deepEqual(one.threads, [])
  assert.deepEqual(one.rings, [])
  assert.deepEqual(buildSpace(buildDreamMap([])).cards, [])
})

test('rings mark a new month over a long time and a new week over a short one', () => {
  const months = buildSpace(some()).rings
  assert.ok(months.length >= 1 && months.every(r => r.kind === 'month'))
  const weeks = buildSpace(buildDreamMap([0, 4, 9, 15].map(n => dream(`d${n}`, n, 'A house.')))).rings
  assert.ok(weeks.length >= 1 && weeks.every(r => r.kind === 'week'))
  assert.deepEqual(buildSpace(buildDreamMap([dream('a', 0, 'x'), dream('b', 0, 'y')])).rings, [])
})

test('a long journal stays within reach, and the same dreams always stand in the same place', () => {
  const long = Array.from({ length: 150 }, (_, i) => dream(`d${i}`, i, i % 2 ? 'The sea.' : 'A house.'))
  const space = buildSpace(buildDreamMap(long))
  assert.ok(space.back > -11000)
  assert.deepEqual(buildSpace(buildDreamMap(long)).cards, space.cards)
})

test('what the eye looks at is in the middle of what is free, and further things are smaller', () => {
  const eye = { x: 10, y: -20, z: -300, away: 900, yaw: 0.4, pitch: -0.1 }
  const m = times(lensOf(400, 800, 60), viewOf(eye))
  const at = onScreen(m, 400, 800, 10, -20, -300)
  assert.ok(Math.abs(at.x - 200) < 0.01 && Math.abs(at.y - 460) < 0.01 && Math.abs(at.far - 900) < 0.01)
  const right = onScreen(times(lensOf(400, 800, 0), viewOf({ ...eye, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 })), 400, 800, 100, 50, 0)
  assert.ok(Math.abs(right.x - 300) < 0.01 && Math.abs(right.y - 350) < 0.01)
  const far = onScreen(times(lensOf(400, 800, 0), viewOf({ ...eye, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 })), 400, 800, 100, 0, -900)
  assert.ok(Math.abs(far.x - 250) < 0.01)
})
