import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askedLately, askFirst, leftAlone, rankSchools, SCHOOLS, skillOf } from '../src/lib/schools.ts'
import { answerClaim, cleanProfile, forReading, rightSoFar, type DreamerProfile } from '../src/lib/dreamerProfile.ts'
import { ENOUGH_DREAMS, seriesOf } from '../src/lib/series.ts'
import { changeOf, HOLD_LIGHT, HOLD_SAYS, stepsOf } from '../src/lib/way.ts'
import { PL } from '../src/i18n/pl/index.ts'
import { SCHOOL_SKILLS } from '../src/data/schoolSkills.ts'
import type { Dream, DreamMood, Hold } from '../src/types/dream.ts'

let n = 0
const dream = (transcript: string, more: Partial<Dream> = {}): Dream => ({
  id: `d${++n}`, createdAt: `2026-12-${String(n).padStart(2, '0')}T07:00:00Z`, title: `Dream ${n}`, transcript,
  mood: 'strange' as DreamMood, lucid: false, clarity: 3, recurring: false, tags: [], sleepQuality: 3, ...more,
})
const fresh = () => { n = 0 }
const first = (d: Dream, more = {}) => rankSchools({ dream: d, ...more })[0].school
const place = (d: Dream, school: string, more = {}) => rankSchools({ dream: d, ...more }).findIndex(s => s.school === school)

test('twelve schools, each with what the app needs to show it', () => {
  assert.equal(SCHOOLS.length, 12)
  for (const id of SCHOOLS) for (const k of ['label', 'question', 'looksAt', 'needs', 'evidenceLine'] as const) assert.ok(skillOf(id)[k], `${id}.${k}`)
})

test('the dream decides which school comes first', () => {
  fresh()
  assert.equal(first(dream('A man with a knife came up the stairs.', { mood: 'scary', recurring: true })), 'nightmare')
  assert.ok(place(dream('All my teeth fell out in the bath.'), 'symbolic') < 3)
  assert.ok(place(dream('I was late for the exam and could not find a pen.'), 'adlerian') < 2)
  assert.ok(place(dream('A quiet walk with coffee.', { mood: 'peaceful' }), 'nightmare') > 8, 'nothing to repair in a calm dream')
})

test('a dream about somebody who died, or a frightening one, is never offered the talking parts early', () => {
  fresh()
  assert.ok(place(dream('My grandmother, who died last year, sat in the kitchen.'), 'gestalt') > 8)
  assert.ok(place(dream('A stranger stood in the mirror.', { mood: 'scary' }), 'gestalt') > 8)
  const lost = rankSchools({ dream: dream('My grandmother, who died last year, sat in the kitchen.') })
  assert.equal(lost[0].school, 'jungian')
  assert.equal(lost[0].why, 'Somebody you miss is in it')
  assert.ok(lost.findIndex(s => s.school === 'symbolic') > 3, 'no list of what dead people mean')
})

test('a school that is often wrong about somebody goes down, one that is right goes up, two answers change nothing', () => {
  fresh()
  const d = dream('I was in a house with a stranger.')
  const before = place(d, 'jungian')
  assert.ok(place(d, 'jungian', { profile: { fits: { jungian: { yes: 0, no: 5 } } } }) > before)
  assert.equal(place(d, 'existential', { profile: { fits: { existential: { yes: 6, no: 0 } } } }), 0)
  assert.equal(place(d, 'jungian', { profile: { fits: { jungian: { yes: 0, no: 2 } } } }), before)
  assert.ok(place(d, 'jungian', { profile: { fits: { jungian: { yes: 1, no: 0, anybody: 5 } } } }) > before, 'true of anybody is not right')
})

test('counting needs something to count', () => {
  fresh()
  const d = dream('My mother was on a train.')
  assert.ok(place(d, 'continuity') > place(d, 'continuity', { series: { total: 12, days: 40, back: [{ label: 'family', n: 5 }], moods: {}, last: [] } }))
})

test('a question first only when they said nothing yet, and always before a nightmare is changed', () => {
  assert.ok(askFirst('freudian', 0))
  assert.equal(askFirst('freudian', 1), null)
  assert.match(askFirst('nightmare', 4)!.ask, /really happen/)
  assert.ok(askFirst('nightmare', 4)!.quick.length)
})

test('a dream that replays something real is left alone: no school is offered any more', () => {
  const { ask, stop } = askFirst('nightmare', 0)!
  const asked = { role: 'dream' as const, text: ask, waitsFor: 'nightmare' as const }
  assert.equal(leftAlone([asked, { role: 'user', text: stop!.on }, { role: 'dream', text: stop!.say }]), true)
  assert.equal(leftAlone([asked, { role: 'user', text: 'No' }]), false)
  assert.equal(leftAlone([{ role: 'dream', text: 'Was it him?' }, { role: 'user', text: stop!.on }]), false, 'the same words to another question')
})

test('three answers: a yes is kept, a no and an “anybody” are never said again, and only a yes counts as right', () => {
  let p: DreamerProfile = answerClaim(undefined, 'jungian', 'You are putting off a call to your brother.', 'yes')
  p = answerClaim(p, 'jungian', 'You want to leave your job.', 'no')
  p = answerClaim(p, 'continuity', 'You sometimes doubt yourself.', 'anybody')
  assert.deepEqual([p.notes, p.wrong, p.vague], [['You are putting off a call to your brother.'], ['You want to leave your job.'], ['You sometimes doubt yourself.']])
  assert.deepEqual(rightSoFar(p), { yes: 1, of: 3 })
  const sent = forReading(p)!
  assert.deepEqual([sent.notes, sent.wrong, sent.vague], [p.notes, p.wrong, p.vague])
  assert.equal('fits' in sent, false, 'the score stays on the phone')
  assert.deepEqual(cleanProfile(JSON.parse(JSON.stringify(p))), p)
})

test('changing an answer takes the old one back', () => {
  const said = 'You want to leave your job.'
  let p = answerClaim(undefined, 'adlerian', said, 'yes')
  p = answerClaim(p, 'adlerian', said, 'anybody', 'yes')
  assert.deepEqual(p.fits!.adlerian, { yes: 0, no: 0, anybody: 1 })
  assert.deepEqual([p.notes, p.wrong, p.vague], [[], [], [said]])
  p = answerClaim(p, 'adlerian', said, 'no', 'anybody')
  assert.deepEqual([p.fits!.adlerian, p.vague, p.wrong], [{ yes: 0, no: 1, anybody: 0 }, [], [said]])
})

test('old answers without the third button still count', () => {
  const p = cleanProfile({ fits: { jungian: { yes: 3, no: 1 }, freudian: { yes: 0, no: 0 }, gestalt: { yes: 'x' } } })
  assert.deepEqual(p.fits, { jungian: { yes: 3, no: 1, anybody: 0 } })
  assert.deepEqual(rightSoFar(p), { yes: 3, of: 4 })
})

test('earlier dreams are counted, never quoted, and a dream with a crisis in it stays out', () => {
  fresh()
  const secret = 'the blue bicycle nobody knows about'
  const old = [dream(`I swam in dark water, ${secret}.`, { tags: ['lake'] }), dream('Water came in under the door.', { mood: 'scary' }), dream('Deep water, and I did not want to come up.', { supportNote: 'x' })]
  const now = dream('There was water everywhere.', { tags: ['Lake'] })
  const s = seriesOf(now, [now, ...old].reverse())!
  assert.equal(s.total, 2)
  assert.deepEqual(s.back.find(b => b.label === 'water'), { label: 'water', n: 3 })
  assert.equal(s.back.find(b => b.label === 'lake')?.n, 2)
  assert.equal(JSON.stringify(s).includes(secret), false)
  assert.equal(seriesOf(now, [now]), undefined, 'a first dream has nothing before it')
  assert.equal(seriesOf(old[0], [now, ...old]), undefined, 'later dreams are not earlier ones')
})

test('the way: steps light up one by one', () => {
  fresh()
  const done = (d: Dream[], p?: DreamerProfile, born = false) => stepsOf(d, p, born).filter(s => s.done).map(s => s.key)
  assert.deepEqual(done([]), [])
  assert.deepEqual(done([], { onMind: 'moving' }), ['met'])
  const one = dream('Water rose in the kitchen and I looked for my brother there.', { chat: [{ role: 'dream', text: 'Who is he to you?', at: '2026-12-01' }, { role: 'user', text: 'We hardly talk', at: '2026-12-01' }] })
  assert.deepEqual(done([one]), ['told', 'answered'])
  const judged = { fits: { jungian: { yes: 1, no: 1, anybody: 1 } } }
  assert.deepEqual(done([one], judged), ['told', 'answered', 'judged'])
  const many = Array.from({ length: ENOUGH_DREAMS }, () => dream('I was swimming in deep water again, far from the shore.'))
  assert.deepEqual(done(many), ['told', 'returns', 'known'])
})

test('the way: a change is only named with enough dreams on each side', () => {
  fresh()
  const held = (...h: Hold[]) => h.map(hold => dream('I walked through a long hall with many doors in it.', { hold })).reverse() // newest first
  assert.equal(changeOf(held('swept', 'swept', 'managing', 'managing')), null)
  assert.match(changeOf(held('swept', 'watching', 'running', 'managing', 'trying', 'managing'))!, /could do more/)
  assert.match(changeOf(held('managing', 'trying', 'managing', 'swept', 'watching', 'running'))!, /less room/)
  assert.match(changeOf(held('trying', 'stuck', 'trying', 'trying', 'stuck', 'trying'))!, /about as much/)
  for (const h of Object.keys(HOLD_LIGHT) as Hold[]) assert.ok(HOLD_SAYS[h] && HOLD_LIGHT[h] > 0 && HOLD_LIGHT[h] <= 1)
})

test('what is on somebody’s mind is asked again after three weeks, the rest after half a year', () => {
  const now = new Date('2026-12-29T08:00:00Z').getTime()
  const chat = (question: string, days: number) => ({ chat: [{ role: 'dream' as const, text: '?', question, at: new Date(now - days * 864e5).toISOString() }] })
  assert.deepEqual(askedLately([chat('on_mind', 5), chat('people', 60), chat('people', 90)], now), ['on_mind', 'people'])
  assert.deepEqual(askedLately([chat('on_mind', 25), chat('people', 200)], now), [])
  assert.deepEqual(askedLately([{}, { chat: [] }], now), [])
})

test('everything a SKILL.md puts on the screen is there in Polish', () => {
  const missing = SCHOOL_SKILLS.flatMap(s => [s.label, s.chip, s.ask, s.wait, s.when, s.question, s.looksAt, s.needs, s.evidenceLine, s.first?.ask, ...(s.first?.quick ?? []), s.first?.stop?.say])
    .filter((line): line is string => Boolean(line) && !(line! in PL))
  assert.deepEqual(missing, [], 'add these to src/i18n/pl/schools.ts')
})
