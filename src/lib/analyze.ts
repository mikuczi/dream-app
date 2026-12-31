// Asks the backend (Claude) for a reading of a dream.
import { mayUseAI } from './aiPermission'
import { t } from './i18n.ts'
import { ownPicture } from './stockPhoto'
import { auth, signInAnonymously } from './firebase'
import { endLiveReading, followReading } from './liveReading'
import { titleFromReading } from './newDream'
import type { Dream, DreamInterpretation, LensParts, ReadingClaim } from '../types/dream'
import type { DreamerForReading } from './dreamerProfile'
import type { DreamSeries } from './series'

export interface DreamReading {
  title: string
  tags: string[]
  interpretations: { framework: DreamInterpretation['framework']; text: string; parts?: LensParts }[]
  /** Only with one school: what it took to be true about them, to say yes or no to */
  claims?: ReadingClaim[]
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
  free_limit: 'You’ve used your free readings. One more comes each month, or invite a friend and you both get 10.',
  dream_too_long: 'This dream is too long to read in one go.',
  empty_dream: 'There\'s nothing to read yet.',
  refusal: 'This dream couldn\'t be read.',
  busy: 'Lots of dreams being read right now. Try again in a minute.',
  offline: 'No connection. Your dream is saved; try the reading again later.',
  server_error: 'The reading didn’t come through. Your dream is saved; try again.',
  image_not_connected: 'Dream pictures aren’t switched on yet.',
  image_daily_limit: 'That’s today’s dream pictures. More tomorrow, or invite a friend and you both get 10.',
  image_refusal: 'This dream couldn’t be pictured.',
  image_timeout: 'The picture took too long. Try again.',
  image_busy: 'Lots of pictures being made right now. Try again in a minute.',
  no_permission: 'Nothing was sent. Your dream stays in your journal.',
  astro_daily_limit: 'That’s today’s sky readings. More tomorrow.',
  no_chart: 'Add your birthday first.',
}
export const readingMessage = (code: string) =>
  t(MESSAGES[code] ?? (code.startsWith('image_') ? 'The picture didn’t come through. Try again.' : 'Something went wrong reading this dream.'))

/** Before anything goes to an AI: on the iPhone they have to have said yes. Throws when they say no. */
export async function askFirst(): Promise<void> {
  if (!(await mayUseAI(true))) throw new ReadingError('no_permission', readingMessage('no_permission'))
}

// Signed-in users use their account. People using the app without one get an
// anonymous Firebase account, which only identifies the device for daily limits.
export async function idToken(): Promise<string> {
  // Looking at the design locally against the mocked server (never part of a real build)
  if (import.meta.env.VITE_LOCAL_MOCK_API === '1') return 'local-preview'
  if (!auth) throw new ReadingError('not_connected', readingMessage('not_connected'))
  const user = auth.currentUser ?? (await signInAnonymously(auth).catch(() => null))?.user
  if (!user) throw new ReadingError('sign_in_required', readingMessage('sign_in_required'))
  return user.getIdToken()
}

/**
 * Resolves to the whole reading. While it is written, useLiveReading has the words so far.
 * With `lens`, only that school (asked for in the dream chat); `said` is what they told the reader there,
 * and `series` counts their earlier dreams.
 */
export async function requestReading(dream: Dream, dob?: string, dreamer?: DreamerForReading, lens?: DreamInterpretation['framework'], said?: string[], series?: DreamSeries): Promise<DreamReading> {
  const backend = import.meta.env.VITE_BACKEND_URL
  if (!backend) throw new ReadingError('not_connected', readingMessage('not_connected'))
  await askFirst()
  const token = await idToken()

  let res: Response
  try {
    res = await fetch(`${backend}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: dream.transcript,
        dreamDate: dream.createdAt.slice(0, 10),
        mood: dream.mood,
        lucid: dream.lucid,
        dob: dob || undefined,
        dreamer,
        lens,
        said: said?.length ? said.slice(-8) : undefined,
        series,
      }),
    })
  } catch {
    throw new ReadingError('offline', readingMessage('offline'))
  }
  // Anything that goes wrong before the first word is an ordinary reply, and so is a reading from an older server
  if (res.ok && res.body && res.headers.get('content-type')?.startsWith('text/event-stream')) {
    const last = await followReading(dream.id, res.body).catch(() => ({ error: 'offline', reading: undefined }))
    if (last.reading) {
      // The caller saves the reading next. The words so far stay until the page surely has the saved ones.
      setTimeout(() => endLiveReading(dream.id), 1000)
      return last.reading as DreamReading
    }
    endLiveReading(dream.id)
    throw new ReadingError(last.error ?? 'server_error', readingMessage(last.error ?? 'server_error'))
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const code = typeof body.error === 'string' ? body.error : 'server_error'
    throw new ReadingError(code, readingMessage(code))
  }
  return body as DreamReading
}

/** Asks the server for a picture made from the dream (Higgsfield). Resolves to the picture's address. */
export async function requestDreamImage(dream: Dream, style?: string): Promise<string> {
  const backend = import.meta.env.VITE_BACKEND_URL
  if (!backend) throw new ReadingError('image_not_connected', readingMessage('image_not_connected'))
  await askFirst()
  const token = await idToken()
  let res: Response
  try {
    res = await fetch(`${backend}/dream-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ dreamId: dream.id, transcript: dream.transcript, title: dream.title, style }),
    })
  } catch {
    throw new ReadingError('offline', readingMessage('offline'))
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok || typeof body.imageUrl !== 'string') {
    const code = typeof body.error === 'string' ? body.error : 'image_error'
    throw new ReadingError(code, readingMessage(code))
  }
  return body.imageUrl
}

/** Deletes our copy of a dream's picture, when the dream is deleted. */
export async function forgetDreamImage(dreamId: string): Promise<void> {
  const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/dream-image/${encodeURIComponent(dreamId)}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${await idToken()}` },
  })
  if (!res.ok) throw new ReadingError('server_error', readingMessage('server_error'))
}

/** The picture made from the dream (WhatsApp dreams keep theirs in thumbnailUrl). Without one, the door shows instead. */
export const dreamPicture = (dream: Pick<Dream, 'imageUrl' | 'thumbnailUrl'>) => ownPicture(dream.imageUrl) ?? ownPicture(dream.thumbnailUrl)

/** The same picture for lists, where a small one is enough. Older pictures only have the big one. */
export const smallPicture = (url: string) => url.replace(/\.big\.webp$/, '.small.webp')

/** The fields a reading adds to a saved dream. Keeps the dreamer's own title and tags first. */
export function readingToDreamPatch(dream: Dream, reading: DreamReading): Partial<Dream> {
  const now = new Date().toISOString()
  const tags = [...dream.tags]
  for (const t of reading.tags) if (!tags.some(x => x.toLowerCase() === t)) tags.push(t)
  // Firestore rejects undefined values, so optional fields are only added when present.
  const fresh = reading.interpretations.map(i => ({
    id: `${dream.id}-${i.framework}`, framework: i.framework, text: i.text, createdAt: now,
    ...(i.parts ? { parts: i.parts } : {}),
    ...(reading.claims?.length && reading.interpretations.length === 1 ? { claims: reading.claims } : {}),
  }))
  // A reading through one school sits next to the ones the dream already has
  const kept = (dream.interpretations ?? []).filter(i => !fresh.some(f => f.framework === i.framework))
  const patch: Partial<Dream> = {
    interpretations: [...kept, ...fresh],
    tags: tags.slice(0, 10),
    ...titleFromReading(dream, reading.title),
  }
  if (reading.reflection) patch.reflection = reading.reflection
  if (reading.supportNote) patch.supportNote = reading.supportNote
  return patch
}
