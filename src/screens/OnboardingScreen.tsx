import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import './OnboardingScreen.css'
import { Aura, type AuraTone } from '../components/Aura'
import { DoorLogo } from '../components/DoorLogo'
import { EyeSlider } from '../components/EyeSlider'
import { Words } from '../components/Glyphs'
import { StylePicker } from '../components/StylePicker'
import { SunDial } from '../components/SunDial'
import { Tick } from '../components/Tick'
import { canChooseStyle } from '../data/pictureStyles'
import { haptic } from '../lib/haptics'
import { getZodiacSign } from '../utils/astro'
import { askNotificationPermission } from '../lib/reminders'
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

type StepId = 'welcome' | 'name' | 'recall' | 'goals' | 'style' | 'reminders' | 'birthday' | 'whatsapp' | 'ready'

/** From an eye that sleeps to one that is wide open */
const RECALL = [
  { label: 'Hardly ever',   reply: 'One word is enough to start.' },
  { label: 'Now and then',  reply: 'We’ll catch those.' },
  { label: 'Some mornings', reply: 'Plenty to begin with.' },
  { label: 'Most mornings', reply: 'You’ll fill this up fast.' },
  { label: 'Every morning', reply: 'Lucky you.' },
]

const GOALS = [
  { id: 'recall',   label: 'I forget them by breakfast' },
  { id: 'symbols',  label: 'I wonder what they mean' },
  { id: 'patterns', label: 'I keep having the same one' },
  { id: 'lucid',    label: 'I want to steer them' },
  { id: 'share',    label: 'I want to tell my friends' },
]

/** A week of mornings, a door for each: lit means we ask */
const FREQUENCIES: { id: ReminderFrequency; label: string; week: number[] }[] = [
  { id: 'daily',    label: 'Every morning', week: [1, 1, 1, 1, 1, 1, 1] },
  { id: 'few-days', label: 'Every third day', week: [1, 0, 0, 1, 0, 0, 1] },
  { id: 'off',      label: 'Never',         week: [0, 0, 0, 0, 0, 0, 0] },
]

const NATIVE = Capacitor.isNativePlatform()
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
    () => ['welcome', ...(hasAccount ? ['name' as const] : []), 'recall', 'goals', ...(canChooseStyle ? ['style' as const] : []),
      'reminders', 'birthday', ...(offerWhatsApp ? ['whatsapp' as const] : []), 'ready'],
    [hasAccount, offerWhatsApp],
  )
  const [index, setIndex] = useState(0)
  const [leaving, setLeaving] = useState<{ step: StepId; key: number } | null>(null)
  const step = steps[index]

  const [username, setUsername] = useState(suggestedUsername ?? '')
  const [nameError, setNameError] = useState('')
  const [checking, setChecking] = useState(false)
  const [recall, setRecall] = useState<number | null>(null)
  const [goals, setGoals] = useState<string[]>([])
  const [imageStyle, setImageStyle] = useState<string | undefined>()
  const [frequency, setFrequency] = useState<ReminderFrequency | null>(null)
  const [time, setTime] = useState('07:30')
  const [notifNote, setNotifNote] = useState('')
  const [notificationsAllowed, setNotificationsAllowed] = useState<boolean | undefined>(undefined)
  const [dob, setDob] = useState('')
  const [whatsapp, setWhatsapp] = useState<boolean | null>(null)
  const [installing, setInstalling] = useState(false)

  const sign = useMemo(() => (/^\d{4}-\d{2}-\d{2}$/.test(dob) ? getZodiacSign(dob) : null), [dob])
  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setLeaving(null), 260)
    return () => clearTimeout(t)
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
      goals,
      imageStyle,
      reminders: frequency ? { frequency, time } : undefined,
      notificationsAllowed,
      dob: dob || undefined,
      platform: whatsapp ? 'whatsapp' : undefined,
    })
  }

  async function next() {
    haptic('light')
    if (step === 'name' && username) {
      if (!/^[a-z0-9_]{2,20}$/.test(username)) { setNameError('2 to 20 letters, numbers or underscores.'); return }
      if (claimUsername) {
        setChecking(true)
        const r = await claimUsername(username)
        setChecking(false)
        if (r === 'taken') { setNameError('Someone already has that name. Try another.'); return }
        if (r === 'invalid') { setNameError('2 to 20 letters, numbers or underscores.'); return }
      }
    }
    if (step === 'reminders' && frequency && frequency !== 'off' && notificationsAllowed === undefined) {
      if (NATIVE) {
        const ok = await askNotificationPermission()
        setNotificationsAllowed(ok)
        if (!ok) { setNotifNote('Notifications are off, so we can’t ask you. You can turn them on later in Settings.'); return }
      } else setNotificationsAllowed(false)
    }
    if (step === 'ready') { finish(); return }
    go(index + 1)
  }

  // What the button says, and whether it's the bright (answered) one
  const cta: { label: string; primary: boolean } = (() => {
    switch (step) {
      case 'welcome':   return { label: 'Set up my journal', primary: true }
      case 'name':      return username ? { label: checking ? 'Checking' : 'Continue', primary: true } : { label: 'Skip for now', primary: false }
      case 'recall':    return recall === null ? { label: 'Not sure', primary: false } : { label: 'Continue', primary: true }
      case 'goals':     return goals.length ? { label: 'Continue', primary: true } : { label: 'None of these', primary: false }
      case 'style':     return imageStyle ? { label: 'Continue', primary: true } : { label: 'Decide later', primary: false }
      case 'reminders':
        if (!frequency) return { label: 'Decide later', primary: false }
        if (frequency !== 'off' && NATIVE && notificationsAllowed === undefined) return { label: `Ask me at ${clock(time)}`, primary: true }
        return { label: 'Continue', primary: true }
      case 'birthday':  return dob ? { label: 'Continue', primary: true } : { label: 'I’d rather not say', primary: false }
      case 'whatsapp':  return whatsapp === null ? { label: 'Not now', primary: false } : { label: 'Continue', primary: true }
      case 'ready':     return { label: 'Open my journal', primary: true }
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
      case 'goals':     return { tone: 'dusk', strength: 0.55 }
      case 'style':     return { tone: 'night', strength: 0.4 }
      case 'reminders': return frequency === 'off' ? { tone: 'night', strength: 0.5 }
        : { tone: time < '06:30' ? 'dusk' : time < '09:00' ? 'dawn' : 'morning', strength: 0.55 }
      case 'birthday':  return { tone: 'water', strength: 0.6 }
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
            <h1 className="ob-q"><Words text="So, where were you?" start={120} /></h1>
            <p className="ob-help rise" style={d(480)}>Say it out loud before it fades. Every dream stays private until you share it.</p>
            <div className="ob-door rise" style={d(300)}><DoorLogo size={360} /></div>
          </>
        )
      case 'name':
        return (
          <>
            <h1 className="ob-q"><Words text="What should people call you?" /></h1>
            <p className="ob-help rise" style={d(380)}>Friends find you by this name. Your dreams stay private until you share one.</p>
            <div className="ob-answer rise" style={d(480)}>
              <label className="ob-handle">
                <span>@</span>
                <input
                  value={username}
                  onChange={e => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20)); setNameError('') }}
                  onKeyDown={e => { if (e.key === 'Enter') void next() }}
                  placeholder="yourname"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Username"
                />
              </label>
              {nameError ? <p className="ob-note is-error" role="alert">{nameError}</p> : <p className="ob-note">Letters, numbers and underscores.</p>}
            </div>
          </>
        )
      case 'recall':
        return (
          <>
            <h1 className="ob-q"><Words text="Do you remember your dreams?" /></h1>
            <div className="ob-answer rise" style={d(420)}>
              <div className="ob-said" key={recall ?? 'none'}>
                <p className="ob-said-label">{recall === null ? 'Drag the eye' : RECALL[recall].label}</p>
                <p className="ob-said-reply">{recall === null ? 'Closed is never, wide open is every morning.' : RECALL[recall].reply}</p>
              </div>
              <EyeSlider value={recall} onChange={setRecall} answers={RECALL.map(r => r.label)} label="How often you remember your dreams" />
            </div>
          </>
        )
      case 'goals':
        return (
          <>
            <h1 className="ob-q"><Words text="Which of these is you?" /></h1>
            <p className="ob-help rise" style={d(320)}>Pick as many as you like.</p>
            <div className="ob-answer ob-options" role="group" aria-label="What brings you here">
              {GOALS.map((g, i) => (
                <Option key={g.id} multi on={goals.includes(g.id)} label={g.label} delay={380 + i * 70}
                  onClick={() => setGoals(p => (p.includes(g.id) ? p.filter(x => x !== g.id) : [...p, g.id]))} />
              ))}
            </div>
          </>
        )
      case 'style':
        return (
          <>
            <h1 className="ob-q"><Words text="How should your dreams look?" /></h1>
            <p className="ob-help rise" style={d(380)}>We make a picture from what you tell us. You can change the look later.</p>
            <div className="ob-answer rise" style={d(460)}><StylePicker value={imageStyle} onChange={setImageStyle} /></div>
          </>
        )
      case 'reminders':
        return (
          <>
            <h1 className="ob-q"><Words text="When do you wake up?" /></h1>
            <p className="ob-help rise" style={d(320)}>{NATIVE
              ? 'Dreams fade within minutes, so we’ll ask right then.'
              : 'Dreams fade within minutes. Soon the iPhone app will ask you right then.'}</p>
            <div className="ob-answer rise" style={d(420)}>
              <p className={`ob-clock ${frequency && frequency !== 'off' ? 'is-on' : ''}`} aria-hidden="true">
                {frequency === 'off' ? 'Sleep in' : clock(time)}{!frequency && <small>Drag the sun</small>}
              </p>
              <SunDial time={time} off={frequency === 'off'} onChange={wakeAt} />
              <div className="ob-weeks" role="radiogroup" aria-label="How often we ask">
                {FREQUENCIES.map(f => (
                  <button key={f.id} role="radio" aria-checked={frequency === f.id} className={frequency === f.id ? 'is-on' : ''}
                    onClick={() => { haptic('selection'); setFrequency(f.id); setNotifNote('') }}>
                    <span className="ob-week" aria-hidden="true">{f.week.map((lit, i) => <i key={i} className={lit ? 'is-lit' : ''} />)}</span>
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
              {notifNote && <p className="ob-note" role="status">{notifNote}</p>}
            </div>
          </>
        )
      case 'birthday':
        return (
          <>
            <h1 className="ob-q"><Words text="When were you born?" /></h1>
            <p className="ob-help rise" style={d(320)}>We use it when we read your dreams. People can see your star sign, never the date.</p>
            <div className="ob-answer rise" style={d(420)}>
              {sign && (
                <div className="ob-sign" key={sign.sign}>
                  <span className="ob-sign-glyph" aria-hidden="true">{sign.symbol}{'\uFE0E'}</span>
                  <span className="ob-sign-name">{sign.sign}</span>
                </div>
              )}
              <input className="ob-date" type="date" max={today} min="1900-01-01" value={dob}
                onChange={e => { setDob(e.target.value); if (e.target.value) haptic('light') }} aria-label="Date of birth" />
            </div>
          </>
        )
      case 'whatsapp':
        return (
          <>
            <h1 className="ob-q"><Words text="Tell it on WhatsApp too?" /></h1>
            <p className="ob-help rise" style={d(320)}>Send a voice note and it lands in your journal.</p>
            <div className="ob-answer ob-options" role="radiogroup">
              <Option on={whatsapp === true} label="Yes, connect it" sub="We give you a code to send once" delay={400} onClick={() => setWhatsapp(true)} />
              <Option on={whatsapp === false} label="Not now" sub="You’ll find it in your profile" delay={470} onClick={() => setWhatsapp(false)} />
            </div>
          </>
        )
      case 'ready':
        return (
          <div className="ob-ready">
            <h1 className="ob-q"><Words text={hasAccount && username ? `Sleep well, ${username}.` : 'Sleep well.'} start={300} step={110} /></h1>
            <p className="ob-help rise" style={d(800)}>
              {frequency && frequency !== 'off' && notificationsAllowed
                ? `We’ll ask you at ${clock(time)}.`
                : 'When you wake up, tap the microphone and just talk.'}
            </p>
            {installSkipped && deferredPrompt && (
              <button className="ob-install" disabled={installing}
                onClick={async () => { setInstalling(true); try { deferredPrompt.prompt(); await deferredPrompt.userChoice } catch { /* dismissed */ } setInstalling(false) }}>
                {installing ? 'Installing' : 'Add it to your home screen'}
              </button>
            )}
          </div>
        )
    }
  }

  return (
    <div className="ob">
      <Aura tone={light.tone} strength={light.strength} variant={step === 'ready' ? 'portal' : 'blobs'} />

      <header className="ob-top">
        <button className="ob-back" onClick={() => go(index - 1)} style={{ visibility: index > 0 ? 'visible' : 'hidden' }} aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M13.5 4L6.5 11l7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="ob-progress" role="progressbar" aria-label="Setup" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={index}>
          <i style={{ transform: `scaleX(${Math.max(0.04, index / (steps.length - 1))})` }} />
        </span>
        <button className="ob-skip" onClick={finish} style={{ visibility: step !== 'ready' ? 'visible' : 'hidden' }}>Skip</button>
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
