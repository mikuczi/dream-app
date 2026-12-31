import type { Dream, DreamMood } from '../types/dream'
import { dreamPicture } from './analyze'
import { ownPicture } from './stockPhoto'

/** A dark gradient per feeling, for a dream with no picture (same as the dream page). */
export const MOOD_ARTWORK: Record<DreamMood, string> = {
  peaceful:  'radial-gradient(ellipse at 40% 30%, #0d1a0e 0%, #050d06 50%, #020502 100%)',
  joyful:    'radial-gradient(ellipse at 60% 40%, #1a1020 0%, #0d0810 50%, #030205 100%)',
  anxious:   'radial-gradient(ellipse at 50% 50%, #1a1010 0%, #100808 50%, #050202 100%)',
  scary:     'radial-gradient(ellipse at 50% 20%, #120808 0%, #090404 50%, #020101 100%)',
  strange:   'radial-gradient(ellipse at 30% 60%, #0a0a1a 0%, #060610 50%, #020204 100%)',
}

/**
 * The picture to put on a dream's feed post: the one made from the dream.
 * Never a data: URL, which would not fit in a Firestore document.
 */
export function feedPicture(dream: Pick<Dream, 'imageUrl' | 'thumbnailUrl'> | undefined): string | undefined {
  const pic = dream && dreamPicture(dream)
  return pic && !pic.startsWith('data:') ? pic : undefined
}

/** The other pictures of a shared dream, in order: links only, like the first. */
export const morePictures = (more: string[] | undefined): string[] => (more ?? []).filter(u => !u.startsWith('data:') && ownPicture(u)).slice(0, 4)

/** CSS background for a dream card on the wall: the picture, else the feeling's gradient. */
export function wallBackground(imageUrl: string | undefined, mood: DreamMood | undefined): string {
  const own = ownPicture(imageUrl)
  if (own) return `center / cover no-repeat url("${own.replace(/"/g, '%22')}"), ${MOOD_ARTWORK[mood ?? 'strange']}`
  return MOOD_ARTWORK[mood ?? 'strange']
}

/** CSS background for my own dream in stories and lists: its picture, else its gradient. */
export const dreamBackground = (dream: Dream): string => {
  const pic = dreamPicture(dream)
  return pic || !dream.artwork ? wallBackground(pic, dream.mood) : dream.artwork
}

/** Whether a card's background is a picture, which gets the tall 4:5 shape, or only the feeling's gradient. */
export const hasPicture = (visual: string): boolean => visual.includes('url(')

const PICTURE = /url\((?:"([^"]+)"|([^")]+))\)/

/** The address of the picture in a card's background, for an <img> that can wait until it is on the screen. */
export const pictureIn = (visual: string): string | undefined => visual.match(PICTURE)?.slice(1).find(Boolean)

/** What is behind that picture: the feeling's colours, which show when it can't be loaded. */
export const behindPicture = (visual: string): string | undefined => visual.split(PICTURE).pop()?.match(/,\s*(.+)/)?.[1]
