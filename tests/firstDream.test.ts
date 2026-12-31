import test from 'node:test'
import assert from 'node:assert/strict'

// The device's storage, as in a browser
const store = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, String(v)) },
  removeItem: (k: string) => { store.delete(k) },
}

const { loadFirstDream, storeFirstDream, forgetFirstDream, takeGuestPicture, questionsAsked, toJournalDream, GUEST_PICTURES } = await import('../src/lib/firstDream.ts')
const { newDream } = await import('../src/lib/newDream.ts')

const TOLD = 'I was back in my grandmother’s house and the water came up to my ankles. The lamp was still on.'

test('the first dream waits on the device until it is taken, and not for ever', () => {
  store.clear()
  assert.equal(loadFirstDream(), null)
  const first = { id: '1', createdAt: new Date().toISOString(), transcript: TOLD, chat: [] }
  storeFirstDream(first)
  assert.deepEqual(loadFirstDream(), first)
  forgetFirstDream()
  assert.equal(loadFirstDream(), null)
  storeFirstDream({ ...first, createdAt: new Date(Date.now() - 8 * 86_400_000).toISOString() })
  assert.equal(loadFirstDream(), null, 'a week later it may be somebody else’s phone')
  store.set('dj_first_dream', '{broken')
  assert.equal(loadFirstDream(), null)
})

test('a visitor gets a picture and one more try, never more', () => {
  store.clear()
  for (let i = 0; i < GUEST_PICTURES; i++) assert.equal(takeGuestPicture(), true)
  assert.equal(takeGuestPicture(), false)
  assert.equal(takeGuestPicture(), false)
})

test('only their own lines count as questions', () => {
  const at = new Date().toISOString()
  assert.equal(questionsAsked([{ role: 'dream', text: 'Hello', at }]), 0)
  assert.equal(questionsAsked([{ role: 'dream', text: 'Hello', at }, { role: 'user', text: 'Why?', at }]), 1)
})

test('the kept dream becomes a journal dream with its picture, name and conversation', () => {
  const at = '2026-12-31T06:12:00.000Z'
  const chat = [{ role: 'dream' as const, text: 'I kept the lamp on for you. Who left it on?', at }, { role: 'user' as const, text: 'My grandmother.', at }]
  const first = { id: '42', createdAt: at, transcript: TOLD, title: 'The Lamp Was Still On', mood: 'strange' as const, tags: ['lamp', 'water'], imageUrl: 'https://example.com/p.big.webp', chat }
  const dream = toJournalDream(first, newDream(TOLD, new Date(at)))
  assert.equal(dream.id, '42')
  assert.equal(dream.createdAt, at)
  assert.equal(dream.title, 'The Lamp Was Still On')
  assert.equal(dream.quickTitle, false)
  assert.equal(dream.imageUrl, 'https://example.com/p.big.webp')
  assert.deepEqual(dream.chat, chat)
  assert.equal(dream.visibility, 'private')
  assert.equal(toJournalDream({ ...first, voiceNote: true }, newDream(TOLD, new Date(at))).voiceNote, true, 'its recording can be played in the journal')
  assert.equal('voiceNote' in dream, false)
  const plain = toJournalDream({ id: '43', createdAt: at, transcript: TOLD, chat: [] }, newDream(TOLD, new Date(at)))
  assert.equal(plain.quickTitle, true, 'without a name from the dream, the first guess stays')
  assert.equal(plain.imageUrl, undefined)
})
