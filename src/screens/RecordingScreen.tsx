import { useCallback, useEffect, useRef, useState } from 'react'
import './RecordingScreen.css'
import { SpokenWords } from '../components/SpokenWords'
import { VoiceRings } from '../components/VoiceRings'
import { PROBLEM_TEXT, VoiceProblem } from '../components/VoiceProblem'
import { useVoice } from '../hooks/useVoice'
import { canOpenSettings, openPhoneSettings, type VoiceResult } from '../lib/voice'
import { canTranscribe, transcribe } from '../lib/transcribe'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'

interface RecordingScreenProps {
  onDone: (transcript: string) => void
  onCancel: () => void
}

const join = (...parts: string[]) => parts.map(p => p.trim()).filter(Boolean).join(' ')
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** What is being asked over the recording, if anything */
type Sheet = { kind: 'discard' } | { kind: 'language'; id: string; label: string } | null

export function RecordingScreen({ onDone, onCancel }: RecordingScreenProps) {
  const voice = useVoice({ keepAudio: canTranscribe })
  // A phone call or a change of language splits one dream into parts. Each part keeps its own sound.
  const parts = useRef<VoiceResult[]>([])
  const [kept, setKept] = useState('')
  const [phase, setPhase] = useState<'listening' | 'paused' | 'writing' | 'empty'>('listening')
  const [sheet, setSheet] = useState<Sheet>(null)
  const words = useRef<HTMLDivElement>(null)
  const { start, stop, cancel, ended } = voice

  useEffect(() => { void start() }, [start])

  const setAside = useCallback(async () => {
    const part = await stop()
    parts.current.push(part)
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

  // The newest words stay in view
  useEffect(() => { words.current?.scrollTo({ top: words.current.scrollHeight, behavior: 'smooth' }) }, [said, waiting])

  const soundHeard = voice.heard.current.peak > 0.25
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
    const texts = await Promise.all(parts.current.map(async p => (p.audio && await transcribe(p.audio, spokenIn)) || p.text))
    const transcript = join(...texts)
    if (transcript) onDone(transcript)
    else setPhase('empty')
  }

  function again(language?: string) {
    parts.current = []
    setKept(''); setSheet(null); setPhase('listening')
    void start(language)
  }

  async function carryOn(language?: string) {
    setSheet(null)
    if (recording) await setAside()
    setPhase('listening')
    void start(language)
  }

  function chooseLanguage(id: string, label: string) {
    if (id === voice.language) return
    haptic('selection')
    if (said) { setSheet({ kind: 'language', id, label }); return }
    voice.setLanguage(id)
    again(id)
  }

  function close() {
    if (said || (parts.current.length > 0 && soundHeard)) setSheet({ kind: 'discard' })
    else { cancel(); onCancel() }
  }

  // Heard, but the words didn't come through (no connection, for example): the recording is still here
  const canRetry = phase === 'empty' && soundHeard && parts.current.some(p => p.audio)

  const heading = writing ? t('Writing it down…')
    : phase === 'empty' ? (soundHeard ? t('I heard you, but the words didn’t come through.') : t('I didn’t hear anything.'))
    : tooQuiet ? t('I can’t hear you.')
    : t('Tell me your dream.')
  const sub = writing ? ''
    : phase === 'empty' ? canRetry ? t('Your recording is still here.') : (soundHeard && canOpenSettings ? t('Check that Speech Recognition is on for this app in Settings.') : t('Hold the phone a little closer and try again.'))
    : tooQuiet ? t('Come a little closer.')
    : t('Take your time. Pauses are fine.')

  return (
    <div className="recording-screen">
      <VoiceRings level={voice.level} active={recording && voice.state === 'listening'} centerY={0.36} className="recording-rings" />

      <header className="recording-top">
        <button className="glass glass-circle" onClick={close} aria-label={t('Close')}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 3l10 10M13 3L3 13" /></svg>
        </button>
        {voice.languages.length > 1 && !voice.problem && (recording || phase === 'paused') && (
          <div className="recording-languages" role="radiogroup" aria-label={t('Language you speak')}>
            {voice.languages.map(l => (
              <button key={l.id} role="radio" aria-checked={l.id === voice.language} className={l.id === voice.language ? 'is-on' : ''}
                onClick={() => chooseLanguage(l.id, l.label)}>{l.label}</button>
            ))}
          </div>
        )}
      </header>

      {voice.problem && !kept ? (
        <VoiceProblem problem={voice.problem} onRetry={() => again()} onWrite={text => { cancel(); onDone(text) }} />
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
            {recording && !writing && canTranscribe && !said && !voice.waiting && <p className="recording-note">{t('OpenAI writes it down. We don’t keep the recording.')}</p>}
            {recording && !writing && <p className="recording-time">{clock(voice.seconds)}</p>}
            {writing && said && <p className="recording-note" role="status">{t('Writing it down…')}</p>}
            {phase === 'empty' ? (
              <>
                {soundHeard && canOpenSettings && <button className="btn-quiet" onClick={openPhoneSettings}>{t('Open Settings')}</button>}
                {canRetry && <button className="btn-quiet" onClick={() => again()}>{t('Record again')}</button>}
                <button className="btn-primary" onClick={() => (canRetry ? void writeDown() : again())}>{t('Try again')}</button>
              </>
            ) : !writing && (
              <>
                {phase === 'paused' && <button className="btn-quiet" onClick={() => void carryOn()}>{t('Continue')}</button>}
                <button className="btn-primary" onClick={() => void save()} disabled={!(said || (recording && soundHeard))}>{t('Save dream')}</button>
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
              <p className="sheet-sub">{t('Nothing you said will be kept.')}</p>
              <button className="btn-primary" onClick={() => setSheet(null)}>{t('Keep recording')}</button>
              <button className="btn-quiet is-danger" onClick={() => { cancel(); onCancel() }}>{t('Throw away')}</button>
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
