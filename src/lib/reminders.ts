import { t } from './i18n'
import { Capacitor } from '@capacitor/core'
import {
  DEFAULT_REMINDERS, REMINDER_LINES, upcomingReminderDates, type ReminderPrefs,
} from '../utils/reminderSchedule'

const KEY = 'dj_reminders'
const KEY_LAST = 'dj_last_logged'
const BASE_ID = 7000 // our reminders use ids 7000–7099
const NATIVE = Capacitor.isNativePlatform()

export type NotifPermission = 'granted' | 'denied' | 'prompt' | 'unsupported'

export function loadReminderPrefs(): ReminderPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (raw && (raw.frequency === 'daily' || raw.frequency === 'few-days' || raw.frequency === 'off')) {
      return { frequency: raw.frequency, time: typeof raw.time === 'string' ? raw.time : DEFAULT_REMINDERS.time }
    }
  } catch { /* fall through */ }
  return DEFAULT_REMINDERS
}

export function storeReminderPrefs(prefs: ReminderPrefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs))
}

/** Call when a dream is saved (in the app or from WhatsApp): no reminder that day. */
export function markDreamLogged(at = Date.now()) {
  const prev = Number(localStorage.getItem(KEY_LAST) ?? 0)
  if (at > prev) localStorage.setItem(KEY_LAST, String(at))
}

export function lastLoggedAt(): number | null {
  const v = Number(localStorage.getItem(KEY_LAST) ?? 0)
  return v > 0 ? v : null
}

/**
 * The plugin comes in a box on purpose. It answers to any method name, so handing it out of an async function
 * makes JavaScript call its .then(), which the iPhone doesn't have, and nothing after that ever runs.
 */
async function plugin() {
  return { ln: (await import('@capacitor/local-notifications')).LocalNotifications }
}

export async function notificationPermission(): Promise<NotifPermission> {
  if (!NATIVE) return 'unsupported'
  try {
    const { display } = await (await plugin()).ln.checkPermissions()
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
  } catch { return 'unsupported' }
}

/** Shows iOS's "Allow notifications?" prompt. Only call this from a tap. */
export async function askNotificationPermission(): Promise<boolean> {
  if (!NATIVE) return false
  try {
    const { display } = await (await plugin()).ln.requestPermissions()
    return display === 'granted'
  } catch { return false }
}

/**
 * Replaces the queued reminders with fresh ones for these preferences.
 * Never asks for permission itself.
 */
export async function applyReminders(prefs: ReminderPrefs = loadReminderPrefs()): Promise<'scheduled' | 'off' | 'no-permission' | 'unsupported'> {
  if (!NATIVE) return 'unsupported'
  try {
    const { ln } = await plugin()
    const pending = await ln.getPending()
    const ours = pending.notifications.filter(n => n.id >= BASE_ID && n.id < BASE_ID + 100)
    if (ours.length) await ln.cancel({ notifications: ours.map(n => ({ id: n.id })) })
    if (prefs.frequency === 'off') return 'off'
    if ((await notificationPermission()) !== 'granted') return 'no-permission'
    const dates = upcomingReminderDates(prefs, new Date(), lastLoggedAt())
    await ln.schedule({
      notifications: dates.map((at, i) => ({
        id: BASE_ID + i,
        title: 'Speak with Dreams',
        body: t(REMINDER_LINES[(at.getDate() + i) % REMINDER_LINES.length]),
        schedule: { at, allowWhileIdle: true },
        extra: { kind: 'dream-reminder' },
      })),
    })
    return 'scheduled'
  } catch (err) {
    console.error('[reminders] could not schedule:', err)
    return 'unsupported'
  }
}

/** Runs the callback when someone opens the app from a reminder. Returns an unsubscribe. */
export function onReminderOpened(cb: () => void): () => void {
  if (!NATIVE) return () => {}
  let remove: (() => void) | null = null
  let cancelled = false
  plugin().then(({ ln }) => ln.addListener('localNotificationActionPerformed', e => {
    if (e.notification?.extra?.kind === 'dream-reminder') cb()
  })).then(handle => {
    if (cancelled) handle.remove()
    else remove = () => { handle.remove() }
  }).catch(() => {})
  return () => { cancelled = true; remove?.() }
}
