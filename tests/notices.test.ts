import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { groupNotices, noticeFrom, patternNotices, rememberPatterns, shortAgo, type Notice } from '../src/lib/notices.ts'
import type { AppNotification } from '../src/types/dream'

const box = new Map<string, string>()
;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) }
beforeEach(() => box.clear())

const now = new Date(2026, 11, 28, 19, 0).getTime(), ago = (h: number) => new Date(now - h * 3_600_000).toISOString()
const n = (id: string, h: number): Notice => ({ id, kind: 'like', text: '', at: ago(h), read: true })

test('groups: new first, then today, this week and earlier, newest on top', () => {
  const g = groupNotices([n('old', 24 * 20), n('week', 24 * 3), n('b', 5), n('a', 2), n('fresh', 30)], new Set(['fresh']), now)
  assert.deepEqual(g.map(x => [x.title, x.notices.map(y => y.id)]), [['New', ['fresh']], ['Today', ['a', 'b']], ['This week', ['week']], ['Earlier', ['old']]])
})

test('short times', () => {
  assert.deepEqual([0, 0.1, 5, 50, 24 * 15].map(h => shortAgo(ago(h), now)), ['now', '6m', '5h', '2d', '2w'])
})

test('the sentence goes on after the name', () => {
  const base = { id: '1', fromUserId: 'u2', fromUserName: 'Nora', read: false, createdAt: ago(1) }
  assert.equal(noticeFrom({ ...base, type: 'like', dreamId: 'd', dreamTitle: 'The kettle' } as AppNotification).text, 'liked your dream “The kettle”.')
  assert.equal(noticeFrom({ ...base, type: 'follow' } as AppNotification).text, 'started following you.')
})

test('a pattern keeps its first date, stays read, and doesn’t return after Clear all', () => {
  const found = [{ id: 'c1', notifText: 'Water again' }]
  assert.equal(patternNotices(found, ago(48))[0].read, false)
  rememberPatterns(patternNotices(found, ago(1)), { read: true })
  const again = patternNotices(found, ago(0))
  assert.deepEqual([again[0].at, again[0].read], [ago(48), true])
  rememberPatterns(again, { cleared: true })
  assert.deepEqual(patternNotices(found, ago(0)), [])
})
