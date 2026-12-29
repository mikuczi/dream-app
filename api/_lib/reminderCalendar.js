// The morning question for people on the web. A browser can't wake anyone at 7:30 on its own (that needs the
// iPhone app or a push server), so the time goes into the phone's own calendar: a repeating event with an
// alert at that minute, which opens the app. Plain JavaScript, no imports: api/reminder.js serves it and the tests check it.

export const APP_URL = 'https://app.speakwithdreams.com/'

const two = (n) => String(n).padStart(2, '0')

/** "07:30" → [7, 30], or null when it isn't a time */
export function clockOf(time) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time ?? '')
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2])
  return h < 24 && min < 60 ? [h, min] : null
}

/** The next morning at this time (today if it hasn't come yet), as a calendar date-time in local time */
export function firstMorning(time, now = new Date()) {
  const [h, m] = clockOf(time) ?? [7, 30]
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m)
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1)
  return `${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}T${two(h)}${two(m)}00`
}

/** An .ics with one repeating 5-minute event and an alert when it starts. Times float: 7:30 wherever the phone is. */
export function reminderCalendar(time, frequency, now = new Date(), url = APP_URL) {
  const start = firstMorning(time, now)
  const [h, m] = clockOf(time) ?? [7, 30]
  const end = `${start.slice(0, 9)}${two(h + Math.floor((m + 5) / 60))}${two((m + 5) % 60)}00`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Speak with Dreams//Morning question//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:morning-${start}-${frequency}@speakwithdreams.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `RRULE:FREQ=DAILY${frequency === 'few-days' ? ';INTERVAL=3' : ''}`,
    'SUMMARY:What did you dream?',
    `DESCRIPTION:Say it before it fades: ${url}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:What did you dream? Say it before it fades.',
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

/** Where the phone gets that calendar file (api/reminder.js), so Safari offers "Add to Calendar" */
export function reminderLink(time, frequency, base = '') {
  return `${base}/api/reminder?t=${encodeURIComponent(clockOf(time) ? time : '07:30')}&f=${frequency}`
}
