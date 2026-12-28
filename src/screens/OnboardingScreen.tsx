import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import './OnboardingScreen.css'
import { DoorMark } from '../components/DoorMark'
import { StylePicker } from '../components/StylePicker'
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

const RECALL = ['Almost never', 'Now and then', 'Sometimes', 'Often', 'Every night']

const GOALS = [
  { id: 'recall',   label: 'Remember more of them' },
  { id: 'symbols',  label: 'Understand what they mean' },
  { id: 'patterns', label: 'See my patterns' },
  { id: 'lucid',    label: 'Learn to dream lucidly' },
  { id: 'share',    label: 'Share them with friends' },
]

const FREQUENCIES: { id: ReminderFrequency; label: string; sub: string }[] = [
  { id: 'daily',    label: 'Every morning',  sub: 'When you wake up' },
  { id: 'few-days', label: 'Every few days', sub: 'Not on days you already recorded' },
  { id: 'off',      label: 'No reminders',   sub: 'I’ll open the app myself' },
]
const TIMES = ['06:30', '07:00', '07:30', '08:00', '09:00']

const NATIVE = Capacitor.isNativePlatform()
const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const clock = (t: string) => t.replace(/^0/, '')

/** One answer. Its little door is almost closed until you choose it. */
function Option({ on, onClick, label, sub, multi }: { on: boolean; onClick: () => void; label: string; sub?: string; multi?: boolean }) {
  return (
    <button className={`ob-option ${on ? 'is-on' : ''}`} onClick={() => { haptic('selection'); onClick() }} role={multi ? 'checkbox' : 'radio'} aria-checked={on}>
      <span className="ob-option-text">
        <span>{label}</span>
        {sub && <small>{sub}</small>}
      </span>
      <DoorMark size={30} open={on ? 1 : 0.12} />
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
        if (!ok) { setNotifNote('Notifications are off for now. You can turn them on later in Settings.'); return }
      } else {
        setNotificationsAllowed(false)
        setNotifNote('Saved. Reminders arrive through the iPhone app.')
        return
      }
    }
    if (step === 'ready') { finish(); return }
    go(index + 1)
  }

  // What the button says, and whether it's the bright (answered) one
  const cta: { label: string; primary: boolean } = (() => {
    switch (step) {
      case 'welcome':   return { label: 'Come in', primary: true }
      case 'name':      return username ? { label: checking ? 'Checking' : 'Continue', primary: true } : { label: 'Skip for now', primary: false }
      case 'recall':    return recall === null ? { label: 'I don’t know', primary: false } : { label: 'Continue', primary: true }
      case 'goals':     return goals.length ? { label: 'Continue', primary: true } : { label: 'Skip', primary: false }
      case 'style':     return imageStyle ? { label: 'Continue', primary: true } : { label: 'Decide later', primary: false }
      case 'reminders':
        if (!frequency) return { label: 'Decide later', primary: false }
        if (frequency !== 'off' && NATIVE && notificationsAllowed === undefined) return { label: 'Allow reminders', primary: true }
        return { label: 'Continue', primary: true }
      case 'birthday':  return dob ? { label: 'Continue', primary: true } : { label: 'I’d rather not say', primary: false }
      case 'whatsapp':  return whatsapp === null ? { label: 'Not now', primary: false } : { label: 'Continue', primary: true }
      case 'ready':     return { label: 'Open my journal', primary: true }
    }
  })()

  function renderStep(s: StepId): ReactNode {
    switch (s) {
      case 'welcome':
        return (
          <div className="ob-door-page">
            <DoorMark size={210} open={0.12} />
            <h1 className="ob-q rise" style={d(150)}>Your dreams, kept and understood.</h1>
            <p className="ob-help rise" style={d(300)}>Say them out loud when you wake. They stay private until you share one.</p>
          </div>
        )
      case 'name':
        return (
          <>
            <h1 className="ob-q rise">What should friends call you?</h1>
            <p className="ob-help rise" style={d(80)}>Only people you share a dream with see this name.</p>
            <div className="ob-answer rise" style={d(160)}>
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
            <h1 className="ob-q rise">How often do you remember your dreams?</h1>
            <div className="ob-answer rise" style={d(120)}>
              <div className="ob-nights" role="radiogroup" aria-label="How often you remember your dreams">
                {RECALL.map((label, i) => (
                  <button key={label} role="radio" aria-checked={recall === i} aria-label={label}
                    className={recall !== null && i <= recall ? 'is-lit' : ''}
                    onClick={() => { haptic('selection'); setRecall(i) }}><i /></button>
                ))}
              </div>
              <p className="ob-nights-said" aria-hidden="true">{recall === null ? 'Tap a door' : RECALL[recall]}</p>
            </div>
          </>
        )
      case 'goals':
        return (
          <>
            <h1 className="ob-q rise">What draws you to your dreams?</h1>
            <p className="ob-help rise" style={d(80)}>Pick as many as you like.</p>
            <div className="ob-answer ob-options rise" style={d(160)} role="group">
              {GOALS.map(g => (
                <Option key={g.id} multi on={goals.includes(g.id)} label={g.label}
                  onClick={() => setGoals(p => (p.includes(g.id) ? p.filter(x => x !== g.id) : [...p, g.id]))} />
              ))}
            </div>
          </>
        )
      case 'style':
        return (
          <>
            <h1 className="ob-q rise">How should your dreams look?</h1>
            <p className="ob-help rise" style={d(80)}>Every dream gets a picture. You can change this later.</p>
            <div className="ob-answer rise" style={d(160)}><StylePicker value={imageStyle} onChange={setImageStyle} /></div>
          </>
        )
      case 'reminders':
        return (
          <>
            <h1 className="ob-q rise">Shall we ask you in the morning?</h1>
            <p className="ob-help rise" style={d(80)}>Dreams fade within minutes.</p>
            <div className="ob-answer ob-options rise" style={d(160)} role="radiogroup">
              {FREQUENCIES.map(f => (
                <Option key={f.id} on={frequency === f.id} label={f.label} sub={f.sub}
                  onClick={() => { setFrequency(f.id); setNotifNote('') }} />
              ))}
              {frequency && frequency !== 'off' && (
                <div className="ob-times" role="group" aria-label="Around what time">
                  {TIMES.map(t => (
                    <button key={t} className={time === t ? 'is-on' : ''} aria-pressed={time === t} onClick={() => { haptic('selection'); setTime(t) }}>{clock(t)}</button>
                  ))}
                </div>
              )}
              {notifNote && <p className="ob-note" role="status">{notifNote}</p>}
            </div>
          </>
        )
      case 'birthday':
        return (
          <>
            <h1 className="ob-q rise">When were you born?</h1>
            <p className="ob-help rise" style={d(80)}>Only used for your readings. Never shown to anyone.</p>
            <div className="ob-answer rise" style={d(160)}>
              <input className="ob-date" type="date" max={today} min="1900-01-01" value={dob}
                onChange={e => setDob(e.target.value)} aria-label="Date of birth" />
              <p className="ob-note ob-sign">{sign ? sign.sign : ' '}</p>
            </div>
          </>
        )
      case 'whatsapp':
        return (
          <>
            <h1 className="ob-q rise">Send dreams from WhatsApp too?</h1>
            <p className="ob-help rise" style={d(80)}>A voice note lands in your journal as a dream.</p>
            <div className="ob-answer ob-options rise" style={d(160)} role="radiogroup">
              <Option on={whatsapp === true} label="Yes, connect it" sub="You get a code to send once" onClick={() => setWhatsapp(true)} />
              <Option on={whatsapp === false} label="Not now" sub="It’s in your profile when you want it" onClick={() => setWhatsapp(false)} />
            </div>
          </>
        )
      case 'ready':
        return (
          <div className="ob-door-page">
            <DoorMark size={210} open={1} />
            <h1 className="ob-q rise" style={d(150)}>Sleep well{hasAccount && username ? `, ${username}` : ''}.</h1>
            <p className="ob-help rise" style={d(300)}>
              {frequency && frequency !== 'off' && notificationsAllowed
                ? `We’ll ask about your dream around ${clock(time)}.`
                : 'When you wake up, tap the microphone and tell it.'}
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

  const asking = step !== 'welcome' && step !== 'ready'

  return (
    <div className="ob">
      <header className="ob-top">
        {asking && <>
          <button className="glass glass-circle" onClick={() => go(index - 1)} aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {/* The logo is the progress: with every answer the door opens a little more */}
          <span className="ob-progress" role="progressbar" aria-label="Setup" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={index}>
            <DoorMark size={44} open={0.12 + 0.88 * (index / (steps.length - 1))} />
          </span>
          <button className="ob-skip" onClick={finish}>Skip</button>
        </>}
      </header>

      <div className="ob-stage-wrap">
        {leaving && <section key={`out-${leaving.key}`} className="ob-stage is-leaving" aria-hidden="true">{renderStep(leaving.step)}</section>}
        <section key={step} className="ob-stage">{renderStep(step)}</section>
      </div>

      <footer className="ob-bar">
        <button className={cta.primary ? 'btn-primary' : 'btn-quiet'} onClick={() => void next()} disabled={checking}>{cta.label}</button>
      </footer>
    </div>
  )
}
