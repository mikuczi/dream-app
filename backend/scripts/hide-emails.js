#!/usr/bin/env node
/**
 * Takes email addresses out of the public profiles (users/{uid}), where every member could read them.
 * The address moves to emails/{address}, which only answers "whose is this?" to somebody who knows it.
 * Run it once, right after the new web app and firestore.rules are live:
 *
 *   cd backend
 *   node scripts/hide-emails.js           # shows how many, changes nothing
 *   node scripts/hide-emails.js --write   # does it
 *
 * Safe to run again. Uses the service account from backend/.env, like make-admin.js.
 */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function hideEmails({ db, FieldValue }, write = false) {
  const { docs } = await db.collection('users').get()
  const found = docs.filter(d => 'email' in d.data())
  if (write) {
    for (const d of found) {
      const address = String(d.data().email ?? '').trim().toLowerCase()
      const batch = db.batch()
      if (address.includes('@') && !address.includes('/')) batch.set(db.doc(`emails/${address}`), { uid: d.id })
      batch.update(db.doc(`users/${d.id}`), { email: FieldValue.delete() })
      await batch.commit()
    }
  }
  return { profiles: docs.length, withEmail: found.length }
}

async function main() {
  const dotenv = await import('dotenv')
  dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })
  const { db } = await import('../firebase-admin.js')
  if (!db) throw new Error('Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in backend/.env.')
  const { FieldValue } = await import('firebase-admin/firestore')
  const write = process.argv.includes('--write')
  const { profiles, withEmail } = await hideEmails({ db, FieldValue }, write)
  console.log(`${withEmail} of ${profiles} profiles ${write ? 'had their email address moved' : 'show an email address. Run again with --write to move them'}.`)
  process.exit(0)
}

const runDirectly = (() => {
  try { return realpathSync(process.argv[1] ?? '') === fileURLToPath(import.meta.url) } catch { return false }
})()
if (runDirectly) main().catch(err => { console.error(`✗ ${err?.message ?? err}`); process.exit(1) })
