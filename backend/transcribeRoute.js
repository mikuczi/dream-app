/**
 * POST /transcribe?languages=en,pl — writes down a dream recorded in the app.
 *
 * Header: Authorization: Bearer <Firebase ID token>, Content-Type: audio/mp4 | audio/webm | ...
 * Body:   the recording itself (not JSON)
 * Reply:  { text }
 *
 * With &piece=1 the body is one phrase of a few seconds, sent while the person is still talking, so the
 * words can appear on the screen in browsers that can't write speech down themselves. Pieces are small and
 * have their own daily limit, so they never use up the full recordings.
 *
 * The recording is passed on to be written down and is never stored or logged here.
 */
import express from 'express'
import { isTester } from './analyzeRoute.js'

export const MAX_BYTES = 24 * 1024 * 1024 // OpenAI accepts 25 MB
export const MAX_PIECE_BYTES = 512 * 1024 // about 10 seconds in any browser
const PER_DAY = Number(process.env.TRANSCRIPTIONS_PER_DAY ?? 5)
const PIECES_PER_DAY = Number(process.env.TRANSCRIPTION_PIECES_PER_DAY ?? 150) // about 10 minutes of talking

export const audioBody = express.raw({ type: ['audio/*', 'video/mp4', 'video/webm'], limit: MAX_BYTES })

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} deps.verifyToken
 * @param {(uid: string) => Promise<string|null>} [deps.getTier]
 * @param {(uid: string, day: string) => Promise<number>} deps.getUsage
 * @param {(uid: string, day: string) => Promise<void>} deps.addUsage
 * @param {(buffer: Buffer, mimeType: string, languages: string[]) => Promise<string>} deps.transcribe
 */
export function transcribeHandler({ verifyToken, getTier = async () => null, getUsage, addUsage, transcribe }) {
  return async (req, res) => {
    const header = req.headers?.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    const account = token ? await Promise.resolve().then(() => verifyToken(token)).catch(() => null) : null
    if (!account) return res.status(401).json({ error: 'sign_in_required' })

    if (!Buffer.isBuffer(req.body) || req.body.length < 200) return res.status(400).json({ error: 'no_audio' })

    const piece = req.query?.piece === '1'
    if (piece && req.body.length > MAX_PIECE_BYTES) return res.status(413).json({ error: 'piece_too_long' })
    const limit = piece ? PIECES_PER_DAY : PER_DAY

    const languages = String(req.query?.languages ?? '').split(',')
      .map(l => l.trim().toLowerCase()).filter(l => /^[a-z]{2,3}$/.test(l)).slice(0, 5)

    const day = new Date().toISOString().slice(0, 10) + (piece ? '_pieces' : '')
    try {
      if (await getUsage(account.uid, day) >= limit && !isTester(await getTier(account.uid).catch(() => null))) return res.status(429).json({ error: 'daily_limit', limit })
      // Counted before the work, so many requests at once can't slip past the limit.
      await addUsage(account.uid, day)
      const text = await transcribe(req.body, String(req.headers['content-type']).split(';')[0], languages)
      return res.json({ text })
    } catch (err) {
      // Log what went wrong, never what was said.
      console.error('[transcribe] failed:', err?.response?.status ?? '', err?.response?.data?.error?.code ?? err?.code ?? err?.name)
      return res.status(502).json({ error: 'upstream' })
    }
  }
}
