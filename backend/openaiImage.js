/**
 * The same dream picture made by OpenAI, for when Higgsfield fails.
 *
 * Needs OPENAI_API_KEY (the one /transcribe uses). Optional: OPENAI_IMAGE_MODEL (default gpt-image-1).
 * OpenAI answers with the picture itself, so this returns a data: URL; keepDreamImage copies it to Blob like any other.
 */
import { ImageError, dreamImagePrompt } from './higgsfield.js'

export const OPENAI_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1'
export const openaiImageConfigured = () => Boolean(process.env.OPENAI_API_KEY)

export async function generateWithOpenAI({ transcript, title, style, picture }, { fetchImpl = fetch, timeoutMs = 60_000, model = OPENAI_IMAGE_MODEL } = {}) {
  if (!openaiImageConfigured()) throw new ImageError('config', 'OPENAI_API_KEY is not set')
  let res
  try {
    res = await fetchImpl('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      // 1024x1536 is OpenAI's tall size, the closest to the app's 4:5
      body: JSON.stringify({ model, prompt: dreamImagePrompt({ transcript, title, style, picture }), size: '1024x1536', quality: 'medium', n: 1 }),
    })
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new ImageError('timeout', `OpenAI ${model} took longer than ${Math.round(timeoutMs / 1000)} s`)
    throw new ImageError('upstream', `OpenAI unreachable: ${err.message}`)
  }
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 || res.status === 403) throw new ImageError('config', `OpenAI refused the key (${res.status})`)
  if (res.status === 429) throw new ImageError('busy', 'OpenAI rate limit')
  if (res.status === 400 && /moderation|safety/i.test(JSON.stringify(body.error ?? ''))) throw new ImageError('refusal', 'OpenAI would not draw this dream')
  if (!res.ok) throw new ImageError('upstream', `OpenAI ${res.status}: ${JSON.stringify(body).slice(0, 200)}`)
  const b64 = body.data?.[0]?.b64_json
  if (b64) return `data:image/png;base64,${b64}`
  if (body.data?.[0]?.url) return body.data[0].url
  throw new ImageError('bad_output', 'OpenAI finished without a picture')
}
