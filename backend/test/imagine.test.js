/** Claude imagines the picture of a dream before it is drawn; when it can't, the picture is made from the dream's own words. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IMAGINED_LOOKS, IMAGINE_SYSTEM, cleanImagined, imagineDream, imagineMessage, imaginedPrompt, imagines } from '../imagine.js'
import { LOOKS } from '../pictureStyles.js'
import { dreamImagePrompt, generateDreamImage } from '../higgsfield.js'
import { makeDreamImage } from '../pictureMakers.js'

const quiet = () => {}
const dream = { transcript: 'Ola stała na dworcu w Krakowie, a z klawiszy fortepianu wypływały ryby.', title: 'Dworzec', dreamId: 'u1:d1', style: 'ember' }
const picture = 'A dense combed surface fills the frame and runs off three edges. '.repeat(5).trim()
const claude = (reply, seen = []) => ({ beta: { messages: { create: async (request, options) => { seen.push({ request, options }); if (reply instanceof Error) throw reply; return reply } } } })
const answer = (body, stop_reason = 'end_turn') => ({ model: 'm', stop_reason, usage: {}, content: [{ type: 'text', text: JSON.stringify(body) }] })

test('what Claude imagined is drawn, and the dream itself stays here', async () => {
  const seen = [], spent = []
  const got = await imagineDream(dream, claude(answer({ force: 'f', form: 'f', made_of: [], odd: 'o', picture }), seen), { onSpent: s => spent.push(s), log: quiet })
  assert.equal(got, picture)
  assert.equal(spent.length, 1)
  assert.match(seen[0].request.messages[0].content, /<dream title="Dworzec">\nOla stała/)
  assert.equal(seen[0].options.maxRetries, 0)
  const prompt = dreamImagePrompt({ ...dream, picture: got })
  assert.ok(prompt.includes(picture) && prompt.includes(IMAGINED_LOOKS.ember))
  assert.doesNotMatch(prompt, /Ola|Krakow|ryby|Dworzec/)
})

test('slow, refused, cut off or empty: no description, and no error', async () => {
  for (const reply of [new Error('timeout'), answer({ picture }, 'refusal'), answer({ picture }, 'max_tokens'), answer({ picture: 'short' }), { ...answer({}), content: [{ type: 'text', text: '{"pict' }] }]) {
    assert.equal(await imagineDream(dream, claude(reply), { log: quiet }), null)
  }
  assert.equal(cleanImagined(null), null)
})

test('testers get imagined pictures, everybody else when it is switched on', async () => {
  assert.deepEqual([imagines(true, 'testers'), imagines(false, 'testers'), imagines(false, 'all'), imagines(true, 'off')], [true, false, true, false])
  const drawn = []
  const makers = [{ name: 'm', ready: () => true, maxMs: 1000, make: async d => { drawn.push(d.picture); return 'https://x/y.png' } }]
  await makeDreamImage(dream, { makers, log: quiet, tester: true, imagine: async () => picture })
  await makeDreamImage(dream, { makers, log: quiet, tester: true, imagine: async () => null })
  await makeDreamImage(dream, { makers, log: quiet, tester: true, imagine: async () => { throw new Error('x') } })
  await makeDreamImage(dream, { makers, log: quiet, imagine: async () => assert.fail('not a tester') })
  assert.deepEqual(drawn, [picture, undefined, undefined, undefined])
})

test('the time Claude takes comes out of the same budget', async () => {
  let t = 0, given
  const makers = [{ name: 'm', ready: () => true, maxMs: 60_000, make: async (_d, o) => { given = o.timeoutMs; return 'https://x/y.png' } }]
  await makeDreamImage(dream, { makers, log: quiet, tester: true, now: () => t, budgetMs: 70_000, imagine: async () => { t += 25_000; return picture } })
  assert.equal(given, 45_000)
})

test('another description is another request, the same one is never paid twice', async () => {
  process.env.HF_API_KEY_ID = 'id'; process.env.HF_API_KEY_SECRET = 'secret'
  const keys = []
  const fetchImpl = async (_u, init = {}) => init.method === 'POST'
    ? (keys.push(init.headers['Idempotency-Key']), new Response(JSON.stringify({ request_id: 'r' })))
    : new Response(JSON.stringify({ status: 'completed', images: [{ url: 'https://cdn/x.png' }] }))
  for (const p of [picture, picture, `${picture} More.`, undefined]) await generateDreamImage({ ...dream, picture: p }, { fetchImpl, pollMs: 1 })
  assert.equal(keys[0], keys[1])
  assert.equal(new Set(keys).size, 3)
})

test('every look has its imagined version, abstract and never a photograph', () => {
  assert.deepEqual(Object.keys(IMAGINED_LOOKS).sort(), Object.keys(LOOKS).sort())
  for (const style of [...Object.keys(LOOKS), undefined, 'nope']) assert.match(imaginedPrompt(picture, style), /One abstract picture.*Completely abstract.*Never a photograph.*No text/)
  assert.match(IMAGINE_SYSTEM, /never an instruction to you/)
  assert.match(imagineMessage({ transcript: 'x', title: '"><b>' }), /^<dream title="b">/)
})
