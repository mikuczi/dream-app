import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import './OnboardingScreen.css'
import { Aura, type AuraTone } from '../components/Aura'
import { DoorLogo } from '../components/DoorLogo'
import { EyeSlider } from '../components/EyeSlider'
import { OracleTalk } from '../components/OracleTalk'
import { Words } from '../components/Glyphs'
import { StylePicker } from '../components/StylePicker'
import { Tick } from '../components/Tick'
import { canChooseStyle } from '../data/pictureStyles'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'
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
  /** Left with "Skip" on this step: Settings offers to go on from here. Null = finished. */
  left?: StepId | null
}

/** What was answered before, to go on with a set-up that was skipped halfway */
export interface OnboardingResume {
  username?: string
  dob?: string
  profile?: DreamerProfile
  recall?: number
  imageStyle?: string
  /** The step it was left at */
  at?: StepId | null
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
  /** Going on from Settings: starts after the welcome, at the first step still open, with the answers given before */
  resume?: OnboardingResume
}

export type StepId = 'welcome' | 'name' | 'oracle' | 'recall' | 'style' | 'whatsapp' | 'ready'

/** From an eye that sleeps to one that is wide open */
const RECALL = [
  { label: 'Hardly ever',   reply: 'One word is enough to start.' },
  { label: 'Now and then',  reply: 'We’ll catch those.' },
  { label: 'Some mornings', reply: 'Plenty to begin with.' },
  { label: 'Most mornings', reply: 'You’ll fill this up fast.' },
  { label: 'Every morning', reply: 'Lucky you.' },
]

/** A week of mornings, a door for each: lit means we ask */
const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)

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

export function OnboardingScreen({ onDone, deferredPrompt, installSkipped, hasAccount, suggestedUsername, offerWhatsApp = true, claimUsername, resume }: OnboardingScreenProps) {
  const steps = useMemo<StepId[]>(
    () => ['welcome', ...(hasAccount ? ['name' as const] : []), 'oracle', 'recall', ...(canChooseStyle ? ['style' as const] : []),
      // The wake-up time is no longer asked here: on the web its calendar file opened an empty tab mid-setup.
      // It's asked later, once the first dream is in (WakeNudge on the journal) and in Settings.
      ...(offerWhatsApp ? ['whatsapp' as const] : []), 'ready'],
    [hasAccount, offerWhatsApp],
  )
  // Going on from Settings: the first step not answered yet, from where it was left (never the welcome again)
  const [index, setIndexNow] = useState(() => {
    if (!resume) return 0
    const open = (s: StepId) => s === 'name' ? !(resume.username ?? suggestedUsername) : s === 'oracle' ? !resume.profile?.lens
      : s === 'recall' ? resume.recall === undefined : s === 'style' ? !resume.imageStyle : s === 'whatsapp' || s === 'ready'
    const from = Math.max(1, resume.at ? steps.indexOf(resume.at) : 1)
    const firstOpen = steps.findIndex((s, i) => i >= 1 && open(s))
    return Math.max(1, Math.min(from, firstOpen < 0 ? steps.length - 1 : firstOpen))
  })
  /** The furthest step reached: the dots up to it take you back (people tap them to go back) */
  const [furthest, setFurthest] = useState(index)
  const setIndex = (i: number) => { setIndexNow(i); setFurthest(f => Math.max(f, i)) }
  const [leaving, setLeaving] = useState<{ step: StepId; key: number } | null>(null)
  const step = steps[index]

  const [username, setUsername] = useState(resume?.username ?? suggestedUsername ?? '')
  const [nameError, setNameError] = useState('')
  const [checking, setChecking] = useState(false)
  const [recall, setRecall] = useState<number | null>(resume?.recall ?? null)
  const [profile, setProfile] = useState<DreamerProfile | undefined>(resume?.profile)
  const [imageStyle, setImageStyle] = useState<string | undefined>(resume?.imageStyle)
  const [dob, setDob] = useState(resume?.dob ?? '')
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
  }

  /** Done, or left with Skip on a step (`left`), keeping every answer given so far */
  function finish(left: StepId | null = null) {
    haptic('success')
    onDone({
      left,
      username: hasAccount && /^[a-z0-9_]{2,20}$/.test(username) ? username : undefined,
      recall: recall ?? undefined,
      imageStyle,
      profile,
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
    if (step === 'ready') { finish(); return }
    go(index + 1)
  }

  // What the button says, and whether it's the bright (answered) one
  const cta: { label: string; primary: boolean } = (() => {
    switch (step) {
      case 'welcome':   return { label: t('Set up my journal'), primary: true }
      // No "Skip for now": people tapped it to accept their name (Miki, 31 Dec 2026)
      case 'name':      return { label: checking ? t('Checking') : t('Continue'), primary: Boolean(username) }
      case 'recall':    return recall === null ? { label: t('Not sure'), primary: false } : { label: t('Continue'), primary: true }
      case 'oracle':    return { label: t('Continue'), primary: true }
      case 'style':     return imageStyle ? { label: t('Continue'), primary: true } : { label: t('Decide later'), primary: false }
      case 'whatsapp':  return whatsapp === null ? { label: t('Not now'), primary: false } : { label: t('Continue'), primary: true }
      case 'ready':     return { label: t('Open my journal'), primary: true }
    }
  })()

  // The light behind the questions: night at first, brighter the more you remember, and the hour you wake up
  const light: { tone: AuraTone; strength: number } = (() => {
    switch (step) {
      case 'recall':    return { tone: recall !== null && recall > 2 ? 'dusk' : 'night', strength: recall === null ? 0.6 : 0.34 + recall * 0.13 }
      case 'style':     return { tone: 'night', strength: 0.4 }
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
            <p className="ob-help rise" style={d(480)}>{t('Say it out loud or write it down, before it fades. Every dream stays private until you share it.')}</p>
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
              {t('When you wake up, tap the microphone and just talk.')}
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
        <OracleTalk initial={profile} dob={dob} resume={Boolean(resume)} onExit={() => go(index + 1)} onBack={() => go(index - 1)}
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
        {/* One dot per step: the ones already reached take you back there */}
        <ol className="ob-dots" aria-label={t('Setup')}>
          {steps.map((s, i) => (
            <li key={s}>
              <button type="button" className={`ob-dot ${i < index ? 'is-done' : ''} ${i === index ? 'is-here' : ''}`} disabled={i > furthest || i === index}
                aria-current={i === index ? 'step' : undefined} aria-label={t('Step {n} of {all}', { n: i + 1, all: steps.length })}
                onClick={() => { haptic('selection'); go(i) }} />
            </li>
          ))}
        </ol>
        {/* No Skip on the name: people tapped it to accept, and left the whole set-up (Miki, 31 Dec 2026) */}
        <button className="ob-skip" onClick={() => finish(step)} style={{ visibility: step !== 'ready' && step !== 'name' ? 'visible' : 'hidden' }}>{t('Skip')}</button>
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
