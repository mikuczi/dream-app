// Product analytics of our own (backend/analytics.js): which screens people see, how long, where they
// came from and how far they get (sign in, first dream, picture, plans, checkout, paid). No outside service.
//
// Sent: a random id for this browser or phone, the account (as its sign-in token, the server checks it),
// event names, screen names, times, and where the visit came from (UTM tags, the referrer's host).
// Never sent: names, email, dream text, full addresses. Nothing at all when the browser asks not to be
// tracked (Do Not Track or Global Privacy Control), and nothing while developing locally.
import { Capacitor } from '@capacitor/core'
import { auth } from './firebase'

export type EventName =
  | 'sign_in' | 'dream_saved' | 'picture_made' | 'paywall_view' | 'checkout_start' | 'paid'

interface Ev { t: number; n: string; sid: string; s?: string; p?: Record<string, unknown> }

const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined
const ANON_KEY = 'dj_aid'
const SESSION_KEY = 'dj_session'
const SESSION_GAP = 30 * 60_000
const FLUSH_EVERY = 8_000

function doNotTrack(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string }
  const w = window as Window & { doNotTrack?: string }
  return n.doNotTrack === '1' || n.doNotTrack === 'yes' || w.doNotTrack === '1' || n.msDoNotTrack === '1' || n.globalPrivacyControl === true
}

const ENABLED = typeof window !== 'undefined' && Boolean(BACKEND) && !import.meta.env.DEV && !doNotTrack()

const randomId = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '')
const ID = /^[A-Za-z0-9_-]{8,64}$/

function store(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(key, value)
    return localStorage.getItem(key)
  } catch {
    return value ?? null
  }
}

let anon = ''
let queue: Ev[] = []
let screen: { name: string; since: number } | null = null
let token: string | null = null
let started = false

function anonId(): string {
  if (!anon) anon = store(ANON_KEY) ?? store(ANON_KEY, randomId()) ?? randomId()
  return anon
}

/** The visit in progress, or a new one after 30 minutes away. A new one says where it came from. */
function session(): string {
  const now = Date.now()
  let s: { id: string; last: number } | null = null
  try { s = JSON.parse(store(SESSION_KEY) ?? 'null') } catch { /* a new one then */ }
  if (!s || now - s.last > SESSION_GAP) {
    s = { id: randomId(), last: now }
    store(SESSION_KEY, JSON.stringify(s))
    queue.push({ t: now, n: 'session_start', sid: s.id, p: origin() })
    queue.push({ t: now, n: 'open_app', sid: s.id })
  } else {
    s.last = now
    store(SESSION_KEY, JSON.stringify(s))
  }
  return s.id
}

/** UTM tags and the referrer's host (never its path). Our own addresses don't count as a source. */
function origin(): Record<string, string> {
  const q = new URLSearchParams(location.search)
  const out: Record<string, string> = {}
  const src = q.get('utm_source') ?? q.get('ref') ?? (q.get('fbclid') ? 'facebook' : q.get('gclid') ? 'google' : null)
  if (src) out.src = src
  if (q.get('utm_medium')) out.medium = q.get('utm_medium') as string
  if (q.get('utm_campaign')) out.campaign = q.get('utm_campaign') as string
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : ''
    if (host && !/(^|\.)speakwithdreams\.(com|vercel\.app)$/.test(host) && host !== location.hostname) out.ref = host
  } catch { /* no referrer */ }
  return out
}

function push(n: string, p?: Record<string, unknown>, s?: string) {
  if (!ENABLED) return
  const sid = session()
  queue.push({ t: Date.now(), n, sid, s: s ?? screen?.name, ...(p && { p }) })
}

async function refreshToken() {
  try { token = (await auth?.currentUser?.getIdToken()) ?? null } catch { token = null }
}

function body(): string {
  const events = queue.splice(0, 60)
  return JSON.stringify({ anon: anonId(), token, platform: Capacitor.isNativePlatform() ? 'ios' : 'web', events })
}

async function flush() {
  if (!queue.length) return
  await refreshToken()
  while (queue.length) {
    const events = queue.slice(0, 60)
    try {
      const res = await fetch(`${BACKEND}/events`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: body(), keepalive: true })
      if (res.status >= 500) throw new Error(String(res.status))
    } catch {
      queue = [...events, ...queue].slice(-300) // try again next time; never grows without end
      return
    }
  }
}

/** The page is being hidden or closed: say where it was left, and send what is left with sendBeacon. */
function leave() {
  if (!ENABLED) return
  if (screen) push('session_end', { ms: Date.now() - screen.since }, screen.name)
  while (queue.length) {
    const data = body()
    const sent = navigator.sendBeacon?.(`${BACKEND}/events`, new Blob([data], { type: 'text/plain' }))
    if (!sent) { void fetch(`${BACKEND}/events`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: data, keepalive: true }).catch(() => {}); }
  }
}

/** Starts the tracker once: a session, the website's id if a link carried it, sending every few seconds. */
export function startAnalytics() {
  if (!ENABLED || started) return
  started = true
  anonId()
  const q = new URLSearchParams(location.search)
  const fromSite = q.get('aid')
  session()
  if (fromSite && ID.test(fromSite) && fromSite !== anon) push('alias', { aid: fromSite })
  setInterval(() => void flush(), FLUSH_EVERY)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave()
    else if (screen) { screen.since = Date.now(); push('screen', { from: 'away' }, screen.name) }
  })
  window.addEventListener('pagehide', leave)
}

/** A screen is now on show. The same one twice in a row counts once. */
export function trackScreen(name: string) {
  if (!ENABLED || screen?.name === name) return
  const now = Date.now()
  const before = screen
  screen = { name, since: now }
  push('screen', before ? { from: before.name, ms: now - before.since } : undefined, name)
}

/** A step people take: signed in, saved a dream, got a picture, saw the plans, started checkout, paid. */
export function track(name: EventName, props?: Record<string, string | number | boolean>) {
  push(name, props)
  if (name === 'paid' || name === 'checkout_start' || name === 'sign_in') void flush()
}

/** Sent once per account and moment: a sign-in seen again after a reload isn't a new one. */
export function trackSignIn(uid: string, created?: string, lastSignIn?: string) {
  if (!ENABLED) return
  const now = Date.now()
  const fresh = lastSignIn ? now - Date.parse(lastSignIn) < 3 * 60_000 : false
  if (!fresh) return
  const key = `dj_signin_${uid}`
  if (store(key) === lastSignIn) return
  store(key, lastSignIn ?? '')
  track('sign_in', { new: created ? now - Date.parse(created) < 10 * 60_000 : false })
}
