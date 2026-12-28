/** When Higgsfield fails, another model draws the dream; when every one fails, the app gets a clean error (and shows the door). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeDreamImage } from '../pictureMakers.js'
import { ImageError, generateDreamImage } from '../higgsfield.js'
import { generateWithOpenAI } from '../openaiImage.js'
import { imageHandler } from '../imageRoute.js'

const dream = { transcript: 'A white horse walked on the lake.', dreamId: 'u1:d1', style: 'grain' }
const quiet = () => {}
const maker = (name, outcome, seen = []) => ({
  name, ready: () => true, maxMs: 60_000,
  make: async (d, o) => { seen.push({ name, d, o }); if (outcome instanceof Error) throw outcome; return outcome },
})

test('Higgsfield answers: nobody else is asked', async () => {
  const seen = []
  const r = await makeDreamImage(dream, { log: quiet, makers: [maker('higgsfield', 'https://hf/x.png', seen), maker('openai', 'data:image/png;base64,AA', seen)] })
  assert.deepEqual(r, { url: 'https://hf/x.png', provider: 'higgsfield', tried: ['higgsfield'] })
  assert.equal(seen.length, 1)
})

test('Higgsfield fails or times out: OpenAI draws the same dream in the same look', async () => {
  for (const err of [new ImageError('upstream', 'down'), new ImageError('timeout', 'slow'), new Error('socket hang up')]) {
    const seen = []
    const r = await makeDreamImage(dream, { log: quiet, makers: [maker('higgsfield', err, seen), maker('openai', 'data:image/png;base64,AA', seen)] })
    assert.equal(r.provider, 'openai')
    assert.deepEqual(r.tried, ['higgsfield', 'openai'])
    assert.deepEqual(seen[1].d, dream)
  }
})

test('a maker without keys is skipped; a tester can skip one on purpose', async () => {
  const off = { ...maker('openai', 'data:x'), ready: () => false }
  let r = await makeDreamImage(dream, { log: quiet, makers: [maker('higgsfield', new ImageError('upstream', 'x')), off, maker('higgsfield-backup', 'https://hf/b.png')] })
  assert.equal(r.provider, 'higgsfield-backup')
  r = await makeDreamImage(dream, { log: quiet, skip: 'higgsfield', makers: [maker('higgsfield', 'https://hf/x.png'), maker('higgsfield-backup', 'https://hf/b.png')] })
  assert.equal(r.provider, 'higgsfield-backup')
})

test('all makers share one time budget, so the request ends inside the function time', async () => {
  let t = 0
  const seen = []
  const slow = (name, ms) => ({ name, ready: () => true, maxMs: 60_000, make: async (_d, o) => { seen.push(o.timeoutMs); t += ms; throw new ImageError('timeout', 'slow') } })
  await assert.rejects(makeDreamImage(dream, { log: quiet, now: () => t, budgetMs: 115_000, makers: [slow('a', 60_000), slow('b', 52_000), slow('c', 1)] }), e => e.code === 'timeout')
  assert.deepEqual(seen, [60_000, 55_000]) // the third had under 5 s left and was not started
})

test('every maker fails: one clean error with a code; a refusal stays a refusal', async () => {
  await assert.rejects(makeDreamImage(dream, { log: quiet, makers: [maker('higgsfield', new ImageError('timeout', 'x')), maker('openai', new ImageError('upstream', 'y'))] }),
    e => e instanceof ImageError && e.code === 'upstream' && /higgsfield timeout, openai upstream/.test(e.message))
  await assert.rejects(makeDreamImage(dream, { log: quiet, makers: [maker('higgsfield', new ImageError('refusal', 'x')), maker('openai', new ImageError('refusal', 'y'))] }), e => e.code === 'refusal')
  await assert.rejects(makeDreamImage(dream, { log: quiet, makers: [{ ...maker('higgsfield', 'x'), ready: () => false }] }), e => e.code === 'config')
})

test('the route: both fail gives the app an image_ error (the door), nothing is counted', async () => {
  let counted = 0
  const r = { status: 200, body: null }
  r.res = { status(s) { r.status = s; return this }, json(b) { r.body = b; return this } }
  await imageHandler({
    configured: () => true, verifyToken: async () => ({ uid: 'u1' }),
    getUsage: async () => 0, addUsage: async () => { counted++ },
    generate: d => makeDreamImage(d, { log: quiet, makers: [maker('higgsfield', new ImageError('timeout', 'x')), maker('openai', new ImageError('upstream', 'y'))] }),
    keep: async () => 'https://blob/x.png',
  })({ headers: { authorization: 'Bearer t' }, body: { dreamId: 'd1', transcript: dream.transcript } }, r.res)
  assert.equal(r.status, 502)
  assert.equal(r.body.error, 'image_upstream')
  assert.equal(counted, 0)
})

test('the route: the fallback picture is kept in Blob and the reply says who made it', async () => {
  const kept = []
  const r = { status: 200, body: null }
  r.res = { status(s) { r.status = s; return this }, json(b) { r.body = b; return this } }
  const deps = {
    configured: () => true, verifyToken: async () => ({ uid: 'u1' }),
    getUsage: async () => 0, addUsage: async () => {},
    generate: async () => ({ url: 'data:image/png;base64,AA', provider: 'openai' }),
    keep: async url => { kept.push(url); return 'https://blob/u1/d1.png' },
  }
  await imageHandler(deps)({ headers: { authorization: 'Bearer t' }, body: { dreamId: 'd1', transcript: dream.transcript } }, r.res)
  assert.deepEqual(r.body, { imageUrl: 'https://blob/u1/d1.png', provider: 'openai' })
  assert.deepEqual(kept, ['data:image/png;base64,AA'])
  // A data picture that can't be kept is no picture: never send megabytes of data to the app as a link
  await imageHandler({ ...deps, keep: async () => { throw new Error('no blob') } })({ headers: { authorization: 'Bearer t' }, body: { dreamId: 'd1', transcript: dream.transcript } }, r.res)
  assert.equal(r.status, 502)
  assert.equal(r.body.error, 'image_bad_output')
})

test('the route: only testers can skip a maker', async () => {
  const asked = []
  const run = async tier => {
    const r = { status: 200, body: null }
    r.res = { status(s) { r.status = s; return this }, json(b) { r.body = b; return this } }
    await imageHandler({
      configured: () => true, verifyToken: async () => ({ uid: 'u1' }), getTier: async () => tier,
      getUsage: async () => 0, addUsage: async () => {},
      generate: async (_d, opts) => { asked.push(opts?.skip); return 'https://hf/x.png' },
      keep: async u => u,
    })({ headers: { authorization: 'Bearer t' }, body: { dreamId: 'd1', transcript: dream.transcript, skip: 'higgsfield' } }, r.res)
  }
  await run(null)
  await run('tester')
  assert.deepEqual(asked, [undefined, 'higgsfield'])
})

test('OpenAI: same prompt, tall size, returns the picture as data', async () => {
  process.env.OPENAI_API_KEY = 'sk-test'
  let sent
  const url = await generateWithOpenAI(dream, { fetchImpl: async (u, init) => { sent = { u, init }; return new Response(JSON.stringify({ data: [{ b64_json: 'iVBOR' }] })) } })
  assert.equal(url, 'data:image/png;base64,iVBOR')
  assert.equal(sent.u, 'https://api.openai.com/v1/images/generations')
  const body = JSON.parse(sent.init.body)
  assert.match(body.prompt, /white horse walked on the lake.*No text/)
  assert.equal(body.size, '1024x1536')
  await assert.rejects(generateWithOpenAI(dream, { fetchImpl: async () => new Response('{}', { status: 401 }) }), e => e.code === 'config')
  await assert.rejects(generateWithOpenAI(dream, { fetchImpl: async () => new Response(JSON.stringify({ error: { code: 'moderation_blocked' } }), { status: 400 }) }), e => e.code === 'refusal')
  delete process.env.OPENAI_API_KEY
  await assert.rejects(generateWithOpenAI(dream), e => e.code === 'config')
})

test('Higgsfield backup model: its own address and its own request key', async () => {
  process.env.HF_API_KEY_ID = 'id'; process.env.HF_API_KEY_SECRET = 'secret'
  const posts = []
  const fetchImpl = async (u, init = {}) => {
    if (init.method === 'POST') { posts.push({ u, key: init.headers['Idempotency-Key'], body: JSON.parse(init.body) }); return new Response(JSON.stringify({ request_id: 'r' })) }
    return new Response(JSON.stringify({ status: 'completed', images: [{ url: 'https://cdn/x.png' }] }))
  }
  await generateDreamImage(dream, { fetchImpl, pollMs: 1 })
  await generateDreamImage(dream, { fetchImpl, pollMs: 1, model: 'recraft/v4.1/text-to-image' })
  assert.equal(posts[1].u, 'https://api.higgsfield.ai/recraft/v4.1/text-to-image')
  assert.notEqual(posts[0].key, posts[1].key)
  assert.equal(posts[1].body.aspect_ratio, '4:5')
})
