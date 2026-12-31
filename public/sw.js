// ── Speak with Dreams Service Worker ──────────────────────────────────
const CACHE_SHELL   = 'dreams-shell-v4'
const CACHE_IMAGES  = 'dreams-images-v6'

const SHELL_URLS = ['/app']

// ── Install: pre-cache the app shell ───────────────────────
self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(
    caches.open(CACHE_SHELL).then(cache => cache.addAll(SHELL_URLS))
  )
})

// ── Activate: delete old caches ────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_SHELL && k !== CACHE_IMAGES)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  )
})

// ── Fetch: route-based caching strategy ────────────────────
self.addEventListener('fetch', e => {
  const { request } = e
  const url = new URL(request.url)

  // Skip non-GET and cross-origin (Firebase, Google Fonts, etc.)
  if (request.method !== 'GET') return
  if (url.origin !== self.location.origin) return
  // Firebase sign-in pages are proxied from firebaseapp.com: never cache or rewrite them
  if (url.pathname.startsWith('/__/')) return
  // The website (sales page, Learn, Academy, free reading, course) is not part of the app
  // On app.speakwithdreams.com the app itself is at /
  if (url.pathname === '/' && self.location.hostname !== 'app.speakwithdreams.com') return
  if (/^\/(site|learn|blog|dreams|academy|reading|course|privacy|terms|support)(\/|$)|^\/(sitemap\.xml|robots\.txt)$/.test(url.pathname)) return

  // Images / photos → cache-first, background update
  if (/\.(png|jpe?g|svg|ico|webp)(\?.*)?$/.test(url.pathname) || url.pathname.startsWith('/photos/')) {
    e.respondWith(cacheFirst(request, CACHE_IMAGES))
    return
  }

  // JS / CSS assets (hashed filenames) → cache-first (immutable)
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(cacheFirst(request, CACHE_SHELL))
    return
  }

  // HTML navigation → network-first, fallback to cached shell
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then(res => {
          const clone = res.clone()
          caches.open(CACHE_SHELL).then(c => c.put(request, clone))
          return res
        })
        .catch(() => caches.match('/app') )
    )
    return
  }

  // Everything else → network-first
  e.respondWith(
    fetch(request).catch(() => caches.match(request))
  )
})

// ── Helpers ─────────────────────────────────────────────────
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request)
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok) {
    const cache = await caches.open(cacheName)
    cache.put(request, res.clone())
  }
  return res
}

// ── Push notifications (backend/webPush.js) ──────────────────
// The server sends { title, body, url, tag }. Tapping opens the app at that screen:
// /?reminder=1 opens recording. An app that is already open is focused and told instead.
self.addEventListener('push', e => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch { data = { body: e.data && e.data.text() } }
  const title = data.title || 'Speak with Dreams'
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Did you dream last night? Say it before it fades.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      tag: data.tag || 'dream-reminder',
      renotify: true,
      data: { url: data.url || '/?reminder=1', tag: data.tag || 'dream-reminder' },
    })
  )
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const scope = new URL(self.registration.scope)
  // The app lives at / on app.speakwithdreams.com and at /app on the older address
  const home = self.location.hostname === 'app.speakwithdreams.com' ? '/' : '/app'
  const wanted = new URL((e.notification.data && e.notification.data.url) || '/?reminder=1', scope.origin)
  const target = new URL(home + wanted.search, scope.origin).href
  const reminder = wanted.searchParams.get('reminder') === '1'
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
      const app = clients.find(c => {
        const p = new URL(c.url).pathname
        return home === '/' ? !/^\/(site|learn|blog|dreams|academy|reading|course|privacy|terms|support)(\/|$)/.test(p) : p.startsWith('/app')
      })
      if (app) {
        await app.focus()
        if (reminder) app.postMessage({ type: 'dream-reminder-open' })
        return
      }
      return self.clients.openWindow(target)
    })
  )
})
