import test from 'node:test'
import assert from 'node:assert/strict'
import { isAndroidWeb, isDeaf, joinHeard, NO_WORDS_FOR, whoWrites } from '../src/lib/phoneSpeech.ts'

test('on Android the recorder and the phone\'s speech service never listen at the same time', () => {
  assert.equal(whoWrites({ android: true, speech: true, server: true }), 'server')
  assert.equal(whoWrites({ android: true, speech: true, server: false }), 'phone')
  assert.equal(whoWrites({ android: true, speech: false, server: true }), 'server')
  assert.equal(whoWrites({ android: false, speech: true, server: false }), 'both')
})

test('an installed app on Android is still Android', () => {
  assert.ok(isAndroidWeb('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'))
  assert.ok(!isAndroidWeb('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'))
})

test('guesses that carry on from the one before don\'t repeat the words', () => {
  assert.deepEqual(joinHeard([{ text: 'Śniło', final: true }, { text: 'śniło mi', final: true }, { text: 'Śniło mi się', final: true }]), { settled: 'Śniło mi się', partial: '' })
  assert.deepEqual(joinHeard([{ text: 'Byłam w lesie.', final: true }, { text: 'byłam w lesie', final: true }]), { settled: 'byłam w lesie', partial: '' })
})

test('new sentences are added, and the words still being worked out stay apart', () => {
  assert.deepEqual(joinHeard([{ text: 'Szłam przez las.', final: true }, { text: 'Było ciemno.', final: true }, { text: 'nagle dom', final: false }]), { settled: 'Szłam przez las. Było ciemno.', partial: 'nagle dom' })
  assert.deepEqual(joinHeard([{ text: 'las', final: true }, { text: 'lasem szłam', final: true }]), { settled: 'las lasem szłam', partial: '' })
})

test('no words: said within half a minute, never after a pause between words', () => {
  assert.ok(isDeaf({ words: false, waited: NO_WORDS_FOR + 1, emptyAfterSound: 0 }))
  assert.ok(isDeaf({ words: false, waited: 9000, emptyAfterSound: 3 }))
  assert.ok(!isDeaf({ words: true, waited: 600_000, emptyAfterSound: 0 }))
  assert.ok(!isDeaf({ words: false, waited: 9000, emptyAfterSound: 1 }))
})
