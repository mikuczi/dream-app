/** Writing down recordings: the route's checks, and what is actually sent to OpenAI. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { transcribeHandler, audioBody, MAX_BYTES, MAX_PIECE_BYTES } from '../transcribeRoute.js'
import { transcribeAudio, MODEL } from '../transcribe.js'

const AUDIO = Buffer.alloc(5000, 7)
const usage = new Map()
let server, url, heard = [], fail = false

before(async () => {
  const app = express()
  app.use(express.json()) // the server parses JSON first; audio must still arrive untouched
  app.post('/transcribe', audioBody, transcribeHandler({
    verifyToken: async t => { if (!t.startsWith('ok-')) throw new Error('bad'); return { uid: t.slice(3) } },
    getUsage: async (uid, day) => usage.get(uid + day) ?? 0,
    addUsage: async (uid, day) => { usage.set(uid + day, (usage.get(uid + day) ?? 0) + 1) },
    transcribe: async (buffer, mimeType, languages) => {
      if (fail) throw Object.assign(new Error('SECRET dream'), { code: 'ETIMEDOUT' })
      heard.push({ buffer, mimeType, languages }); return 'I was flying.'
    },
  }))
  await new Promise(r => { server = app.listen(0, r) })
  url = `http://127.0.0.1:${server.address().port}/transcribe`
})
after(() => server.close())

const send = (body, { token = 'ok-a', type = 'audio/mp4', query = '' } = {}) =>
  fetch(url + query, { method: 'POST', headers: { 'Content-Type': type, ...(token && { Authorization: `Bearer ${token}` }) }, body })

test('writes down a recording, byte for byte', async () => {
  const res = await send(AUDIO, { query: '?languages=en,PL,../x,de' })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { text: 'I was flying.' })
  assert.ok(heard[0].buffer.equals(AUDIO))
  assert.equal(heard[0].mimeType, 'audio/mp4')
  assert.deepEqual(heard[0].languages, ['en', 'pl', 'de'])
})

test('drops codec details from the type a browser sends', async () => {
  heard = []
  assert.equal((await send(AUDIO, { type: 'audio/webm;codecs=opus' })).status, 200)
  assert.equal(heard[0].mimeType, 'audio/webm')
})

test('refuses strangers, empty recordings and JSON', async () => {
  assert.equal((await send(AUDIO, { token: '' })).status, 401)
  assert.equal((await send(AUDIO, { token: 'nope' })).status, 401)
  assert.equal((await send(Buffer.alloc(10))).status, 400)
  assert.equal((await send('{"a":1}', { type: 'application/json' })).status, 400)
})

test('refuses recordings that are too big', async () => {
  assert.equal((await send(Buffer.alloc(MAX_BYTES + 1))).status, 413)
})

test('has a daily limit', async () => {
  usage.set('busy' + new Date().toISOString().slice(0, 10), 5)
  assert.equal((await send(AUDIO, { token: 'ok-busy' })).status, 429)
})

test('phrases sent while talking have their own limit', async () => {
  const today = new Date().toISOString().slice(0, 10)
  usage.set('live' + today, 5) // no full recordings left today
  assert.equal((await send(AUDIO, { token: 'ok-live', query: '?piece=1' })).status, 200)
  assert.equal(usage.get('live' + today), 5)
  assert.equal(usage.get('live' + today + '_pieces'), 1)
  usage.set('live' + today + '_pieces', 150)
  assert.equal((await send(AUDIO, { token: 'ok-live', query: '?piece=1' })).status, 429)
  assert.equal((await send(Buffer.alloc(MAX_PIECE_BYTES + 1), { token: 'ok-long', query: '?piece=1' })).status, 413)
})

test('a failure is reported without repeating what was said', async t => {
  fail = true
  const logged = t.mock.method(console, 'error', () => {})
  const res = await send(AUDIO, { token: 'ok-b' })
  assert.equal(res.status, 502)
  assert.ok(!JSON.stringify(await res.json()).includes('SECRET'))
  assert.ok(!JSON.stringify(logged.mock.calls.map(c => c.arguments)).includes('SECRET'))
  fail = false
})

test('asks OpenAI for the current model, with the languages as a hint', async () => {
  let sent
  const text = await transcribeAudio(AUDIO, 'audio/mp4', ['en', 'pl'], async (to, form, options) => {
    sent = { to, body: form.getBuffer().toString('latin1'), options }
    return { data: { text: ' Latałem. ' } }
  })
  assert.equal(text, 'Latałem.')
  assert.equal(MODEL, 'gpt-transcribe')
  assert.equal(sent.to, 'https://api.openai.com/v1/audio/transcriptions')
  assert.match(sent.body, /name="model"\r\n\r\ngpt-transcribe/)
  assert.match(sent.body, /filename="voice.m4a"/)
  assert.equal(sent.body.match(/name="languages\[\]"/g).length, 2)
  assert.doesNotMatch(sent.body, /name="language"/)
})
