/**
 * POST /account/delete — somebody deletes their own account from Settings.
 *
 * The app can delete most of it alone (src/lib/deleteAccount.ts). This also takes what only the server
 * may touch: likes and comments elsewhere, reports, usage counts, invites and the WhatsApp link.
 * The sign-in must be fresh, so a phone left open on a table isn't enough.
 */
export const FRESH_SECONDS = 10 * 60

export function closeOwnAccount({ verifyToken, remove, now = () => Date.now() }) {
  return async (req, res) => {
    const header = req.headers?.authorization ?? ''
    if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'sign_in_required' })
    const who = await verifyToken(header.slice(7)).catch(() => null)
    if (!who) return res.status(401).json({ error: 'sign_in_required' })
    const anonymous = who.firebase?.sign_in_provider === 'anonymous'
    if (!anonymous && now() / 1000 - who.auth_time > FRESH_SECONDS) return res.status(403).json({ error: 'sign_in_again' })
    try {
      await remove(who.uid)
      return res.json({ ok: true })
    } catch (err) {
      console.error('[account] delete failed:', err)
      return res.status(500).json({ error: 'server_error' })
    }
  }
}
