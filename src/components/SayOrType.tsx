import { useState } from 'react'
import './SayOrType.css'
import { VoiceInput } from './VoiceInput'
import { t } from '../lib/i18n'

interface Props {
  value: string
  onChange: (value: string) => void
  /** Called with a finished answer: after speaking, or "Done"/Enter when typing */
  onSaid?: (words: string) => void
  label: string
  placeholder: string
  /** One short line (a date, a time) instead of a few sentences */
  line?: boolean
  /** Typing clears the field after sending (chat) */
  sendLabel?: string
  /** Start listening straight away (when a question has just been asked) */
  autoStart?: boolean
  /** The words while they are still being spoken ('' when the microphone stops) */
  onLive?: (words: string) => void
}

/** Answer by voice first, with typing one tap away for when talking isn't possible */
export function SayOrType({ value, onChange, onSaid, label, placeholder, line = false, sendLabel, autoStart = false, onLive }: Props) {
  const [typing, setTyping] = useState(false)
  const [said, setSaid] = useState('')
  // A one-line answer keeps what was heard here, so it shows after speaking
  const shown = line ? said : value
  const set = (v: string) => { if (line) setSaid(v); else onChange(v) }

  function send() {
    const words = shown.trim()
    if (!words) return
    onSaid?.(words)
    if (sendLabel) set('')
  }

  return (
    <div className={`sot ${typing ? 'is-typing' : ''}`}>
      {typing ? (
        <div className="sot-type">
          {line ? (
            <input className="sot-field is-line" value={shown} autoFocus placeholder={placeholder} aria-label={label} maxLength={200}
              onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') send() }} />
          ) : (
            <textarea className="sot-field" value={shown} autoFocus placeholder={placeholder} aria-label={label} maxLength={1500} rows={sendLabel ? 1 : 3}
              onChange={e => set(e.target.value)} onKeyDown={e => { if (sendLabel && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          )}
          {(line || sendLabel) && <button className="sot-send" onClick={send} disabled={!shown.trim()}>{sendLabel ?? t('Done')}</button>}
        </div>
      ) : (
        <VoiceInput careful kind={line || sendLabel ? 'line' : 'note'} value={sendLabel ? '' : shown} label={label} placeholder={placeholder} maxLength={1500} autoStart={autoStart}
          onLive={onLive} onListening={on => { if (!on) onLive?.('') }}
          onChange={v => { if (!sendLabel) set(v) }}
          onSaid={words => { if (line) setSaid(words); onSaid?.(words) }} />
      )}
      <button className="sot-switch" onClick={() => setTyping(t => !t)}>{typing ? t('Speak instead') : t('Type instead')}</button>
    </div>
  )
}
