/**
 * Copies a dream picture into our own storage, because Higgsfield deletes its copy after about 7 days.
 * Storage: the Vercel Blob store "dream-pictures" (BLOB_READ_WRITE_TOKEN, set by Vercel when the store is linked).
 * The store is public, so the random ending is what keeps a link from being guessed.
 *
 * What the picture makers send is a big file, often a megabyte or more, and the journal shows many at once. So we keep two:
 *   {dream}-{random}.big.webp     no wider than a phone screen can show
 *   {dream}-{random}.small.webp   for lists; the app works out its link from the big one's (smallPicture in src/lib/analyze.ts)
 */
import crypto from 'node:crypto'
import { del, list, put } from '@vercel/blob'

const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const MAX_BYTES = 20 * 1024 * 1024
const BIG = { width: 1320, quality: 82 } // the widest iPhone screen, in pixels
const SMALL = { width: 480, quality: 76 } // half a screen, for the journal's grid

async function shrink(picture) {
  const { default: sharp } = await import('sharp') // only here: loading it would slow down every start of the server
  const webp = ({ width, quality }) => sharp(picture).rotate().resize({ width, withoutEnlargement: true }).webp({ quality, smartSubsample: true }).toBuffer()
  const [big, small] = await Promise.all([webp(BIG), webp(SMALL)])
  return { big, small }
}

export async function keepDreamImage(url, uid, dreamId, { fetchImpl = fetch, putImpl = put } = {}) {
  const res = await fetchImpl(url)
  if (!res.ok) throw new Error(`download ${res.status}`)
  const type = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase()
  if (!EXT[type]) throw new Error(`not a picture: ${type}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (!buffer.length || buffer.length > MAX_BYTES) throw new Error(`picture size ${buffer.length}`)

  const path = `dream-images/${uid}/${dreamId}`
  const save = (name, body, contentType, addRandomSuffix = false) =>
    putImpl(name, body, { access: 'public', addRandomSuffix, contentType, cacheControlMaxAge: 31536000 })
  try {
    const { big, small } = await shrink(buffer)
    const name = `${path}-${crypto.randomBytes(18).toString('base64url')}`
    const [kept] = await Promise.all([save(`${name}.big.webp`, big, 'image/webp'), save(`${name}.small.webp`, small, 'image/webp')])
    return kept.url
  } catch (err) {
    console.warn('[keepImage] kept the picture as it came:', err.message)
    return (await save(`${path}.${EXT[type]}`, buffer, type, true)).url
  }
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
