/** A reading that is shown while Claude writes it. Uses the real SDK and a real web server, with a pretend Claude. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Anthropic from '@anthropic-ai/sdk'
import express from 'express'
import { analyzeHandler } from '../analyzeRoute.js'
import { interpretDream } from '../interpret.js'
import { readSoFar, wordsOf } from '../liveReading.js'
import { ANSWER, PLAIN_ANSWER, fakeClaude } from './fakeClaude.js'

test('a half-written answer can be read wherever it stops, and never shows a word that isn’t in it', () => {
  const ANSWER = PLAIN_ANSWER
  // The second one spells every letter outside English as \u00e9, as JSON may
  const plain = JSON.stringify(ANSWER)
  const escaped = plain.replace(/[^\x20-\x7e]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
  for (const json of [plain, escaped]) {
    const seen = Object.fromEntries(Object.keys(ANSWER.interpretations).map(lens => [lens, new Set()]))
    for (let i = 1; i <= json.length; i++) {
      for (const [lens, text] of Object.entries(readSoFar(json.slice(0, i))?.interpretations ?? {})) {
        assert.ok(ANSWER.interpretations[lens].startsWith(text), `${i}: ${text}`)
        seen[lens].add(text.length)
      }
    }
    // Every letter could be shown the moment it was there
    for (const [lens, lengths] of Object.entries(seen)) assert.equal(lengths.size, ANSWER.interpretations[lens].length + 1, lens)
    assert.deepEqual(readSoFar(json), ANSWER)
  }
})

async function reading({ claude = {}, headers = { accept: 'text/event-stream' }, used = 0 } = {}) {
  const fake = await fakeClaude(claude)
  const client = new Anthropic({ apiKey: 'test', authToken: null, baseURL: fake.url, maxRetries: 0 })
  const counted = [], spent = []
  const app = express().use(express.json())
  app.post('/analyze', analyzeHandler({
    verifyToken: async () => ({ uid: 'u1' }), getTier: async () => null,
    getUsage: async () => (used ? [{ day: new Date().toISOString().slice(0, 10), count: used }] : []),
    addUsage: async uid => { counted.push(uid) },
    interpret: (dream, live) => interpretDream(dream, client, { ...live, onSpent: s => spent.push(s.ok) }),
  }))
  const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)) })
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/analyze`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer t', ...headers },
      body: JSON.stringify({ transcript: 'I was in a red boat.' }),
    })
    const type = res.headers.get('content-type')
    const raw = await res.text()
    const events = type.startsWith('text/event-stream') ? raw.split('\n\n').filter(Boolean).map(e => JSON.parse(e.replace(/^data: /, ''))) : null
    return { status: res.status, type, events, body: events ? null : JSON.parse(raw), counted, spent, asked: fake.asked }
  } finally {
    server.close()
    fake.close()
  }
}

const words = events => events.reduce((all, e) => (e.framework ? { ...all, [e.framework]: (all[e.framework] ?? '') + e.more } : e.again ? {} : all), {})

test('the words arrive in order, and the last event is the whole reading', async () => {
  const r = await reading()
  assert.equal(r.status, 200)
  assert.ok(r.events.length > 10)
  assert.deepEqual(words(r.events), Object.fromEntries(Object.entries(ANSWER.interpretations).map(([lens, parts]) => [lens, wordsOf(parts)])))
  const { reading: whole } = r.events.at(-1)
  assert.equal(whole.title, 'The Red Boat')
  assert.equal(whole.interpretations.length, 5)
  assert.equal(whole.remaining, 2)
  assert.deepEqual([r.counted, r.spent], [['u1'], [true]])
  assert.equal(r.asked[0].stream, true)
})

test('an app that doesn’t ask for it gets the plain reply, with the same reading', async () => {
  const [plain, live] = await Promise.all([reading({ headers: {} }), reading()])
  assert.match(plain.type, /json/)
  assert.deepEqual(plain.body, live.events.at(-1).reading)
  assert.notEqual(plain.asked[0].stream, true)
})

test('the note for somebody in a crisis comes before the first lens', async () => {
  const r = await reading({ claude: { answer: { ...ANSWER, support_note: 'Please talk to someone you trust.' } } })
  assert.deepEqual(r.events[0], { supportNote: 'Please talk to someone you trust.' })
  assert.equal(r.events.filter(e => e.supportNote).length, 1)
})

test('the limit is still an ordinary error, before anything is asked', async () => {
  const r = await reading({ used: 3 })
  assert.deepEqual([r.status, r.body.error, r.asked.length], [429, 'free_limit', 0])
})

test('when it breaks off or is refused, it starts over in one piece', async () => {
  for (const midway of ['break', 'refuse', 'early']) {
    const r = await reading({ claude: { midway } })
    assert.equal(r.asked.length, 2, midway)
    assert.notEqual(r.asked[1].stream, true)
    assert.equal(r.events.some(e => e.again), midway !== 'early', 'only says so when there were words to forget')
    assert.equal(r.events.at(-1).reading.interpretations.length, 5)
    assert.deepEqual(r.counted, ['u1'], 'counted once')
    assert.deepEqual(r.spent, midway === 'refuse' ? [false, true] : [true], 'a refused answer costs money too')
  }
})
