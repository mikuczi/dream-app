import { useEffect, useRef, useState } from 'react'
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

/** Between talking and typing: a button people can see, not a line of small text */
export function TypeSwitch({ typing, onClick }: { typing: boolean; onClick: () => void }) {
  return (
    <button type="button" className="sot-switch" onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        {typing
          ? <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>
          : <><rect x="2.5" y="6" width="19" height="12.5" rx="2.5" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14.5h8" /></>}
      </svg>
      {typing ? t('Speak instead') : t('Type instead')}
    </button>
  )
}

/** Answer by voice first, with typing one tap away for when talking isn't possible */
export function SayOrType({ value, onChange, onSaid, label, placeholder, line = false, sendLabel, autoStart = false, onLive }: Props) {
  const [typing, setTyping] = useState(false)
  const [said, setSaid] = useState('')
  const box = useRef<HTMLDivElement>(null)
  // A one-line answer keeps what was heard here, so it shows after speaking
  const shown = line ? said : value
  const set = (v: string) => { if (line) setSaid(v); else onChange(v) }

  // The keyboard takes half the screen: the box moves back into what is left of it
  useEffect(() => {
    if (!typing) return
    const show = () => box.current?.scrollIntoView({ block: 'nearest' })
    window.addEventListener('resize', show)
    return () => window.removeEventListener('resize', show)
  }, [typing])

  function send() {
    const words = shown.trim()
    if (!words) return
    onSaid?.(words)
    if (sendLabel) set('')
  }

  return (
    <div className={`sot ${typing ? 'is-typing' : ''}`} ref={box}>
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
      <TypeSwitch typing={typing} onClick={() => setTyping(on => !on)} />
    </div>
  )
}
