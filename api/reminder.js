// GET /api/reminder?t=07:30&f=daily|few-days: the morning question as a calendar file.
// On an iPhone, Safari shows "Add to Calendar" for it; the alert then opens the app at that time every morning.
// The time is local and floating, so it stays 7:30 when the phone travels. Nothing is stored.
import { reminderCalendar } from './_lib/reminderCalendar.js'

export function GET(request) {
  const q = new URL(request.url).searchParams
  const time = /^\d{1,2}:\d{2}$/.test(q.get('t') ?? '') ? q.get('t') : '07:30'
  const frequency = q.get('f') === 'few-days' ? 'few-days' : 'daily'
  return new Response(reminderCalendar(time, frequency), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="speak-with-dreams-morning.ics"',
      'Cache-Control': 'no-store',
    },
  })
}
