import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, generateKeyPairSync, createSign } from 'node:crypto'
import { countFounding, isFounding, summary, verifyStripe } from '../api/_lib/founding.js'
import { foundingEmail, receiptEmail, sendEmail, welcomeEmail, supportEmail } from '../api/_lib/emails.js'
import { verifyIdToken } from '../api/_lib/idToken.js'

test('founding: without Stripe, all 100 places are left and it says it is not counting', async () => {
  delete process.env.STRIPE_SECRET_KEY
  assert.deepEqual(await countFounding(), { total: 100, taken: 0, left: 100, counting: false })
})

test('founding: counts only paid founding sessions, across pages', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_x'
  process.env.STRIPE_FOUNDING_LINK = 'plink_1'
  const pages = [
    { data: [{ id: 'a', payment_status: 'paid', payment_link: 'plink_1' }, { id: 'b', payment_status: 'unpaid', payment_link: 'plink_1' }], has_more: true },
    { data: [{ id: 'c', payment_status: 'paid', metadata: { plan: 'founding' } }, { id: 'd', payment_status: 'paid' }], has_more: false },
  ]
  const urls = []
  const fake = async url => { urls.push(url); return { ok: true, json: async () => pages.shift() } }
  assert.deepEqual(await countFounding(fake), { total: 100, taken: 2, left: 98, counting: true })
  assert.match(urls[1], /starting_after=b/)
  assert.match(urls[0], /payment_link=plink_1/)
  delete process.env.STRIPE_SECRET_KEY
})

test('founding: never below 0 or above 100', () => {
  assert.equal(summary(250, true).left, 0)
  assert.equal(summary(-3, true).left, 100)
  assert.equal(isFounding({ payment_status: 'paid', payment_link: 'plink_2' }, 'plink_1'), false)
})

test('stripe signature: right secret passes, wrong or old fails', () => {
  const body = '{"x":1}', secret = 'whsec_t', t = 1_800_000_000
  const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, secret, t * 1000), true)
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, 'whsec_other', t * 1000), false)
  assert.equal(verifyStripe(body, `t=${t},v1=${sig}`, secret, (t + 3600) * 1000), false)
  assert.equal(verifyStripe('{"x":2}', `t=${t},v1=${sig}`, secret, t * 1000), false)
})

test('emails: welcome, founding and receipt carry the right facts and escape names', () => {
  assert.match(welcomeEmail({ name: 'Ola Nowak' }).html, /Welcome, Ola/)
  assert.doesNotMatch(welcomeEmail({ name: '<script>' }).html, /<script>/)
  const f = foundingEmail({ placesLeft: 37 })
  assert.equal(f.subject, '37 founding places left')
  assert.match(f.html, /€29\.99/)
  const r = receiptEmail({ amount: 2999, founding: true, number: 'X1' })
  assert.match(r.subject, /Founding place, first year/)
  assert.match(r.html, /€29\.99/)
  assert.match(receiptEmail({ amount: 799, plan: 'month' }).html, /renews every month/)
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
