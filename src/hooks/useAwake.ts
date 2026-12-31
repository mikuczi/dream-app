import { useEffect } from 'react'

/** Keeps the phone's screen on while `on` is true: a screen that goes dark ends the recording in a browser */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null, over = false
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then(l => { if (over) void l.release(); else lock = l }, () => {})
    }
    ask()
    // The browser lets go whenever the page is hidden
    document.addEventListener('visibilitychange', ask)
    return () => { over = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}) }
  }, [on])
}
