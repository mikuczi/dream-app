/** A picture per dream: who may ask, what is counted, and how Higgsfield is called. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { imageHandler } from '../imageRoute.js'
import { generateDreamImage, dreamImagePrompt, ImageError } from '../higgsfield.js'
import { FALLBACK, LOOKS, lookFor } from '../pictureStyles.js'

function reply() {
  const r = { status: 200, body: null }
  r.res = { status(s) { r.status = s; return this }, json(b) { r.body = b; return this } }
  return r
}

const deps = (over = {}) => {
  const days = {}
  return {
    configured: () => true,
    verifyToken: async () => ({ uid: 'u1' }),
    getUsage: async (uid, day) => days[day] ?? 0,
    addUsage: async (uid, day) => { days[day] = (days[day] ?? 0) + 1 },
    generate: async () => 'https://cdn.higgsfield.ai/x.jpg',
    keep: async (_url, uid, id) => `https://storage/${uid}/${id}.jpg`,
    ...over,
  }
}
const req = (body, auth = 'Bearer t') => ({ headers: { authorization: auth }, body })
const dream = { dreamId: '1735000000000', transcript: 'A lamp stayed on in an empty house by the sea.', title: 'The lamp' }

test('not connected until the Higgsfield keys are set', async () => {
  const r = reply()
  await imageHandler(deps({ configured: () => false }))(req(dream), r.res)
  assert.equal(r.status, 503)
  assert.equal(r.body.error, 'image_not_connected')
})

test('needs an account and a dream', async () => {
  let r = reply()
  await imageHandler(deps())(req(dream, ''), r.res)
  assert.equal(r.status, 401)
  r = reply()
  await imageHandler(deps({ verifyToken: async () => { throw new Error('bad') } }))(req(dream), r.res)
  assert.equal(r.status, 401)
  r = reply()
  await imageHandler(deps())(req({ ...dream, transcript: ' ' }), r.res)
  assert.equal(r.body.error, 'empty_dream')
  r = reply()
  await imageHandler(deps())(req({ ...dream, dreamId: '../x' }), r.res)
  assert.equal(r.body.error, 'no_dream')
})

test('returns the kept picture, and falls back to the Higgsfield link if keeping fails', async () => {
  let r = reply()
  await imageHandler(deps())(req(dream), r.res)
  assert.equal(r.status, 200)
  assert.equal(r.body.imageUrl, 'https://storage/u1/1735000000000.jpg')
  r = reply()
  await imageHandler(deps({ keep: async () => { throw new Error('no bucket') } }))(req(dream), r.res)
  assert.equal(r.body.imageUrl, 'https://cdn.higgsfield.ai/x.jpg')
})

test('five pictures a day per account; failures are not counted', async () => {
  const d = deps()
  for (let i = 0; i < 5; i++) await imageHandler(d)(req(dream), reply().res)
  const r = reply()
  await imageHandler(d)(req(dream), r.res)
  assert.equal(r.status, 429)

  let made = 0
  const failing = deps({ generate: async () => { made++; throw new ImageError('upstream', 'down') } })
  for (let i = 0; i < 6; i++) {
    const f = reply()
    await imageHandler(failing)(req(dream), f.res)
    assert.equal(f.status, 502)
    assert.equal(f.body.error, 'image_upstream')
  }
  assert.equal(made, 6)
})

test('Higgsfield: submits with the key, polls the status URL, returns the picture', async () => {
  process.env.HF_API_KEY_ID = 'id'; process.env.HF_API_KEY_SECRET = 'secret'
  const calls = []
  let polls = 0
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init })
    if (init.method === 'POST') return new Response(JSON.stringify({ status: 'queued', request_id: 'r1', status_url: 'https://api.higgsfield.ai/requests/r1/status' }), { status: 200 })
    polls++
    return new Response(JSON.stringify(polls < 2 ? { status: 'in_progress' } : { status: 'completed', images: [{ url: 'https://cdn/x.jpg' }] }))
  }
  const url = await generateDreamImage({ transcript: 'A lamp by the sea', dreamId: 'u1:1' }, { fetchImpl, pollMs: 1 })
  assert.equal(url, 'https://cdn/x.jpg')
  assert.equal(calls[0].url, 'https://api.higgsfield.ai/meta/muse-image-2.0/text-to-image')
  assert.equal(calls[0].init.headers.Authorization, 'Key id:secret')
  assert.ok(calls[0].init.headers['Idempotency-Key'])
  const body = JSON.parse(calls[0].init.body)
  assert.match(body.prompt, /A lamp by the sea/)
  assert.deepEqual(Object.keys(body).sort(), ['aspect_ratio', 'prompt', 'resolution'])
  assert.equal(calls[1].url, 'https://api.higgsfield.ai/requests/r1/status')
})

test('Higgsfield: a retry in the same look is the same request, another look is a new one', async () => {
  process.env.HF_API_KEY_ID = 'id'; process.env.HF_API_KEY_SECRET = 'secret'
  const keyFor = async style => {
    let key
    await generateDreamImage({ transcript: 'A lamp by the sea', dreamId: 'u1:1', style }, { pollMs: 1, fetchImpl: async (_url, init = {}) => {
      if (init.method === 'POST') key = init.headers['Idempotency-Key']
      return new Response(JSON.stringify(init.method === 'POST' ? { request_id: 'r1' } : { status: 'completed', images: [{ url: 'https://cdn/x.jpg' }] }))
    } })
    return key
  }
  assert.equal(await keyFor('ember'), await keyFor('ember'))
  assert.notEqual(await keyFor('ember'), await keyFor('blue-hour'))
  // The key follows the words of the look, so a rewritten look never brings back a picture in the old one
  const old = createHash('sha256').update('dream-image:u1:1:blue-hour').digest('hex').slice(0, 40)
  assert.notEqual(await keyFor('blue-hour'), old)
})

test('Higgsfield: a refused or failed picture is an error with a code', async () => {
  process.env.HF_API_KEY_ID = 'id'; process.env.HF_API_KEY_SECRET = 'secret'
  const answer = status => async (_url, init = {}) => init.method === 'POST'
    ? new Response(JSON.stringify({ request_id: 'r1' }))
    : new Response(JSON.stringify({ status }))
  await assert.rejects(generateDreamImage({ transcript: 'x x x' }, { fetchImpl: answer('nsfw'), pollMs: 1 }), e => e.code === 'refusal')
  await assert.rejects(generateDreamImage({ transcript: 'x x x' }, { fetchImpl: answer('failed'), pollMs: 1 }), e => e.code === 'upstream')
  const badKey = async () => new Response(JSON.stringify({ detail: 'Invalid credentials' }), { status: 401 })
  await assert.rejects(generateDreamImage({ transcript: 'x x x' }, { fetchImpl: badKey }), e => e.code === 'config')
})

test('the prompt keeps the dream and asks for no lettering', () => {
  const p = dreamImagePrompt({ transcript: 'I was flying  over Kraków', title: 'Flight' })
  assert.match(p, /I was flying over Kraków/)
  assert.match(p, /No text/)
})

test('a chosen style is used; without one, or with an unknown one, the picture is made in Grain', () => {
  const looks = { ink: 'Black ink on paper.', [FALLBACK]: 'Fine grain.' }
  assert.equal(lookFor('ink', looks), 'Black ink on paper.')
  for (const id of ['nope', 'toString', undefined, 7]) assert.equal(lookFor(id, looks), 'Fine grain.')
  assert.ok(dreamImagePrompt({ transcript: 'A lamp by the sea' }).includes(LOOKS.grain))
})

test('pictures are abstract, never a photograph', () => {
  const ask = style => dreamImagePrompt({ transcript: 'A lamp by the sea', style })
  for (const style of [...Object.keys(LOOKS), undefined, 'nope']) {
    assert.match(ask(style), /One abstract picture.*Do not illustrate the scene.*Never a photograph/)
    assert.doesNotMatch(ask(style), /camera|lens|still frame|35mm|colour film/)
  }
})

test('every style in the app also exists on the server', async () => {
  const { readFile } = await import('node:fs/promises')
  const app = await readFile(new URL('../../src/data/pictureStyles.ts', import.meta.url), 'utf8')
  const list = app.slice(app.indexOf('PICTURE_STYLES:'))
  assert.deepEqual([...list.matchAll(/\bid: '([^']+)'/g)].map(m => m[1]).sort(), Object.keys(LOOKS).sort())
})
