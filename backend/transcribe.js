/**
 * Download a WhatsApp media file and turn recordings into text with OpenAI.
 */
import axios from 'axios'
import FormData from 'form-data'

const { WHATSAPP_TOKEN } = process.env

/**
 * Download audio bytes from Meta's media endpoint.
 * Media URLs are short-lived (~5 min) so call this immediately on receipt.
 */
export async function downloadMedia(mediaId) {
  // Step 1: resolve the download URL
  const { data: meta } = await axios.get(
    `https://graph.facebook.com/v19.0/${mediaId}`,
    { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
  )

  // Step 2: download the actual bytes
  const { data: audioBuffer } = await axios.get(meta.url, {
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` },
    responseType: 'arraybuffer',
  })

  return { buffer: Buffer.from(audioBuffer), mimeType: meta.mime_type }
}

const EXTENSIONS = [['ogg', 'ogg'], ['mpeg', 'mp3'], ['mp4', 'm4a'], ['m4a', 'm4a'], ['webm', 'webm'], ['wav', 'wav']]

/** The transcription model. whisper-1 and the gpt-4o ones are switched off by OpenAI on 26 Feb 2027. */
export const MODEL = process.env.TRANSCRIBE_MODEL ?? 'gpt-transcribe'

/**
 * Write down a recording.
 * @param {Buffer} buffer
 * @param {string} [mimeType] WhatsApp sends audio/ogg, the app audio/mp4 or audio/webm
 * @param {string[]} [languages] two-letter codes the person speaks, as a hint; empty = work it out
 */
export async function transcribeAudio(buffer, mimeType, languages = [], post = axios.post) {
  const ext = EXTENSIONS.find(([type]) => mimeType?.includes(type))?.[1] ?? 'ogg'

  const form = new FormData()
  form.append('file', buffer, { filename: `voice.${ext}`, contentType: mimeType ?? 'audio/ogg' })
  form.append('model', MODEL)
  form.append('prompt', 'Someone telling a dream just after waking up. Quiet voice, long pauses.')
  for (const code of languages) form.append('languages[]', code)

  const { data } = await post('https://api.openai.com/v1/audio/transcriptions', form, {
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, ...form.getHeaders() },
    maxBodyLength: 26 * 1024 * 1024,
    timeout: 120_000,
  })
  return data.text?.trim() ?? ''
}
