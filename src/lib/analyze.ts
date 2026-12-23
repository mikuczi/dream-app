// Asks the backend (Claude) for a reading of a dream.
import { auth, signInAnonymously } from './firebase'
import type { Dream, DreamInterpretation } from '../types/dream'

export interface DreamReading {
  title: string
  tags: string[]
  interpretations: { framework: DreamInterpretation['framework']; text: string }[]
  reflection: string
  supportNote: string
  remaining: number
}

export class ReadingError extends Error {
  constructor(public code: string, message: string) { super(message) }
}

const MESSAGES: Record<string, string> = {
  not_connected: 'Dream reading isn\'t connected yet.',
  sign_in_required: 'Sign in to have your dreams read.',
  daily_limit: 'You\'ve used today\'s dream readings. More tomorrow.',
  free_limit: 'You\'ve used your free readings. You get one more at the start of each month.',
  dream_too_long: 'This dream is too long to read in one go.',
  empty_dream: 'There\'s nothing to read yet.',
  refusal: 'This dream couldn\'t be read.',
  busy: 'Lots of dreams being read right now. Try again in a minute.',
  offline: 'No connection. Your dream is saved; try the reading again later.',
}
export const readingMessage = (code: string) => MESSAGES[code] ?? 'Something went wrong reading this dream.'

// Signed-in users use their account. People using the app without one get an
// anonymous Firebase account, which only identifies the device for daily limits.
export async function idToken(): Promise<string> {
  if (!auth) throw new ReadingError('not_connected', readingMessage('not_connected'))
  const user = auth.currentUser ?? (await signInAnonymously(auth).catch(() => null))?.user
  if (!user) throw new ReadingError('sign_in_required', readingMessage('sign_in_required'))
  return user.getIdToken()
}

export async function requestReading(dream: Dream, dob?: string): Promise<DreamReading> {
  const backend = import.meta.env.VITE_BACKEND_URL
  if (!backend) throw new ReadingError('not_connected', readingMessage('not_connected'))
  const token = await idToken()

  let res: Response
  try {
    res = await fetch(`${backend}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: dream.transcript,
        dreamDate: dream.createdAt.slice(0, 10),
        mood: dream.mood,
        lucid: dream.lucid,
        dob: dob || undefined,
      }),
    })
  } catch {
    throw new ReadingError('offline', readingMessage('offline'))
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const code = typeof body.error === 'string' ? body.error : 'server_error'
    throw new ReadingError(code, readingMessage(code))
  }
  return body as DreamReading
}

/** The fields a reading adds to a saved dream. Keeps the dreamer's own title and tags first. */
export function readingToDreamPatch(dream: Dream, reading: DreamReading): Partial<Dream> {
  const now = new Date().toISOString()
  const tags = [...dream.tags]
  for (const t of reading.tags) if (!tags.some(x => x.toLowerCase() === t)) tags.push(t)
  // Firestore rejects undefined values, so optional fields are only added when present.
  const patch: Partial<Dream> = {
    interpretations: reading.interpretations.map(i => ({
      id: `${dream.id}-${i.framework}`, framework: i.framework, text: i.text, createdAt: now,
    })),
    tags: tags.slice(0, 10),
  }
  if (reading.reflection) patch.reflection = reading.reflection
  if (reading.supportNote) patch.supportNote = reading.supportNote
  return patch
}
