import test from 'node:test'
import assert from 'node:assert/strict'
import { patternsOf } from '../src/lib/dreamPatterns.ts'
import type { Dream } from '../src/types/dream'

const dream = (id: string, transcript: string, tags: string[] = [], more: Partial<Dream> = {}): Dream => ({
  id, createdAt: `2026-12-${id.padStart(2, '0')}T06:00:00.000Z`, title: id, transcript, lucid: false, clarity: 3, recurring: false, tags, sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false, ...more,
})

test('what came back is counted in the other dreams, newest first, and never in the dream itself', () => {
  const now = dream('10', 'I was swimming in the lake', ['velvet curtain'])
  const all = [now, dream('3', 'the lake was frozen'), dream('7', 'a lake again', ['Velvet curtain']), dream('5', 'I took a train')]
  const found = patternsOf(now, all)
  const water = found.find(p => p.id === 'water')!
  assert.deepEqual(water.also.map(d => d.id), ['7', '3'])
  assert.equal(found[0].id, 'water', 'the one that came back most is first')
  const curtain = found.find(p => p.id === 'tag-velvet curtain')!
  assert.equal(curtain.label, 'Velvet curtain')
  assert.deepEqual(curtain.also.map(d => d.id), ['7'])
})

test('a symbol that is already one of the pictures is not said twice', () => {
  const found = patternsOf(dream('10', 'I was swimming in the lake', ['Water', 'lake']), [])
  assert.deepEqual(found.map(p => p.id), ['water'])
  assert.deepEqual(found[0].also, [])
})

test('dreams still being written down are left out', () => {
  const now = dream('10', 'the lake')
  assert.deepEqual(patternsOf(now, [now, dream('3', 'the lake', [], { status: 'transcribing' })])[0].also, [])
})
