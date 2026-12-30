// Pure reminder timing, no app imports, so it can be tested on its own.
import { t } from '../lib/i18n.ts'

export type ReminderFrequency = 'daily' | 'few-days' | 'off'

export interface ReminderPrefs {
  frequency: ReminderFrequency
  /** Local time, "HH:MM" */
  time: string
}

export const DEFAULT_REMINDERS: ReminderPrefs = { frequency: 'off', time: '07:30' }

/** "Every few days" means every third day */
export const FEW_DAYS_GAP = 3

/** How many reminders are queued ahead. The app tops them up whenever it opens. */
export const WINDOW: Record<Exclude<ReminderFrequency, 'off'>, number> = { daily: 21, 'few-days': 7 }

export const REMINDER_LINES = [
  'Did you dream last night? Say it before it fades.',
  'Still half asleep? That is the best moment to tell it.',
  'One sentence is enough. What did you see?',
  'Your dream is still warm. Record it now.',
  'Before the day begins: anything from the night?',
  'Even a fragment counts. A colour, a face, a place.',
  'Speak it out loud. The details come back as you talk.',
]

export function parseTime(time: string): [number, number] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time ?? '')
  if (!m) return [7, 30]
  const h = Math.min(23, Number(m[1]))
  const min = Math.min(59, Number(m[2]))
  return [h, min]
}

/**
 * When the next reminders should fire.
 * - daily: every day at the chosen time, for WINDOW.daily days
 * - few-days: every third day, WINDOW['few-days'] times
 * - Never on a day the person already logged a dream: the first reminder comes
 *   no earlier than (day of the last logged dream + gap).
 */
export function upcomingReminderDates(prefs: ReminderPrefs, now: Date, lastLoggedAt?: number | null): Date[] {
  if (prefs.frequency === 'off') return []
  const [h, m] = parseTime(prefs.time)
  const gap = prefs.frequency === 'daily' ? 1 : FEW_DAYS_GAP
  const count = WINDOW[prefs.frequency]

  const first = new Date(now)
  first.setHours(h, m, 0, 0)
  if (first.getTime() <= now.getTime()) first.setDate(first.getDate() + 1)

  if (lastLoggedAt) {
    const earliest = new Date(lastLoggedAt)
    earliest.setHours(h, m, 0, 0)
    earliest.setDate(earliest.getDate() + gap)
    while (first.getTime() < earliest.getTime()) first.setDate(first.getDate() + 1)
  }

  const out: Date[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(first)
    d.setDate(first.getDate() + i * gap)
    out.push(d)
  }
  return out
}

export function describeReminders(prefs: ReminderPrefs): string {
  if (prefs.frequency === 'off') return t('Off')
  const [h, m] = parseTime(prefs.time)
  const at = `${h}:${String(m).padStart(2, '0')}`
  return prefs.frequency === 'daily' ? t('Every morning at {time}', { time: at }) : t('Every few days at {time}', { time: at })
}
