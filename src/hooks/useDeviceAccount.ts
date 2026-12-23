import { useEffect, useState } from 'react'
import { auth, onAuthStateChanged, signInAnonymously } from '../lib/firebase'
import { adoptGuestDreams } from './useDreams'

/**
 * For people using the app without an account: an anonymous Firebase account tied to
 * this install. It gives WhatsApp dreams somewhere to land and keeps the journal in sync.
 * If anonymous sign-in is off in Firebase, this returns null and dreams stay on the device.
 * Reinstalling the app starts a new account; sign-in with Apple later should link to it
 * (linkWithCredential) so the journal carries over.
 */
export function useDeviceAccount(enabled: boolean): string | null {
  const [uid, setUid] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !auth) { setUid(null); return }
    let active = true
    let tried = false
    const unsub = onAuthStateChanged(auth, user => {
      if (!active) return
      if (user?.isAnonymous) {
        adoptGuestDreams(user.uid) // before switching, so the journal shows them at once
        setUid(user.uid)
      } else if (!user && !tried) {
        tried = true
        signInAnonymously(auth!).catch(err => console.warn('[device account] not available:', err?.code ?? err))
      }
    })
    return () => { active = false; unsub() }
  }, [enabled])

  return uid
}
