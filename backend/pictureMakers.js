/**
 * Who draws a dream picture, in order. The first that answers wins; when one fails or is too slow, the next one tries.
 *
 * 1. Higgsfield, the usual model (Muse Image 2.0), up to 60 s
 * 2. OpenAI gpt-image, only when OPENAI_API_KEY is set
 * 3. Higgsfield, a second model (Recraft V4.1)
 * For testers (or everybody, IMAGINE_PICTURES) Claude imagines the picture first: imagine.js.
 * All of them share one budget (115 s), so the whole request still ends inside the Vercel function's time.
 * Every one gets the same prompt and the same look (pictureStyles.js).
 */
import { BACKUP_MODEL, ImageError, MODEL, generateDreamImage, imageConfigured } from './higgsfield.js'
import { generateWithOpenAI, openaiImageConfigured } from './openaiImage.js'
import { imagineDream, imagines } from './imagine.js'

export const BUDGET_MS = 115_000

/** @typedef {{ name: string, ready: () => boolean, maxMs: number, make: (dream: object, opts: { timeoutMs: number }) => Promise<string> }} Maker */

/** @returns {Maker[]} */
export const defaultMakers = () => [
  { name: 'higgsfield', ready: imageConfigured, maxMs: 60_000, make: (d, o) => generateDreamImage(d, { ...o, model: MODEL }) },
  { name: 'openai', ready: openaiImageConfigured, maxMs: 60_000, make: (d, o) => generateWithOpenAI(d, o) },
  { name: 'higgsfield-backup', ready: imageConfigured, maxMs: 50_000, make: (d, o) => generateDreamImage(d, { ...o, model: BACKUP_MODEL }) },
]

/** True when at least one maker can draw. */
export const anyMakerReady = (makers = defaultMakers()) => makers.some(m => m.ready())

/**
 * @param {object} dream  { transcript, title?, dreamId, style? }
 * @param {object} [opts]
 * @param {Maker[]} [opts.makers]
 * @param {string} [opts.skip]  a maker left out on purpose (testers forcing the fallback)
 * @param {boolean} [opts.tester]
 * @param {(dream: object) => Promise<string|null>} [opts.imagine]  what to draw, or null to draw from the dream's own words
 * @returns {Promise<{ url: string, provider: string, tried: string[] }>}
 */
export async function makeDreamImage(dream, { makers = defaultMakers(), budgetMs = BUDGET_MS, skip, tester = false, imagine = imagineDream, now = Date.now, log = console.warn } = {}) {
  const until = now() + budgetMs
  if (imagines(tester)) {
    const picture = await imagine(dream).catch(err => { log(`[dream-image] not imagined: ${err.message}`); return null })
    if (picture) dream = { ...dream, picture }
  }
  const failures = []
  for (const maker of makers) {
    if (maker.name === skip || !maker.ready()) continue
    const left = until - now()
    if (left < 5_000) break
    try {
      const url = await maker.make(dream, { timeoutMs: Math.min(maker.maxMs, left) })
      return { url, provider: maker.name, tried: [...failures.map(f => f.name), maker.name] }
    } catch (err) {
      const code = err instanceof ImageError ? err.code : 'upstream'
      failures.push({ name: maker.name, code })
      log(`[dream-image] ${maker.name} failed (${code}): ${err.message}`)
    }
  }
  if (!failures.length) throw new ImageError('config', 'no picture maker is set up')
  // Say what went wrong in the way that helps most: a refusal stays a refusal, otherwise the last reason
  const code = failures.some(f => f.code === 'refusal') && failures.every(f => f.code === 'refusal' || f.code === 'config') ? 'refusal' : failures.at(-1).code
  throw new ImageError(code, `every picture maker failed: ${failures.map(f => `${f.name} ${f.code}`).join(', ')}`)
}
