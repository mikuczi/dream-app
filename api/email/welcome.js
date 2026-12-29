// POST /api/email/welcome with the Firebase token: one welcome email to the signed-in person.
// Resend's idempotency key keeps it to one per account even if the app asks twice.
import { verifyIdToken } from '../_lib/idToken.js'
import { sendEmail, welcomeEmail } from '../_lib/emails.js'

export async function POST(request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '')
  let claims
  try { claims = await verifyIdToken(token) } catch { return Response.json({ sent: false, reason: 'sign in first' }, { status: 401 }) }
  if (!claims.email || claims.firebase?.sign_in_provider === 'anonymous') return Response.json({ sent: false, reason: 'no email on this account' })
  const r = await sendEmail({ to: claims.email, ...welcomeEmail({ name: claims.name }), key: `welcome-${claims.sub}` })
  return Response.json(r, { status: r.sent || /switched off/.test(r.reason) ? 200 : 502 })
}
