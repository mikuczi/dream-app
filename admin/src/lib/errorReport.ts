/**
 * Sends what breaks in this admin site to our own server (backend/errors.js), where the Errors page
 * shows it. Errors, rejected promises and React crashes. The same error is sent once per page load,
 * and at most 20 a load. Never in the demo or on the dev server.
 */
const BACKEND = (import.meta.env.VITE_BACKEND_URL ?? '').trim().replace(/\/+$/, '')
const ON = !import.meta.env.DEV && Boolean(BACKEND)
const sent = new Set<string>()

export function reportError(err: unknown, kind: 'error' | 'promise' | 'react' = 'error') {
  if (!ON || sent.size >= 20) return
  const e = err instanceof Error ? err : null
  const message = (e ? `${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message}` : String(err ?? 'Unknown error')).slice(0, 500)
  if (!message || sent.has(message)) return
  sent.add(message)
  try {
    void fetch(`${BACKEND}/errors`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'admin', kind, message, stack: e?.stack?.slice(0, 4000) ?? null, page: location.pathname + location.hash.replace(/\/[^/]{16,}$/, '/:id'), platform: 'web' }),
    }).catch(() => {})
  } catch { /* reporting must never break anything */ }
}

export function watchErrors() {
  if (!ON) return
  window.addEventListener('error', e => reportError(e.error ?? e.message, 'error'))
  window.addEventListener('unhandledrejection', e => reportError(e.reason, 'promise'))
}
