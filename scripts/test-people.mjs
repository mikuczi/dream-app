// node scripts/test-people.mjs: finding people by name or username as you type
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const { outputFiles } = await build({ entryPoints: ['src/lib/people.ts'], bundle: true, format: 'esm', write: false })
const { fold, findableKeys, searchKey, rankPeople } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'))

assert.equal(fold('  Łucja ŻAK '), 'lucja zak')
const keys = findableKeys('Marta Kowalska', 'marta_k')
for (const k of ['m', 'ma', 'marta', 'k', 'kow', 'kowalska', 'marta_k', 'martakowalska']) assert.ok(keys.includes(k), k)
assert.ok(!keys.some(k => k.includes('@')))
assert.ok(findableKeys('A'.repeat(200), 'b'.repeat(20)).length <= 120)
assert.equal(searchKey('@Marta K'), 'marta')
assert.equal(searchKey('   '), '')

const people = [
  { uid: '1', name: 'Manu Libongo', username: 'manulibongo' },
  { uid: '2', name: 'Marta Kowalska', username: 'marta_k' },
  { uid: '3', name: 'Jan Mazur', username: 'janek' },
  { uid: '4', name: 'Łucja Żak', username: 'lucja' },
]
const ids = t => rankPeople(people, t).map(p => p.uid)
assert.deepEqual(ids('ma'), ['1', '2', '3'])        // username/name start first, then a later word
assert.deepEqual(ids('marta kow'), ['2'])           // every word has to match
assert.deepEqual(ids('zak'), ['4'])                 // accents don't matter
assert.deepEqual(ids('@manu'), ['1'])
assert.deepEqual(ids('xyz'), [])
assert.deepEqual(ids(''), [])
console.log('people search: all good')
