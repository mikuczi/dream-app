import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOURCES, WHY_LINES, sourcesFor } from '../src/data/readingSources.ts'
import { PL } from '../src/i18n/pl/index.ts'

const ids = (x: ReturnType<typeof sourcesFor>) => x.map(c => c.source.id)

test('every school has sources, also old readings with only text', () => {
  for (const framework of ['jungian', 'freudian', 'symbolic', 'neuroscience', 'narrative'] as const) {
    assert.ok(sourcesFor({ framework }).length > 0, framework)
  }
})

test('science sources follow the processes in the reading', () => {
  const got = ids(sourcesFor({ framework: 'neuroscience', parts: {
    gist: 'g', fact: 'f', charge: 'low', stage: { stage: 'rem', why: 'w' },
    processes: [{ kind: 'threat', from_dream: 'x', text: 't' }, { kind: 'emotion', from_dream: 'x', text: 't' }],
  } }))
  assert.deepEqual(got, ['revonsuo2000', 'walker2009'])
})

test('symbol traditions are only cited when they match a checked work', () => {
  const got = ids(sourcesFor({ framework: 'symbolic', parts: {
    gist: 'g', thread: 't',
    symbols: [{ symbol: 'water', for_you: 'y', lore: [{ source: 'Artemidorus', meaning: 'm' }, { source: 'Made-up Book of Dreams', meaning: 'm' }] },
      { symbol: 'snake', for_you: 'y', lore: [{ source: 'Ibn Sirin', meaning: 'm' }] }],
  } }))
  assert.deepEqual(got, ['artemidorus', 'ibnSirin'])
})

test('links are only DOI, Wikipedia or the DreamBank coding page', () => {
  for (const s of Object.values(SOURCES)) {
    if (!('url' in s)) continue
    assert.match(s.url, /^https:\/\/(doi\.org\/10\.|en\.wikipedia\.org\/wiki\/|dreams\.ucsc\.edu\/)/, s.id)
  }
})

test('every line under a source has Polish', () => {
  for (const w of [...WHY_LINES, 'Sources', 'Dream interpretation is a way to reflect, not scientific fact.']) assert.ok(PL[w], w)
})
