import { useEffect, useRef, useState, type FormEvent } from 'react'
import './FirstDreamScreen.css'
import { Aura } from '../components/Aura'
import { DoorMark } from '../components/DoorMark'
import { VoiceRings } from '../components/VoiceRings'
import { RecordingScreen } from './RecordingScreen'
import { requestDreamImage, ReadingError, readingMessage } from '../lib/analyze'
import { talkAboutDream } from '../lib/talk'
import { forgetDreamVoice, keepDreamVoice } from '../lib/dreamVoice'
import { newDream } from '../lib/newDream'
import { scenes } from '../lib/scenes'
import { haptic } from '../lib/haptics'
import { SITE } from '../lib/site'
import { t } from '../lib/i18n'
import {
  forgetFirstDream, GUEST_QUESTIONS, loadFirstDream, questionsAsked, storeFirstDream, takeGuestPicture, toJournalDream,
  type FirstDream,
} from '../lib/firstDream'
import type { DreamChatMessage } from '../types/dream'

interface Props {
  /** Google sign-in (the app's own). After it, App.tsx puts the dream in the journal. */
  onSignIn: () => Promise<void>
  signInReady: boolean
  authError?: string | null
  /** "I have an account": the usual sign-in screen */
  onHaveAccount: () => void
}

type Stage = 'ask' | 'record' | 'type' | 'picture' | 'chat'

/** Questions to tap, so nobody has to think of one */
const SUGGESTED = ['Why did you come to me tonight?', 'What are you trying to tell me?', 'What should I do with you?']

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

const greeting = () => {
  const h = new Date().getHours()
  return h >= 4 && h < 12 ? t('Good morning.') : h < 18 ? t('Hello.') : t('Good evening.')
}

/** The line of the dream the picture page quotes: its last sentence, kept short */
function quoteOf(transcript: string): string {
  const sentences = transcript.trim().split(/(?<=[.!?…])\s+/).filter(s => s.length > 8)
  const last = sentences[sentences.length - 1] ?? transcript.trim()
  return last.length > 160 ? `${last.slice(0, 157).trimEnd()}…` : last
}

/** The dream as the server's routes expect it, from what is kept on the device */
const asDream = (first: FirstDream) => toJournalDream(first, newDream(first.transcript, new Date(first.createdAt)))

/**
 * A visitor's first minute, before any account: they tell their last dream, see it become a picture, and the dream
 * answers them. "Keep this dream" asks for sign-in only after they have asked it something.
 */
export function FirstDreamScreen({ onSignIn, signInReady, authError, onHaveAccount }: Props) {
  const [first, setFirst] = useState<FirstDream | null>(loadFirstDream)
  const [stage, setStage] = useState<Stage>(() => {
    const kept = loadFirstDream()
    return !kept ? 'ask' : kept.chat.length ? 'chat' : 'picture'
  })
  const [typed, setTyped] = useState('')
  const [picture, setPicture] = useState<'making' | 'done' | 'failed'>(() => (loadFirstDream()?.imageUrl ? 'done' : 'making'))
  const [pictureShown, setPictureShown] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [problem, setProblem] = useState('')
  /** The server only talks to accounts here (guest sign-in is off): the dream is kept, and talks in the journal */
  const [needsAccount, setNeedsAccount] = useState(false)
  const [question, setQuestion] = useState('')
  const [sheet, setSheet] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const idle = useRef(0)
  const list = useRef<HTMLDivElement>(null)
  const latest = useRef(first)
  latest.current = first

  /** Every change is kept on the device straight away, so a reload or the sign-in redirect loses nothing */
  function keep(patch: Partial<FirstDream>) {
    const now = latest.current
    if (!now) return
    const next = { ...now, ...patch }
    latest.current = next
    storeFirstDream(next)
    setFirst(next)
  }

  async function makePicture(d: FirstDream) {
    if (d.imageUrl) return
    if (!takeGuestPicture()) { setPicture('failed'); return }
    setPicture('making')
    try {
      const dream = asDream(d)
      const imageUrl = await requestDreamImage({ ...dream, transcript: scenes(dream.transcript, 1)[0] ?? dream.transcript })
      keep({ imageUrl })
      setPicture('done')
    } catch (err) {
      if (!(err instanceof ReadingError)) console.warn('[first dream] picture:', err)
      setPicture('failed')
    }
  }

  /** The dream speaks first: it names itself and asks them something */
  async function openTalk(d: FirstDream) {
    if (d.chat.length) return
    setThinking(true); setProblem('')
    try {
      const turn = await talkAboutDream(asDream(d), undefined, [], { voice: 'dream' })
      keep({
        title: turn.title ?? d.title,
        mood: turn.mood ?? d.mood,
        tags: turn.tags ?? d.tags,
        chat: [{ role: 'dream', text: turn.reply, at: new Date().toISOString() }],
      })
    } catch (err) {
      if (err instanceof ReadingError && err.code === 'sign_in_required') { setNeedsAccount(true); return }
      setProblem(err instanceof ReadingError ? err.message : readingMessage('server_error'))
    } finally { setThinking(false) }
  }

  // Back after a reload or the sign-in redirect: carry on where it stopped
  useEffect(() => {
    if (!first) return
    if (!first.imageUrl && picture === 'making') void makePicture(first)
    if (!first.chat.length) void openTalk(first)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function begin(transcript: string, seconds?: number, voice?: Blob[]) {
    const text = transcript.trim()
    if (!text) { setStage('ask'); return }
    haptic('medium')
    const base = newDream(text)
    const d: FirstDream = { id: base.id, createdAt: base.createdAt, transcript: text, ...(seconds && { spokenSeconds: seconds }), chat: [] }
    latest.current = d
    storeFirstDream(d)
    setFirst(d)
    setPictureShown(false)
    setStage('picture')
    // Their voice waits on the device with the dream, and is there to play once it's in the journal
    if (voice?.length) void keepDreamVoice(d.id, voice, seconds ?? 0).then(kept => { if (kept && latest.current?.id === d.id) keep({ voiceNote: true }) })
    void makePicture(d)
    void openTalk(d)
  }

  async function ask(words: string) {
    const d = latest.current
    const text = words.trim()
    if (!d || !text || thinking || questionsAsked(d.chat) >= GUEST_QUESTIONS) return
    haptic('light')
    const chat: DreamChatMessage[] = [...d.chat, { role: 'user', text, at: new Date().toISOString() }]
    keep({ chat })
    setQuestion(''); setThinking(true); setProblem('')
    try {
      const turn = await talkAboutDream(asDream({ ...d, chat }), undefined, chat, { voice: 'dream' })
      keep({ chat: [...chat, { role: 'dream', text: turn.reply, at: new Date().toISOString() }] })
    } catch (err) {
      setProblem(err instanceof ReadingError ? err.message : readingMessage('server_error'))
    } finally { setThinking(false) }
  }

  // The newest line stays in view
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }) }, [first?.chat.length, thinking, stage])

  async function signIn() {
    haptic('medium')
    setSigningIn(true)
    try { await onSignIn() } catch { /* closed the window */ } finally { setSigningIn(false) }
  }

  function startOver() {
    if (latest.current) void forgetDreamVoice(latest.current.id)
    forgetFirstDream()
    latest.current = null
    setFirst(null); setSheet(false); setProblem(''); setTyped(''); setPicture('making')
    setStage('ask')
  }

  const pic = first?.imageUrl
  const asked = first ? questionsAsked(first.chat) : 0
  const used = asked >= GUEST_QUESTIONS
  const left = SUGGESTED.map(q => t(q)).filter(q => !first?.chat.some(m => m.role === 'user' && m.text === q))

  const thumb = (size: 'small' | 'big') => (
    <div className={`fd-thumb is-${size}`} aria-hidden="true">
      {pic ? <img src={pic} alt="" /> : <Aura tone="night" strength={0.7} />}
    </div>
  )

  if (stage === 'record') {
    return (
      <div className="fd-screen">
        <RecordingScreen owner="first-dream" doneLabel={t('Show me my dream')}
          onDone={(text, told, voice) => begin(text, told?.seconds, voice)} onCancel={() => setStage('ask')} />
      </div>
    )
  }

  return (
    <div className={`fd-screen is-${stage}`}>
      {stage === 'ask' && (
        <div className="fd-page screen-enter">
          <Aura tone="night" strength={0.5} />
          <VoiceRings level={idle} active centerY={0.64} rings={12} className="fd-rings" />
          <header className="fd-top">
            <span className="fd-door"><DoorMark size={28} /></span>
            <button className="fd-link" onClick={onHaveAccount}>{t('I have an account')}</button>
          </header>
          <div className="fd-ask-words">
            <p className="fd-label">{greeting()}</p>
            <h1 className="fd-headline">{t('Tell me your last dream.')}</h1>
            <p className="fd-body">{t('Don’t open your eyes. Just say it. No sign-up first.')}</p>
          </div>
          <div className="fd-mic-wrap">
            <button className="fd-mic" onClick={() => { haptic('medium'); setStage('record') }} aria-label={t('Start speaking')}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
            </button>
          </div>
          <footer className="fd-ask-bottom">
            <p className="fd-note">{t('Tap and talk.')}</p>
            <button className="fd-link is-underlined" onClick={() => setStage('type')}>{t('I’d rather type it')}</button>
          </footer>
        </div>
      )}

      {stage === 'type' && (
        <form className="fd-page screen-enter" onSubmit={(e: FormEvent) => { e.preventDefault(); begin(typed) }}>
          <header className="fd-top">
            <button type="button" className="fd-link is-start" onClick={() => setStage('ask')}>{t('Back')}</button>
            <span className="fd-label">{t('Private')}</span>
          </header>
          <h1 className="fd-headline is-smaller">{t('Where were you last night?')}</h1>
          <textarea className="fd-typebox" value={typed} onChange={e => setTyped(e.target.value)} autoFocus maxLength={4000}
            placeholder={t('I was in a house I didn’t know…')} aria-label={t('Your dream')} />
          <button className="btn-primary fd-wide" type="submit" disabled={typed.trim().length < 12}>{t('Show me my dream')}</button>
        </form>
      )}

      {stage === 'picture' && first && (
        <div className="fd-page screen-enter">
          <header className="fd-top">
            <span className="fd-label" role="status">
              {picture === 'making' ? t('Making your dream…') : picture === 'failed' ? t('Your dream') : t('Your dream, this morning')}
            </span>
            <button className="fd-link" onClick={startOver}>{t('Start over')}</button>
          </header>
          <div className={`fd-frame ${pic && pictureShown ? 'is-shown' : ''}`}>
            <Aura tone="night" strength={picture === 'making' ? 0.9 : 0.6} />
            {pic && <img src={pic} alt={first.title ?? t('Your dream')} onLoad={() => setPictureShown(true)} />}
          </div>
          {picture === 'making' && <p className="fd-making" role="status"><span /><span /><span /> {t('The picture builds itself while we talk.')}</p>}
          {picture === 'failed' && !needsAccount && <p className="fd-making">{t('The picture didn’t come through this time. It will in your journal.')}</p>}
          <div className={`fd-reveal ${first.title || first.chat.length || needsAccount ? 'is-in' : ''}`}>
            {first.title && <h2 className="fd-title">{first.title}</h2>}
            <p className="fd-quote">“{quoteOf(first.transcript)}”</p>
          </div>
          <div className="fd-bottom">
            {problem && <p className="fd-problem" role="alert">{problem}</p>}
            {needsAccount && !first.chat.length
              ? <>
                  <p className="fd-problem">{t('Keep it, and your dream gets its picture and talks to you in your journal.')}</p>
                  <button className="btn-primary fd-wide" onClick={() => { haptic('medium'); setSheet(true) }}>{t('Keep this dream')}</button>
                </>
              : problem && !first.chat.length
              ? <button className="btn-primary fd-wide" onClick={() => void openTalk(first)} disabled={thinking}>{t('Try again')}</button>
              : <button className="btn-primary fd-wide" onClick={() => setStage('chat')} disabled={!first.chat.length}>
                  {first.chat.length ? t('Talk to your dream') : t('Your dream is waking up…')}
                </button>}
          </div>
        </div>
      )}

      {stage === 'chat' && first && (
        <div className="fd-page is-chat screen-enter">
          <header className="fd-chat-head">
            <button className="fd-chat-pic" onClick={() => setStage('picture')} aria-label={t('See the picture')}>{thumb('small')}</button>
            <div className="fd-chat-who">
              <p className="fd-chat-title">{first.title ?? t('Your dream')}</p>
              <p className="fd-chat-sub">{t('Your dream is talking')}</p>
            </div>
          </header>
          <div className="fd-msgs" ref={list} aria-live="polite">
            {first.chat.map((m, i) => (
              <p key={i} className={`fd-msg ${m.role === 'user' ? 'is-me' : 'is-dream'}`}>{m.text}</p>
            ))}
            {thinking && <p className="fd-msg is-dream is-thinking" aria-label={t('Your dream is answering')}><span /><span /><span /></p>}
            {problem && <p className="fd-problem" role="alert">{problem}</p>}
          </div>
          <div className="fd-chat-bottom">
            {asked >= 1 && <button className="btn-primary fd-wide fd-keep" onClick={() => { haptic('medium'); setSheet(true) }}>{t('Keep this dream')}</button>}
            {!used && !thinking && left.length > 0 && (
              <div className="fd-chips">
                {left.slice(0, asked ? 2 : 3).map(q => <button key={q} className="fd-chip" onClick={() => void ask(q)}>{q}</button>)}
              </div>
            )}
            <form className="fd-ask" onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(question) }}>
              <input value={question} onChange={e => setQuestion(e.target.value)} maxLength={500} disabled={used}
                placeholder={used ? t('Keep this dream to carry on talking') : t('Ask your dream something')} aria-label={t('Ask your dream something')} />
              <button className="fd-send" type="submit" disabled={used || thinking || !question.trim()} aria-label={t('Send')}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
              </button>
            </form>
          </div>
        </div>
      )}

      {sheet && first && (
        <div className="sheet-scrim" onClick={() => setSheet(false)}>
          <div className="sheet fd-sheet" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="fd-sheet-head">
              {thumb('big')}
              <div>
                <p className="sheet-title">{t('Save this dream?')}</p>
                <p className="sheet-sub">{t('It stays private. Only you can read it.')}</p>
              </div>
            </div>
            {authError && <p className="fd-problem" role="alert">{authError}</p>}
            {signInReady ? (
              <button className="fd-google" onClick={() => void signIn()} disabled={signingIn}>
                <GoogleMark />{signingIn ? t('Signing in…') : t('Continue with Google')}
              </button>
            ) : <p className="fd-problem">{t('Sign-in not configured.')}</p>}
            <button className="btn-quiet" onClick={() => setSheet(false)}>{t('Not now')}</button>
            <p className="fd-legal">
              {t('Until then it stays only on this device.')} {t('By continuing you agree to our')} <a href={`${SITE}/terms`} target="_blank" rel="noopener">{t('Terms')}</a> {t('and')} <a href={`${SITE}/privacy`} target="_blank" rel="noopener">{t('our Privacy policy')}</a>.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
