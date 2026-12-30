import { translatedFields } from '../lib/i18nFields.ts'
import type { Dream } from '../types/dream'

export type DreamStage = 'transcribing' | 'reading' | 'imaging' | 'failed'

// A step that hasn't finished 10 minutes after the dream was sent isn't going to.
const STALE_MS = 10 * 60 * 1000

/** Where a dream is in processing, or null when it is ready. */
export function dreamStage(dream: Dream, readingIds?: Set<string>): DreamStage | null {
  const s = dream.status
  if (s === 'failed') return 'failed'
  if (s === 'transcribing' || s === 'reading' || s === 'imaging') {
    return Date.now() - new Date(dream.createdAt).getTime() > STALE_MS ? 'failed' : s
  }
  if (readingIds?.has(dream.id)) return 'reading'
  return null
}

export const STAGE_LABEL: Record<DreamStage, string> = {
  transcribing: 'Listening to your voice note…',
  reading: 'Reading your dream…',
  imaging: 'Painting your dream…',
  failed: 'This dream didn\'t come through. Try sending it again.',
}
translatedFields([STAGE_LABEL], ['transcribing', 'reading', 'imaging', 'failed'])
