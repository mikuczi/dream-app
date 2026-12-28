import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aim, lightsAt, spotFor, step, LIGHTS, type Spot } from '../src/lib/wrappedLights.ts'

const spot = (x: number, over: Partial<Spot> = {}): Spot => ({ x, y: 100, w: 40, h: 90, glow: 1, water: 0, deep: 0, round: 2, ...over })
const run = (l: ReturnType<typeof lightsAt>, s: number, each?: () => void) => { for (let t = 0; t < s; t += 1 / 60) { step(l, 1 / 60, () => true); each?.() } }

test('one door opens from a thin line', () => {
  const l = lightsAt([spot(100)])
  assert.equal(l.length, LIGHTS)
  assert.equal(l[0].w, 2)
  assert.equal(l[0].glow, 0)
  run(l, 3)
  assert.ok(Math.abs(l[0].w - 40) < 0.5 && l[0].glow > 0.99)
})

test('one splits into twelve, and every light ends exactly where the card wants it', () => {
  const l = lightsAt([spot(100)])
  run(l, 2)
  const months = Array.from({ length: 12 }, (_, i) => spot(i * 30))
  aim(l, months, false)
  run(l, 3.5)
  months.forEach((m, i) => assert.ok(Math.abs(l[i].x - m.x) < 0.5, `light ${i}`))
})

test('it never swings past, also when tapped through halfway', () => {
  const l = lightsAt([spot(0)])
  aim(l, [spot(300)], false)
  let furthest = 0
  run(l, 0.4)
  aim(l, [spot(300)], false)
  run(l, 4, () => { furthest = Math.max(furthest, l[0].x) })
  assert.ok(furthest <= 300.5, String(furthest))
})

test('lights without a place of their own hide behind another', () => {
  assert.equal(spotFor([spot(0), spot(50)], 2).x, 0)
  assert.equal(spotFor([spot(0, { picture: 'a.jpg' })], 1).glow, 0)
  assert.equal(spotFor([spot(0, { glow: 0.3 })], 1).glow, 0)
})

test('with less motion everything is in place at once', () => {
  const l = lightsAt([spot(0)])
  aim(l, [spot(200, { picture: 'a.jpg' })], true)
  assert.deepEqual([l[0].x, l[0].w, l[0].pictures.get('a.jpg')], [200, 40, 1])
})

test('on the way to a line a door gets thin before it gets long', () => {
  const l = lightsAt([spot(0)])
  run(l, 3)
  aim(l, [spot(0, { w: 300, h: 6 })], false)
  run(l, 0.35)
  assert.ok(l[0].h < 45, `still ${l[0].h} high`)
  assert.ok(l[0].w < 190, `already ${l[0].w} wide`)
})
