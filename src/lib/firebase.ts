// ─────────────────────────────────────────────────────────
// Firebase config — paste your values from:
// Firebase Console → Project Settings → Your apps → Web app
// ─────────────────────────────────────────────────────────
import { Capacitor } from '@capacitor/core'
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut as fbSignOut, onAuthStateChanged, type User as FBUser } from 'firebase/auth'
// signInWithPopup kept for potential future use
import { connectFirestoreEmulator, initializeFirestore, getFirestore, doc, setDoc, collection, query, getDocs, deleteDoc, onSnapshot, serverTimestamp, orderBy, where, limit, getDoc, updateDoc, increment, arrayUnion, writeBatch } from 'firebase/firestore'

// Google sign-in runs on our own domain: vercel.json proxies /__/auth/* to
// dream-app-42fba.firebaseapp.com. With the default firebaseapp.com authDomain the
// popup and the hidden auth iframe sit on another site, so Chrome partitions their
// storage and the popup result never reaches the app (stuck on "Signing in…").
// The app on a phone's Home Screen needs this most: it signs in with a full-page redirect, and
// Safari drops the answer when it comes back from another site.
// Every host here needs https://<host>/__/auth/handler in the redirect URIs of the Google login client
// (Google Cloud Console → Credentials). Without it Google refuses the login with redirect_uri_mismatch,
// so check that first: node scripts/check-login.mjs
const SAME_SITE_AUTH_HOSTS: string[] = ['app.speakwithdreams.com', 'speakwithdreams.vercel.app']
// Values pasted into a dashboard can carry a stray line break, which breaks the project name.
const env = (v: unknown) => String(v ?? '').trim()
const authDomain =
  typeof window !== 'undefined' && SAME_SITE_AUTH_HOSTS.includes(window.location.hostname)
    ? window.location.hostname
    : env(import.meta.env.VITE_FB_AUTH_DOMAIN)

const firebaseConfig = {
  apiKey:            env(import.meta.env.VITE_FB_API_KEY),
  authDomain,
  projectId:         env(import.meta.env.VITE_FB_PROJECT_ID),
  storageBucket:     env(import.meta.env.VITE_FB_STORAGE_BUCKET),
  messagingSenderId: env(import.meta.env.VITE_FB_MESSAGING_SENDER_ID),
  appId:             env(import.meta.env.VITE_FB_APP_ID),
}

const CONFIGURED = Boolean(firebaseConfig.apiKey)

const app  = CONFIGURED ? initializeApp(firebaseConfig) : null
// In the iPhone app Firebase's popup helper would load a Google page that never answers there and
// hold up every sign-in, so it is left out. Signing in goes through src/lib/nativeSignIn.ts instead.
const auth = !app ? null
  : Capacitor.isNativePlatform() ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
  : getAuth(app)

// Firestore is optional — only initialised if the project has it enabled
let db: ReturnType<typeof getFirestore> | null = null
try {
  if (app) {
    // Optional fields left empty (undefined) are skipped instead of failing the whole save.
    db = initializeFirestore(app, { ignoreUndefinedProperties: true })
    console.log('[firebase] Firestore initialised ✓')
  }
} catch (err) {
  console.error('[firebase] Firestore failed to initialise — running localStorage-only:', err)
}

// Testing on this computer only: `vite --mode emulators` with VITE_EMULATORS=1 talks to the Firebase emulators
// (npx firebase-tools emulators:start --only auth,firestore), never to the real database
if (import.meta.env.DEV && import.meta.env.VITE_EMULATORS === '1') {
  if (auth) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  if (db) connectFirestoreEmulator(db, '127.0.0.1', 8085)
}

const VAPID_KEY = import.meta.env.VITE_FB_VAPID_KEY ?? ''

/** This browser's address for notifications. The code for it is only fetched here, because few people need it. */
export async function getFcmToken(): Promise<string | null> {
  if (!app || !VAPID_KEY || !('serviceWorker' in navigator)) return null
  try {
    const [{ getMessaging, getToken }, sw] = await Promise.all([import('firebase/messaging'), navigator.serviceWorker.ready])
    return await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: sw })
  } catch {
    return null // not on this browser
  }
}

export { auth, db, CONFIGURED }
export type { FBUser }
export { signInAnonymously, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, fbSignOut, onAuthStateChanged }
export { doc, setDoc, collection, query, getDocs, deleteDoc, onSnapshot, serverTimestamp, orderBy, where, limit, getDoc, updateDoc, increment, arrayUnion, writeBatch }
