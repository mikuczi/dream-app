import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import './VoiceInput.css'
import { VoiceRings } from './VoiceRings'
import { PROBLEM_TEXT } from './VoiceProblem'
import { useVoice } from '../hooks/useVoice'
import { canOpenSettings, openPhoneSettings } from '../lib/voice'
import { haptic } from '../lib/haptics'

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
  children?: ReactNode
}

/** A field you fill by speaking. Tap, talk, and it stops by itself when you do. */
export function VoiceInput({ value, onChange, label, placeholder, kind = 'line', onSaid, onLive, onListening, autoStart, maxLength = 2000, children }: Props) {
  const voice = useVoice()
  const { state, start, stop, heard } = voice
  const on = state === 'starting' || state === 'listening'
  const live = `${voice.text} ${voice.partial}`.trim()
  const latest = useRef({ value, onChange, onSaid, onLive, onListening })
  latest.current = { value, onChange, onSaid, onLive, onListening }

  const finish = useCallback(async () => {
    const { text } = await stop()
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

  // Stops once the person has: a moment of quiet after words, or a long wait with none
  useEffect(() => {
    if (state !== 'listening') return
    const timer = setInterval(() => {
      const quiet = performance.now() - heard.current.at
      if (quiet > (live ? (kind === 'note' ? 3000 : 1700) : 8000)) void finish()
    }, 200)
    return () => clearInterval(timer)
  }, [state, live, kind, heard, finish])

  const shown = on || state === 'finishing'
    ? (kind === 'note' && value ? `${value} ${live}` : live)
    : value
  const hint = on ? 'Listening…' : voice.problem ? `${PROBLEM_TEXT[voice.problem]}${voice.problem === 'denied' && canOpenSettings ? ' Tap to open Settings.' : ''}` : placeholder

  return (
    <div className={`voice-input is-${kind} ${on ? 'is-on' : ''}`}>
      <button type="button" className="voice-input-main" onClick={toggle}
        aria-label={on ? `Stop, ${label}` : `${label}. ${value || placeholder}. Tap to speak`}>
        <span className={`voice-input-text ${shown ? '' : 'is-hint'}`} aria-live="polite">{shown || hint}</span>
        <span className="voice-input-mic">
          {on && <VoiceRings level={voice.level} active rings={6} className="voice-input-rings" />}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
          </svg>
        </span>
      </button>
      {!on && children}
    </div>
  )
}
