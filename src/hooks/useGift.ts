// Asks our server which plan this account has and whether there is something new to show them, each time the
// app is opened or comes back. Works for accounts without a login too.
import { useEffect, useRef, useState } from 'react'
import { auth } from '../lib/firebase'
import { giftFrom, type Gift } from '../lib/gift'

const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined
/** The last welcome shown on this device, in case the server didn't hear about it */
const KEY = 'dj_greeted'
const APART_MS = 60_000

async function ask(uid: string, path: string, body?: unknown): Promise<unknown> {
  const user = auth?.currentUser
  if (!BACKEND || !user || user.uid !== uid) return null
  const headers = { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }
  const res = await fetch(`${BACKEND}${path}`, body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) })
  return res.ok ? res.json() : null
}

/** So it isn't shown again on another device. If this gets lost, `look` below says it again. */
const tellServer = (uid: string, gift: Gift) => void ask(uid, '/plan/greeted', { id: gift.id }).catch(() => {})

/** `onTier` hears the plan as it is now, so what opens and what the welcome says always agree. */
export function useGift(uid: string | null, onTier: (tier: string | null) => void): { gift: Gift | null; greeted: (gift: Gift) => void } {
  const [found, setFound] = useState<{ uid: string; gift: Gift } | null>(null)
  const tell = useRef(onTier)
  tell.current = onTier

  function greeted(gift: Gift) {
    if (!uid || localStorage.getItem(KEY) === gift.id) return
    localStorage.setItem(KEY, gift.id)
    setFound(null)
    tellServer(uid, gift)
  }

  useEffect(() => {
    if (!uid) return
    let live = true, last = 0
    const look = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < APART_MS) return
      last = Date.now()
      const answer = await ask(uid, '/plan').catch(() => null)
      if (!live || !answer) return
      const { tier } = answer as { tier?: unknown }
      if (tier === null || typeof tier === 'string') tell.current(tier)
      const gift = giftFrom(answer)
      if (gift && localStorage.getItem(KEY) === gift.id) tellServer(uid, gift)
      else setFound(gift && { uid, gift })
    }
    void look()
    document.addEventListener('visibilitychange', look)
    return () => { live = false; document.removeEventListener('visibilitychange', look) }
  }, [uid])

  return { gift: found && found.uid === uid ? found.gift : null, greeted }
}
