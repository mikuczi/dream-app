import { StrictMode, useEffect, useSyncExternalStore } from 'react'
import { onUiLang, uiLang } from './lib/i18n'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import './styles/system.css'
import { App } from './App'
import { Crash } from './components/Crash'
import { watchErrors } from './lib/errorReport'
import { appStarted } from './lib/liveUpdate'

// What breaks is sent to our own server and shows in the admin dashboard (src/lib/errorReport.ts).
watchErrors()

// ── Local Google sign-in ─────────────────────────────────
// Firebase Auth allows "localhost" but not "127.0.0.1" (auth/unauthorized-domain),
// so in development move to the same page on localhost before anything loads.
if (import.meta.env.DEV && window.location.hostname === '127.0.0.1') {
  const u = new URL(window.location.href)
  u.hostname = 'localhost'
  window.location.replace(u.toString())
}

// ── Service Worker registration ──────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {/* ignore */})
  })
}

// ── Stale chunk recovery ──────────────────────────────────
// When a new deploy changes chunk hashes, cached pages try to load
// chunks that no longer exist → the server returns HTML → MIME error.
// Catch it and reload once to pick up the latest bundle.
window.addEventListener('vite:preloadError', () => {
  window.location.reload()
})

// Reminders are scheduled on the phone itself (src/lib/reminders.ts), not here.

// ── Render ───────────────────────────────────────────────
const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element not found')

// The whole app draws again in the new language when the person changes it (lib/i18n.ts)
function InLanguage() {
  const lang = useSyncExternalStore(onUiLang, uiLang)
  useEffect(appStarted, []) // only the iPhone app: this version works, and is there a newer one?
  return <App key={lang} />
}

createRoot(rootElement).render(
  <StrictMode>
    <Crash>
      <InLanguage />
    </Crash>
  </StrictMode>
)
