import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, generateKeyPairSync, createSign } from 'node:crypto'
import { verifyStripe } from '../api/_lib/stripe.js'
import { receiptEmail, sendEmail, welcomeEmail, supportEmail } from '../api/_lib/emails.js'
import { verifyIdToken } from '../api/_lib/idToken.js'
import { OPTIONS as welcomeOptions, POST as welcomePost } from '../api/email/welcome.js'

test('stripe signature: right secret passes, wrong or old fails', () => {
  const body = '{"x":1}', secret = 'whsec_t', t = 1_800_000_000
  const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, secret, t * 1000), true)
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, 'whsec_other', t * 1000), false)
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, secret, (t + 3600) * 1000), false)
  assert.equal(verifyStripe('{"x":2}', `t=${t},v1=${sig}`, secret, t * 1000), false)
})

test('emails: welcome and receipt carry the right facts and escape names', () => {
  assert.match(welcomeEmail({ name: 'Ola Nowak' }).html, /Welcome, Ola/)
  assert.doesNotMatch(welcomeEmail({ name: '<script>' }).html, /<script>/)
  const r = receiptEmail({ amount: 2999, number: 'X1' })
  assert.match(r.subject, /Premium, a year/)
  assert.match(r.html, /€29\.99/)
  assert.match(receiptEmail({ amount: 299, plan: 'month' }).html, /renews every month/)
})

test('emails: nothing is sent while the switch is off', async () => {
  delete process.env.EMAIL_ENABLED
  let called = false
  const r = await sendEmail({ to: 'a@b.co', subject: 's', html: 'h' }, async () => { called = true })
  assert.deepEqual(r, { sent: false, reason: 'email is switched off' })
  assert.equal(called, false)
})

test('emails: with the switch on it calls Resend with an idempotency key', async () => {
  Object.assign(process.env, { EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_x', EMAIL_FROM: 'Dreams <hi@x.co>', SUPPORT_EMAIL: 'support@x.co' })
  let sent
  const r = await sendEmail({ to: 'a@b.co', subject: 's', html: 'h', key: 'k1' }, async (url, init) => { sent = { url, init }; return { ok: true, json: async () => ({ id: 'e1' }) } })
  assert.deepEqual(r, { sent: true, id: 'e1' })
  assert.equal(sent.init.headers['Idempotency-Key'], 'k1')
  assert.equal(JSON.parse(sent.init.body).reply_to, 'support@x.co')
  for (const k of ['EMAIL_ENABLED', 'RESEND_API_KEY', 'EMAIL_FROM', 'SUPPORT_EMAIL']) delete process.env[k]
  assert.equal(supportEmail(), '')
})

test('sign-in token: a token signed by a Google key for our project passes, others fail', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pem = publicKey.export({ type: 'spki', format: 'pem' })
  const now = 1_800_000_000_000
  const make = (claims, kid = 'k1') => {
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid })).toString('base64url')
    const p = Buffer.from(JSON.stringify(claims)).toString('base64url')
    const s = createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url')
    return `${h}.${p}.${s}`
  }
  const good = { aud: 'proj', iss: 'https://securetoken.google.com/proj', sub: 'u1', exp: now / 1000 + 600, iat: now / 1000 - 10, email: 'a@b.co' }
  const fetchImpl = async () => ({ json: async () => ({ k1: pem }) })
  assert.equal((await verifyIdToken(make(good), { fetchImpl, now, project: 'proj' })).sub, 'u1')
  await assert.rejects(verifyIdToken(make({ ...good, aud: 'other' }), { fetchImpl, now, project: 'proj' }))
  await assert.rejects(verifyIdToken(make({ ...good, exp: now / 1000 - 1 }), { fetchImpl, now, project: 'proj' }))
  await assert.rejects(verifyIdToken(make(good, 'nope'), { fetchImpl, now, project: 'proj' }))
})

test('welcome email: the iPhone app may ask for it, other addresses may not', async () => {
  const from = origin => new Request('https://speakwithdreams.com/api/email/welcome', { method: 'OPTIONS', headers: { origin } })
  const ok = welcomeOptions(from('capacitor://localhost'))
  assert.equal(ok.status, 204)
  assert.equal(ok.headers.get('access-control-allow-origin'), 'capacitor://localhost')
  assert.match(ok.headers.get('access-control-allow-headers'), /authorization/i)
  assert.equal(welcomeOptions(from('https://example.com')).headers.get('access-control-allow-origin'), null)
  // Without a sign-in nothing is sent, and the app can read the answer
  const no = await welcomePost(new Request('https://speakwithdreams.com/api/email/welcome', { method: 'POST', headers: { origin: 'capacitor://localhost' } }))
  assert.equal(no.status, 401)
  assert.equal(no.headers.get('access-control-allow-origin'), 'capacitor://localhost')
})
