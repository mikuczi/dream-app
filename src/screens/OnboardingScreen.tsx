import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import './OnboardingScreen.css'
import { Aura, type AuraTone } from '../components/Aura'
import { Sparkle, Starburst, HalftoneOrb, Words } from '../components/Glyphs'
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

type StepId = 'welcome' | 'name' | 'recall' | 'goals' | 'reminders' | 'birthday' | 'whatsapp' | 'ready'

const TONE: Record<StepId, AuraTone> = {
  welcome: 'night', name: 'violet', recall: 'night', goals: 'pink',
  reminders: 'dawn', birthday: 'rose', whatsapp: 'teal', ready: 'ember',
}
const RECALL_TONES: AuraTone[] = ['pink', 'violet', 'night', 'teal', 'lime']
const RECALL_COLORS = ['var(--dream-pink)', 'var(--dream-violet)', 'rgba(255,255,255,0.7)', 'var(--dream-teal)', 'var(--dream-lime)']

const GOALS = [
  { id: 'recall',   label: 'Remember more of them' },
  { id: 'symbols',  label: 'Understand what they mean' },
  { id: 'patterns', label: 'See my patterns' },
  { id: 'lucid',    label: 'Learn to dream lucidly' },
  { id: 'share',    label: 'Share them with friends' },
]

const FREQUENCIES: { id: ReminderFrequency; label: string; sub: string }[] = [
  { id: 'daily',    label: 'Every morning',  sub: 'A gentle nudge when you wake up' },
  { id: 'few-days', label: 'Every few days', sub: 'Every third morning, never on a day you already recorded' },
  { id: 'off',      label: 'In my own time', sub: 'No reminders. Open the app whenever you like' },
]
const TIMES = ['06:30', '07:00', '07:30', '08:00', '09:00']

const NATIVE = Capacitor.isNativePlatform()
const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const clock = (t: string) => t.replace(/^0/, '')

// ── Curved slider (the "eye" slider from the reference) ─────
const P0 = { x: 44, y: 54 }, P1 = { x: 170, y: 118 }, P2 = { x: 296, y: 54 }
function pointAt(t: number) {
  const u = 1 - t
  return { x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x, y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y }
}

function CurveSlider({ value, onChange, labels }: { value: number | null; onChange: (v: number) => void; labels: [string, string, string] }) {
  const STOPS = 5
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null) // 0–1 while dragging
  const lastStop = useRef<number | null>(value)
  const t = drag ?? (value === null ? 0.5 : value / (STOPS - 1))
  const knob = pointAt(t)
  const nearest = Math.round(t * (STOPS - 1))
  const touched = value !== null || drag !== null
  const zone = nearest <= 1 ? 0 : nearest === 2 ? 1 : 2

  function tFromPointer(clientX: number) {
    const el = ref.current
    if (!el) return 0.5
    const r = el.getBoundingClientRect()
    const x = ((clientX - r.left) / r.width) * 340
    return Math.min(1, Math.max(0, (x - P0.x) / (P2.x - P0.x)))
  }
  function move(clientX: number) {
    const nt = tFromPointer(clientX)
    setDrag(nt)
    const stop = Math.round(nt * (STOPS - 1))
    if (stop !== lastStop.current) { lastStop.current = stop; haptic('selection'); onChange(stop) }
  }

  return (
    <div className="curve">
      <div className="curve-labels">
        {labels.map((l, i) => <span key={l} className={touched && i === zone ? 'is-on' : ''}>{l}</span>)}
      </div>
      <div
        ref={ref}
        className={`curve-pad ${drag !== null ? 'is-dragging' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={`${labels[0]} to ${labels[2]}`}
        aria-valuemin={0}
        aria-valuemax={STOPS - 1}
        aria-valuenow={value ?? 2}
        onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e.clientX) }}
        onPointerMove={e => { if (drag !== null) move(e.clientX) }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={e => {
          const cur = value ?? 2
          if (e.key === 'ArrowLeft' && cur > 0) { onChange(cur - 1); haptic('selection') }
          if (e.key === 'ArrowRight' && cur < STOPS - 1) { onChange(cur + 1); haptic('selection') }
        }}
      >
        <svg viewBox="0 0 340 172" aria-hidden="true">
          <path className="curve-band" d={`M${P0.x} ${P0.y} Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`} />
          <path className="curve-line" d={`M${P0.x} ${P0.y} Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`} />
          {Array.from({ length: STOPS }, (_, i) => {
            const p = pointAt(i / (STOPS - 1))
            return <circle key={i} className={`curve-dot ${i === nearest && touched ? 'is-near' : ''}`} cx={p.x} cy={p.y} r={5.5} fill={RECALL_COLORS[i]} />
          })}
          <g className="curve-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}>
            <circle r="44" className="curve-knob-disc" />
            <g className="curve-eye">
              <path d="M-23 0 Q0 -17 23 0 Q0 17 -23 0 Z" fill="#fff" />
              <circle cx={(t - 0.5) * 14} cy="0" r="7.5" fill="#0b0b0c" />
            </g>
          </g>
        </svg>
      </div>
      <p className="curve-hint">Swipe to move the slider</p>
    </div>
  )
}

function Option({ on, onClick, label, sub, delay, multi }: { on: boolean; onClick: () => void; label: string; sub?: string; delay: number; multi?: boolean }) {
  return (
    <button className={`ob-option rise ${on ? 'is-on' : ''}`} style={d(delay)} onClick={onClick} role={multi ? 'checkbox' : 'radio'} aria-checked={on}>
      <span className="ob-option-mark" aria-hidden="true">{on ? <Sparkle size={17} /> : '→'}</span>
      <span className="ob-option-text">
        <span className="ob-option-label">{label}</span>
        {sub && <span className="ob-option-sub">{sub}</span>}
      </span>
    </button>
  )
}

export function OnboardingScreen({ onDone, deferredPrompt, installSkipped, hasAccount, suggestedUsername, offerWhatsApp = true, claimUsername }: OnboardingScreenProps) {
  const steps = useMemo<StepId[]>(
    () => ['welcome', ...(hasAccount ? ['name' as const] : []), 'recall', 'goals', 'reminders', 'birthday', ...(offerWhatsApp ? ['whatsapp' as const] : []), 'ready'],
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
    const t = setTimeout(() => setLeaving(null), 340)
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

  // What the bottom bar says, and whether it's the bright (answered) version
  const cta: { label: string; primary: boolean } = (() => {
    switch (step) {
      case 'welcome':   return { label: 'Begin', primary: true }
      case 'name':      return username ? { label: checking ? 'Checking' : 'Continue', primary: true } : { label: 'Skip for now', primary: false }
      case 'recall':    return recall === null ? { label: "I don't know", primary: false } : { label: 'Continue', primary: true }
      case 'goals':     return goals.length ? { label: 'Continue', primary: true } : { label: 'Skip', primary: false }
      case 'reminders':
        if (!frequency) return { label: 'Decide later', primary: false }
        if (frequency !== 'off' && NATIVE && notificationsAllowed === undefined) return { label: 'Allow reminders', primary: true }
        return { label: 'Continue', primary: true }
      case 'birthday':  return dob ? { label: 'Continue', primary: true } : { label: "I'd rather not say", primary: false }
      case 'whatsapp':  return whatsapp === null ? { label: 'Not now', primary: false } : { label: 'Continue', primary: true }
      case 'ready':     return { label: 'Start your journal', primary: true }
    }
  })()

  const tone: AuraTone = step === 'recall' && recall !== null ? RECALL_TONES[recall] : TONE[step]
  const numbered: StepId[] = steps.filter(s => s !== 'welcome' && s !== 'ready')
  const qNumber = numbered.indexOf(step) + 1
  const progress = index / (steps.length - 1)

  function renderStep(s: StepId): ReactNode {
    switch (s) {
      case 'welcome':
        return (
          <>
            <p className="eyebrow rise">Speak with Dreams · A private journal</p>
            <h1 className="ob-q ob-q-hero"><Words text="Your dreams, kept and understood." start={120} /></h1>
            <p className="ob-help rise" style={d(700)}>Say them out loud when you wake. They stay private, they get read with care, and over time you see what your nights are telling you.</p>
            <div className="ob-welcome-art" aria-hidden="true">
              <Starburst className="ob-burst" size={104} />
              <Sparkle className="ob-spark" size={58} />
              <HalftoneOrb className="ob-orb" size={128} />
            </div>
          </>
        )
      case 'name':
        return (
          <>
            <h1 className="ob-q"><Words text="What name should friends find you by?" /></h1>
            <p className="ob-help rise" style={d(450)}>Your dreams stay private. This name is only for the people you choose to share with.</p>
            <div className="ob-answer">
              <label className="ob-handle rise" style={d(550)}>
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
              {nameError ? <p className="ob-error">{nameError}</p> : <p className="ob-hint rise" style={d(650)}>Letters, numbers, underscores</p>}
            </div>
          </>
        )
      case 'recall':
        return (
          <>
            <h1 className="ob-q"><Words text="How often do you remember your dreams?" /></h1>
            <div className="ob-answer rise" style={d(500)}>
              <CurveSlider value={recall} onChange={setRecall} labels={['Almost never', 'Sometimes', 'Every night']} />
            </div>
          </>
        )
      case 'goals':
        return (
          <>
            <h1 className="ob-q"><Words text="What draws you to your dreams?" /></h1>
            <p className="ob-help rise" style={d(380)}>Pick as many as you like.</p>
            <div className="ob-answer ob-options" role="group">
              {GOALS.map((g, i) => (
                <Option key={g.id} multi on={goals.includes(g.id)} label={g.label} delay={460 + i * 70}
                  onClick={() => { haptic('selection'); setGoals(p => (p.includes(g.id) ? p.filter(x => x !== g.id) : [...p, g.id])) }} />
              ))}
            </div>
          </>
        )
      case 'reminders':
        return (
          <>
            <h1 className="ob-q"><Words text="Should we remind you to tell us your dreams?" /></h1>
            <div className="ob-answer ob-options" role="radiogroup">
              {FREQUENCIES.map((f, i) => (
                <Option key={f.id} on={frequency === f.id} label={f.label} sub={f.sub} delay={480 + i * 80}
                  onClick={() => { haptic('selection'); setFrequency(f.id); setNotifNote('') }} />
              ))}
              <div className={`ob-times ${frequency && frequency !== 'off' ? 'is-open' : ''}`}>
                <p className="eyebrow">Around</p>
                <div className="ob-time-row">
                  {TIMES.map(t => (
                    <button key={t} className={`ob-chip ${time === t ? 'is-on' : ''}`} onClick={() => { haptic('selection'); setTime(t) }}>{clock(t)}</button>
                  ))}
                  <input className="ob-time-input" type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} aria-label="Another time" />
                </div>
              </div>
              {notifNote && <p className="ob-note">{notifNote}</p>}
            </div>
          </>
        )
      case 'birthday':
        return (
          <>
            <h1 className="ob-q"><Words text="When were you born?" /></h1>
            <p className="ob-help rise" style={d(320)}>Optional. It's used only to read your dreams alongside your sky, and it's never shown to anyone.</p>
            <div className="ob-answer">
              <input className="ob-date rise" style={d(420)} type="date" max={today} min="1900-01-01" value={dob}
                onChange={e => { setDob(e.target.value); if (e.target.value) haptic('light') }} aria-label="Date of birth" />
              {sign && (
                <div className="ob-sign" key={sign.sign}>
                  <span className="ob-sign-glyph">{sign.symbol}</span>
                  <span className="ob-sign-text">
                    <span className="ob-sign-name">{sign.sign}</span>
                    <span className="eyebrow">{sign.element} · {sign.dates}</span>
                  </span>
                  <Sparkle className="ob-sign-spark" size={22} />
                </div>
              )}
            </div>
          </>
        )
      case 'whatsapp':
        return (
          <>
            <h1 className="ob-q"><Words text="Send dreams as voice notes on WhatsApp?" /></h1>
            <div className="ob-chat" aria-hidden="true">
              <div className="ob-bubble">
                <span className="ob-play"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg></span>
                <span className="ob-wave">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--i': i, height: `${30 + Math.abs(Math.sin(i * 1.7)) * 70}%` } as CSSProperties} />)}</span>
                <span className="ob-dur">0:23</span>
              </div>
              <div className="ob-bubble-bot"><span className="ob-typing"><i /><i /><i /></span><span className="ob-bot-text">Dream kept. Reading it now</span></div>
            </div>
            <div className="ob-answer ob-options" role="radiogroup">
              <Option on={whatsapp === true} label="Yes, connect WhatsApp" sub="You'll get a one-time code to send from your phone" delay={900}
                onClick={() => { haptic('selection'); setWhatsapp(true) }} />
              <Option on={whatsapp === false} label="Not now" sub="You can connect it any time from your profile" delay={980}
                onClick={() => { haptic('selection'); setWhatsapp(false) }} />
            </div>
          </>
        )
      case 'ready': {
        const lines = [
          'Your dreams · private',
          frequency && frequency !== 'off' ? `Reminders · ${frequency === 'daily' ? 'every morning' : 'every few days'}, ${clock(time)}` : 'Reminders · in your own time',
          sign ? `Star sign · ${sign.sign}` : null,
          whatsapp ? 'WhatsApp · connect next' : null,
        ].filter(Boolean) as string[]
        return (
          <div className="ob-ready">
            <p className="ob-ready-brand rise" style={d(200)}>Speak with Dreams</p>
            <h1 className="ob-ready-title"><Words text={hasAccount && username ? `Sleep well, @${username}.` : 'Sleep well.'} start={380} step={90} /></h1>
            <ul className="ob-ready-lines">
              {lines.map((l, i) => <li key={l} className="rise" style={d(900 + i * 110)}>{l}</li>)}
            </ul>
            {installSkipped && deferredPrompt && (
              <button className="arrow-link ob-install rise" style={d(1400)} disabled={installing}
                onClick={async () => { setInstalling(true); try { deferredPrompt.prompt(); await deferredPrompt.userChoice } catch { /* dismissed */ } setInstalling(false) }}>
                <span className="arrow">→</span>{installing ? 'Installing' : 'Add it to your home screen'}
              </button>
            )}
          </div>
        )
      }
    }
  }

  return (
    <div className={`ob is-step-${step}`}>
      <Aura tone={tone} variant={step === 'ready' ? 'portal' : 'blobs'} strength={step === 'ready' ? 0.95 : 0.62} />

      <header className="ob-top">
        <button className="ob-back" onClick={() => go(index - 1)} style={{ visibility: index > 0 && step !== 'ready' ? 'visible' : 'hidden' }} aria-label="Back">←</button>
        <div className="ob-progress" aria-hidden="true"><span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} /></div>
        <button className="ob-skip" onClick={finish} style={{ visibility: step !== 'ready' ? 'visible' : 'hidden' }}>Skip</button>
      </header>

      <div className="ob-stage-wrap">
        {leaving && <section key={`out-${leaving.key}`} className={`ob-stage is-leaving ob-stage-${leaving.step}`} aria-hidden="true">{renderStep(leaving.step)}</section>}
        <section key={step} className={`ob-stage ob-stage-${step}`}>
          {qNumber > 0 && <p className="eyebrow ob-count rise">{String(qNumber).padStart(2, '0')} / {String(numbered.length).padStart(2, '0')}</p>}
          {renderStep(step)}
        </section>
      </div>

      <footer className="ob-bar">
        <button className={`ob-cta ${cta.primary ? 'is-primary' : ''}`} onClick={() => void next()} disabled={checking}>
          <span key={cta.label} className="ob-cta-text">{cta.label} <span aria-hidden="true">→</span></span>
        </button>
      </footer>
    </div>
  )
}
