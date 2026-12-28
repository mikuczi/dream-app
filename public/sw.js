// ── Speak with Dreams Service Worker ──────────────────────────────────
// Firebase Cloud Messaging background handler
// importScripts is only executed when the FCM SDK is present
try {
  importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js')
  importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js')
  // Firebase config is injected at build time via __FIREBASE_CONFIG__
  // If not present, FCM background messages are handled by the existing push handler
  const fbConfig = self.__FIREBASE_CONFIG__
  if (fbConfig) {
    firebase.initializeApp(JSON.parse(fbConfig))
    const messaging = firebase.messaging()
    messaging.onBackgroundMessage(payload => {
      const { title = 'Speak with Dreams', body = 'You have a new notification' } = payload.notification ?? {}
      self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-64x64.png',
        tag: payload.data?.tag ?? 'dream-notif',
        data: payload.data,
      })
    })
  }
} catch { /* FCM not available or config not injected */ }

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

// ── Push notifications ───────────────────────────────────────
self.addEventListener('push', e => {
  const data = e.data?.json() ?? {
    title: 'Speak with Dreams',
    body: 'Did you dream last night? Log it now.',
  }
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      tag: 'dream-reminder',
      renotify: true,
    })
  )
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(clients => {
        if (clients.length) return clients[0].focus()
        return self.clients.openWindow('/')
      })
  )
})
