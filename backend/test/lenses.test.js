/** Each lens comes back in its own shape, and a reading missing a part is turned away. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FRAMEWORKS, LENSES, LENS_SCHEMA, LENS_PROMPT, cleanLens } from '../lenses.js'
import { interpretDream, validateReading } from '../interpret.js'
import { SAMPLE_READING } from '../scripts/sampleReading.js'

const copy = () => structuredClone(SAMPLE_READING)

test('every lens has its own prompt and its own parts', () => {
  const shapes = FRAMEWORKS.map(f => Object.keys(LENSES[f].schema.properties).filter(k => k !== 'gist').sort().join(','))
  assert.equal(new Set(shapes).size, FRAMEWORKS.length, 'no two lenses share a shape')
  for (const f of FRAMEWORKS) assert.ok(LENS_PROMPT.includes(`${f}:`), f)
  assert.deepEqual(LENS_SCHEMA.required, FRAMEWORKS)
})

test('a full reading keeps every part and a plain-text version', () => {
  const r = validateReading(copy())
  assert.deepEqual(r.interpretations.map(i => i.framework), FRAMEWORKS)
  const by = Object.fromEntries(r.interpretations.map(i => [i.framework, i]))
  assert.equal(by.jungian.parts.figures.length, 3)
  assert.equal(by.freudian.parts.disguises[1].mechanism, 'condensation')
  assert.equal(by.symbolic.parts.symbols[0].lore.length, 2)
  assert.equal(by.neuroscience.parts.stage.stage, 'rem')
  assert.equal(by.narrative.parts.beats.at(-1).act, 'cut off')
  for (const i of r.interpretations) {
    assert.ok(i.text.startsWith(i.parts.gist), i.framework)
    assert.ok(i.text.length > 80, i.framework)
  }
})

test('the plain text uses only the model’s sentences, so a Polish dream stays Polish', () => {
  const r = cleanLens('freudian', { gist: 'Sen przebiera stare życzenie', wish: 'Życzenie, by ktoś cię zauważył.', day_residue: 'Może kolejka w sklepie.', censored: 'Czego otwiera klucz.', disguises: [{ dreamt: 'klucz', stands_for: 'zgoda', mechanism: 'symbolisation' }, { dreamt: 'kasjerka', stands_for: 'matka', mechanism: 'condensation' }] })
  assert.equal(r.text, 'Sen przebiera stare życzenie. Życzenie, by ktoś cię zauważył. Może kolejka w sklepie. Czego otwiera klucz.')
})

test('lists are trimmed to size and unknown kinds are dropped or softened', () => {
  const raw = copy().interpretations
  raw.symbolic.symbols.push({ symbol: 'Fifth', lore: [{ source: 'x', meaning: 'y' }], for_you: 'z' })
  raw.neuroscience.processes.push({ kind: 'telepathy', from_dream: 'x', text: 'y' })
  raw.freudian.disguises[0].mechanism = 'magic'
  assert.equal(cleanLens('symbolic', raw.symbolic).parts.symbols.length, 4)
  assert.equal(cleanLens('neuroscience', raw.neuroscience).parts.processes.length, 3)
  assert.equal(cleanLens('freudian', raw.freudian).parts.disguises[0].mechanism, 'displacement')
})

test('a lens missing a part fails the whole reading', () => {
  for (const [lens, drop] of [['jungian', 'shadow'], ['freudian', 'wish'], ['symbolic', 'thread'], ['neuroscience', 'fact'], ['narrative', 'reading']]) {
    const raw = copy()
    delete raw.interpretations[lens][drop]
    assert.throws(() => validateReading(raw), { code: 'bad_output' }, `${lens} without ${drop}`)
  }
  const old = copy()
  old.interpretations.jungian = 'One paragraph, the old way.'
  assert.throws(() => validateReading(old), { code: 'bad_output' })
  const one = copy()
  one.interpretations.freudian.disguises.splice(1)
  assert.throws(() => validateReading(one), { code: 'bad_output' }, 'one disguise is not a pair list')
})

test('Claude is asked for the lens schema', async () => {
  let sent
  const client = { beta: { messages: { create: async req => { sent = req; return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(SAMPLE_READING) }] } } } } }
  const r = await interpretDream({ transcript: 'blue oranges' }, client)
  assert.equal(sent.output_config.format.schema.properties.interpretations, LENS_SCHEMA)
  assert.ok(sent.system.includes('the unmasking') && sent.system.includes('the lab notes'))
  assert.equal(r.title, 'The Key at the Checkout')
})

test('the story is analysed, not retold: every moment says what it means, and older phones still get what they draw', () => {
  const p = cleanLens('narrative', copy().interpretations.narrative).parts
  assert.ok(p.reading.split(' ').length > 40)
  assert.ok(p.beats.every(b => b.means))
  assert.equal(p.turning_point, 'The cashier says your name and gives you a small key.')
  // No new ending for a dream about somebody who died, and a moment that only retells is dropped
  const raw = copy().interpretations.narrative
  raw.other_ending = ''
  raw.beats[0].means = ''
  const r = cleanLens('narrative', raw)
  assert.equal(r.parts.other_ending, '')
  assert.equal(r.parts.beats.length, 2)
  assert.ok(!r.text.includes(raw.beats[1].text), 'the plain text holds the analysis, not the plot')
  assert.match(LENSES.narrative.prompt, /an analysis, not a retelling/)
})
