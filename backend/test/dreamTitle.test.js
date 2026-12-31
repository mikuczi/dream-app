/** A dream gets its title on its own, right after it was saved, and never the opening words. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nameDream, validateTitle, dreamTitleHandler, TITLES_PER_DAY, TITLE_SYSTEM } from '../dreamTitle.js'
import { InterpretError } from '../interpret.js'

const saying = title => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ title }) }], usage: {} })
const claude = (seen, answer) => ({ beta: { messages: { create: async r => { seen.push(r); return answer } } } })
const res = () => ({ code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } })
const verifyToken = async t => { if (t !== 'good') throw new Error('no'); return { uid: 'u1' } }
const req = body => ({ headers: { authorization: 'Bearer good' }, body })

test('the title comes from the whole dream, tidied', async () => {
  const seen = []
  assert.equal(await nameDream({ transcript: 'Śniło mi się, że idę lasem, a potem niedźwiedź niósł moją walizkę.' }, claude(seen, saying('„Niedźwiedź z moją walizką”.'))), 'Niedźwiedź z moją walizką')
  assert.equal(seen[0].system, TITLE_SYSTEM)
  assert.match(seen[0].system, /Never the opening words/)
  assert.match(seen[0].messages[0].content, /^<dream>\n[\s\S]+\n<\/dream>$/)
})

test('something that is not a title is refused', () => {
  assert.equal(validateTitle({ title: ' The bear   carried my suitcase. ' }), 'The bear carried my suitcase')
  for (const bad of [{}, { title: '' }, { title: '"".' }, { title: 'word '.repeat(12) }, { title: 'x'.repeat(90) }, null]) assert.throws(() => validateTitle(bad), InterpretError)
})

test('the route: only signed in, with a daily limit, and a failed call costs nothing', async () => {
  let used = 0, broken = false
  const h = dreamTitleHandler({ verifyToken, getUsage: async () => used, addUsage: async () => { used++ },
    name: async ({ transcript }) => { if (broken) throw new InterpretError('busy', 'x'); return transcript.toUpperCase() } })
  let r = res(); await h({ headers: {}, body: { transcript: 'a bear' } }, r); assert.equal(r.code, 401)
  r = res(); await h(req({ transcript: ' ' }), r); assert.equal(r.code, 400)
  r = res(); await h(req({ transcript: 'a <b>bear</b>' }), r); assert.deepEqual(r.body, { title: 'A BBEAR/B' }); assert.equal(used, 1)
  broken = true
  r = res(); await h(req({ transcript: 'a bear' }), r); assert.equal(r.code, 503); assert.equal(used, 1)
  used = TITLES_PER_DAY; broken = false
  r = res(); await h(req({ transcript: 'a bear' }), r); assert.equal(r.code, 429)
})
