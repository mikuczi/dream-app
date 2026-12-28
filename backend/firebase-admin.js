import './env.js'
import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
} = process.env

let db = null
let adminAuth = null

if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
  // A key that was pasted wrong throws here. Without this the whole server would stop answering, /health too.
  try {
    if (!getApps().length) {
      initializeApp({
        credential: cert({
          projectId:   FIREBASE_PROJECT_ID,
          clientEmail: FIREBASE_CLIENT_EMAIL,
          privateKey:  FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      })
    }
    db = getFirestore()
    adminAuth = getAuth()
    console.log('[firebase-admin] Firestore connected')
  } catch (err) {
    console.error('[firebase-admin] The Firebase key was refused, so Firestore is off:', err.code ?? err.name)
  }
} else {
  console.warn('[firebase-admin] Missing credentials — Firestore disabled. Set FIREBASE_SERVICE_ACCOUNT, or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.')
}

export { db, adminAuth }
