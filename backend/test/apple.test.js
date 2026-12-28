/**
 * App Store purchases (backend/apple.js). The purchases here are really signed, with a certificate
 * chain made on the spot that stands in for Apple's, so the signature check itself is tested.
 *
 *   cd backend && node --test
 */
import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign, X509Certificate } from 'node:crypto'
import jsrsasign from 'jsrsasign'
import { appleVerifiers, createApple, BUNDLE_ID } from '../apple.js'
import { FakeFirestore } from '../admin/fakes.js'

const DAY = 864e5
const NOW = Date.now()
const YEAR = `${BUNDLE_ID}.premium.year`

// ── A pretend Apple ─────────────────────────────────────────
const LEAF_MARK = '1.2.840.113635.100.6.11.1'
const INTERMEDIATE_MARK = '1.2.840.113635.100.6.2.1'

function makeAuthority(name) {
  const keys = () => generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const pem = (k, type) => k.export({ format: 'pem', type })
  const zulu = ms => new Date(ms).toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'
  const root = keys(), middle = keys(), leaf = keys()
  const cert = (subject, issuer, pub, signer, ext, serial) => new jsrsasign.KJUR.asn1.x509.Certificate({
    version: 3, serial: { int: serial }, sigalg: 'SHA256withECDSA',
    issuer: { str: `/CN=${issuer}` }, subject: { str: `/CN=${subject}` },
    notbefore: zulu(NOW - 30 * DAY), notafter: zulu(NOW + 300 * DAY),
    sbjpubkey: pem(pub, 'spki'), cakey: pem(signer, 'pkcs8'), ext,
  }).getPEM()
  const ca = { extname: 'basicConstraints', critical: true, cA: true }
  const mark = oid => ({ extname: oid, extn: { null: '' } })
  const chain = [
    cert(`${name} leaf`, `${name} middle`, leaf.publicKey, middle.privateKey, [mark(LEAF_MARK)], 3),
    cert(`${name} middle`, `${name} root`, middle.publicKey, root.privateKey, [ca, mark(INTERMEDIATE_MARK)], 2),
    cert(`${name} root`, `${name} root`, root.publicKey, root.privateKey, [ca], 1),
  ].map(p => new X509Certificate(p).raw)
  const b64 = v => Buffer.from(JSON.stringify(v)).toString('base64url')
  return {
    root: chain[2],
    sign(payload) {
      const body = `${b64({ alg: 'ES256', x5c: chain.map(c => c.toString('base64')) })}.${b64(payload)}`
      return `${body}.${sign('sha256', Buffer.from(body), { key: leaf.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
    },
  }
}
const apple = makeAuthority('Apple stand-in')
const stranger = makeAuthority('Somebody else')

const transaction = (over = {}) => ({
  transactionId: '2000', originalTransactionId: '1000', bundleId: BUNDLE_ID, productId: YEAR,
  purchaseDate: NOW - DAY, expiresDate: NOW + 300 * DAY, signedDate: NOW - 1000,
  environment: 'Sandbox', type: 'Auto-Renewable Subscription', quantity: 1, ...over,
})

let db, api
const tierOf = async uid => (await db.doc(`users/${uid}`).get()).data()?.tier ?? null

const answer = () => {
  const res = { code: 200, body: null, status(c) { res.code = c; return res }, json(b) { res.body = b; return res } }
  return res
}
async function buy(uid, over, by = apple) {
  const res = answer()
  await api.purchase({ headers: uid ? { authorization: `Bearer ${uid}` } : {}, body: { proof: by.sign(transaction(over)) } }, res)
  return res
}
async function appleSays(notificationType, over, { renewal, by = apple } = {}) {
  const res = answer()
  await api.notifications({ headers: {}, body: { signedPayload: by.sign({
    notificationType, notificationUUID: 'n1', version: '2.0', signedDate: NOW,
    data: {
      bundleId: BUNDLE_ID, environment: 'Sandbox',
      signedTransactionInfo: by.sign(transaction(over)),
      ...(renewal ? { signedRenewalInfo: by.sign({ originalTransactionId: '1000', environment: 'Sandbox', signedDate: NOW, ...renewal }) } : {}),
    },
  }) } }, res)
  return res
}

beforeEach(async () => {
  db = new FakeFirestore()
  await db.doc('users/ada').set({ name: 'Ada' })
  await db.doc('users/bo').set({ name: 'Bo' })
  api = createApple({
    db,
    verifiers: appleVerifiers({ roots: [apple.root], online: false }),
    verifyToken: async t => { if (!['ada', 'bo'].includes(t)) throw new Error('bad token'); return { uid: t } },
  })
})

describe('buying Premium in the app', () => {
  test('a purchase signed by Apple turns the plan on', async () => {
    const res = await buy('ada')
    assert.equal(res.code, 200)
    assert.equal(res.body.active, true)
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('sending the same purchase again changes nothing', async () => {
    await buy('ada')
    assert.equal((await buy('ada')).body.active, true)
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('without a login, nothing is looked at', async () => {
    assert.equal((await buy(null)).code, 401)
    assert.equal((await buy('nobody')).code, 401)
  })

  test('a purchase signed by somebody else is refused', async () => {
    assert.equal((await buy('ada', {}, stranger)).code, 400)
    assert.equal(await tierOf('ada'), null)
  })

  test('a changed purchase is refused', async () => {
    const [head, , sig] = apple.sign(transaction()).split('.')
    const forged = Buffer.from(JSON.stringify(transaction({ expiresDate: NOW + 9000 * DAY }))).toString('base64url')
    const res = answer()
    await api.purchase({ headers: { authorization: 'Bearer ada' }, body: { proof: `${head}.${forged}.${sig}` } }, res)
    assert.equal(res.code, 400)
    assert.equal(await tierOf('ada'), null)
  })

  test('nonsense, another app, another product and unsigned Xcode purchases are refused', async () => {
    for (const proof of [undefined, '', 'nope', 'a.b.c', 42]) {
      const res = answer()
      await api.purchase({ headers: { authorization: 'Bearer ada' }, body: { proof } }, res)
      assert.equal(res.code, 400)
    }
    assert.equal((await buy('ada', { bundleId: 'com.other.app' })).code, 400)
    assert.equal((await buy('ada', { productId: `${BUNDLE_ID}.something` })).code, 400)
    assert.equal((await buy('ada', { environment: 'Xcode' })).code, 400)
    assert.equal(await tierOf('ada'), null)
  })

  test('a real App Store purchase needs the app’s own number', async () => {
    assert.equal((await buy('ada', { environment: 'Production' })).code, 400)
    api = createApple({ db, verifiers: appleVerifiers({ appAppleId: '123', roots: [apple.root], online: false }), verifyToken: async t => ({ uid: t }) })
    assert.equal((await buy('ada', { environment: 'Production' })).code, 200)
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('a plan that ran out long ago doesn’t open anything', async () => {
    const res = await buy('ada', { expiresDate: NOW - 10 * DAY })
    assert.equal(res.body.active, false)
    assert.equal(await tierOf('ada'), null)
  })

  test('one purchase counts for one account: the last one that used it', async () => {
    await buy('ada')
    await buy('bo')
    assert.equal(await tierOf('bo'), 'premium')
    assert.equal(await tierOf('ada'), null)
  })
})

describe('what Apple tells us later', () => {
  test('a renewal moves the end date', async () => {
    await buy('ada', { expiresDate: NOW + DAY })
    await appleSays('DID_RENEW', { transactionId: '2001', expiresDate: NOW + 366 * DAY, signedDate: NOW })
    assert.equal((await db.doc('apple_subscriptions/1000').get()).data().until, NOW + 366 * DAY)
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('when it runs out, the plan goes', async () => {
    await buy('ada')
    assert.equal((await appleSays('EXPIRED', { expiresDate: NOW - 4 * DAY, signedDate: NOW })).code, 200)
    assert.equal(await tierOf('ada'), null)
  })

  test('a refund ends it at once, and the old proof can’t bring it back', async () => {
    await buy('ada')
    await appleSays('REFUND', { revocationDate: NOW, signedDate: NOW })
    assert.equal(await tierOf('ada'), null)
    assert.equal((await buy('ada')).body.active, false)
    assert.equal(await tierOf('ada'), null)
  })

  test('a failed payment keeps the plan through Apple’s grace period', async () => {
    await buy('ada')
    await appleSays('DID_FAIL_TO_RENEW', { expiresDate: NOW - 5 * DAY, signedDate: NOW }, { renewal: { gracePeriodExpiresDate: NOW + 10 * DAY } })
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('a plan given by hand stays when an App Store plan ends', async () => {
    await db.doc('users/ada').set({ tier: 'premium' }, { merge: true })
    await buy('ada')
    await appleSays('EXPIRED', { expiresDate: NOW - 4 * DAY, signedDate: NOW })
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('a message that isn’t from Apple is refused', async () => {
    await buy('ada')
    assert.equal((await appleSays('REFUND', { revocationDate: NOW, signedDate: NOW }, { by: stranger })).code, 400)
    assert.equal(await tierOf('ada'), 'premium')
  })

  test('if the database fails, Apple is asked to try again', async () => {
    db.runTransaction = async () => { throw new Error('down') }
    assert.equal((await appleSays('DID_RENEW')).code, 503)
  })
})

test('a missed message about the end is caught the next time the plan is looked at', async () => {
  let clock = NOW
  api = createApple({ db, verifiers: appleVerifiers({ roots: [apple.root], online: false }), verifyToken: async t => ({ uid: t }), now: () => clock })
  await buy('ada', { expiresDate: NOW + DAY })
  assert.equal(await tierOf('ada'), 'premium')
  clock = NOW + 5 * DAY
  await api.sync('ada')
  assert.equal(await tierOf('ada'), null)
})

test('Apple’s own root certificate loads', () => {
  const root = new X509Certificate(Buffer.from(appleVerifiers({ appAppleId: 1 })[0].rootCertificates[0].raw))
  assert.match(root.subject, /Apple Root CA - G3/)
  assert.equal(appleVerifiers().length, 1)
})
