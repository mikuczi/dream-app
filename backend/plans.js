/**
 * Whose plan comes from where, and until when.
 *
 * users/{uid}.tier is what the app and the reading limits look at. Behind it there can be:
 *   plan_grants/{uid}               given by hand in the admin dashboard: { uid, tier, until, at, by, label, greetedAt }
 *                                   greetedAt: when the app showed them what they got (planRoute.js), missing until then
 *   apple_subscriptions/{id}        bought in the iPhone app (apple.js)
 *   stripe_subscriptions/{id}       bought on the web: { uid, period: 'month' | 'year', since, until, renews, test, revoked }
 *                                   Nothing writes these yet, because paying on the web isn't built.
 * `until` is in ms; null in a grant means it has no end. A tier without any of these was given by hand
 * before end dates existed.
 *
 * There is no timer. A plan given for a set time ends when somebody looks: the person opens the app or
 * asks for a reading, or staff open the dashboard.
 */
const DAY = 864e5

/** If Apple's message about a renewal is late, nobody should lose their plan over it. */
export const STORE_SLACK_MS = 3 * DAY

/** In euros, as decided on 28 December 2026. The app's own src/lib/plan.ts gets them with the paywall. */
export const PRICES = { month: 2.99, year: 29.99 }

export const storeRuns = (sub, now = Date.now()) => !sub.revoked && sub.until + STORE_SLACK_MS > now
const grantRuns = (grant, now) => Boolean(grant) && (grant.until == null || grant.until > now)

/** The plan somebody has by hand right now, or null. */
export async function handTier(db, uid, now = Date.now()) {
  const grant = (await db.collection('plan_grants').doc(uid).get()).data()
  return grantRuns(grant, now) ? grant.tier : null
}

/** Every subscription in the same shape, whichever shop it's from. */
const fromApple = s => ({
  source: 'apple', uid: s.uid ?? null, period: String(s.productId).endsWith('.year') ? 'year' : 'month',
  since: s.since ?? null, until: s.until ?? 0, renews: s.renews ?? null, revoked: Boolean(s.revoked),
  test: s.environment !== 'Production', // TestFlight and App Review: no money
})
const fromStripe = s => ({
  source: 'stripe', uid: s.uid ?? null, period: s.period === 'year' ? 'year' : 'month',
  since: s.since ?? null, until: s.until ?? 0, renews: s.renews ?? null, revoked: Boolean(s.revoked), test: Boolean(s.test),
})
const iso = ms => (ms == null || ms === 0 ? null : new Date(ms).toISOString())

/** What the dashboard shows for one person: the plan they have now, or null. */
export function describePlan({ tier, grant, subs = [] }, now = Date.now()) {
  const bought = subs.filter(s => storeRuns(s, now)).sort((a, b) => b.until - a.until)[0]
  if (bought) {
    return {
      tier: tier ?? 'premium', source: bought.source, period: bought.period, test: bought.test,
      since: iso(bought.since), until: iso(bought.until), by: null,
      status: bought.until <= now ? 'late' : bought.renews === false ? 'ending' : 'running',
    }
  }
  if (!tier) return null
  const given = grantRuns(grant, now) ? grant : null
  return {
    tier, source: 'hand', period: null, test: false,
    since: given?.at ?? null, until: iso(given?.until), by: given?.by?.email ?? null,
    status: given?.until ? 'ending' : 'running',
    // Only for a plan given here: did the app show them what they got? Null: not yet
    ...(given ? { greetedAt: given.greetedAt ?? null } : {}),
  }
}

/** A subscription that is over, in the same shape. */
export const describeEnded = s => ({
  tier: null, source: s.source, period: s.period, test: s.test, since: iso(s.since), until: iso(s.until), by: null,
  status: s.revoked ? 'refunded' : 'ended',
})

/**
 * @param {object} deps
 * @param {(uid: string) => Promise<unknown>} deps.syncStore makes the tier follow a store plan (apple.js)
 */
export function createPlans({ db, FieldValue, syncStore = async () => {}, now = Date.now }) {
  const grants = db.collection('plan_grants')
  const users = db.collection('users')
  const stamp = tier => ({ tier, _updatedAt: FieldValue.serverTimestamp() })

  /** Ends a plan given for a set time once that time is over. True if it did. */
  async function endIfOver(uid) {
    const ended = await db.runTransaction(async tx => {
      const grant = (await tx.get(grants.doc(uid))).data()
      if (!grant || grantRuns(grant, now())) return null
      const tier = (await tx.get(users.doc(uid))).data()?.tier ?? null
      tx.delete(grants.doc(uid))
      if (tier === grant.tier) tx.set(users.doc(uid), stamp(null), { merge: true })
      return grant
    })
    if (!ended) return false
    await db.collection('admin_log').add({
      at: new Date(now()).toISOString(),
      action: 'user.plan_ended',
      actor: { uid: null, email: null, role: 'system' },
      target: { type: 'user', id: uid, label: ended.label ?? uid },
      targetUid: uid,
      details: { from: ended.tier, until: iso(ended.until) },
    }).catch(err => console.error('[plans] could not log the end of a plan:', err?.message))
    return true
  }

  /** Makes one account's tier match everything we know. Safe to repeat. */
  async function settle(uid) {
    await endIfOver(uid)
    await syncStore(uid)
    const hand = await handTier(db, uid, now())
    if (hand && !(await users.doc(uid).get()).data()?.tier) await users.doc(uid).set(stamp(hand), { merge: true })
  }

  /** Everybody whose plan should be over by now. */
  async function settleDue() {
    const [given, bought] = await Promise.all([
      grants.where('until', '<=', now()).get(), // null (no end) never matches
      db.collection('apple_subscriptions').where('gaveTier', '==', true).get(),
    ])
    const due = new Set([...given.docs.map(d => d.id), ...bought.docs.map(d => d.data()).filter(s => s.uid && !storeRuns(s, now())).map(s => s.uid)])
    for (const uid of due) await settle(uid)
    return due.size
  }

  async function bought(uid) {
    const of = name => uid ? db.collection(name).where('uid', '==', uid) : db.collection(name)
    const [apple, stripe] = await Promise.all([of('apple_subscriptions').get(), of('stripe_subscriptions').get()])
    return [...apple.docs.map(d => fromApple(d.data())), ...stripe.docs.map(d => fromStripe(d.data()))]
  }

  return {
    settle,
    settleDue,
    /** All subscriptions, or one person's. */
    bought,
    grant: async uid => (await grants.doc(uid).get()).data() ?? null,
    grants: async () => new Map((await grants.get()).docs.map(d => [d.id, d.data()])),

    /** Gives a plan until `until` (ms, or null for no end), or takes it away with tier null. */
    async give(uid, { tier, until = null }, { by, label }) {
      if (tier) {
        // A new end date for the same plan is no news, so they aren't greeted twice
        const old = (await grants.doc(uid).get()).data()
        const greetedAt = grantRuns(old, now()) && old.tier === tier ? old.greetedAt : null
        await grants.doc(uid).set({ uid, tier, until, at: new Date(now()).toISOString(), by, label, ...(greetedAt ? { greetedAt } : {}) })
      } else await grants.doc(uid).delete()
      await users.doc(uid).set(stamp(tier), { merge: true })
      if (!tier) await syncStore(uid) // a plan they pay for themselves stays
    },

    /** For the app: the plan right now, and one given to them that they haven't been told about yet. */
    async mine(uid) {
      await settle(uid)
      const [user, grant] = await Promise.all([users.doc(uid).get(), grants.doc(uid).get()])
      const tier = user.data()?.tier ?? null, given = grant.data()
      const news = tier && grantRuns(given, now()) && !given.greetedAt && !(await bought(uid)).some(s => storeRuns(s, now()))
      return { tier, gift: news ? { id: given.at, tier: given.tier, until: iso(given.until) } : null }
    },

    /** They have seen it. `id` is the one they saw, so a plan given in the meantime is still announced. */
    greeted: (uid, id) => db.runTransaction(async tx => {
      const ref = grants.doc(uid), grant = (await tx.get(ref)).data()
      if (grant && grant.at === id && !grant.greetedAt) tx.set(ref, { greetedAt: new Date(now()).toISOString() }, { merge: true })
    }),
  }
}
