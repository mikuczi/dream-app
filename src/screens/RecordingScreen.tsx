import { useCallback, useEffect, useRef, useState } from 'react'
import './RecordingScreen.css'
import { SpokenWords } from '../components/SpokenWords'
import { TypeSwitch } from '../components/SayOrType'
import { VoiceRings } from '../components/VoiceRings'
import { PROBLEM_TEXT, VoiceProblem } from '../components/VoiceProblem'
import { useVoice } from '../hooks/useVoice'
import { canOpenSettings, openPhoneSettings, type VoiceResult } from '../lib/voice'
import { canTranscribe, serverWritesDown, transcribe } from '../lib/transcribe'
import { forgetKept, Keeper, saveSoundFile, type KeptRecording } from '../lib/keptRecording'
import { voiceParts } from '../lib/dreamVoice'
import { Capacitor } from '@capacitor/core'
import { useAwake } from '../hooks/useAwake'
import { haptic } from '../lib/haptics'
import { locale, t } from '../lib/i18n'

interface RecordingScreenProps {
  /** With how long it was told, and when, if that was earlier */
  onDone: (transcript: string, told?: { seconds: number; at?: Date }, voice?: Blob[]) => void
  onCancel: () => void
  /** Whose recording this is, for keeping it on the device */
  owner: string
  /** A recording from before that still waits for its words */
  stored?: KeptRecording | null
  /** The main button, when it isn't "Save dream" (the first dream, before there is a journal) */
  doneLabel?: string
}

const join = (...parts: string[]) => parts.map(p => p.trim()).filter(Boolean).join(' ')
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** What is being asked over the recording, if anything */
type Sheet = { kind: 'discard' } | { kind: 'language'; id: string; label: string } | null

export function RecordingScreen({ onDone, onCancel, owner, stored, doneLabel }: RecordingScreenProps) {
  // Every second of sound also goes onto the device, until the words are in the journal
  const keeper = useRef<Keeper | null>(null)
  // The sound is also kept with the dream, to listen to later like a voice note: on the web and on the iPhone
  const voice = useVoice({ keepAudio: canTranscribe || Capacitor.isNativePlatform() || typeof MediaRecorder !== 'undefined', onSound: s => keeper.current?.sound(s) })
  // A phone call or a change of language splits one dream into parts. Each part keeps its own sound.
  const parts = useRef<VoiceResult[]>(stored?.parts ?? [])
  // Words without sound are only waiting to be saved or carried on; sound still has to be written down
  const wordsOnly = Boolean(stored) && !stored!.parts.some(p => p.audio)
  const [kept, setKept] = useState(wordsOnly ? join(...stored!.parts.map(p => p.text)) : '')
  const [phase, setPhase] = useState<'listening' | 'paused' | 'writing' | 'empty'>(stored ? (wordsOnly ? 'paused' : 'empty') : 'listening')
  /** The sound is on the device, so closing the screen loses nothing */
  const [safe, setSafe] = useState(Boolean(stored))
  const [serverCan, setServerCan] = useState(false)
  const [sheet, setSheet] = useState<Sheet>(null)
  /** The dream typed instead of told; null while talking */
  const [typed, setTyped] = useState<string | null>(null)
  const words = useRef<HTMLDivElement>(null)
  const { start, stop, cancel, ended } = voice

  useEffect(() => { void serverWritesDown().then(setServerCan) }, [phase])

  const begin = useCallback((language?: string) => {
    // On the iPhone there is no sound to keep, but the words are kept the same way
    ;(keeper.current ??= new Keeper(owner)).next()
    void start(language)
  }, [start, owner])
  useEffect(() => { if (!stored) begin() }, [begin, stored])
  // Closed by the phone or by the person: what was recorded waits in the journal
  useEffect(() => () => { void keeper.current?.leave() }, [])

  /** The words are in the journal, or the person threw the dream away */
  function forget() {
    void keeper.current?.forget()
    keeper.current = null
    if (stored) void forgetKept(stored.id).catch(() => {})
  }

  /** How long the finished parts took, and the clock of the running one */
  const told = useRef(stored?.seconds ?? 0)
  const running = useRef(0)
  running.current = voice.seconds
  const setAside = useCallback(async () => {
    told.current += running.current
    const part = await stop()
    parts.current.push(part)
    keeper.current?.words(part.text)
    setKept(k => join(k, part.text))
  }, [stop])

  useEffect(() => {
    if (!ended) return
    void setAside().then(() => setPhase('paused'))
  }, [ended, setAside])

  // The microphone couldn't be opened again: what was said before stays
  useEffect(() => { if (voice.problem && parts.current.length) setPhase('paused') }, [voice.problem])

  const recording = phase === 'listening'
  const settled = join(kept, recording ? voice.text : '')
  const partial = recording ? voice.partial : ''
  const said = join(settled, partial)
  const waiting = recording && voice.waiting
  const writing = phase === 'writing' || voice.state === 'finishing'
  useAwake(writing || (recording && voice.state !== 'idle'))
  // The words were late at some point: if the server can't fill the gaps, the sound is kept
  const late = useRef(false)
  if (voice.stuck) late.current = true
  const live = join(voice.text, voice.partial)
  useEffect(() => { if (recording && live) keeper.current?.words(live) }, [recording, live])

  // The newest words stay in view
  useEffect(() => { words.current?.scrollTo({ top: words.current.scrollHeight, behavior: 'smooth' }) }, [said, waiting])

  const soundHeard = Boolean(stored) || voice.heard.current.peak > 0.25
  const tooQuiet = recording && voice.state === 'listening' && !said && !waiting && !soundHeard && voice.seconds >= 6

  async function save() {
    haptic('medium')
    if (recording) await setAside()
    void writeDown()
  }

  /** The whole recording is written down once more, carefully. If that fails, the words on the screen count. */
  async function writeDown() {
    setPhase('writing')
    const spokenIn = [voice.language, ...voice.languages.map(l => l.id)].filter(Boolean)
    let gaps = false
    const texts = await Promise.all(parts.current.map(async p => {
      // Only the web sends sound to be written down; on the iPhone the phone already did it, and the sound stays on it
      const careful = canTranscribe && p.audio && await transcribe(p.audio, spokenIn)
      if (canTranscribe && p.audio && !careful) gaps = true
      return careful || p.text
    }))
    const transcript = join(...texts)
    if (transcript && gaps && (late.current || stored)) { await keeper.current?.leave(); keeper.current = null }
    if (transcript) {
      if (!gaps || !(late.current || stored)) forget()
      return onDone(transcript, { seconds: told.current, ...(stored && { at: new Date(stored.at) }) }, voiceParts(parts.current))
    }
    if (keeper.current) setSafe(await keeper.current.leave())
    setPhase('empty')
  }

  /** Start over. A recording that couldn't be written down stays on the device; one they gave up on doesn't. */
  function again(language?: string) {
    if (phase === 'empty' && canRetry) { void keeper.current?.leave(); keeper.current = null; setSafe(false) } else forget()
    parts.current = []
    late.current = false
    told.current = 0
    setKept(''); setSheet(null); setPhase('listening')
    begin(language)
  }

  async function carryOn(language?: string) {
    setSheet(null)
    if (recording) await setAside()
    setPhase('listening')
    begin(language)
  }

  function chooseLanguage(id: string, label: string) {
    if (id === voice.language) return
    haptic('selection')
    if (said) { setSheet({ kind: 'language', id, label }); return }
    voice.setLanguage(id)
    again(id)
  }

  function type() {
    haptic('selection')
    setTyped(said ? `${said} ` : '') // the first words said stay
    cancel()
  }

  function close() {
    if (typed !== null) {
      if (typed.trim()) setSheet({ kind: 'discard' })
      else { forget(); onCancel() }
      return
    }
    if (phase === 'empty' && canRetry && safe) { cancel(); onCancel(); return } // it waits in the journal
    if (said || (parts.current.length > 0 && soundHeard)) setSheet({ kind: 'discard' })
    else { cancel(); forget(); onCancel() }
  }

  // Heard, but the words didn't come through (no connection, for example): the recording is still here
  const canRetry = phase === 'empty' && soundHeard && canTranscribe && parts.current.some(p => p.audio)

  // Offered at the start and when nothing was heard, not in the middle of a long dream
  const canType = !writing && !stored && (phase === 'empty' ? !canRetry
    : recording && !parts.current.length && said.length < 60 && (voice.seconds < 15 || !soundHeard))

  const heading = writing ? t('Writing it down…')
    : phase === 'empty' && stored ? t('This dream is waiting for its words.')
    : phase === 'empty' ? (soundHeard ? t('I heard you, but the words didn’t come through.') : t('I didn’t hear anything.'))
    : tooQuiet ? t('I can’t hear you.')
    : t('Tell me your dream.')
  const sub = writing ? ''
    : phase === 'empty' ? canRetry ? (safe ? t('Your recording is safe on this device. You can also try again later.') : t('Your recording is still here.')) : (soundHeard && canOpenSettings ? t('Check that Speech Recognition is on for this app in Settings.') : t('Hold the phone a little closer and try again.'))
    : tooQuiet ? t('Come a little closer.')
    : t('Take your time. Pauses are fine.')

  return (
    <div className={`recording-screen ${typed !== null ? 'is-typing' : ''}`}>
      <VoiceRings level={voice.level} active={recording && voice.state === 'listening'} centerY={0.36} className="recording-rings" />

      <header className="recording-top">
        <button className="glass glass-circle" onClick={close} aria-label={t('Close')}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 3l10 10M13 3L3 13" /></svg>
        </button>
        {typed === null && voice.languages.length > 1 && !voice.problem && (recording || phase === 'paused') && (
          <div className="recording-languages" role="radiogroup" aria-label={t('Language you speak')}>
            {voice.languages.map(l => (
              <button key={l.id} role="radio" aria-checked={l.id === voice.language} className={l.id === voice.language ? 'is-on' : ''}
                onClick={() => chooseLanguage(l.id, l.label)}>{l.label}</button>
            ))}
          </div>
        )}
      </header>

      {typed !== null ? (
        <div className="recording-type">
          <textarea className="recording-type-field" value={typed} onChange={e => setTyped(e.target.value)} autoFocus
            placeholder={t('Write it the way you’d tell it.')} aria-label={t('Write your dream')} />
          <div className="recording-type-actions">
            {!typed.trim() && <TypeSwitch typing onClick={() => { setTyped(null); again() }} />}
            <button className="btn-primary" disabled={!typed.trim()} onClick={() => { haptic('medium'); forget(); onDone(typed.trim()) }}>{t('Save dream')}</button>
          </div>
        </div>
      ) : voice.problem && !kept ? (
        <VoiceProblem problem={voice.problem} onRetry={() => again()} onWrite={text => { cancel(); forget(); onDone(text) }} />
      ) : (
        <>
          <div className="recording-words" ref={words} aria-live="polite">
            {said || waiting ? (
              <SpokenWords settled={settled} partial={partial} waiting={waiting} />
            ) : (
              <div className="recording-hint" key={heading}>
                <p className="recording-heading">{heading}</p>
                {sub && <p className="recording-sub">{sub}</p>}
              </div>
            )}
          </div>

          <footer className="recording-bottom">
            {phase === 'paused' && <p className="recording-note">{voice.problem ? t(PROBLEM_TEXT[voice.problem]) : t('Paused.')} {t('What you said is safe.')}</p>}
            {recording && !writing && voice.stuck && <p className="recording-note" role="status">{t('The words are late, but I’m recording. Keep talking.')}</p>}
            {phase === 'empty' && stored && !writing && <p className="recording-note">{new Date(stored.at).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' })}, {clock(stored.seconds)}</p>}
            {recording && !writing && serverCan && !voice.stuck && !said && !voice.waiting && <p className="recording-note">{t('OpenAI writes it down. The recording stays on this device.')}</p>}
            {canType && <TypeSwitch typing={false} onClick={type} />}
            {recording && !writing && <p className="recording-time">{clock(voice.seconds)}</p>}
            {writing && said && <p className="recording-note" role="status">{t('Writing it down…')}</p>}
            {phase === 'empty' ? (
              <>
                {soundHeard && canOpenSettings && <button className="btn-quiet" onClick={openPhoneSettings}>{t('Open Settings')}</button>}
                {canRetry && <button className="btn-quiet" onClick={() => void saveSoundFile(parts.current, stored ? new Date(stored.at) : undefined)}>{t('Save the sound as a file')}</button>}
                {canRetry && (stored
                  ? <button className="btn-quiet is-danger" onClick={() => setSheet({ kind: 'discard' })}>{t('Throw away')}</button>
                  : <button className="btn-quiet" onClick={() => again()}>{t('Record again')}</button>)}
                <button className="btn-primary" onClick={() => (canRetry ? void writeDown() : again())}>{t('Try again')}</button>
              </>
            ) : !writing && (
              <>
                {phase === 'paused' && <button className="btn-quiet" onClick={() => void carryOn()}>{t('Continue')}</button>}
                <button className="btn-primary" onClick={() => void save()} disabled={!(said || (recording && soundHeard))}>{doneLabel ?? t('Save dream')}</button>
              </>
            )}
          </footer>
        </>
      )}

      {sheet && (
        <div className="sheet-scrim">
          <div className="sheet" role="dialog" aria-modal="true">
            {sheet.kind === 'discard' && <>
              <p className="sheet-title">{t('Throw this dream away?')}</p>
              <p className="sheet-sub">{typed !== null ? t('Nothing you wrote will be kept.') : t('Nothing you said will be kept.')}</p>
              <button className="btn-primary" onClick={() => setSheet(null)}>{typed !== null ? t('Keep writing') : phase === 'empty' ? t('Keep it') : t('Keep recording')}</button>
              <button className="btn-quiet is-danger" onClick={() => { cancel(); forget(); onCancel() }}>{t('Throw away')}</button>
            </>}
            {sheet.kind === 'language' && <>
              <p className="sheet-title">{t('Switch to {language}?', { language: sheet.label })}</p>
              <p className="sheet-sub">{t('You can keep what you have said so far or start over.')}</p>
              <button className="btn-primary" onClick={() => { voice.setLanguage(sheet.id); void carryOn(sheet.id) }}>{t('Keep it and continue')}</button>
              <button className="btn-quiet" onClick={() => { voice.setLanguage(sheet.id); again(sheet.id) }}>{t('Start over')}</button>
            </>}
          </div>
        </div>
      )}
    </div>
  )
}
