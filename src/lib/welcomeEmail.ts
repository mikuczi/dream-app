// Asks the server for the welcome email once, right after a new account signs in.
// The server sends at most one per account (Resend idempotency); this keeps the app from asking again.
import type { User } from 'firebase/auth'
import { SITE } from './site'

const KEY = (uid: string) => `swd.welcomeEmail.${uid}`

export async function askWelcomeEmail(user: User): Promise<void> {
  if (user.isAnonymous || !user.email) return
  const made = Date.parse(user.metadata.creationTime ?? '')
  if (!made || Date.now() - made > 864e5) return // only new accounts, not everyone who signs in again
  try { if (localStorage.getItem(KEY(user.uid))) return } catch { /* private mode */ }
  try {
    const res = await fetch(`${SITE}/api/email/welcome`, { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
    const r = await res.json().catch(() => ({}))
    if (r.sent) localStorage.setItem(KEY(user.uid), new Date().toISOString())
  } catch (err) {
    console.warn('[email] welcome not sent:', err)
  }
}
