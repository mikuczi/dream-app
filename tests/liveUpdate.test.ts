import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, readLatest, type Latest, type Phone } from '../src/lib/liveUpdateChoice.ts'

const latest = (more: Partial<Latest> = {}): Latest => ({ id: 'b', build: 200, builds: ['6'], signature: 's', bad: [], ...more })
const phone = (more: Partial<Phone> = {}): Phone => ({ app: '6', running: 100, current: null, next: null, blocked: [], ...more })

test('a newer version for this build is installed', () => {
  assert.equal(choose(latest(), phone()), 'install')
  assert.equal(choose(latest(), phone({ current: 'a', next: 'a' })), 'install')
})

test('nothing happens when it already runs or waits', () => {
  assert.equal(choose(latest(), phone({ current: 'b', next: 'b', running: 200 })), 'nothing')
  assert.equal(choose(latest(), phone({ next: 'b' })), 'nothing')
})

test('a build from Apple that is newer than the update keeps its own code', () => {
  assert.equal(choose(latest(), phone({ running: 300 })), 'nothing')
  assert.equal(choose(latest(), phone({ running: 200 })), 'nothing')
})

test('an update made for another build from Apple is left alone', () => {
  assert.equal(choose(latest({ builds: ['7'] }), phone()), 'nothing')
  assert.equal(choose(latest({ builds: ['6', '7'] }), phone({ app: '7' })), 'install')
  assert.equal(choose(latest({ builds: [] }), phone()), 'nothing')
})

test('an update that did not start here is not tried again', () => {
  assert.equal(choose(latest(), phone({ blocked: ['b'] })), 'nothing')
})

test('a withdrawn update is left, first to the version inside the app, then to an older update', () => {
  const back = latest({ id: 'a', build: 150, bad: ['b'] })
  assert.equal(choose(back, phone({ current: 'b', next: 'b', running: 200 })), 'go-back')
  assert.equal(choose(back, phone({ current: 'b', next: null, running: 200 })), 'nothing') // waits for the next start
  assert.equal(choose(back, phone()), 'install')
  assert.equal(choose(back, phone({ next: 'b' })), 'go-back') // loaded, never started
  assert.equal(choose(latest({ id: null, bad: ['b'] }), phone({ current: 'b', next: 'b', running: 200 })), 'go-back')
  assert.equal(choose(latest({ id: null }), phone()), 'nothing')
  assert.equal(choose(latest({ bad: ['b'] }), phone()), 'nothing')
})

test('a broken file on the server never becomes an update', () => {
  for (const raw of [null, 'x', [], {}, { id: '../x', build: 1, signature: 's' }, { id: 'b', build: 'soon', signature: 's' }, { id: 'b', build: 1 }, { id: 'b', build: 1, signature: '' }]) assert.equal(readLatest(raw), null)
  assert.deepEqual(readLatest({ id: 'b', build: 1, signature: 's', builds: ['6', 6] }), { id: 'b', build: 1, builds: ['6'], signature: 's', bad: [] })
  assert.deepEqual(readLatest({ id: null, bad: ['b'] }), { id: null, build: 0, builds: [], signature: '', bad: ['b'] })
})
