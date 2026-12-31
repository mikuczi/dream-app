// Web push: the morning question for the web app on a computer, on Android, and on an iPhone once the app
// is on the Home Screen (iOS 16.4 or newer). The iPhone app keeps its own reminders (lib/reminders.ts).
// The server (backend/webPush.js) keeps one subscription per browser and sends at the chosen local time.
import { auth, signInAnonymously } from './firebase'
import { uiLang } from './i18n'
import type { ReminderPrefs } from '../utils/reminderSchedule'

const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined

export type WebPushState = 'granted' | 'denied' | 'prompt' | 'needs-home-screen' | 'unsupported'

/** An iPhone or iPad (iPadOS says it is a Mac, but has touch). */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function browserCanPush(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** What this browser can do right now. On an iPhone in Safari (not on the Home Screen) push doesn't exist yet. */
export function webPushState(): WebPushState {
  if (!BACKEND) return 'unsupported'
  if (isIOS() && !isStandalone()) return 'needs-home-screen'
  if (!browserCanPush()) return 'unsupported'
  const p = Notification.permission
  return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt'
}

async function token(): Promise<string | null> {
  if (!auth) return null
  const user = auth.currentUser ?? (await signInAnonymously(auth).catch(() => null))?.user
  return user ? user.getIdToken() : null
}

async function call(path: string, body: unknown): Promise<Response | null> {
  const tk = await token()
  if (!tk || !BACKEND) return null
  return fetch(`${BACKEND}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
    body: JSON.stringify(body),
  }).catch(() => null)
}

function keyBytes(base64url: string): Uint8Array {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, c => c.charCodeAt(0))
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration()) ?? navigator.serviceWorker.register('/sw.js')
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!browserCanPush()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

function prefsBody(prefs: ReminderPrefs, lastLoggedAt: number | null) {
  return {
    frequency: prefs.frequency, time: prefs.time, lastLoggedAt,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: uiLang(),
  }
}

/**
 * Shows the browser's "Allow notifications?" prompt and subscribes this browser.
 * Only call this from a tap: Safari and Chrome ignore or punish prompts that come by themselves.
 */
export async function enableWebPush(prefs: ReminderPrefs, lastLoggedAt: number | null): Promise<boolean> {
  if (webPushState() === 'unsupported' || webPushState() === 'needs-home-screen') return false
  // The prompt first, straight from the tap, before anything else waits on the network
  const answer = await Notification.requestPermission()
  if (answer !== 'granted') return false
  try {
    const keyRes = await fetch(`${BACKEND}/push/key`)
    if (!keyRes.ok) return false
    const { key } = await keyRes.json() as { key: string }
    const reg = await registration()
    await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource })
    const res = await call('/push/subscribe', { subscription: sub.toJSON(), ...prefsBody(prefs, lastLoggedAt) })
    return Boolean(res?.ok)
  } catch (err) {
    console.error('[push] could not subscribe:', err)
    return false
  }
}

/** Keeps the server's copy of the reminder choice up to date. Turning reminders off forgets this browser. */
export async function syncWebPush(prefs: ReminderPrefs, lastLoggedAt: number | null): Promise<'scheduled' | 'off' | 'no-permission' | 'unsupported'> {
  const state = webPushState()
  if (state === 'unsupported' || state === 'needs-home-screen') return 'unsupported'
  const sub = await currentSubscription().catch(() => null)
  if (prefs.frequency === 'off') {
    if (sub) {
      await call('/push/unsubscribe', { endpoint: sub.endpoint })
      await sub.unsubscribe().catch(() => false)
    }
    return 'off'
  }
  if (state !== 'granted') return 'no-permission'
  // Allowed before, but this browser lost or never had its subscription: make one, no prompt needed
  if (!sub) return (await enableWebPush(prefs, lastLoggedAt)) ? 'scheduled' : 'unsupported'
  const res = await call('/push/subscribe', { subscription: sub.toJSON(), ...prefsBody(prefs, lastLoggedAt) })
  return res?.ok ? 'scheduled' : 'unsupported'
}

/** Sends a test notification to this person's browsers. */
export async function sendTestPush(): Promise<'sent' | 'none' | 'failed'> {
  const res = await call('/push/test', {})
  if (!res) return 'failed'
  if (res.status === 404) return 'none'
  if (!res.ok) return 'failed'
  const body = await res.json().catch(() => ({})) as { sent?: number }
  return body.sent ? 'sent' : 'failed'
}

/** True once when the page was opened from a reminder (?reminder=1); the mark is taken off the address. */
export function openedFromReminder(): boolean {
  if (typeof location === 'undefined') return false
  const url = new URL(location.href)
  if (url.searchParams.get('reminder') !== '1') return false
  url.searchParams.delete('reminder')
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  return true
}

/** The service worker tells an already open app that a reminder was tapped. */
export function onWebReminderOpened(cb: () => void): () => void {
  if (!browserCanPush()) return () => {}
  const listener = (e: MessageEvent) => { if (e.data?.type === 'dream-reminder-open') cb() }
  navigator.serviceWorker.addEventListener('message', listener)
  return () => navigator.serviceWorker.removeEventListener('message', listener)
}
