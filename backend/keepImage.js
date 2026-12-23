/**
 * Copies a dream picture into Firebase Storage, because Higgsfield deletes its own copy after about 7 days.
 * Uses the same Firebase Admin keys as the rest of the server; the bucket is FIREBASE_STORAGE_BUCKET
 * or <project>.firebasestorage.app. The link carries a download token, like a link made by the app.
 */
import crypto from 'crypto'
import { getApps } from 'firebase-admin/app'
import { getStorage } from 'firebase-admin/storage'

export async function keepDreamImage(url, uid, dreamId, { fetchImpl = fetch } = {}) {
  if (!getApps().length) throw new Error('Firebase Admin not configured')
  const res = await fetchImpl(url)
  if (!res.ok) throw new Error(`download ${res.status}`)
  const type = res.headers.get('content-type') || 'image/jpeg'
  const buffer = Buffer.from(await res.arrayBuffer())

  const name = process.env.FIREBASE_STORAGE_BUCKET || `${process.env.FIREBASE_PROJECT_ID}.firebasestorage.app`
  const bucket = getStorage().bucket(name)
  const path = `dream-images/${uid}/${dreamId}.${type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'}`
  const token = crypto.randomUUID()
  await bucket.file(path).save(buffer, {
    contentType: type,
    resumable: false,
    metadata: { cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } },
  })
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`
}
