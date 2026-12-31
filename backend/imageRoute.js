/**
 * POST /dream-image — a picture made from a dream (Higgsfield, or a fallback: pictureMakers.js), kept in our own storage.
 *
 * Header: Authorization: Bearer <Firebase ID token>
 * Body:   { dreamId, transcript, title?, style?, skip? }  skip: testers only, leaves one maker out to try the fallback
 * Reply:  { imageUrl, provider }
 */
import { ImageError } from './higgsfield.js'
import { isStyle } from './pictureStyles.js'
import { isTester } from './analyzeRoute.js'

const MAX_CHARS = 20000
const PER_DAY = Number(process.env.DREAM_IMAGES_PER_DAY ?? 5)
const STATUS = { config: 503, busy: 503, upstream: 502, bad_output: 502, timeout: 504, refusal: 422 }

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} deps.verifyToken
 * @param {(uid: string) => Promise<string|null>} [deps.getTier]
 * @param {(uid: string, day: string) => Promise<number>} deps.getUsage
 * @param {(uid: string, day: string) => Promise<void>} deps.addUsage
 * @param {(uid: string) => Promise<boolean>} [deps.takeExtra]  uses one picture from inviting friends, false when there is none
 * @param {(uid: string) => Promise<void>} [deps.returnExtra]  gives it back when the picture didn't come out
 * @param {(dream: {transcript: string, title?: string, dreamId: string}, opts?: {skip?: string, tester?: boolean}) => Promise<string|{url: string, provider: string}>} deps.generate  the new picture
 * @param {(url: string, uid: string, dreamId: string) => Promise<string>} deps.keep  copies it to lasting storage, returns that URL
 * @param {() => boolean} deps.configured
 */
export function imageHandler({ verifyToken, getTier = async () => null, getUsage, addUsage, takeExtra = async () => false, returnExtra = async () => {}, generate, keep, configured }) {
  return async (req, res) => {
    if (!configured()) return res.status(503).json({ error: 'image_not_connected' })

    const header = req.headers?.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    const account = token ? await Promise.resolve().then(() => verifyToken(token)).catch(() => null) : null
    if (!account) return res.status(401).json({ error: 'sign_in_required' })
    const { uid } = account

    const { dreamId, transcript, title, style } = req.body ?? {}
    if (typeof transcript !== 'string' || transcript.trim().length < 3) return res.status(400).json({ error: 'empty_dream' })
    if (transcript.length > MAX_CHARS) return res.status(413).json({ error: 'dream_too_long' })
    const id = typeof dreamId === 'string' && /^[\w-]{1,80}$/.test(dreamId) ? dreamId : null
    if (!id) return res.status(400).json({ error: 'no_dream' })

    const day = new Date().toISOString().slice(0, 10)
    const [tier, used] = await Promise.all([getTier(uid).catch(() => null), getUsage(uid, day)])
    const tester = isTester(tier)
    // Past today's pictures: a tester goes on, others use the ones they got for inviting friends
    const past = used >= PER_DAY && !tester
    if (past && !(await takeExtra(uid).catch(() => false))) return res.status(429).json({ error: 'image_daily_limit' })

    try {
      const skip = tester && typeof req.body.skip === 'string' ? req.body.skip : undefined
      const result = await generate({ transcript: transcript.trim(), title: typeof title === 'string' ? title.slice(0, 120) : undefined, dreamId: `${uid}:${id}`, ...(isStyle(style) && { style }) }, tester ? { tester, ...(skip && { skip }) } : undefined)
      const { url: made, provider } = typeof result === 'string' ? { url: result, provider: 'higgsfield' } : result
      console.log(`[dream-image] ${uid}: made by ${provider}`)
      // Higgsfield deletes its copy after about a week; keep our own. If that fails, the week-long link still works today.
      // A picture that came as data (OpenAI) has no link of its own, so then there is no picture.
      const imageUrl = await keep(made, uid, id).catch(err => {
        if (made.startsWith('data:')) throw new ImageError('bad_output', `could not keep the ${provider} picture: ${err.message}`)
        console.warn(`[dream-image] ${uid}: could not keep the picture, using ${provider}'s link:`, err.message)
        return made
      })
      await addUsage(uid, day)
      return res.json({ imageUrl, provider })
    } catch (err) {
      if (past) await returnExtra(uid).catch(() => {})
      if (err instanceof ImageError) {
        console.warn(`[dream-image] ${uid}: ${err.code} ${err.message}`)
        return res.status(STATUS[err.code] ?? 500).json({ error: `image_${err.code}` })
      }
      console.error('[dream-image] unexpected error:', err)
      return res.status(500).json({ error: 'server_error' })
    }
  }
}

/** DELETE /dream-image/:dreamId — the dream is gone from the journal, so its picture goes too. */
export function forgetImageHandler({ verifyToken, forget, configured }) {
  return async (req, res) => {
    if (!configured()) return res.status(503).json({ error: 'image_not_connected' })
    const header = req.headers?.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    const account = token ? await Promise.resolve().then(() => verifyToken(token)).catch(() => null) : null
    if (!account) return res.status(401).json({ error: 'sign_in_required' })
    if (!/^[\w-]{1,80}$/.test(req.params?.dreamId ?? '')) return res.status(400).json({ error: 'no_dream' })
    try {
      return res.json({ deleted: await forget(account.uid, req.params.dreamId) })
    } catch (err) {
      console.error('[dream-image] could not delete:', err.message)
      return res.status(502).json({ error: 'server_error' })
    }
  }
}
