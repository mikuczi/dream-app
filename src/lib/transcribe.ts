// The careful version of a dream's words: the recording goes to our server, which has OpenAI's
// transcription model write it down and keeps nothing. Only with the person's yes (Settings → Voice).
import { Capacitor } from '@capacitor/core'
import { idToken } from './analyze'

const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined
/** Web only. In the iPhone app the phone writes the words down itself and the recording is never sent. */
export const canTranscribe = Boolean(BACKEND) && !Capacitor.isNativePlatform()

/** The words, or null if it couldn't be done (the live words are used instead). */
export async function transcribe(audio: Blob, languages: string[]): Promise<string | null> {
  if (!BACKEND) return null
  try {
    const codes = [...new Set(languages.map(l => l.split('-')[0]))].join(',')
    const res = await fetch(`${BACKEND}/transcribe?languages=${codes}`, {
      method: 'POST',
      headers: { 'Content-Type': audio.type || 'audio/mp4', Authorization: `Bearer ${await idToken()}` },
      body: audio,
      signal: AbortSignal.timeout(45_000),
    })
    if (!res.ok) throw new Error(String(res.status))
    const { text } = await res.json() as { text?: string }
    return text?.trim() || null
  } catch (err) {
    console.warn('[transcribe] using the live words instead:', (err as Error).message)
    return null
  }
}
