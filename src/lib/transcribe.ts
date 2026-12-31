// The careful version of a dream's words: the recording goes to our server, which has OpenAI's
// transcription model write it down and keeps nothing. On the web this always happens; nobody is asked to
// choose between two versions (Miki, 28 Dec 2026). The privacy policy says so ("Your voice").
import { Capacitor } from '@capacitor/core'
import { idToken } from './analyze'

const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined
/** Web only. In the iPhone app the phone writes the words down itself and the recording is never sent. */
export const canTranscribe = Boolean(BACKEND) && !Capacitor.isNativePlatform()

let asked: Promise<boolean> | null = null, askedAt = 0
/** Can our server write speech down right now? Asked when a recording starts, because it needs OpenAI's key. */
export function serverWritesDown(): Promise<boolean> {
  if (!canTranscribe) return Promise.resolve(false)
  // "No" is only believed for a minute: the server may have got its key since
  if (asked && Date.now() - askedAt > 60_000) void asked.then(can => { if (!can) asked = null })
  if (!asked) askedAt = Date.now()
  return asked ??= fetch(`${BACKEND}/health`, { signal: AbortSignal.timeout(2500) })
    .then(async r => (await r.json() as { transcripts?: boolean }).transcripts === true)
    .catch(() => { asked = null; return false }) // no connection: ask again next time
}

async function send(audio: Blob, languages: string[], extra: string, patience: number): Promise<string | null> {
  if (!BACKEND) return null
  try {
    const codes = [...new Set(languages.map(l => l.split('-')[0]))].join(',')
    const res = await fetch(`${BACKEND}/transcribe?languages=${codes}${extra}`, {
      method: 'POST',
      headers: { 'Content-Type': audio.type || 'audio/mp4', Authorization: `Bearer ${await idToken()}` },
      body: audio,
      signal: AbortSignal.timeout(patience),
    })
    if (!res.ok) throw new Error(String(res.status))
    const { text } = await res.json() as { text?: string }
    return text?.trim() || null
  } catch (err) {
    console.warn('[transcribe] using the live words instead:', (err as Error).message)
    return null
  }
}

/** The words, or null if it couldn't be done (the live words are used instead). */
export const transcribe = (audio: Blob, languages: string[]) => send(audio, languages, '', 90_000)

/** One phrase, while the person is still talking. Null when it didn't come through. */
export const transcribePiece = (audio: Blob, languages: string[]) => send(audio, languages, '&piece=1', 12_000)
