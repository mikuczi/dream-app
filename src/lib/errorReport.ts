// Sends what breaks in the app to our own server (backend/errors.js), where the admin dashboard shows it
// under Errors. Only the error, the screen's address without its query, the version and web or iPhone.
// Never what a dream says. The same error goes once per launch, at most 20 a launch, never in development.
import { Capacitor } from '@capacitor/core'
import { auth } from './firebase'

const BACKEND = ((import.meta.env.VITE_BACKEND_URL as string | undefined) ?? '').trim().replace(/\/+$/, '')
const VERSION = import.meta.env.VITE_APP_VERSION as string | undefined
const ON = !import.meta.env.DEV && Boolean(BACKEND)
const sent = new Set<string>()

export function reportError(err: unknown, kind: 'error' | 'promise' | 'react' = 'error'): void {
  if (!ON || sent.size >= 20) return
  const e = err instanceof Error ? err : null
  const message = (e ? `${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message}` : String(err ?? 'Unknown error')).slice(0, 500)
  // A browser extension or another site's script: "Script error." says nothing and isn't ours.
  if (!message || message === 'Script error.' || sent.has(message)) return
  sent.add(message)
  void (async () => {
    try {
      const user = auth?.currentUser
      const token = user ? await user.getIdToken().catch(() => null) : null
      await fetch(`${BACKEND}/errors`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          source: 'app', kind, message, stack: e?.stack?.slice(0, 4000) ?? null,
          page: location.pathname, version: VERSION ?? null, platform: Capacitor.isNativePlatform() ? 'ios' : 'web',
        }),
      })
    } catch { /* reporting must never break anything */ }
  })()
}

export function watchErrors(): void {
  if (!ON) return
  window.addEventListener('error', e => reportError(e.error ?? e.message, 'error'))
  window.addEventListener('unhandledrejection', e => reportError(e.reason, 'promise'))
}
