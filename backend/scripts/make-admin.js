#!/usr/bin/env node
/**
 * Makes an account an admin of Speak with Dreams, or a moderator, or takes the role away.
 * Run it once to make yourself the first admin; after that, change roles in the admin site.
 *
 *   cd backend
 *   node scripts/make-admin.js you@example.com                # admin
 *   node scripts/make-admin.js them@example.com --moderator   # moderator (wall moderation only)
 *   node scripts/make-admin.js them@example.com --remove      # back to a normal account
 *
 * It uses the service account the backend already uses: FIREBASE_PROJECT_ID,
 * FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY, from the environment or backend/.env.
 * The account has to exist, so sign in with Google once first (in the app or the admin site).
 */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setStaffRole, roleFromClaims } from '../adminRoutes.js'

/** Gives the account with this email a role ('admin', 'moderator' or 'user') and logs it. */
export async function makeStaff({ db, adminAuth, FieldValue }, email, role = 'admin') {
  const normalized = String(email).trim().toLowerCase()
  const record = await adminAuth.getUserByEmail(normalized).catch(err => {
    if (err?.code === 'auth/user-not-found') return null
    throw err
  })
  if (!record) {
    throw new Error(`No account uses ${normalized}. Sign in once with Google (in the app or on the admin site), then run this again.`)
  }
  const from = roleFromClaims(record.customClaims)
  await setStaffRole({ db, adminAuth, FieldValue }, record.uid, role)
  await db.collection('admin_log').add({
    at: new Date().toISOString(),
    action: 'user.role',
    actor: { uid: null, email: null, role: 'script' },
    target: { type: 'user', id: record.uid, label: record.email ?? normalized },
    targetUid: record.uid,
    details: { from, to: role, via: 'make-admin script' },
    _at: FieldValue.serverTimestamp(),
  })
  return { uid: record.uid, email: record.email ?? normalized, from, to: role }
}

const USAGE = `Usage: node scripts/make-admin.js <email> [--moderator | --remove]

  <email>        the Google account to change (it must have signed in once)
  --moderator    may moderate the wall, nothing else
  --remove       takes the admin or moderator role away`

async function main() {
  const args = process.argv.slice(2)
  const email = args.find(a => !a.startsWith('--'))
  if (!email || args.includes('--help') || args.includes('-h')) {
    console.log(USAGE)
    process.exit(email ? 0 : 1)
  }
  const role = args.includes('--remove') ? 'user' : args.includes('--moderator') ? 'moderator' : 'admin'

  // Load backend/.env before firebase-admin.js reads the environment.
  const dotenv = await import('dotenv')
  dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })
  const { db, adminAuth } = await import('../firebase-admin.js')
  if (!db || !adminAuth) {
    console.error('\nFirebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in backend/.env or the environment.')
    process.exit(1)
  }
  const { FieldValue } = await import('firebase-admin/firestore')

  const result = await makeStaff({ db, adminAuth, FieldValue }, email, role)
  const now = { admin: 'an admin', moderator: 'a moderator', user: 'a normal account (no staff role)' }[role]
  console.log(`\n✓ ${result.email} (${result.uid}) is now ${now}. Before: ${result.from}.`)
  if (role !== 'user') console.log('  Reload the admin site: it refreshes your token, so the new role applies at once.')
  process.exit(0) // firebase-admin keeps connections open
}

const runDirectly = (() => {
  try { return realpathSync(process.argv[1] ?? '') === fileURLToPath(import.meta.url) } catch { return false }
})()
if (runDirectly) {
  main().catch(err => {
    console.error(`\n✗ ${err?.message ?? err}`)
    process.exit(1)
  })
}
