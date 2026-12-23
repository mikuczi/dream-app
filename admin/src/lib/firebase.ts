// Firebase Auth only: the admin site never reads Firestore itself. Everything goes through the
// backend's /admin/api, which checks the admin claim.
import { initializeApp } from 'firebase/app'
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut as fbSignOut,
  onAuthStateChanged, type Auth, type User,
} from 'firebase/auth'
import { DEMO } from './api'

const config = {
  apiKey: import.meta.env.VITE_FB_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FB_PROJECT_ID ?? '',
  appId: import.meta.env.VITE_FB_APP_ID ?? '',
  storageBucket: import.meta.env.VITE_FB_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FB_MESSAGING_SENDER_ID ?? '',
}

export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId)
export const auth: Auth | null = !DEMO && firebaseConfigured ? getAuth(initializeApp(config)) : null

export async function signInWithGoogle(): Promise<void> {
  if (!auth) return
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (err) {
    const code = (err as { code?: string })?.code
    if (code === 'auth/popup-blocked') return signInWithRedirect(auth, provider)
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
    throw err
  }
}

export const signOut = () => (auth ? fbSignOut(auth) : Promise.resolve())
export const watchUser = (fn: (user: User | null) => void) => (auth ? onAuthStateChanged(auth, fn) : () => {})
export type { User }
