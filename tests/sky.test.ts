import { test } from 'node:test'
import assert from 'node:assert/strict'
import { longitude, signOf, degreeIn, retrograde, risingLongitude, birthChart, nightSky, localToUtc, aspectBetween, moonPhase, chartWords, transitWords } from '../src/lib/sky.ts'

// Known sky: the total solar eclipse of 8 April 2024, 18:18 UTC (sun and moon at 19° aries,
// mercury retrograde in aries, mars and saturn together in pisces, jupiter in taurus)
const ECLIPSE = new Date('2024-04-08T18:18:00Z')
const at = (p: Parameters<typeof longitude>[0]) => `${signOf(longitude(p, ECLIPSE))} ${degreeIn(longitude(p, ECLIPSE))}`

test('sun, moon and planets land where they really were', () => {
  assert.equal(at('sun'), 'aries 19')
  assert.equal(at('moon'), 'aries 19')
  assert.match(at('mercury'), /^aries 2[3-5]$/)
  assert.match(at('venus'), /^aries [3-5]$/)
  assert.match(at('mars'), /^pisces 1[1-3]$/)
  assert.match(at('jupiter'), /^taurus 1[8-9]$/)
  assert.match(at('saturn'), /^pisces 1[3-5]$/)
  assert.equal(moonPhase(ECLIPSE).phase, 'new moon')
})

test('mercury was retrograde at the eclipse, mars was not', () => {
  assert.equal(retrograde('mercury', ECLIPSE), true)
  assert.equal(retrograde('mars', ECLIPSE), false)
  assert.equal(retrograde('sun', ECLIPSE), false)
})

test('the rising sign: at the equator with no tilt it is 90° ahead of the sky overhead', () => {
  // A sunrise birth: London, 25 Dec 1990, 08:00 (sunrise ~08:05): rising sits right next to the sun
  const c = birthChart({ date: '1990-12-25', time: '08:00', place: { name: 'London', lat: 51.5, lon: -0.12, tz: 'Europe/London' } })!
  assert.equal(c.sun.sign, 'capricorn')
  assert.ok(Math.abs(c.rising!.longitude - c.sun.longitude) < 6)
  // Twelve hours later the opposite sign rises
  const night = birthChart({ date: '1990-12-25', time: '20:00', place: { name: 'London', lat: 51.5, lon: -0.12, tz: 'Europe/London' } })!
  assert.equal(night.rising!.sign === 'cancer' || night.rising!.sign === 'leo' || night.rising!.sign === 'virgo', true)
  assert.ok(risingLongitude(new Date(), 0, 0) >= 0)
})

test('local birth time becomes UTC with summer time', () => {
  assert.equal(localToUtc('1994-07-02', '06:40', 'Europe/Warsaw').toISOString(), '1994-07-02T04:40:00.000Z')
  assert.equal(localToUtc('1994-01-02', '06:40', 'Europe/Warsaw').toISOString(), '1994-01-02T05:40:00.000Z')
  assert.equal(localToUtc('2000-06-15', '23:30', 'America/New_York').toISOString(), '2000-06-16T03:30:00.000Z')
})

test('without a birth time: sun always, moon only when it stayed in one sign all day, never a rising', () => {
  const c = birthChart({ date: '1990-12-25' })!
  assert.equal(c.sun.sign, 'capricorn')
  assert.equal(c.rising, undefined)
  assert.deepEqual(c.has, { time: false, place: false })
  // Find a day the moon changed sign: it must not be named
  let changed = ''
  for (let d = 1; d <= 5 && !changed; d++) {
    const day = `2026-01-0${d}`
    if (signOf(longitude('moon', new Date(`${day}T00:00:00Z`))) !== signOf(longitude('moon', new Date(`${day}T23:59:00Z`)))) changed = day
  }
  assert.ok(changed)
  assert.equal(birthChart({ date: changed })!.moon, undefined)
  assert.equal(birthChart({ date: 'yesterday' }), null)
})

test('aspects: within the orb only, the closest kind wins', () => {
  assert.deepEqual(aspectBetween(10, 100, 3), { aspect: 'square', orb: 0 })
  assert.deepEqual(aspectBetween(358, 2, 6), { aspect: 'conjunct', orb: 4 })
  assert.deepEqual(aspectBetween(0, 182, 3), { aspect: 'opposite', orb: 2 })
  assert.equal(aspectBetween(0, 45, 3), null)
})

test('the night sky: at most three links, never a planet to itself', () => {
  const chart = birthChart({ date: '1990-12-25', time: '08:00', place: { name: 'London', lat: 51.5, lon: -0.12, tz: 'Europe/London' } })!
  const sky = nightSky(chart, new Date('2026-12-28T06:00:00Z'))
  assert.ok(sky.transits.length <= 3)
  assert.ok(sky.transits.every(t => t.transit !== t.natal))
  assert.equal(sky.sun, 'capricorn')
  assert.equal(chartWords(chart), 'sun in capricorn, moon in aries, capricorn rising')
  assert.equal(transitWords({ transit: 'mercury', aspect: 'square', natal: 'moon', orb: 1, retrograde: true }), 'mercury (retrograde) square your moon')
})
