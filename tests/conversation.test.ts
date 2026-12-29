import { test } from 'node:test'
import assert from 'node:assert/strict'
import { asksSomething, writtenAfter, WORD_STEP } from '../src/lib/conversation.ts'

test('the mic opens only after a question', () => {
  assert.equal(asksSomething('Who was standing at the door?'), true)
  assert.equal(asksSomething('Kto stał przy drzwiach? '), true)
  assert.equal(asksSomething('You asked "why me?"'), true)
  assert.equal(asksSomething('Here is how Jung would read it.'), false)
  assert.equal(asksSomething(''), false)
})

test('the mic waits until the question has written itself on', () => {
  assert.equal(writtenAfter('one two three'), 3 * WORD_STEP + 700)
  assert.ok(writtenAfter('a much longer question with many more words in it?') > writtenAfter('short?'))
})
