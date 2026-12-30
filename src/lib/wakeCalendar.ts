import type { ReminderFrequency } from '../utils/reminderSchedule'

/** On the web the morning question goes into the phone's calendar (api/reminder.js): a browser can't wake anyone. */
export const calendarLink = (time: string, frequency: ReminderFrequency) =>
  `/api/reminder?t=${encodeURIComponent(time)}&f=${frequency === 'few-days' ? 'few-days' : 'daily'}`

export const CALENDAR_FILE = 'speak-with-dreams-morning.ics'

/** 07:30 → 7:30 */
export const clock = (time: string) => time.replace(/^0/, '')
