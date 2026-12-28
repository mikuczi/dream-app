/**
 * Premium bought through the App Store.
 *
 * The iPhone app sends the purchase, signed by Apple, to POST /apple/purchase. Apple itself tells
 * POST /apple/notifications when a plan renews, runs out or is refunded (App Store Server
 * Notifications V2, set in App Store Connect). Both are checked against Apple's root certificate,
 * so nobody can make a purchase up.
 *
 * What we keep: apple_subscriptions/{original transaction id} = whose account the plan counts for,
 * and until when. The account's `tier` follows from that. A plan given by hand in the admin
 * dashboard (plans.js) is left alone, and is still there when the App Store plan ends.
 */
import { readFileSync } from 'fs'
import { Environment, SignedDataVerifier, VerificationException, VerificationStatus } from '@apple/app-store-server-library'
import { handTier, storeRuns } from './plans.js'

export const BUNDLE_ID = 'app.speakwithdreams'
export const PRODUCTS = new Set([`${BUNDLE_ID}.premium.year`, `${BUNDLE_ID}.premium.month`])

/**
 * Checks Apple's signatures. Test purchases (TestFlight, App Review) are "Sandbox" and always work;
 * real ones also need the app's number from App Store Connect.
 */
export function appleVerifiers({ appAppleId, roots = [readFileSync(new URL('./apple-root-ca-g3.pem', import.meta.url))], online = true } = {}) {
  const make = (env, id) => new SignedDataVerifier(roots, online, env, BUNDLE_ID, id)
  return [
    ...(appAppleId ? [make(Environment.PRODUCTION, Number(appAppleId))] : []),
    make(Environment.SANDBOX),
  ]
}

/** Null when it isn't from Apple or isn't for this app. Throws when Apple couldn't be asked, so it's tried again. */
async function verified(verifiers, read) {
  for (const v of verifiers) {
    try { return { data: await read(v), verifier: v } } catch (err) {
      if (!(err instanceof VerificationException)) throw err
      if (err.status === VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) throw err
    }
  }
  return null
}

export function createApple({ db, verifiers, verifyToken, now = Date.now }) {
  const subs = db.collection('apple_subscriptions')
  const runs = s => storeRuns(s, now())

  /** Writes down what Apple says about a plan. Older news never replaces newer news. */
  async function remember(tx, { uid, graceUntil = 0, renews } = {}) {
    const ref = subs.doc(String(tx.originalTransactionId))
    return db.runTransaction(async t => {
      const old = (await t.get(ref)).data()
      const news = !old || (tx.signedDate ?? 0) >= (old.signedAt ?? 0)
      const next = {
        uid: uid ?? old?.uid ?? null,
        gaveTier: old?.gaveTier ?? false,
        since: tx.originalPurchaseDate ?? old?.since ?? null,
        renews: (news ? renews : null) ?? old?.renews ?? null, // null: Apple hasn't said yet
        ...(news
          ? {
              productId: tx.productId,
              environment: tx.environment ?? null,
              until: Math.max(tx.expiresDate ?? 0, graceUntil),
              revoked: Boolean(tx.revocationDate),
              signedAt: tx.signedDate ?? 0,
            }
          : { productId: old.productId, environment: old.environment, until: old.until, revoked: old.revoked, signedAt: old.signedAt }),
        updatedAt: now(),
      }
      t.set(ref, next)
      return { before: old?.uid ?? null, sub: next }
    })
  }

  /** Makes the account's plan match what was bought. Answers whether an App Store plan is running. */
  async function sync(uid) {
    const mine = await subs.where('uid', '==', uid).get()
    const running = mine.docs.filter(d => runs(d.data()))
    const user = db.collection('users').doc(uid)
    const tier = (await user.get()).data()?.tier ?? null
    const paid = tier === 'premium' || tier === 'ai'

    if (running.length && !paid && tier !== 'tester') {
      await user.set({ tier: 'premium' }, { merge: true })
      await running[0].ref.update({ gaveTier: true })
    }
    if (!running.length) {
      const gave = mine.docs.filter(d => d.data().gaveTier)
      if (gave.length && paid) await user.set({ tier: await handTier(db, uid, now()) }, { merge: true })
      await Promise.all(gave.map(d => d.ref.update({ gaveTier: false })))
    }
    return running.length > 0
  }

  /** The plan moved to another account (same Apple account, other login): the first one gives it back. */
  async function moveAway(originalTransactionId, from) {
    const ref = subs.doc(String(originalTransactionId))
    const gave = (await ref.get()).data()?.gaveTier
    if (!gave) return
    await ref.update({ gaveTier: false })
    const others = (await subs.where('uid', '==', from).get()).docs.filter(d => runs(d.data()))
    if (others.length) await others[0].ref.update({ gaveTier: true })
    else await db.collection('users').doc(from).set({ tier: await handTier(db, from, now()) }, { merge: true })
  }

  async function purchase(req, res) {
    const header = req.headers.authorization ?? ''
    const account = header.startsWith('Bearer ') ? await verifyToken(header.slice(7)).catch(() => null) : null
    if (!account) return res.status(401).json({ error: 'sign_in_required' })
    const proof = req.body?.proof
    if (typeof proof !== 'string' || !proof || proof.length > 20_000) return res.status(400).json({ error: 'bad_purchase' })

    try {
      const checked = await verified(verifiers, v => v.verifyAndDecodeTransaction(proof))
      const tx = checked?.data
      if (!tx || !PRODUCTS.has(tx.productId) || !tx.originalTransactionId) return res.status(400).json({ error: 'bad_purchase' })
      const { before, sub } = await remember(tx, { uid: account.uid })
      if (before && before !== account.uid) await moveAway(tx.originalTransactionId, before)
      const active = await sync(account.uid)
      res.json({ active, until: new Date(sub.until).toISOString() })
    } catch (err) {
      console.error('[apple] purchase not checked:', err?.status ?? '', err?.message)
      res.status(503).json({ error: 'try_again' })
    }
  }

  // Anything but a 200 makes Apple send the message again later.
  async function notifications(req, res) {
    const signed = req.body?.signedPayload
    if (typeof signed !== 'string' || !signed) return res.status(400).json({ error: 'bad_notification' })
    try {
      const checked = await verified(verifiers, v => v.verifyAndDecodeNotification(signed))
      if (!checked) return res.status(400).json({ error: 'bad_notification' })
      const { data } = checked.data
      if (data?.signedTransactionInfo) {
        const tx = await checked.verifier.verifyAndDecodeTransaction(data.signedTransactionInfo)
        const renewal = data.signedRenewalInfo ? await checked.verifier.verifyAndDecodeRenewalInfo(data.signedRenewalInfo) : null
        if (PRODUCTS.has(tx.productId) && tx.originalTransactionId) {
          const { sub } = await remember(tx, {
            graceUntil: renewal?.gracePeriodExpiresDate ?? 0,
            renews: renewal?.autoRenewStatus === undefined ? undefined : renewal.autoRenewStatus === 1,
          })
          if (sub.uid) await sync(sub.uid)
        }
      }
      res.json({ ok: true })
    } catch (err) {
      console.error('[apple] notification not handled:', err?.status ?? '', err?.message)
      res.status(503).json({ error: 'try_again' })
    }
  }

  return { purchase, notifications, sync }
}
