/**
 * Copies a dream picture into our own storage, because Higgsfield deletes its copy after about 7 days.
 * Storage: the Vercel Blob store "dream-pictures" (BLOB_READ_WRITE_TOKEN, set by Vercel when the store is linked).
 * The store is public, so the random ending is what keeps a link from being guessed.
 */
import { del, list, put } from '@vercel/blob'

const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const MAX_BYTES = 20 * 1024 * 1024

export async function keepDreamImage(url, uid, dreamId, { fetchImpl = fetch, putImpl = put } = {}) {
  const res = await fetchImpl(url)
  if (!res.ok) throw new Error(`download ${res.status}`)
  const type = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase()
  if (!EXT[type]) throw new Error(`not a picture: ${type}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (!buffer.length || buffer.length > MAX_BYTES) throw new Error(`picture size ${buffer.length}`)

  const blob = await putImpl(`dream-images/${uid}/${dreamId}.${EXT[type]}`, buffer, {
    access: 'public',
    addRandomSuffix: true,
    contentType: type,
    cacheControlMaxAge: 31536000,
  })
  return blob.url
}

/** Deletes our copies: of one dream's picture, or of all of somebody's when no dream is named. Returns how many. */
export async function forgetDreamImages(uid, dreamId, { listImpl = list, delImpl = del } = {}) {
  if (!uid) throw new Error('whose pictures?')
  const prefix = `dream-images/${uid}/${dreamId ? `${dreamId}` : ''}`
  let count = 0, cursor
  do {
    const page = await listImpl({ prefix, cursor, limit: 1000 })
    // `${dreamId}.` or `${dreamId}-`: the store puts its random ending before the file type
    const urls = page.blobs.filter(b => !dreamId || /^(-[^/]*)?\.\w+$/.test(b.pathname.slice(prefix.length))).map(b => b.url)
    if (urls.length) await delImpl(urls)
    count += urls.length
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return count
}
