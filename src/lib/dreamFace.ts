// The picture that stands for a dream in small places (a day in the calendar, a door on the map).
import type { Dream } from '../types/dream'
import { dreamPicture, smallPicture } from './analyze'
import { nightPicture } from '../data/pictureStyles'
import { themesIn } from '../data/themes'

/**
 * The dream's own picture. Without one: the app's picture for what was in the dream, in the look the person chose,
 * the same one Patterns shows. Nothing when neither exists: then the place is a plain lit door.
 */
export function dreamFace(dream: Dream, style?: string): string | undefined {
  const own = dreamPicture(dream)
  if (own) return smallPicture(own)
  const found = themesIn(`${dream.transcript.trim()} ${dream.notes ?? ''}`, dream.tags)[0]
  return found ? nightPicture(found.theme.picture, style) : undefined
}
