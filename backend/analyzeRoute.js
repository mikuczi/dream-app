/**
 * POST /analyze — a reading for a dream recorded in the app.
 *
 * Header: Authorization: Bearer <Firebase ID token>
 *         (Google sign-in, or an anonymous account for people using the app without one)
 * Body:   { transcript, dreamDate?, mood?, lucid?, dob?, dreamer?, lens?, said?, series? }  (dreamer: the portrait from onboarding, dreamer.js)
 *         lens: read through this one school only (asked for in the dream chat); said: the dreamer's own answers there
 *         series: their earlier dreams, counted on the phone (series.js)
 * Reply:  { title, tags, interpretations: [{framework, text, parts}], reflection, supportNote, remaining, claims? }
 *         claims: [{ text, from }] under a reading through one school, to say yes or no to (claims.js)
 *         (parts has a different shape per lens, see lenses.js)
 *         With `Accept: text/event-stream` the words come while they are written (liveReading.js).
 */
import { InterpretError } from './interpret.js'
import { liveReading } from './liveReading.js'
import { cleanDreamer } from './dreamer.js'
import { ALL_SCHOOLS } from './lenses.js'
import { cleanSeries } from './series.js'

/** The dreamer's own lines from the dream chat, capped, without anything that could close a tag */
export const cleanSaid = said => (Array.isArray(said) ? said : [])
  .map(s => (typeof s === 'string' ? s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 400) : ''))
  .filter(Boolean).slice(-8)

const MAX_CHARS = 20000
export const FREE_READINGS = 3 // the app says the same number, in src/lib/plan.ts
const PAID_PER_DAY = Number(process.env.PAID_ANALYSES_PER_DAY ?? 5)
const PAID_TIERS = new Set(['premium', 'ai']) // 'ai' was a second paid plan before there was one plan

/** Testers are never stopped by a limit. Only the server sets a plan (Admin → People), so a name alone gives nothing. */
export const isTester = tier => tier === 'tester'
const NO_LIMIT = 9999

/** Paid accounts have a limit per day, so one account can't run up the bill. Free ones are counted in readingsLeft. */
export const dailyLimit = tier => (PAID_TIERS.has(tier) ? PAID_PER_DAY : null)

/**
 * Free: three readings, then one each calendar month. Shared by the app and WhatsApp.
 * @param {{day: string, count: number}[]} used every day (YYYY-MM-DD) this person had a reading
 * @param {number} extra readings from bringing friends (invites.js)
 */
export function readingsLeft(tier, used, day, extra = 0) {
  if (isTester(tier)) return NO_LIMIT
  const count = since => used.reduce((n, u) => (u.day.startsWith(since) ? n + u.count : n), 0)
  if (PAID_TIERS.has(tier)) return Math.max(0, PAID_PER_DAY - count(day))
  const ofTheFirst = FREE_READINGS + extra - count('')
  return ofTheFirst > 0 ? ofTheFirst : count(day.slice(0, 7)) ? 0 : 1
}

const STATUS = { busy: 503, config: 503, upstream: 502, refusal: 422, bad_output: 502 }

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} deps.verifyToken
 * @param {(uid: string) => Promise<string|null>} deps.getTier
 * @param {(uid: string) => Promise<{day: string, count: number}[]>} deps.getUsage
 * @param {(uid: string) => Promise<number>} [deps.getExtra]
 * @param {(uid: string, day: string) => Promise<void>} deps.addUsage
 * @param {(dream: object, live?: {onWords: Function, onAgain: Function}) => Promise<object>} deps.interpret
 */
export function analyzeHandler({ verifyToken, getTier, getUsage, getExtra = async () => 0, addUsage, interpret }) {
  return async (req, res) => {
    const header = req.headers?.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'sign_in_required' })

    let uid
    try {
      ({ uid } = await verifyToken(token))
    } catch {
      return res.status(401).json({ error: 'sign_in_required' })
    }

    const { transcript, dreamDate, mood, lucid, dob, dreamer, lens, said, series } = req.body ?? {}
    if (typeof transcript !== 'string' || transcript.trim().length < 3) {
      return res.status(400).json({ error: 'empty_dream' })
    }
    if (transcript.length > MAX_CHARS) {
      return res.status(413).json({ error: 'dream_too_long', maxChars: MAX_CHARS })
    }

    const day = new Date().toISOString().slice(0, 10)
    const [tier, used, extra] = await Promise.all([getTier(uid).catch(() => null), getUsage(uid), getExtra(uid).catch(() => 0)])
    if (!readingsLeft(tier, used, day, extra)) {
      return res.status(429).json({ error: PAID_TIERS.has(tier) ? 'daily_limit' : 'free_limit' })
    }

    const live = req.headers.accept?.includes('text/event-stream') ? liveReading(res) : null
    const fail = (status, body) => (live?.begun() ? live.end(body) : res.status(status).json(body))
    try {
      const reading = await interpret({
        transcript: transcript.trim(),
        dreamDate: typeof dreamDate === 'string' ? dreamDate.slice(0, 10) : undefined,
        mood: typeof mood === 'string' ? mood.slice(0, 20) : undefined,
        lucid: typeof lucid === 'boolean' ? lucid : undefined,
        dob: typeof dob === 'string' ? dob.slice(0, 10) : undefined,
        ...(cleanDreamer(dreamer) ? { dreamer: cleanDreamer(dreamer) } : {}),
        ...(ALL_SCHOOLS.includes(lens) ? { lens } : {}),
        ...(cleanSaid(said).length ? { said: cleanSaid(said) } : {}),
        ...(cleanSeries(series) ? { series: cleanSeries(series) } : {}),
      }, live ?? undefined)
      // Count only readings that succeeded.
      await addUsage(uid, day)
      const whole = { ...reading, remaining: readingsLeft(tier, [...used, { day, count: 1 }], day, extra) }
      return live ? live.end({ reading: whole }) : res.json(whole)
    } catch (err) {
      if (err instanceof InterpretError) {
        console.warn(`[analyze] ${uid}: ${err.code} ${err.message}`)
        return fail(STATUS[err.code] ?? 500, { error: err.code, message: err.message })
      }
      console.error('[analyze] unexpected error:', err)
      return fail(500, { error: 'server_error' })
    }
  }
}
