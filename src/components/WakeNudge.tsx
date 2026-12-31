import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { askNotificationPermission } from '../lib/reminders'
import { webPushState } from '../lib/webPush'
import { calendarLink, CALENDAR_FILE, clock } from '../lib/wakeCalendar'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'
import './WakeNudge.css'

const NATIVE = Capacitor.isNativePlatform()
const ASKED = 'dj_wake_asked'

/** Shown once the first dream is in and no morning question is set, until answered or "Not now". */
export function shouldAskWakeTime(dreamCount: number, frequency: string): boolean {
  if (dreamCount < 1 || frequency !== 'off') return false
  try { return !localStorage.getItem(ASKED) } catch { return false }
}

/**
 * "When do you wake up?", asked after the first dream instead of in onboarding.
 * On the web the time goes into the phone's calendar through a plain link in the same tab
 * (the old onboarding opened it in a new tab, which stayed empty).
 */
export function WakeNudge({ onSave, onClose }: { onSave: (time: string) => void; onClose: () => void }) {
  const [time, setTime] = useState('07:30')
  const [done, setDone] = useState<'saved' | 'no-permission' | null>(null)
  // The web app asks like the iPhone app when the browser can take notifications; otherwise the calendar
  const [push] = useState(() => {
    if (NATIVE) return true
    const s = webPushState()
    return s === 'prompt' || s === 'granted'
  })
  const homeScreenFirst = !NATIVE && webPushState() === 'needs-home-screen'

  function remember() { try { localStorage.setItem(ASKED, '1') } catch { /* private mode */ } }

  async function askNative() {
    haptic('light')
    const ok = await askNotificationPermission({ frequency: 'daily', time })
    remember()
    onSave(time)
    setDone(ok ? 'saved' : 'no-permission')
  }

  function later() {
    haptic('selection')
    remember()
    onClose()
  }

  if (done) {
    return (
      <section className="wake-nudge is-done" role="status">
        <p className="wake-nudge-q">{done === 'no-permission'
          ? t('Notifications are off, so we can’t ask you. You can turn them on later in Settings.')
          : push ? t('We’ll ask you at {time}.', { time: clock(time) }) : t('Your calendar will ask you at {time}.', { time: clock(time) })}</p>
        <p className="wake-nudge-help">{t('Change it any time in Settings.')}</p>
        <button className="wake-nudge-later" onClick={onClose}>{t('Done')}</button>
      </section>
    )
  }

  return (
    <section className="wake-nudge" aria-label={t('When do you wake up?')}>
      <p className="wake-nudge-q">{t('When do you wake up?')}</p>
      <p className="wake-nudge-help">{push
        ? t('Dreams fade within minutes, so we’ll ask right then.')
        : homeScreenFirst
          ? t('Dreams fade within minutes. For a notification, add this app to your Home Screen first (Share, then Add to Home Screen). Until then your calendar can ask you.')
          : t('Dreams fade within minutes. We’ll put the question in your phone’s calendar, right when you wake up.')}</p>
      <div className="wake-nudge-row">
        <input className="wake-nudge-time" type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} aria-label={t('Reminder time')} />
        {push
          ? <button className="wake-nudge-go" onClick={() => void askNative()}>{t('Ask me at {time}', { time: clock(time) })}</button>
          : <a className="wake-nudge-go" href={calendarLink(time, 'daily')} download={CALENDAR_FILE}
              onClick={() => { haptic('light'); remember(); onSave(time); setDone('saved') }}>{t('Ask me at {time}', { time: clock(time) })}</a>}
      </div>
      <button className="wake-nudge-later" onClick={later}>{t('Not now')}</button>
    </section>
  )
}
