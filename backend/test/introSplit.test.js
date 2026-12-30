/** "Tell me about yourself" split by the AI: the dream to the journal, the rest stays about them, nothing made up. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateIntro, toldIn, splitIntro, introSplitHandler, INTRO_SYSTEM, INTRO_PER_DAY } from '../introSplit.js'

/** Claude as a stand-in: answers with the JSON given, and keeps what it was asked */
const fakeClient = answer => {
  const asked = []
  return {
    asked,
    beta: { messages: { create: async req => { asked.push(req); return { stop_reason: 'end_turn', model: req.model, usage: {}, content: [{ type: 'text', text: JSON.stringify(answer) }] } } } },
  }
}

const EN = 'I was born on the 3rd of October 1994 and I am the oldest of my siblings. Last night I dreamt that I was swimming in a dark lake and my grandmother was calling me from the shore. I work as a designer.'
const PL = 'Urodziłam się 12 marca 1990 w Krakowie i jestem najstarsza z rodzeństwa. Dziś w nocy śniło mi się, że latałam nad Warszawą i nie mogłam wylądować. Pracuję jako nauczycielka.'

test('English: dream and facts, only the dream comes back as a dream', async () => {
  const client = fakeClient({
    dreams: [{ text: 'Last night I dreamt that I was swimming in a dark lake and my grandmother was calling me from the shore.' }],
    notes: 'I was born on the 3rd of October 1994 and I am the oldest of my siblings. I work as a designer.',
  })
  const out = await splitIntro({ about: EN }, client)
  assert.equal(out.dreams.length, 1)
  assert.ok(!/born|oldest|designer/.test(out.dreams[0].text))
  assert.match(client.asked[0].messages[0].content, /<said>\nI was born/)
  assert.equal(client.asked[0].output_config.format.type, 'json_schema')
})

test('Polish: dream and facts', async () => {
  const out = await splitIntro({ about: PL }, fakeClient({
    dreams: [{ text: 'Dziś w nocy śniło mi się, że latałam nad Warszawą i nie mogłam wylądować.' }],
    notes: 'Urodziłam się 12 marca 1990 w Krakowie i jestem najstarsza z rodzeństwa. Pracuję jako nauczycielka.',
  }))
  assert.deepEqual(out.dreams, [{ text: 'Dziś w nocy śniło mi się, że latałam nad Warszawą i nie mogłam wylądować.' }])
})

test('only facts: no dream', async () => {
  for (const about of ['I am the eldest of three and I was born at night.', 'Jestem jedynakiem, urodziłem się w nocy.']) {
    const out = await splitIntro({ about }, fakeClient({ dreams: [], notes: about }))
    assert.deepEqual(out.dreams, [])
  }
})

test('only a dream, English and Polish', async () => {
  for (const about of ['I dreamed that a white horse walked into my kitchen and asked me for the time.', 'Miałem sen, w którym mój pies prowadził autobus przez las.']) {
    const out = await splitIntro({ about }, fakeClient({ dreams: [{ text: about }], notes: '' }))
    assert.deepEqual(out.dreams, [{ text: about }])
  }
})

test('a dream that was never said is dropped, so nothing made up reaches the journal', () => {
  const out = validateIntro({ dreams: [{ text: 'I was flying over a city of glass towers with my father beside me.' }], notes: '' }, 'I am the oldest of my siblings and I was born in May.')
  assert.deepEqual(out.dreams, [])
  assert.equal(toldIn(EN, 'I was swimming in a dark lake and my grandmother was calling'), true)
  // Too short to be a dream
  assert.equal(toldIn('I dreamt of water.', 'of water'), false)
  // Duplicates and more than three are trimmed
  const d = 'Last night I dreamt that I was swimming in a dark lake'
  assert.equal(validateIntro({ dreams: [{ text: d }, { text: d }], notes: '' }, EN).dreams.length, 1)
})

test('the instructions say what is not a dream', () => {
  assert.match(INTRO_SYSTEM, /never add, guess/)
  assert.match(INTRO_SYSTEM, /my dream is to visit Japan/)
})

test('the route: signed in, a daily limit, the split', async () => {
  let used = 0
  const handler = introSplitHandler({
    verifyToken: async t => { if (t !== 'ok') throw new Error('no'); return { uid: 'u1' } },
    getUsage: async () => used,
    addUsage: async () => { used++ },
    split: async ({ about }) => ({ dreams: [{ text: about }], notes: '' }),
  })
  const call = async (body, token = 'ok') => {
    let status = 200, json
    await handler({ headers: { authorization: `Bearer ${token}` }, body }, { status(s) { status = s; return this }, json(j) { json = j; return this } })
    return { status, json }
  }
  assert.equal((await call({ about: 'x' }, 'bad')).status, 401)
  assert.equal((await call({ about: '' })).status, 400)
  const ok = await call({ about: 'I dreamt of a door.' })
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.json.dreams, [{ text: 'I dreamt of a door.' }])
  used = INTRO_PER_DAY
  assert.equal((await call({ about: 'again' })).status, 429)
})
