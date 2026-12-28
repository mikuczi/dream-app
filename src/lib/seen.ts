// Tells our own server that the app was opened today: on the web or the iPhone, and which version.
// That is all we count about using the app (backend/activity.js). No screens, no taps, nothing from a dream.
import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { auth } from './firebase'

const KEY = 'dj_seen_app'
const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined
const VERSION = import.meta.env.VITE_APP_VERSION as string // set in vite.config.ts

/** Once a day for each account is enough. If it doesn't get through, the next time the app opens is early enough. */
async function tellSeen(uid: string): Promise<void> {
  const user = auth?.currentUser
  if (!BACKEND || !user || user.uid !== uid || document.visibilityState !== 'visible') return
  const today = `${uid} ${new Date().toISOString().slice(0, 10)} ${VERSION}`
  if (localStorage.getItem(KEY) === today) return
  localStorage.setItem(KEY, today) // before the request, so opening and coming back at once counts once
  try {
    const res = await fetch(`${BACKEND}/seen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ platform: Capacitor.isNativePlatform() ? 'ios' : 'web', version: VERSION }),
    })
    if (!res.ok) throw new Error(String(res.status))
  } catch {
    localStorage.removeItem(KEY)
  }
}

/** `uid` is the account in use, signed in or this phone's own. Null: nobody yet, so nothing is counted. */
export function useSeen(uid: string | null): void {
  useEffect(() => {
    if (!uid || import.meta.env.DEV) return
    const seen = () => void tellSeen(uid)
    seen()
    document.addEventListener('visibilitychange', seen) // an app left open overnight
    return () => document.removeEventListener('visibilitychange', seen)
  }, [uid])
}
