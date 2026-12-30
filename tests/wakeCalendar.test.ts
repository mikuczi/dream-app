import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calendarLink, clock } from '../src/lib/wakeCalendar.ts'

test('the calendar link carries the wake-up time and how often', () => {
  assert.equal(calendarLink('07:30', 'daily'), '/api/reminder?t=07%3A30&f=daily')
  assert.equal(calendarLink('6:05', 'few-days'), '/api/reminder?t=6%3A05&f=few-days')
  assert.equal(calendarLink('08:00', 'off'), '/api/reminder?t=08%3A00&f=daily')
})

test('times read like a clock', () => {
  assert.equal(clock('07:30'), '7:30')
  assert.equal(clock('10:15'), '10:15')
})

test('onboarding no longer asks the wake-up time (its calendar link opened an empty tab)', async () => {
  const { readFile } = await import('node:fs/promises')
  const src = await readFile(new URL('../src/screens/OnboardingScreen.tsx', import.meta.url), 'utf8')
  assert.ok(!src.includes('When do you wake up?'))
  assert.ok(!src.includes('window.open'))
})
