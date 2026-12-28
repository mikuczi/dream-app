// node scripts/test-split.mjs: pages of notes, and the dreams that should come out of them
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const { outputFiles } = await build({ entryPoints: ['src/lib/splitDreams.ts'], bundle: true, format: 'esm', write: false })
const { splitDreams, dateLine } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'))
const NOW = new Date(2026, 11, 23, 8)
const out = t => splitDreams(t, NOW)
const date = l => dateLine(l, NOW)?.date ?? null

assert.deepEqual(out('I was flying.\n\nThen a second one,\nabout a lake.'), [{ text: 'I was flying.' }, { text: 'Then a second one,\nabout a lake.' }])
assert.deepEqual(out('3 December: a train\n\nstill the same dream\n12.12.2026\nA lake\nYesterday - the sea'), [
  { date: '2026-12-03', text: 'a train\n\nstill the same dream' }, { date: '2026-12-12', text: 'A lake' }, { date: '2026-12-22', text: 'the sea' }])
assert.deepEqual(out('1. a train\nthat was late\n2. a lake').map(p => p.text), ['a train\nthat was late', 'a lake'])
assert.deepEqual(out('- a train\r\n- a lake\r\n').map(p => p.text), ['a train', 'a lake'])
assert.deepEqual(out('Just one dream - with a dash.\nAnd 2 dogs.'), [{ text: 'Just one dream - with a dash.\nAnd 2 dogs.' }])
assert.deepEqual(out('  \n\n '), [])
for (const [line, want] of [
  ['2026-11-02', '2026-11-02'], ['2.11.2026:', '2026-11-02'], ['2/11/26', '2026-11-02'], ['Mon, 2 Nov', '2026-11-02'], ['November 2nd, 2025', '2025-11-02'],
  ['2 listopada', '2026-11-02'], ['3. Dezember 2025', '2025-12-03'], ['30 December', '2025-12-30'], ['wczoraj', '2026-12-22'], ['Last night: I flew', '2026-12-23'], ['5 marca', '2026-03-05'], ['7. März', '2026-03-07'],
  ['31.2.2026', null], ['1.1.2030', null], ['3 dogs chased me', null], ['May I come in?', null], ['Today I dreamt of rain', null], ['2 marching bands', null], ['12 people were in a room', null],
]) assert.equal(date(line), want, line)
console.log('Splitting notes: all right')
