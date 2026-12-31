#!/usr/bin/env node
/**
 * Corrects the like and comment numbers on shared dreams. Until build 1.0 (4) and the web version of the
 * same day, liking a dream again after coming back to the feed counted again, so some numbers are too high.
 * The likes themselves are right (one per person), so they are counted. Run it once, after the new web app
 * is live; the old one keeps adding.
 *
 *   cd backend
 *   node scripts/fix-like-counts.js           # shows which, changes nothing
 *   node scripts/fix-like-counts.js --write   # does it
 *
 * Safe to run again. Uses the service account from backend/.env, like make-admin.js.
 */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function fixLikeCounts({ db }, write = false) {
  const { docs } = await db.collection('feed').get()
  const wrong = []
  for (const post of docs) {
    const real = async sub => (await db.collection(`feed/${post.id}/${sub}`).get()).docs.length
    const [likeCount, commentCount] = await Promise.all([real('likes'), real('comments')])
    const { likeCount: likes = 0, commentCount: comments = 0 } = post.data()
    if (likes === likeCount && comments === commentCount) continue
    wrong.push({ id: post.id, likes: [likes, likeCount], comments: [comments, commentCount] })
    if (write) await db.doc(`feed/${post.id}`).update({ likeCount, commentCount })
  }
  return { posts: docs.length, wrong }
}

async function main() {
  const dotenv = await import('dotenv')
  dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })
  const { db } = await import('../firebase-admin.js')
  if (!db) throw new Error('Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in backend/.env.')
  const write = process.argv.includes('--write')
  const { posts, wrong } = await fixLikeCounts({ db }, write)
  for (const w of wrong) console.log(`${w.id}: likes ${w.likes.join(' → ')}, comments ${w.comments.join(' → ')}`)
  console.log(`${wrong.length} of ${posts} shared dreams ${write ? 'corrected' : 'have a wrong number. Run again with --write to correct them'}.`)
  process.exit(0)
}

const runDirectly = (() => {
  try { return realpathSync(process.argv[1] ?? '') === fileURLToPath(import.meta.url) } catch { return false }
})()
if (runDirectly) main().catch(err => { console.error(`✗ ${err?.message ?? err}`); process.exit(1) })
