import { useState, useCallback, useEffect, useRef } from 'react'
import type { Dream } from '../types/dream'
import {
  saveDream as fsSave,
  deleteDream as fsDelete,
  subscribeDreams,
} from '../lib/firestore'

function localKey(uid: string) {
  return `dream-journal-dreams-${uid}`
}

function loadLocalForUser(uid: string): Dream[] {
  try {
    const raw = localStorage.getItem(localKey(uid))
    if (raw) {
      const parsed = JSON.parse(raw) as Dream[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch { /* ignore */ }
  return []
}

function saveLocalForUser(uid: string, dreams: Dream[]): void {
  localStorage.setItem(localKey(uid), JSON.stringify(dreams))
}

/**
 * Moves dreams kept on this device without an account (key 'guest', or the device account given
 * in `from`) to another account, locally and in Firestore.
 */
export function adoptGuestDreams(toUid: string, from = 'guest'): void {
  const guest = loadLocalForUser(from)
  if (guest.length === 0 || from === toUid) return
  const existing = loadLocalForUser(toUid)
  const known = new Set(existing.map(d => d.id))
  const merged = [...guest.filter(d => !known.has(d.id)), ...existing]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  saveLocalForUser(toUid, merged)
  localStorage.removeItem(localKey(from))
  for (const dream of guest) {
    fsSave(toUid, dream).catch(err => console.error('[adoptGuestDreams] upload failed:', err.code, err.message))
  }
}

// localOnly: dreams stay on this device (no account, so no Firestore sync).
export function useDreams(uid?: string | null, localOnly = false) {
  const [dreams, setDreams] = useState<Dream[]>([])
  const prevUid = useRef<string | null | undefined>(undefined)

  // ── Reset to the correct user's local cache on uid change ──
  useEffect(() => {
    if (prevUid.current === uid) return
    prevUid.current = uid
    if (uid) {
      setDreams(loadLocalForUser(uid))
    } else {
      setDreams([])
    }
  }, [uid])

  // ── Firestore real-time sync when signed in ──────────
  useEffect(() => {
    if (!uid || localOnly) return
    // active flag prevents stale callbacks from a previous user's subscription
    // from overwriting the new user's data after sign-out/sign-in
    let active = true
    let hasReceivedData = false
    const unsub = subscribeDreams(uid, remoteDreams => {
      if (!active) return
      if (remoteDreams.length > 0) {
        // Firestore has real data — use it as the source of truth
        hasReceivedData = true
        setDreams(remoteDreams)
        saveLocalForUser(uid, remoteDreams)
      } else if (hasReceivedData) {
        // User deleted all their dreams — clear both
        setDreams([])
        saveLocalForUser(uid, [])
      }
      // First snapshot is empty → Firestore hasn't confirmed data yet.
      // Keep the localStorage-loaded state intact rather than blanking the screen.
    })
    return () => {
      active = false
      unsub()
    }
  }, [uid, localOnly])

  const addDream = useCallback((dream: Dream) => {
    setDreams(prev => {
      const updated = [dream, ...prev]
      if (uid) saveLocalForUser(uid, updated)
      return updated
    })
    if (uid && !localOnly) fsSave(uid, dream).catch(err => console.error('[saveDream] Firestore write failed (check rules):', err.code, err.message))
  }, [uid, localOnly])

  const getDream = useCallback(
    (id: string): Dream | undefined => dreams.find(d => d.id === id),
    [dreams]
  )

  const updateDream = useCallback((id: string, partial: Partial<Dream>) => {
    setDreams(prev => {
      const updated = prev.map(d => d.id === id ? { ...d, ...partial } : d)
      if (uid) {
        saveLocalForUser(uid, updated)
        const full = updated.find(d => d.id === id)
        if (full && !localOnly) fsSave(uid, full).catch(err => console.error('[updateDream] Firestore write failed (check rules):', err.code, err.message))
      }
      return updated
    })
  }, [uid, localOnly])

  const deleteDream = useCallback((id: string) => {
    setDreams(prev => {
      const updated = prev.filter(d => d.id !== id)
      if (uid) saveLocalForUser(uid, updated)
      return updated
    })
    if (uid && !localOnly) fsDelete(uid, id).catch(console.error)
  }, [uid, localOnly])

  return { dreams, addDream, getDream, updateDream, deleteDream }
}
