// POST /api/email/welcome with the Firebase token: one welcome email to the signed-in person.
// Resend's idempotency key keeps it to one per account even if the app asks twice.
import { verifyIdToken } from '../_lib/idToken.js'
import { sendEmail, welcomeEmail } from '../_lib/emails.js'

// The iPhone app isn't on our own address, so the browser inside it asks first whether it may call this (OPTIONS)
const IPHONE_APP = 'capacitor://localhost'
const forIphone = request => request.headers.get('origin') === IPHONE_APP ? { 'Access-Control-Allow-Origin': IPHONE_APP, Vary: 'Origin' } : {}

export function OPTIONS(request) {
  return new Response(null, { status: 204, headers: { ...forIphone(request), 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Max-Age': '86400' } })
}

export async function POST(request) {
  const headers = forIphone(request)
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '')
  let claims
  try { claims = await verifyIdToken(token) } catch { return Response.json({ sent: false, reason: 'sign in first' }, { status: 401, headers }) }
  if (!claims.email || claims.firebase?.sign_in_provider === 'anonymous') return Response.json({ sent: false, reason: 'no email on this account' }, { headers })
  const r = await sendEmail({ to: claims.email, ...welcomeEmail({ name: claims.name }), key: `welcome-${claims.sub}` })
  return Response.json(r, { status: r.sent || /switched off/.test(r.reason) ? 200 : 502, headers })
}
