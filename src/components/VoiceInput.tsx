import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import './VoiceInput.css'
import { VoiceRings } from './VoiceRings'
import { PROBLEM_TEXT } from './VoiceProblem'
import { useVoice } from '../hooks/useVoice'
import { canOpenSettings, openPhoneSettings } from '../lib/voice'
import { haptic } from '../lib/haptics'
import { canTranscribe, serverWritesDown, transcribe, transcribePiece } from '../lib/transcribe'
import { t } from '../lib/i18n'

/** Short answers go to the server's phrase route (150 a day); longer ones count as a full recording */
const PIECE_LIMIT = 500 * 1024

interface Props {
  value: string
  onChange: (value: string) => void
  /** What this field is, for the button and VoiceOver: "Comment", "Title" */
  label: string
  placeholder: string
  /** 'line' is a pill, 'title' large text without a frame, 'note' grows and adds to what is there */
  kind?: 'line' | 'title' | 'note'
  /** Called with the finished words, for fields that act on them straight away */
  onSaid?: (words: string) => void
  /** Called with the words while they are still being spoken */
  onLive?: (words: string) => void
  onListening?: (on: boolean) => void
  autoStart?: boolean
  maxLength?: number
  /** A text box you can type in too, with the mic as its own button (comments, replies) */
  typeable?: boolean
  /** Enter pressed while typing */
  onEnter?: () => void
  /** The text box got or lost the keyboard */
  onTyping?: (on: boolean) => void
  children?: ReactNode
  /** After speaking, the recording is written down once more by OpenAI (web); the phone's words are the fallback */
  careful?: boolean
}

/** A field you fill by speaking. Tap, talk, and it stops by itself when you do. */
export function VoiceInput({ value, onChange, label, placeholder, kind = 'line', onSaid, onLive, onListening, autoStart, maxLength = 2000, typeable, onEnter, onTyping, children, careful = false }: Props) {
  const voice = useVoice({ keepAudio: careful && canTranscribe })
  const { state, start, stop, heard } = voice
  const on = state === 'starting' || state === 'listening'
  const live = `${voice.text} ${voice.partial}`.trim()
  const latest = useRef({ value, onChange, onSaid, onLive, onListening })
  latest.current = { value, onChange, onSaid, onLive, onListening }

  /** The phone's words, shown while OpenAI writes the recording down again */
  const [polishing, setPolishing] = useState('')
  const languages = useRef<string[]>([])
  languages.current = [voice.language, ...voice.languages.map(l => l.id)].filter(Boolean)

  const finish = useCallback(async () => {
    const result = await stop()
    let text = result.text
    if (result.audio && result.audio.size > 200 && await serverWritesDown()) {
      setPolishing(result.text || '…')
      const better = await (result.audio.size <= PIECE_LIMIT ? transcribePiece : transcribe)(result.audio, languages.current)
        .finally(() => setPolishing(''))
      if (better) text = better
    }
    // Spoken titles, names and searches don't end in a full stop
    const words = (kind === 'note' ? text : text.replace(/[.。]+$/, '')).trim().slice(0, maxLength)
    if (!words) return
    const now = latest.current
    now.onChange(kind === 'note' && now.value.trim() ? `${now.value.trim()} ${words}` : words)
    now.onSaid?.(words)
  }, [stop, kind, maxLength])

  function toggle() {
    if (voice.problem === 'denied' && canOpenSettings) { openPhoneSettings(); return }
    haptic(on ? 'light' : 'medium')
    if (on) void finish()
    else void start()
  }

  useEffect(() => { if (autoStart) void start() }, [autoStart, start])
  useEffect(() => { latest.current.onListening?.(on) }, [on])
  useEffect(() => { if (live) latest.current.onLive?.(live) }, [live])
  // While OpenAI writes it down again, the phone's words count (Continue tapped meanwhile keeps them)
  useEffect(() => { if (polishing && polishing !== '…') latest.current.onLive?.(polishing) }, [polishing])

  // Stops once the person has: a moment of quiet after words, or a long wait with none
  useEffect(() => {
    if (state !== 'listening') return
    const timer = setInterval(() => {
      const quiet = performance.now() - heard.current.at
      if (quiet > (live ? (kind === 'note' ? 3000 : 1700) : 8000)) void finish()
    }, 200)
    return () => clearInterval(timer)
  }, [state, live, kind, heard, finish])

  const shown = polishing
    ? (kind === 'note' && value ? `${value} ${polishing}` : polishing)
    : on || state === 'finishing'
    ? (kind === 'note' && value ? `${value} ${live}` : live)
    : value
  const hint = on ? t('Listening…') : voice.problem ? `${PROBLEM_TEXT[voice.problem]}${voice.problem === 'denied' && canOpenSettings ? ' ' + t('Tap to open Settings.') : ''}` : placeholder

  const mic = (
    <span className="voice-input-mic">
      {on && <VoiceRings level={voice.level} active rings={6} className="voice-input-rings" />}
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      </svg>
    </span>
  )

  // Type or speak: a real text box, and the mic beside it
  if (typeable) {
    const speaking = on || state === 'finishing'
    return (
      <div className={`voice-input is-${kind} is-typeable ${on ? 'is-on' : ''}`}>
        <div className="voice-input-main">
          {speaking ? (
            <span className={`voice-input-text ${shown ? '' : 'is-hint'}`} aria-live="polite">{shown || hint}</span>
          ) : (
            <input className="voice-input-field" type="text" value={value} maxLength={maxLength}
              placeholder={voice.problem ? hint : placeholder} aria-label={label} enterKeyHint="send" autoComplete="off"
              onChange={e => onChange(e.target.value)}
              onFocus={() => onTyping?.(true)} onBlur={() => onTyping?.(false)}
              onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter?.() } }} />
          )}
          <button type="button" className="voice-input-mic-btn" onClick={toggle}
            aria-label={on ? t('Stop, {label}', { label }) : t('Speak: {label}', { label: label.toLowerCase() })}>{mic}</button>
        </div>
        {!on && children}
      </div>
    )
  }

  return (
    <div className={`voice-input is-${kind} ${on ? 'is-on' : ''}`}>
      <button type="button" className="voice-input-main" onClick={toggle}
        aria-label={on ? t('Stop, {label}', { label }) : t('{label}. {text}. Tap to speak', { label, text: value || placeholder })}>
        <span className={`voice-input-text ${shown ? '' : 'is-hint'}`} aria-live="polite">{shown || hint}</span>
        {mic}
      </button>
      {!on && children}
    </div>
  )
}
