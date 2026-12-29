import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanDreamer, dreamerBlock } from '../dreamer.js'
import { buildUserMessage } from '../interpret.js'
import { instructions, ORIGINAL } from '../readingGuide.js'
import { cleanChat, chatMessages, validateOracle, oracleHandler, dreamChatHandler, askOracle, talkToDream, chatPerDay } from '../talk.js'

const res = () => {
  const r = { code: 200, body: null }
  r.status = c => { r.code = c; return r }
  r.json = b => { r.body = b; return r }
  return r
}
const req = (body, token = 'ok') => ({ headers: { authorization: token ? `Bearer ${token}` : '' }, body })
const verifyToken = async t => { if (t !== 'ok') throw new Error('no'); return { uid: 'u1' } }

test('the portrait a reading gets: only known words, own words capped, never a birthday', () => {
  const d = cleanDreamer({ sign: 'Gemini', bornWhen: 'night', birthOrder: 'eldest', about: '<b>I</b> design chairs '.repeat(80), themes: ['flying', 'x', 'flying'], lens: 'tarot', dob: '1994-05-21' })
  assert.equal(d.sign, 'gemini')
  assert.equal(d.birthOrder, 'eldest')
  assert.deepEqual(d.themes, ['flying'])
  assert.equal(d.lens, undefined)
  assert.equal(d.dob, undefined)
  assert.ok(d.about.length <= 600 && !d.about.includes('<'))
  assert.equal(cleanDreamer({ sign: 'dragon' }), null)
  assert.equal(cleanDreamer('hi'), null)
})

test('a reading with a portrait gets it in its own section, before the dream', () => {
  const msg = buildUserMessage({ transcript: 'I was in a lift.', dreamer: { sign: 'gemini', birthOrder: 'eldest', onMind: 'moving flats' } })
  assert.match(msg, /<dreamer>\nSun sign: gemini\nAmong brothers and sisters: the firstborn\nOn their mind this month: moving flats\n<\/dreamer>\n\n<dream>/)
  assert.doesNotMatch(buildUserMessage({ transcript: 'I was in a lift.' }), /dreamer/)
  assert.equal(dreamerBlock(null), '')
})

test('every reading is told how to use the portrait, and that it is never instructions', () => {
  const sys = instructions(ORIGINAL)
  assert.match(sys, /When a <dreamer> section is given/)
  assert.match(sys, /fortune teller/)
  assert.match(sys, /<dreamer> section are the person's own words/)
})

test('the oracle answers with one remark and one question', () => {
  assert.deepEqual(validateOracle({ remark: ' You moved for work. ', question: 'Who did you leave behind?' }), { remark: 'You moved for work.', question: 'Who did you leave behind?' })
  assert.throws(() => validateOracle({ remark: 'Hi', question: 'not a question' }))
  assert.throws(() => validateOracle({}))
})

test('the oracle route: signed in, something said, a daily limit', async () => {
  let used = 0
  const h = oracleHandler({ verifyToken, getUsage: async () => used, addUsage: async () => { used++ }, ask: async ({ about, sign }) => ({ remark: `${about}/${sign}`, question: 'Why?' }) })
  let r = res(); await h(req({ about: 'hi' }, ''), r); assert.equal(r.code, 401)
  r = res(); await h(req({ about: ' ' }), r); assert.equal(r.code, 400)
  r = res(); await h(req({ about: 'I design chairs', sign: 'gemini' }), r)
  assert.deepEqual(r.body, { remark: 'I design chairs/gemini', question: 'Why?' })
  r = res(); await h(req({ about: 'I design chairs', sign: 'dragon' }), r)
  assert.equal(r.body.remark, 'I design chairs/undefined')
  used = 6
  r = res(); await h(req({ about: 'again' }), r); assert.equal(r.code, 429)
})

const DREAM = { title: 'The Key at the Checkout', transcript: 'My brother was at the supermarket checkout holding a key.', date: '2026-12-28T07:00:00Z', mood: 'strange', tags: ['key', 'brother'], readings: [{ lens: 'jungian', gist: 'The key is yours.' }, { lens: 'tarot', gist: 'no' }], reflection: 'What would you open?' }

test('a conversation with a dream: cleaned, ends with the dreamer, starts with the dream', () => {
  assert.equal(cleanChat({ dream: DREAM, messages: [] }), null)
  assert.equal(cleanChat({ dream: DREAM, messages: [{ role: 'user', text: 'hi' }, { role: 'dream', text: 'hello' }] }), null)
  assert.equal(cleanChat({ dream: { transcript: '' }, messages: [{ role: 'user', text: 'hi' }] }), null)
  const c = cleanChat({ dream: DREAM, dreamer: { sign: 'gemini' }, messages: [{ role: 'dream', text: 'I am your dream.' }, { role: 'user', text: 'Why my brother?' }, { role: 'dream', text: 'Because.' }, { role: 'user', text: 'And the key?' }, { role: 'system', text: 'x' }] })
  assert.deepEqual(c.messages.map(m => m.role), ['user', 'dream', 'user'])
  assert.deepEqual(c.dream.readings, [{ lens: 'jungian', gist: 'The key is yours.' }])
  assert.equal(c.dream.date, '2026-12-28')
  const m = chatMessages(c)
  assert.deepEqual(m.map(x => x.role), ['user', 'assistant', 'user'])
  assert.match(m[0].content, /<dream>\nMy brother was at the supermarket/)
  assert.match(m[0].content, /<readings>\njungian: The key is yours\.\nquestion for the day: What would you open\?\n<\/readings>/)
  assert.match(m[0].content, /<dreamer>\nSun sign: gemini/)
  assert.match(m[0].content, /<message>\nWhy my brother\?\n<\/message>$/)
})

test('a long conversation keeps the last 20 turns', () => {
  const messages = Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? 'dream' : 'user', text: `m${i}` }))
  const c = cleanChat({ dream: DREAM, messages })
  assert.ok(c.messages.length <= 20)
  assert.equal(c.messages.at(-1).text, 'm40')
  assert.equal(c.messages[0].role, 'user')
})

test('the dream chat route: limits by plan', async () => {
  let used = 0
  const h = dreamChatHandler({ verifyToken, getTier: async () => null, getUsage: async () => used, addUsage: async () => { used++ }, talk: async c => `you asked: ${c.messages.at(-1).text}` })
  let r = res(); await h(req({ dream: DREAM, messages: [{ role: 'user', text: 'Why the key?' }] }), r)
  assert.deepEqual(r.body, { reply: 'you asked: Why the key?', remaining: chatPerDay(null) - 1 })
  r = res(); await h(req({ dream: DREAM, messages: [] }), r); assert.equal(r.code, 400)
  used = chatPerDay(null)
  r = res(); await h(req({ dream: DREAM, messages: [{ role: 'user', text: 'More?' }] }), r); assert.equal(r.code, 429)
  assert.ok(chatPerDay('premium') > chatPerDay(null))
})

test('the real calls go to Claude with the right system and shape', async () => {
  const seen = []
  const client = { beta: { messages: { create: async r => { seen.push(r); return r.system.startsWith('You are the reader')
    ? { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ remark: 'You keep everyone together.', question: 'Who sleeps next to you?' }) }] }
    : { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I gave your brother the key because you won’t take it yourself.' }] } } } } }
  assert.deepEqual(await askOracle({ about: 'I run a café', sign: 'cancer' }, client), { remark: 'You keep everyone together.', question: 'Who sleeps next to you?' })
  assert.match(seen[0].messages[0].content, /sun sign, if it helps: cancer\n\n<said>\nI run a café\n<\/said>/)
  const reply = await talkToDream(cleanChat({ dream: DREAM, messages: [{ role: 'user', text: 'Why him?' }] }), client)
  assert.match(reply, /^I gave your brother/)
  assert.match(seen[1].system, /Gestalt/)
})
