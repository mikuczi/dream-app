/**
 * POST /seen { platform: 'web' | 'ios', version } — the app was opened today.
 *
 * The only thing we count about using the app: which days, on the web or the iPhone, and which version.
 * No screens, no taps, nothing from a dream, and no outside service. Days are in UTC.
 *
 *   app_activity/{uid}_{day}   { uid, day, web, webVersion, ios, iosVersion }
 *   app_seen/{uid}             { uid, first, last, web, webVersion, ios, iosVersion }   web and ios = the last day there
 *
 * Both go with the account (deleteAccount in adminRoutes.js).
 */
export const PLATFORMS = ['web', 'ios']
const VERSION = /^[\w .+()-]{1,40}$/

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} deps.verifyToken
 * @param {(uid: string) => Promise<unknown>} [deps.onSeen] a good moment to check whether a plan has ended (plans.js)
 */
export function createActivity({ db, verifyToken, onSeen = async () => {}, now = Date.now }) {
  return async (req, res) => {
    const header = req.headers?.authorization ?? ''
    const who = header.startsWith('Bearer ') ? await Promise.resolve().then(() => verifyToken(header.slice(7))).catch(() => null) : null
    if (!who) return res.status(401).json({ error: 'sign_in_required' })
    const { platform } = req.body ?? {}
    if (!PLATFORMS.includes(platform)) return res.status(400).json({ error: 'bad_platform' })
    const version = VERSION.test(req.body.version ?? '') ? req.body.version : null
    const { uid } = who
    const day = new Date(now()).toISOString().slice(0, 10)

    try {
      const today = db.collection('app_activity').doc(`${uid}_${day}`)
      const known = (await today.get()).data()
      if (!known?.[platform] || known[`${platform}Version`] !== version) {
        const person = db.collection('app_seen').doc(uid)
        const first = (await person.get()).data()?.first ?? day
        await Promise.all([
          today.set({ uid, day, [platform]: true, [`${platform}Version`]: version }, { merge: true }),
          person.set({ uid, first, last: day, [platform]: day, [`${platform}Version`]: version }, { merge: true }),
        ])
      }
    } catch (err) {
      console.error('[seen]', err?.message)
      return res.status(500).json({ error: 'server_error' })
    }
    await onSeen(uid).catch(err => console.error('[seen] plan not checked:', err?.message))
    res.json({ ok: true })
  }
}
