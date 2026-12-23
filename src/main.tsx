import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import './styles/system.css'
import { App } from './App'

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

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
