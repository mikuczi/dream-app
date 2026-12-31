/**
 * More pictures for a dream that is already shared: the dashboard's "Add 2 pictures" (Miki, 31 Dec 2026).
 *
 * Made only from the words the author shared to the wall, never from the private dream. Each picture gets its own
 * part of the dream, the way the app does it for a dream told for over three minutes (src/lib/scenes.ts), in the
 * picture style the author chose. They land on the post and on the author's own dream, and don't count towards
 * the author's pictures of the day.
 */
import { isStyle } from './pictureStyles.js'

export const MOST_PICTURES = 3
/** A part shorter than this doesn't carry a picture */
const LEAST = 60

/** The dream in up to `count` parts of about the same length, cut between sentences. The same as scenes() in the app. */
export function scenes(transcript, count) {
  const words = transcript.replace(/\s+/g, ' ').trim()
  const n = Math.min(count, Math.max(Math.floor(words.length / LEAST), 1))
  if (n < 2) return [transcript]
  const parts = []
  let from = 0
  for (let i = 1; i < n; i++) {
    const ideal = Math.round((words.length * i) / n), reach = Math.round(words.length / n / 3)
    let cut = -1
    for (const m of words.matchAll(/[.!?…]["”»)]?\s/g)) {
      const at = m.index + m[0].length
      if (at > from && Math.abs(at - ideal) <= reach && (cut < 0 || Math.abs(at - ideal) < Math.abs(cut - ideal))) cut = at
    }
    if (cut < 0) cut = words.indexOf(' ', ideal) + 1 || words.length
    parts.push(words.slice(from, cut).trim())
    from = cut
  }
  parts.push(words.slice(from).trim())
  return parts.filter(Boolean)
}

const links = list => (Array.isArray(list) ? list : []).filter(u => typeof u === 'string' && /^https:\/\//.test(u))
/** The pictures of a post or a dream, in order */
export const picturesOf = d => links([d?.imageUrl, ...(Array.isArray(d?.moreImages) ? d.moreImages : [])])

/**
 * @param {object} deps
 * @param {object} deps.db
 * @param {(dream: { transcript: string, title?: string, style?: string, dreamId: string }, uid: string, id: string) => Promise<string>} deps.makePicture  makes one and keeps it, returns its link
 * @returns {(postId: string, add: number) => Promise<{ added: number, pictures: string[], post: object }>}
 */
export const addPostPictures = ({ db, makePicture }) => async (postId, add) => {
  const ref = db.collection('feed').doc(postId)
  const post = (await ref.get()).data()
  const uid = post.authorId, dreamId = post.dreamId ?? postId
  const author = db.collection('users').doc(uid)
  const dreamRef = author.collection('dreams').doc(dreamId)
  // Of the author's own dream and settings only the links and the style are read
  const [[dream], [settings]] = await Promise.all([
    db.getAll(dreamRef, { fieldMask: ['imageUrl', 'moreImages'] }),
    db.getAll(author.collection('private').doc('settings'), { fieldMask: ['imageStyle'] }),
  ])
  const own = dream.exists ? picturesOf(dream.data()) : []
  const have = own.length >= picturesOf(post).length ? own : picturesOf(post)
  const total = Math.min(have.length + add, MOST_PICTURES)
  const parts = scenes(String(post.transcript ?? ''), total)
  const style = settings.exists ? settings.data()?.imageStyle : undefined
  const wanted = Array.from({ length: total - have.length }, (_, i) => have.length + i)
  const made = await Promise.allSettled(wanted.map(i => makePicture(
    { transcript: parts[i] ?? post.transcript, title: post.title, ...(isStyle(style) && { style }) }, uid, i ? `${dreamId}-${i + 1}` : dreamId,
  )))
  const fresh = made.flatMap(m => (m.status === 'fulfilled' ? [m.value] : []))
  if (wanted.length && !fresh.length) throw made[0].reason
  const pictures = [...have, ...fresh]
  if (pictures.length) {
    const fields = { imageUrl: pictures[0], moreImages: pictures.slice(1) }
    await Promise.all([ref.update(fields), dream.exists && dreamRef.update(fields)])
  }
  return { added: fresh.length, pictures, post }
}
