import test from 'node:test'
import assert from 'node:assert/strict'
import { FakeFirestore, FakeFieldValue } from '../admin/fakes.js'
import { hideEmails } from '../scripts/hide-emails.js'

test('email addresses leave the profiles, and only when asked to write', async () => {
  const db = new FakeFirestore()
  await db.doc('users/ann').set({ name: 'Ann', email: 'Ann@X.com ' })
  await db.doc('users/bo').set({ name: 'Bo' })
  await db.doc('users/cy').set({ name: 'Cy', email: '' })
  const tools = { db, FieldValue: FakeFieldValue }

  assert.deepEqual(await hideEmails(tools), { profiles: 3, withEmail: 2 })
  assert.equal(db.peek('users/ann').email, 'Ann@X.com ')

  await hideEmails(tools, true)
  assert.deepEqual(db.peek('users/ann'), { name: 'Ann' })
  assert.deepEqual(db.peek('users/cy'), { name: 'Cy' })
  assert.deepEqual(db.peek('emails/ann@x.com'), { uid: 'ann' })
  assert.deepEqual(await hideEmails(tools, true), { profiles: 3, withEmail: 0 })
})
