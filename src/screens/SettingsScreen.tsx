import { portraitLights, rightSoFar } from '../lib/dreamerProfile'
import { useEffect, useState, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import './SettingsScreen.css'
import type { User } from '../types/dream'
import type { UserSettings } from '../lib/userSettings'
import { askNotificationPermission, notificationPermission, type NotifPermission } from '../lib/reminders'
import { isIOS, sendTestPush } from '../lib/webPush'
import type { ReminderFrequency } from '../utils/reminderSchedule'
import { calendarLink, CALENDAR_FILE, clock } from '../lib/wakeCalendar'
import { getZodiacSign } from '../utils/astro'
import { haptic } from '../lib/haptics'
import { savedLanguage, saveLanguage, voiceLanguages, type VoiceLanguage } from '../lib/voice'
import { canTranscribe } from '../lib/transcribe'
import { StylePicker } from '../components/StylePicker'
import { DEFAULT_STYLE, canChooseStyle } from '../data/pictureStyles'
import { FREE_PATTERN_DAYS, FREE_READINGS, PAYMENTS_OPEN } from '../lib/plan'
import { HAS_STORE, managePlan, restorePlan } from '../lib/store'
import { fetchPublicProfile } from '../lib/firestore'
import type { DeleteResult } from '../lib/deleteAccount'
import { SITE } from '../lib/site'
import { ASKS_ABOUT_AI, ON_IPHONE } from '../lib/aiPermission'
import { BIRTH_PLACES } from '../data/birthPlaces'
import { t, uiLang } from '../lib/i18n'

type ProfileResult = 'ok' | 'taken' | 'invalid' | 'offline'

interface SettingsScreenProps {
  user: User | null
  settings: UserSettings
  /** Signed in with Google (not a device-only account) */
  hasAccount: boolean
  paid: boolean
  tester: boolean
  onChangeSettings: (next: UserSettings) => void
  onChangeProfile: (patch: { username?: string; dob?: string }) => Promise<ProfileResult>
  onInvite: () => void
  onWhatsApp?: () => void
  onWrapped?: () => void
  /** Premium was bought on this iPhone, so Apple is where it's changed or cancelled */
  storePlan?: boolean
  /** People they blocked */
  blocked?: string[]
  onUnblock?: (uid: string) => void
  /** Opens the fortune-teller conversation again, to change the portrait */
  onPortrait?: () => void
  /** Admins only: show onboarding again, from the first screen */
  /** The ways a dream can be read, and what each one needs */
  onSchools?: () => void
  onWay?: () => void
  onReplayOnboarding?: () => void
  /** Everybody: go on with the set-up where it was left (it was skipped by mistake), answers kept */
  onContinueOnboarding?: () => void
  /** Admins only: product analytics */
  onAnalytics?: () => void
  onSignOut: () => void
  onBack: () => void
  onClearDreams: () => void
  /** Deletes the account and everything in it. Resolves only when it did not work. */
  onDeleteAccount: () => Promise<DeleteResult>
}

const NATIVE = Capacitor.isNativePlatform()
// The iPhone app only talks about readings once there is a server to write them
const PLANS = !NATIVE || PAYMENTS_OPEN
const READINGS = !NATIVE || Boolean(import.meta.env.VITE_BACKEND_URL)

const openPage = (path: string) => window.open(`${SITE}${path}`, '_blank', 'noopener')

const FREQ: { id: ReminderFrequency; label: string }[] = [
  { id: 'daily', label: 'Every morning' },
  { id: 'few-days', label: 'Every few days' },
  { id: 'off', label: 'Off' },
]

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className={`st-toggle ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} aria-label={label}
      onClick={() => { haptic('selection'); onChange(!on) }}>
      <span className="st-toggle-knob" />
    </button>
  )
}

function Group({ title, children, note, delay }: { title?: string; children: ReactNode; note?: ReactNode; delay: number }) {
  return (
    <section className="st-group rise" style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      {title && <h2 className="eyebrow st-group-title">{title}</h2>}
      <div className="st-card">{children}</div>
      {note && <p className="st-note">{note}</p>}
    </section>
  )
}

function Row({ label, sub, children, onClick, danger }: { label: string; sub?: ReactNode; children?: ReactNode; onClick?: () => void; danger?: boolean }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`st-row ${onClick ? 'is-button' : ''} ${danger ? 'is-danger' : ''}`} onClick={onClick}>
      <span className="st-row-text">
        <span className="st-row-label">{label}</span>
        {sub && <span className="st-row-sub">{sub}</span>}
      </span>
      {children}
      {onClick && !children && <span className="st-chevron" aria-hidden="true">›</span>}
    </Tag>
  )
}

function Blocked({ uid, onUnblock }: { uid: string; onUnblock: () => void }) {
  const [name, setName] = useState('…')
  useEffect(() => { void fetchPublicProfile(uid).catch(() => null).then(p => setName(p?.name ?? t('Someone who left'))) }, [uid])
  return <Row label={name} sub={t('Tap to unblock')} onClick={onUnblock} />
}

export function SettingsScreen({
  user, settings, hasAccount, paid, tester, onChangeSettings, onChangeProfile, onInvite, onWhatsApp, onWrapped, onPortrait, onSchools, onWay, onReplayOnboarding, onContinueOnboarding, onAnalytics, onSignOut, onBack, onClearDreams, onDeleteAccount, storePlan = false, blocked = [], onUnblock,
}: SettingsScreenProps) {
  const [permission, setPermission] = useState<NotifPermission>(NATIVE ? 'prompt' : 'unsupported')
  const [asking, setAsking] = useState(false)
  const [testState, setTestState] = useState<'idle' | 'sending' | 'sent' | 'none' | 'failed'>('idle')
  const [username, setUsername] = useState(user?.username ?? '')
  const [nameState, setNameState] = useState<'idle' | 'saving' | 'saved' | ProfileResult>('idle')
  const [dob, setDob] = useState(user?.dob ?? settings.dob ?? '')
  const [clearConfirm, setClearConfirm] = useState(false)
  const [deleting, setDeleting] = useState<'closed' | 'ask' | 'working' | DeleteResult>('closed')
  const [restored, setRestored] = useState('')
  const [languages, setLanguages] = useState<VoiceLanguage[]>([])
  // Somebody who once said no to the AI has it off until they switch it on here
  const autoRead = settings.autoRead && settings.aiReading !== 'off'
  // Somebody who said no to the AI back when the app asked: nothing starts by itself until they switch it on here
  const talks = autoRead && settings.aiSharing !== 'no'
  const [language, setLanguage] = useState(savedLanguage() ?? '')

  useEffect(() => { void notificationPermission().then(setPermission) }, [])
  useEffect(() => { voiceLanguages().then(l => { setLanguages(l); setLanguage(now => now || l[0]?.id || '') }).catch(() => {}) }, [])

  const reminders = settings.reminders
  const sign = /^\d{4}-\d{2}-\d{2}$/.test(dob) ? getZodiacSign(dob) : null

  function setReminders(patch: Partial<UserSettings['reminders']>) {
    onChangeSettings({ ...settings, reminders: { ...reminders, ...patch } })
  }

  async function allowNotifications() {
    setAsking(true)
    const ok = await askNotificationPermission(reminders)
    setAsking(false)
    // On the web a "no" can also be a closed prompt; ask the browser what it really is now
    setPermission(ok ? 'granted' : NATIVE ? 'denied' : await notificationPermission())
    if (ok) onChangeSettings({ ...settings, reminders: { ...reminders } })
  }

  async function testNotification() {
    setTestState('sending')
    setTestState(await sendTestPush())
  }

  async function saveUsername() {
    if (username === user?.username) return
    if (!/^[a-z0-9_]{2,20}$/.test(username)) { setNameState('invalid'); return }
    setNameState('saving')
    const r = await onChangeProfile({ username })
    setNameState(r === 'ok' ? 'saved' : r)
    if (r === 'ok') haptic('success')
  }

  async function deleteAccount() {
    setDeleting('working')
    const r = await onDeleteAccount()
    setDeleting(r === 'cancelled' ? 'ask' : r)
  }

  function saveDob(value: string) {
    setDob(value)
    void onChangeProfile({ dob: value })
  }

  // The web app has push now; only browsers without it (and iPhones outside the Home Screen) still use the calendar
  const webPush = !NATIVE && permission !== 'unsupported' && permission !== 'needs-home-screen'
  const reminderNote = reminders.frequency === 'off'
    ? (permission === 'needs-home-screen'
      ? t('On iPhone, reminders come once the app is on your Home Screen: tap Share, then Add to Home Screen, and open it from there.')
      : t('No reminders. Open the app whenever you like.'))
    : permission === 'granted'
      ? (reminders.frequency === 'daily'
        ? t('Every morning at this time, except on days you have already recorded.')
        : t('Every third morning, counted from the last dream you recorded.'))
      : permission === 'denied'
        ? (NATIVE
          ? t('Notifications are turned off for this app. Turn them on in iPhone Settings → {app} → Notifications.', { app: 'Dreams' })
          : isIOS()
            ? t('Notifications are turned off for this app. Turn them on in iPhone Settings → {app} → Notifications.', { app: 'Speak with Dreams' })
            : t('Notifications are blocked for this site. Allow them in your browser’s site settings, then come back here.'))
        : permission === 'needs-home-screen'
          ? t('On iPhone, notifications work once the app is on your Home Screen (iOS 16.4 or newer): tap Share, then Add to Home Screen, and open it from there. Until then your calendar can ask you.')
          : permission === 'unsupported' && !NATIVE
            ? t('On the web your phone’s calendar asks you. Add it once, and again if you change the time.')
            : null

  return (
    <div className="settings-screen screen">
      <header className="st-top">
        <button className="glass glass-circle" onClick={onBack} aria-label={t('Back')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </header>

      <div className="st-scroll">
        <h1 className="st-title rise">{t('Settings')}</h1>

        {user && (
          <Group delay={120}>
            <div className="st-profile">
              <span className="st-avatar">{(user.name || 'D').charAt(0).toUpperCase()}</span>
              <span className="st-profile-text">
                <span className="st-profile-name">{user.name}</span>
                <span className="st-profile-handle">{hasAccount ? `@${user.username}` : t('On this phone only')}</span>
              </span>
            </div>
            {hasAccount && (
              <div className="st-row st-field">
                <span className="st-row-label">{t('Username')}</span>
                <span className="st-handle">
                  <span>@</span>
                  <input value={username} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    onChange={e => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')); setNameState('idle') }}
                    onBlur={() => void saveUsername()}
                    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                    aria-label={t('Username')} />
                </span>
              </div>
            )}
            {nameState !== 'idle' && (
              <p className={`st-inline ${nameState === 'saved' ? 'is-ok' : nameState === 'saving' ? '' : 'is-bad'}`}>
                {nameState === 'saving' ? t('Saving…')
                  : nameState === 'saved' ? t('Saved. Your link changed too.')
                  : nameState === 'taken' ? t('Someone already has that name.')
                  : nameState === 'invalid' ? t('2 to 20 letters, numbers or underscores.')
                  : t('Could not save right now. Try again in a moment.')}
              </p>
            )}
          </Group>
        )}

        {/* Skipped the set-up by mistake: go on from where it was left (Miki, 31 Dec 2026) */}
        {onContinueOnboarding && (() => {
          const unfinished = Boolean(settings.onboardingLeft) || !settings.profile?.lens
          return (
            <Group title={t('Set-up')} delay={120}>
              <Row label={unfinished ? t('Continue setting up') : t('Go through set-up again')}
                sub={unfinished ? t('Pick up where you left off. What you already answered is kept.') : t('Your answers are kept. Change any of them.')}
                onClick={onContinueOnboarding} />
            </Group>
          )
        })()}

        {onPortrait && (() => {
          const right = rightSoFar(settings.profile)
          const lit = portraitLights(settings.profile ?? {}, user?.dob || settings.dob).filter(l => l.lit && l.id !== 'about' && l.id !== 'onMind' && l.id !== 'recurring')
          return (
            <Group title={t('Your portrait')} delay={130} note={t('What the reader knows about you. Every dream reading and the dream chat use it. Only you can see it.')}>
              <Row label={lit.length ? lit.map(l => l.value).join(' · ') : t('Not drawn yet')} sub={lit.length ? t('Answer again or change it') : t('A few questions, by voice, like sitting with a fortune teller')} onClick={onPortrait} />
              {onSchools && <Row label={t('Ways to read a dream')} sub={right.of ? t('Right about you {yes} of {of} times', { yes: right.yes, of: right.of }) : t('Every school, what it asks and what it needs')} onClick={onSchools} />}
              {onWay && <Row label={t('Your way so far')} sub={t('How well the reader knows you, and how much you could do in your dreams')} onClick={onWay} />}
              {/* What they told the reader in dream chats, newest first, each one can be forgotten */}
              {[...(settings.profile?.notes ?? [])].reverse().map(note => (
                <Row key={note} label={note} sub={t('From a dream chat')}>
                  <button className="st-forget" aria-label={t('Forget: {note}', { note })}
                    onClick={() => onChangeSettings({ ...settings, profile: { ...settings.profile, notes: (settings.profile?.notes ?? []).filter(n => n !== note) } })}>{t('Forget')}</button>
                </Row>
              ))}
            </Group>
          )
        })()}

        {/* The first iPhone version has nothing to buy, so it doesn't speak of plans */}
        <Group title={PLANS || paid ? t('Your plan') : t('What’s included')} delay={150}>
          <Row label={!PLANS && !paid ? t('Dreams') : tester ? t('Tester') : paid ? 'Premium' : t('Free')} sub={tester ? t('No limits') : t('As many dreams as you like')} />
          {READINGS && <Row label={t('AI readings')} sub={paid ? t('For every dream') : t('{n}, then 1 a month', { n: FREE_READINGS })} />}
          <Row label={t('Patterns')} sub={paid ? t('From all your dreams') : t('From the last {n} days', { n: FREE_PATTERN_DAYS })} />
          {storePlan && <Row label={t('Change or cancel')} sub={t('Opens your Apple account')} onClick={() => void managePlan()} />}
          {HAS_STORE && PAYMENTS_OPEN && !paid && (
            <Row label={t('Restore purchases')} sub={restored || t('If you already have Premium from the App Store')}
              onClick={() => { setRestored(t('Looking…')); void restorePlan().then(r => setRestored('message' in r ? r.message ?? '' : t('Premium is on'))) }} />
          )}
          {hasAccount && (
            <Row label={t('Write to me about the dream course')} sub={settings.courseNews ? t('One email when it opens') : t('Off')}>
              <Toggle label={t('Write to me about the dream course')} on={Boolean(settings.courseNews)} onChange={v => onChangeSettings({ ...settings, courseNews: v ? new Date().toISOString() : null })} />
            </Row>
          )}
        </Group>

        <Group title={t('Reminders')} delay={180} note={reminderNote}>
          <div className="st-segment" role="radiogroup" aria-label={t('Reminder frequency')}>
            {FREQ.map(f => (
              <button key={f.id} role="radio" aria-checked={reminders.frequency === f.id}
                className={reminders.frequency === f.id ? 'is-on' : ''}
                onClick={() => { haptic('selection'); setReminders({ frequency: f.id }) }}>{t(f.label)}</button>
            ))}
            <span className="st-segment-lens" style={{ '--i': FREQ.findIndex(f => f.id === reminders.frequency) } as React.CSSProperties} />
          </div>
          {reminders.frequency !== 'off' && (
            <Row label={t('Time')}>
              <input className="st-time" type="time" value={reminders.time} onChange={e => e.target.value && setReminders({ time: e.target.value })} aria-label={t('Reminder time')} />
            </Row>
          )}
          {!webPush && !NATIVE && reminders.frequency !== 'off' && (
            <Row label={t('Add it to my calendar')} sub={t('Ask me at {time}', { time: clock(reminders.time) })}>
              <a className="st-forget st-calendar" href={calendarLink(reminders.time, reminders.frequency)} download={CALENDAR_FILE}>{t('Add')}</a>
            </Row>
          )}
          {reminders.frequency !== 'off' && permission === 'prompt' && (
            <Row label={t('Allow notifications')}
              sub={asking ? t('Waiting for your answer…') : NATIVE || isIOS() ? t('iPhone asks once') : t('Your browser asks once')}
              onClick={() => { if (!asking) void allowNotifications() }} />
          )}
          {webPush && reminders.frequency !== 'off' && permission === 'granted' && (
            <Row label={t('Send a test notification')}
              sub={testState === 'sending' ? t('Sending…')
                : testState === 'sent' ? t('Sent. It should arrive in a few seconds.')
                : testState === 'none' ? t('This browser isn’t signed up yet. Pick the time again.')
                : testState === 'failed' ? t('Could not send right now. Try again in a moment.')
                : t('To see how the morning question arrives')}
              onClick={() => { if (testState !== 'sending') void testNotification() }} />
          )}
        </Group>

        {(languages.length > 1 || uiLang() === 'pl') && (
          <Group title={t('Voice')} delay={210}
            note={canTranscribe ? t('OpenAI writes your recordings down. The recording stays on this device.') : null}>
            {languages.length > 1 && <Row label={t('I speak')}>
              <select className="st-select" value={language} aria-label={t('Language you speak')}
                onChange={e => { setLanguage(e.target.value); saveLanguage(e.target.value) }}>
                {languages.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </Row>}
            {/* Only Polish says "you did" differently to a woman and to a man */}
            {uiLang() === 'pl' && (
              <Row label="Mów do mnie" sub={settings.profile?.form ? undefined : 'Z tego, jak mówisz o sobie'}>
                <select className="st-select" value={settings.profile?.form ?? ''} aria-label="Mów do mnie"
                  onChange={e => {
                    const form = e.target.value === 'f' || e.target.value === 'm' ? e.target.value : undefined
                    const { form: _, ...profile } = settings.profile ?? {}
                    onChangeSettings({ ...settings, profile: { ...profile, ...(form && { form }), updatedAt: Date.now() } })
                  }}>
                  <option value="">samo się dopasuje</option>
                  <option value="f">„zrobiłaś”</option>
                  <option value="m">„zrobiłeś”</option>
                </select>
              </Row>
            )}
          </Group>
        )}

        {READINGS && <Group title={t('Readings')} delay={240}
          note={ON_IPHONE
            ? t("Claude, an AI by Anthropic, gets the dream's words, date and mood, whether it was lucid, what you say in the chat, your birthday and portrait if you gave them, and the titles, symbols and moods of earlier dreams. Higgsfield makes the pictures from the title and words, or OpenAI if Higgsfield can't. Your name and email aren't sent.")
            : t("As set out in the Terms, readings are made by Claude, an AI by Anthropic. It gets the dream's words, date and mood, whether it was lucid, your birthday and portrait if you gave them, and the titles, symbols and moods of earlier dreams. Pictures are made by Higgsfield, which gets the title and words. Your name isn't sent.")}>
          {ASKS_ABOUT_AI && (
            <Row label={t('Let an AI read my dreams')} sub={settings.aiSharing === 'yes' ? t('You said yes') : settings.aiSharing === 'no' ? t('You said no. Nothing is sent') : t('We’ll ask before the first one')}>
              <Toggle label={t('Let an AI read my dreams')} on={settings.aiSharing === 'yes'} onChange={v => onChangeSettings({ ...settings, aiSharing: v ? 'yes' : 'no' })} />
            </Row>
          )}
          {!(ASKS_ABOUT_AI && settings.aiSharing === 'no') && <Row label={t('Talk about each dream')} sub={talks ? t('The reader starts the chat and the picture is made after every recording') : t('Only when I ask')}>
            <Toggle label={t('Talk about each dream')} on={talks} onChange={v => onChangeSettings({ ...settings, autoRead: v, aiReading: v ? 'on' : settings.aiReading, ...(v && { aiSharing: 'yes' as const }) })} />
          </Row>}
        </Group>}

        {canChooseStyle && (
          <Group title={t('Dream pictures')} delay={270} note={t('New pictures use this look. Pictures you already have stay as they are.')}>
            <div className="st-styles"><StylePicker value={settings.imageStyle ?? DEFAULT_STYLE} onChange={imageStyle => onChangeSettings({ ...settings, imageStyle })} /></div>
          </Group>
        )}

        <Group title={t('Privacy')} delay={300}
          note={t('Every dream is private until you share it. Only dreams you share appear on the wall, for your circle or for everyone. A dream in your story is also shown to your followers, for 24 hours.')}>
          <Row label={t('Birthday')} sub={t('Only used for readings. Never shown.')}>
            <input className="st-date" type="date" value={dob} max={new Date().toISOString().slice(0, 10)} onChange={e => saveDob(e.target.value)} aria-label={t('Birthday')} />
          </Row>
          <Row label={t('Show my star sign')} sub={sign ? t('{sign}, on your profile', { sign: t(`${sign.sign[0].toUpperCase()}${sign.sign.slice(1)}`) }) : t('Add a birthday first')}>
            <Toggle label={t('Show my star sign')} on={settings.showSign} onChange={v => onChangeSettings({ ...settings, showSign: v })} />
          </Row>
          <Row label={t('Birth time')} sub={t('For your moon and rising sign. Never shown.')}>
            <input className="st-time" type="time" value={settings.birthTime ?? ''} onChange={e => onChangeSettings({ ...settings, birthTime: e.target.value || undefined })} aria-label={t('Birth time')} />
          </Row>
          <Row label={t('Birth place')} sub={t('The nearest city is close enough')}>
            <select className="st-select st-place" value={settings.birthPlace ?? ''} aria-label={t('Birth place')}
              onChange={e => onChangeSettings({ ...settings, birthPlace: e.target.value || undefined })}>
              <option value="">{t('Not set')}</option>
              {BIRTH_PLACES.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
          </Row>
          {hasAccount && (
            <Row label={t('Dream matches')} sub={settings.matches !== false ? t('See dreams close to mine, and let mine be found') : t('Off. Nobody is matched with your dreams')}>
              <Toggle label={t('Dream matches')} on={settings.matches !== false} onChange={v => onChangeSettings({ ...settings, matches: v })} />
            </Row>
          )}
          {hasAccount && (
            <Row label={t('Let people find me')} sub={settings.findable !== false ? t('Your name and the dreams you share with everyone show up in search') : t('Nobody can find you in search')}>
              <Toggle label={t('Let people find me')} on={settings.findable !== false} onChange={v => onChangeSettings({ ...settings, findable: v })} />
            </Row>
          )}
          {/* Turned on from Patterns, where it says what others see. Here it can only be turned off. */}
          {settings.twin && (
            <Row label={t('Dream twin')} sub={t('Others looking for a twin can find you')}>
              <Toggle label={t('Let a dream twin find me')} on onChange={() => onChangeSettings({ ...settings, twin: false })} />
            </Row>
          )}
        </Group>

        <Group title={t('Friends')} delay={360}>
          <Row label={t('Invite a friend')} sub={t('10 more readings and pictures for you both')} onClick={onInvite} />
          {onWhatsApp && <Row label="WhatsApp" sub={t('Send dreams as voice notes')} onClick={onWhatsApp} />}
          {onWrapped && <Row label={t('Dreams wrapped')} sub={t('Your year in dreams')} onClick={onWrapped} />}
        </Group>

        {blocked.length > 0 && (
          <Group title={t('Blocked people')} delay={390} note={t("You don't see their dreams, and they aren't in your circle.")}>
            {blocked.map(uid => <Blocked key={uid} uid={uid} onUnblock={() => onUnblock?.(uid)} />)}
          </Group>
        )}

        {onReplayOnboarding && (
          <Group title="Admin" delay={400} note={t('Only admins see this. Your portrait and settings stay until you answer again.')}>
            <Row label={t('Replay onboarding')} sub={t('The welcome and the fortune teller, from the start')} onClick={onReplayOnboarding} />
            {onAnalytics && <Row label={t('Product analytics')} sub={t('Funnel, where people leave, sources, paid, coming back')} onClick={onAnalytics} />}
          </Group>
        )}

        <Group title={t('This phone')} delay={420}>
          <Row label={clearConfirm ? t('Tap again to clear') : t('Clear dreams on this phone')} danger
            sub={hasAccount ? t('Dreams saved to your account come back when you sign in. Recordings of your voice don’t.') : t('Removes the dreams and recordings kept on this phone')}
            onClick={() => { if (!clearConfirm) { setClearConfirm(true); return } onClearDreams() }} />
        </Group>

        <Group title={t('About')} delay={460}>
          <Row label={t('Privacy policy')} onClick={() => openPage('/privacy')} />
          <Row label={t('Terms of use')} onClick={() => openPage('/terms')} />
          <Row label={t('Help and contact')} onClick={() => openPage('/support')} />
        </Group>

        <Group delay={480}>
          {user?.email && <Row label={t('Signed in as')} sub={user.email} />}
          <Row label={hasAccount ? t('Sign out') : t('Leave this phone-only journal')} danger onClick={onSignOut} />
        </Group>

        <Group delay={520} note={t('Deletes your dreams, readings, posts, circle and profile for good, and closes your account.')}>
          <Row label={t('Delete my account')} danger onClick={() => setDeleting('ask')} />
        </Group>

        <p className="st-foot eyebrow">Speak with Dreams {NATIVE ? import.meta.env.VITE_APP_VERSION : '1.0'}</p>
      </div>

      {deleting !== 'closed' && (
        <div className="sheet-scrim st-sheet-scrim" onClick={() => { if (deleting !== 'working') setDeleting('closed') }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="st-delete-title" onClick={e => e.stopPropagation()}>
            <h2 className="sheet-title" id="st-delete-title">
              {deleting === 'failed' ? t('That didn’t work') : deleting === 'sign-in-again' ? t('Sign in once more') : t('Delete your account?')}
            </h2>
            <p className="sheet-sub">
              {deleting === 'failed'
                ? t('Nothing more was deleted. Check your connection and try again, or write to us from Help and contact.')
                : deleting === 'sign-in-again'
                  ? (NATIVE ? t('To keep your account safe, you have to confirm it’s you. Sign out, sign in again, then delete.') : t('To keep your account safe, Google has to confirm it’s you. Sign out, sign in again, then delete.'))
                  : t('Every dream, reading, post and your profile{handle} go for good, on every phone. This can’t be undone.', { handle: hasAccount && user?.username ? ` @${user.username}` : '' })}
            </p>
            {storePlan && deleting === 'ask' && (
              <p className="sheet-sub">{t('Deleting doesn’t stop your Premium, because Apple bills it.')} <button className="st-link" onClick={() => void managePlan()}>{t('Cancel it first')}</button></p>
            )}
            {(deleting === 'ask' || deleting === 'working') && (
              <button className="btn-quiet is-danger" disabled={deleting === 'working'} onClick={() => void deleteAccount()}>
                {deleting === 'working' ? t('Deleting…') : t('Delete everything')}
              </button>
            )}
            {deleting === 'failed' && (
              <button className="btn-quiet is-danger" onClick={() => void deleteAccount()}>{t('Try again')}</button>
            )}
            {deleting === 'sign-in-again' && (
              <button className="btn-quiet" onClick={onSignOut}>{t('Sign out')}</button>
            )}
            <button className="btn-primary" disabled={deleting === 'working'} onClick={() => setDeleting('closed')}>
              {deleting === 'ask' || deleting === 'working' ? t('Keep my account') : t('Close')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
