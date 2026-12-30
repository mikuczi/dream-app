import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import './OnboardingScreen.css'
import { Aura, type AuraTone } from '../components/Aura'
import { DoorLogo } from '../components/DoorLogo'
import { EyeSlider } from '../components/EyeSlider'
import { OracleTalk } from '../components/OracleTalk'
import { Words } from '../components/Glyphs'
import { StylePicker } from '../components/StylePicker'
import { SunDial } from '../components/SunDial'
import { Tick } from '../components/Tick'
import { canChooseStyle } from '../data/pictureStyles'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'
import { askNotificationPermission } from '../lib/reminders'
import { splitIntro } from '../lib/introSplit'
import type { DreamerProfile } from '../lib/dreamerProfile'
import type { ReminderFrequency } from '../utils/reminderSchedule'

export interface OnboardingResult {
  platform?: 'whatsapp'
  username?: string
  goals?: string[]
  /** 0 = almost never remembers dreams … 4 = every night */
  recall?: number
  reminders?: { frequency: ReminderFrequency; time: string }
  notificationsAllowed?: boolean
  /** ISO date; private */
  dob?: string
  /** How dream pictures should look (data/pictureStyles) */
  imageStyle?: string
  /** The portrait from the fortune-teller conversation (lib/dreamerProfile) */
  profile?: DreamerProfile
}

interface OnboardingScreenProps {
  onDone: (data: OnboardingResult) => void
  deferredPrompt?: any
  installSkipped?: boolean
  /** Signed in with an account: ask for a username others can find */
  hasAccount?: boolean
  suggestedUsername?: string
  /** Ask about connecting WhatsApp */
  offerWhatsApp?: boolean
  /** Reserves the username; returns 'ok', 'taken', 'invalid' or 'offline' */
  claimUsername?: (name: string) => Promise<'ok' | 'taken' | 'invalid' | 'offline'>
}

type StepId = 'welcome' | 'name' | 'oracle' | 'recall' | 'style' | 'reminders' | 'whatsapp' | 'ready'

/** From an eye that sleeps to one that is wide open */
const RECALL = [
  { label: 'Hardly ever',   reply: 'One word is enough to start.' },
  { label: 'Now and then',  reply: 'We’ll catch those.' },
  { label: 'Some mornings', reply: 'Plenty to begin with.' },
  { label: 'Most mornings', reply: 'You’ll fill this up fast.' },
  { label: 'Every morning', reply: 'Lucky you.' },
]

/** A week of mornings, a door for each: lit means we ask */
const FREQUENCIES: { id: ReminderFrequency; label: string; week: number[] }[] = [
  { id: 'daily',    label: 'Every morning', week: [1, 1, 1, 1, 1, 1, 1] },
  { id: 'few-days', label: 'Every third day', week: [1, 0, 0, 1, 0, 0, 1] },
  { id: 'off',      label: 'Never',         week: [0, 0, 0, 0, 0, 0, 0] },
]

const NATIVE = Capacitor.isNativePlatform()
/** On the web the morning question goes into the phone's calendar (api/reminder.js): a browser can't wake anyone */
const calendarLink = (time: string, frequency: ReminderFrequency) => `/api/reminder?t=${encodeURIComponent(time)}&f=${frequency === 'few-days' ? 'few-days' : 'daily'}`
const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const clock = (t: string) => t.replace(/^0/, '')

/** One answer in a list */
function Option({ on, onClick, label, sub, multi, delay }: { on: boolean; onClick: () => void; label: string; sub?: string; multi?: boolean; delay: number }) {
  return (
    <button className={`ob-option rise ${on ? 'is-on' : ''}`} style={d(delay)} onClick={() => { haptic('selection'); onClick() }} role={multi ? 'checkbox' : 'radio'} aria-checked={on}>
      <span className="ob-option-text">
        <span>{label}</span>
        {sub && <small>{sub}</small>}
      </span>
      <Tick on={on} />
    </button>
  )
}

export function OnboardingScreen({ onDone, deferredPrompt, installSkipped, hasAccount, suggestedUsername, offerWhatsApp = true, claimUsername }: OnboardingScreenProps) {
  const steps = useMemo<StepId[]>(
    () => ['welcome', ...(hasAccount ? ['name' as const] : []), 'oracle', 'recall', ...(canChooseStyle ? ['style' as const] : []),
      'reminders', ...(offerWhatsApp ? ['whatsapp' as const] : []), 'ready'],
    [hasAccount, offerWhatsApp],
  )
  const [index, setIndex] = useState(0)
  const [leaving, setLeaving] = useState<{ step: StepId; key: number } | null>(null)
  const step = steps[index]

  const [username, setUsername] = useState(suggestedUsername ?? '')
  const [nameError, setNameError] = useState('')
  const [checking, setChecking] = useState(false)
  const [recall, setRecall] = useState<number | null>(null)
  const [profile, setProfile] = useState<DreamerProfile | undefined>()
  const [imageStyle, setImageStyle] = useState<string | undefined>()
  const [frequency, setFrequency] = useState<ReminderFrequency | null>(null)
  const [time, setTime] = useState('07:30')
  const [notifNote, setNotifNote] = useState('')
  const [notificationsAllowed, setNotificationsAllowed] = useState<boolean | undefined>(undefined)
  /** Web: the time went into the phone's calendar */
  const [inCalendar, setInCalendar] = useState<string | null>(null)
  const [dob, setDob] = useState('')
  const [whatsapp, setWhatsapp] = useState<boolean | null>(null)
  const [installing, setInstalling] = useState(false)


  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(null), 260)
    return () => clearTimeout(timer)
  }, [leaving])

  function go(to: number) {
    if (to < 0 || to >= steps.length) return
    setLeaving({ step, key: Date.now() })
    setIndex(to)
    setNotifNote('')
  }

  function finish() {
    haptic('success')
    onDone({
      username: hasAccount && /^[a-z0-9_]{2,20}$/.test(username) ? username : undefined,
      recall: recall ?? undefined,
      imageStyle,
      profile,
      reminders: frequency ? { frequency, time } : undefined,
      notificationsAllowed,
      dob: dob || undefined,
      platform: whatsapp ? 'whatsapp' : undefined,
    })
  }

  async function next() {
    haptic('light')
    if (step === 'name' && username) {
      if (!/^[a-z0-9_]{2,20}$/.test(username)) { setNameError(t('2 to 20 letters, numbers or underscores.')); return }
      if (claimUsername) {
        setChecking(true)
        const r = await claimUsername(username)
        setChecking(false)
        if (r === 'taken') { setNameError(t('Someone already has that name. Try another.')); return }
        if (r === 'invalid') { setNameError(t('2 to 20 letters, numbers or underscores.')); return }
      }
    }
    if (step === 'reminders' && frequency && frequency !== 'off' && notificationsAllowed === undefined) {
      if (NATIVE) {
        const ok = await askNotificationPermission()
        setNotificationsAllowed(ok)
        if (!ok) { setNotifNote(t('Notifications are off, so we can’t ask you. You can turn them on later in Settings.')); return }
      } else setNotificationsAllowed(false)
    }
    // Web: "Ask me at 7:30" hands the phone a calendar event with an alert at that minute. Opened straight
    // from the tap (before anything is awaited), so Safari doesn't block it.
    if (step === 'reminders' && !NATIVE && frequency && frequency !== 'off' && inCalendar !== `${frequency} ${time}`) {
      window.open(calendarLink(time, frequency), '_blank')
      setInCalendar(`${frequency} ${time}`)
    }
    if (step === 'ready') { finish(); return }
    go(index + 1)
  }

  // What the button says, and whether it's the bright (answered) one
  const cta: { label: string; primary: boolean } = (() => {
    switch (step) {
      case 'welcome':   return { label: t('Set up my journal'), primary: true }
      case 'name':      return username ? { label: checking ? t('Checking') : t('Continue'), primary: true } : { label: t('Skip for now'), primary: false }
      case 'recall':    return recall === null ? { label: t('Not sure'), primary: false } : { label: t('Continue'), primary: true }
      case 'oracle':    return { label: t('Continue'), primary: true }
      case 'style':     return imageStyle ? { label: t('Continue'), primary: true } : { label: t('Decide later'), primary: false }
      case 'reminders':
        if (!frequency) return { label: t('Decide later'), primary: false }
        if (frequency !== 'off' && NATIVE && notificationsAllowed === undefined) return { label: t('Ask me at {time}', { time: clock(time) }), primary: true }
        if (frequency !== 'off' && !NATIVE && inCalendar !== `${frequency} ${time}`) return { label: t('Ask me at {time}', { time: clock(time) }), primary: true }
        return { label: t('Continue'), primary: true }
      case 'whatsapp':  return whatsapp === null ? { label: t('Not now'), primary: false } : { label: t('Continue'), primary: true }
      case 'ready':     return { label: t('Open my journal'), primary: true }
    }
  })()

  function wakeAt(t: string) {
    setTime(t)
    setNotifNote('')
    if (!frequency || frequency === 'off') setFrequency('daily')
  }

  // The light behind the questions: night at first, brighter the more you remember, and the hour you wake up
  const light: { tone: AuraTone; strength: number } = (() => {
    switch (step) {
      case 'recall':    return { tone: recall !== null && recall > 2 ? 'dusk' : 'night', strength: recall === null ? 0.6 : 0.34 + recall * 0.13 }
      case 'style':     return { tone: 'night', strength: 0.4 }
      case 'reminders': return frequency === 'off' ? { tone: 'night', strength: 0.5 }
        : { tone: time < '06:30' ? 'dusk' : time < '09:00' ? 'dawn' : 'morning', strength: 0.55 }
      case 'whatsapp':  return { tone: 'water', strength: 0.5 }
      case 'ready':     return { tone: 'dawn', strength: 0.9 }
      default:          return { tone: 'night', strength: 0.75 }
    }
  })()

  function renderStep(s: StepId): ReactNode {
    switch (s) {
      case 'welcome':
        return (
          <>
            <h1 className="ob-q"><Words text={t('So, where were you?')} start={120} /></h1>
            <p className="ob-help rise" style={d(480)}>{t('Say it out loud before it fades. Every dream stays private until you share it.')}</p>
            <div className="ob-door rise" style={d(300)}><DoorLogo size={360} /></div>
          </>
        )
      case 'name':
        return (
          <>
            <h1 className="ob-q"><Words text={t('What should people call you?')} /></h1>
            <p className="ob-help rise" style={d(380)}>{t('Friends find you by this name. Your dreams stay private until you share one.')}</p>
            <div className="ob-answer rise" style={d(480)}>
              <label className="ob-handle">
                <span>@</span>
                <input
                  value={username}
                  onChange={e => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20)); setNameError('') }}
                  onKeyDown={e => { if (e.key === 'Enter') void next() }}
                  placeholder={t('yourname')}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label={t('Username')}
                />
              </label>
              {nameError ? <p className="ob-note is-error" role="alert">{nameError}</p> : <p className="ob-note">{t('Letters, numbers and underscores.')}</p>}
            </div>
          </>
        )
      case 'recall':
        return (
          <>
            <h1 className="ob-q"><Words text={t('Do you remember your dreams?')} /></h1>
            <div className="ob-answer rise" style={d(420)}>
              <div className="ob-said" key={recall ?? 'none'}>
                <p className="ob-said-label">{recall === null ? t('Drag the eye') : t(RECALL[recall].label)}</p>
                <p className="ob-said-reply">{recall === null ? t('Closed is never, wide open is every morning.') : t(RECALL[recall].reply)}</p>
              </div>
              <EyeSlider value={recall} onChange={setRecall} answers={RECALL.map(r => t(r.label))} label={t('How often you remember your dreams')} />
            </div>
          </>
        )
      case 'style':
        return (
          <>
            <h1 className="ob-q"><Words text={t('How should your dreams look?')} /></h1>
            <p className="ob-help rise" style={d(380)}>{t('We make a picture from what you tell us. You can change the look later.')}</p>
            <div className="ob-answer rise" style={d(460)}><StylePicker value={imageStyle} onChange={setImageStyle} /></div>
          </>
        )
      case 'reminders':
        return (
          <>
            <h1 className="ob-q"><Words text={t('When do you wake up?')} /></h1>
            <p className="ob-help rise" style={d(320)}>{NATIVE
              ? t('Dreams fade within minutes, so we’ll ask right then.')
              : t('Dreams fade within minutes. We’ll put the question in your phone’s calendar, right when you wake up.')}</p>
            <div className="ob-answer rise" style={d(420)}>
              <p className={`ob-clock ${frequency && frequency !== 'off' ? 'is-on' : ''}`} aria-hidden="true">
                {frequency === 'off' ? t('Sleep in') : clock(time)}{!frequency && <small>{t('Drag the sun')}</small>}
              </p>
              <SunDial time={time} off={frequency === 'off'} onChange={wakeAt} />
              <div className="ob-weeks" role="radiogroup" aria-label={t('How often we ask')}>
                {FREQUENCIES.map(f => (
                  <button key={f.id} role="radio" aria-checked={frequency === f.id} className={frequency === f.id ? 'is-on' : ''}
                    onClick={() => { haptic('selection'); setFrequency(f.id); setNotifNote('') }}>
                    <span className="ob-week" aria-hidden="true">{f.week.map((lit, i) => <i key={i} className={lit ? 'is-lit' : ''} />)}</span>
                    <span>{t(f.label)}</span>
                  </button>
                ))}
              </div>
              {notifNote && <p className="ob-note" role="status">{notifNote}</p>}
            </div>
          </>
        )
      case 'whatsapp':
        return (
          <>
            <h1 className="ob-q"><Words text={t('Tell it on WhatsApp too?')} /></h1>
            <p className="ob-help rise" style={d(320)}>{t('Send a voice note and it lands in your journal.')}</p>
            <div className="ob-answer ob-options" role="radiogroup">
              <Option on={whatsapp === true} label={t('Yes, connect it')} sub={t('We give you a code to send once')} delay={400} onClick={() => setWhatsapp(true)} />
              <Option on={whatsapp === false} label={t('Not now')} sub={t('You’ll find it in your profile')} delay={470} onClick={() => setWhatsapp(false)} />
            </div>
          </>
        )
      case 'oracle':
        return null
      case 'ready':
        return (
          <div className="ob-ready">
            <h1 className="ob-q"><Words text={hasAccount && username ? t('Sleep well, {name}.', { name: username }) : t('Sleep well.')} start={300} step={110} /></h1>
            <p className="ob-help rise" style={d(800)}>
              {frequency && frequency !== 'off' && (notificationsAllowed || inCalendar)
                ? NATIVE ? t('We’ll ask you at {time}.', { time: clock(time) }) : t('Your calendar will ask you at {time}.', { time: clock(time) })
                : t('When you wake up, tap the microphone and just talk.')}
            </p>
            {installSkipped && deferredPrompt && (
              <button className="ob-install" disabled={installing}
                onClick={async () => { setInstalling(true); try { deferredPrompt.prompt(); await deferredPrompt.userChoice } catch { /* dismissed */ } setInstalling(false) }}>
                {installing ? t('Installing') : t('Add it to your home screen')}
              </button>
            )}
          </div>
        )
    }
  }

  /** Skipping halfway keeps what was already said */
  function keepPortrait(p: DreamerProfile, born?: string) {
    setProfile(Object.values(p).some(Boolean) ? p : undefined)
    // A dream told in the intro is split out now, so it is ready in the journal when onboarding ends
    if (p.about) void splitIntro(p.about)
    setDob(born ?? '')
    go(index + 1)
  }

  // The fortune teller has its own questions, portrait and button
  if (step === 'oracle') {
    return (
      <div className="ob">
        <OracleTalk initial={profile} dob={dob} onExit={() => go(index + 1)} onBack={() => go(index - 1)}
          onSkip={keepPortrait} onDone={keepPortrait} />
      </div>
    )
  }

  return (
    <div className="ob">
      <Aura tone={light.tone} strength={light.strength} variant={step === 'ready' ? 'portal' : 'blobs'} />

      <header className="ob-top">
        <button className="ob-back" onClick={() => go(index - 1)} style={{ visibility: index > 0 ? 'visible' : 'hidden' }} aria-label={t('Back')}>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M13.5 4L6.5 11l7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="ob-progress" role="progressbar" aria-label={t('Setup')} aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={index}>
          <i style={{ transform: `scaleX(${Math.max(0.04, index / (steps.length - 1))})` }} />
        </span>
        <button className="ob-skip" onClick={finish} style={{ visibility: step !== 'ready' ? 'visible' : 'hidden' }}>{t('Skip')}</button>
      </header>

      <div className="ob-stage-wrap">
        {leaving && <section key={`out-${leaving.key}`} className={`ob-stage is-leaving is-${leaving.step}`} aria-hidden="true">{renderStep(leaving.step)}</section>}
        <section key={step} className={`ob-stage is-${step}`}>{renderStep(step)}</section>
      </div>

      <footer className="ob-bar">
        <button className={`ob-cta ${cta.primary ? 'is-primary' : ''}`} onClick={() => void next()} disabled={checking}>{cta.label}</button>
      </footer>
    </div>
  )
}
