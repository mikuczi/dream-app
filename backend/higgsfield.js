/**
 * One picture per dream, made by Higgsfield (https://docs.higgsfield.ai).
 *
 * Needs HF_API_KEY_ID and HF_API_KEY_SECRET (Higgsfield Console → API keys).
 * Optional: HF_IMAGE_MODEL (default meta/muse-image-2.0/text-to-image, about $0.01 a picture).
 * The key stays on this server; the app never sees it.
 */
import crypto from 'crypto'
import { isDrawn, lookFor } from './pictureStyles.js'

const API = 'https://api.higgsfield.ai'
const MODEL = process.env.HF_IMAGE_MODEL || 'meta/muse-image-2.0/text-to-image'

export class ImageError extends Error {
  constructor(code, message) { super(message); this.code = code }
}

export const imageConfigured = () => Boolean(process.env.HF_API_KEY_ID && process.env.HF_API_KEY_SECRET)

const auth = () => ({ Authorization: `Key ${process.env.HF_API_KEY_ID}:${process.env.HF_API_KEY_SECRET}` })

/** The picture prompt: the dream's own words, with the look the dreamer chose (pictureStyles.js). */
export function dreamImagePrompt({ transcript, title, style }) {
  const words = transcript.replace(/\s+/g, ' ').trim().slice(0, 1200)
  const drawn = isDrawn(style)
  return [
    `${drawn ? 'One picture made' : 'A single still frame'} from somebody's dream${title ? `, "${title}"` : ''}.`,
    `The dream, in the dreamer's words: ${words}`,
    ...(drawn
      ? ['Choose the one moment of this dream that is easiest to picture and build the whole picture from it, using only the place, the objects, the animals and the people the dream names.']
      : ['Show the one moment of this dream that is easiest to picture, as if a camera had been standing inside it:',
         'the place, the objects and, only if the dream names them, the people, seen from a little distance, nobody looking into the lens.']),
    lookFor(style),
    'No text, letters, captions, logos or watermarks anywhere in the picture.',
  ].join(' ')
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

/**
 * Makes the picture and waits for it. Returns a URL that Higgsfield keeps for about 7 days,
 * so the caller copies it somewhere lasting.
 */
export async function generateDreamImage({ transcript, title, dreamId, style }, { fetchImpl = fetch, timeoutMs = 120_000, pollMs = 2500 } = {}) {
  if (!imageConfigured()) throw new ImageError('config', 'Higgsfield keys are not set (HF_API_KEY_ID, HF_API_KEY_SECRET)')

  let submit
  try {
    submit = await fetchImpl(`${API}/${MODEL}`, {
      method: 'POST',
      headers: {
        ...auth(),
        'Content-Type': 'application/json',
        // Same dream in the same style, same request: a retry never pays twice.
        ...(dreamId && { 'Idempotency-Key': crypto.createHash('sha256').update(`dream-image:${dreamId}${style ? `:${style}` : ''}`).digest('hex').slice(0, 40) }),
      },
      body: JSON.stringify({ prompt: dreamImagePrompt({ transcript, title, style }), resolution: '1k', aspect_ratio: '4:5' }),
    })
  } catch (err) {
    throw new ImageError('upstream', `Higgsfield unreachable: ${err.message}`)
  }
  const queued = await submit.json().catch(() => ({}))
  if (submit.status === 401 || submit.status === 403) throw new ImageError('config', `Higgsfield refused the ${submit.status === 403 ? 'request (403: balance or key switched off)' : 'key (401)'}`)
  if (submit.status === 429) throw new ImageError('busy', 'Higgsfield rate limit')
  if (!submit.ok || !queued.request_id) throw new ImageError('upstream', `Higgsfield submit ${submit.status}: ${JSON.stringify(queued).slice(0, 200)}`)

  const statusUrl = queued.status_url || `${API}/requests/${queued.request_id}/status`
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    await sleep(pollMs)
    const res = await fetchImpl(statusUrl, { headers: auth() }).catch(() => null)
    if (!res?.ok) continue
    const body = await res.json().catch(() => ({}))
    if (body.status === 'completed') {
      const url = body.images?.[0]?.url
      if (!url) throw new ImageError('bad_output', 'Higgsfield finished without a picture')
      return url
    }
    if (body.status === 'nsfw') throw new ImageError('refusal', 'Higgsfield would not draw this dream')
    if (body.status === 'failed' || body.status === 'canceled') throw new ImageError('upstream', `Higgsfield ${body.status}`)
  }
  throw new ImageError('timeout', 'Higgsfield took too long')
}
