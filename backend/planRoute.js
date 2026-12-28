/**
 * What the app asks when it opens: which plan do I have, and was I given one since last time?
 *
 *   GET  /plan           → { tier, readingsADay, gift: { id, tier, until } | null }
 *   POST /plan/greeted     { id }: the welcome for that gift was shown, so it doesn't come again on another device
 *
 * Header: Authorization: Bearer <Firebase ID token>. Also for people without a login, whose profile the app
 * doesn't read. Only ever about the person asking.
 */
import { dailyLimit } from './analyzeRoute.js'

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} deps.verifyToken
 * @param {ReturnType<import('./plans.js').createPlans>} deps.plans
 */
export function createPlanRoute({ verifyToken, plans }) {
  const answer = work => async (req, res) => {
    const header = req.headers?.authorization ?? ''
    const who = header.startsWith('Bearer ') ? await Promise.resolve().then(() => verifyToken(header.slice(7))).catch(() => null) : null
    if (!who) return res.status(401).json({ error: 'sign_in_required' })
    try {
      await work(who.uid, req, res)
    } catch (err) {
      console.error('[plan]', err?.message)
      res.status(500).json({ error: 'server_error' })
    }
  }
  return {
    show: answer(async (uid, _req, res) => {
      const { tier, gift } = await plans.mine(uid)
      res.set('Cache-Control', 'no-store').json({ tier, readingsADay: dailyLimit(tier), gift })
    }),
    greeted: answer(async (uid, req, res) => {
      const id = req.body?.id
      if (typeof id !== 'string' || !id || id.length > 40) return res.status(400).json({ error: 'bad_gift' })
      await plans.greeted(uid, id)
      res.json({ ok: true })
    }),
  }
}
