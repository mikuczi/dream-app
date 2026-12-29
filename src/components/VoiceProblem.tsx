import { useState } from 'react'
import { canOpenSettings, inAppBrowser, openPhoneSettings, type VoiceProblem as Problem } from '../lib/voice'

export const PROBLEM_TEXT: Record<Problem, string> = {
  denied: 'The microphone is off for this app.',
  no_microphone: 'There is no microphone right now.',
  busy: 'Another app is using the microphone.',
  unsupported: 'This browser can\'t write down what you say.',
  speech_off: 'Speech to text is switched off in this browser.',
  in_app: 'The microphone doesn\'t work inside this app\'s browser.',
  insecure: 'The microphone only works on the secure page.',
}

/** Problems that trying again in the same browser won't fix */
const STUCK: Problem[] = ['unsupported', 'speech_off', 'in_app', 'insecure']

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isAndroid = () => /Android/.test(navigator.userAgent)
const isFirefox = () => /Firefox|FxiOS/.test(navigator.userAgent)
const isBrave = () => Boolean((navigator as { brave?: unknown }).brave)

/** Where the same page opens in a browser that can listen, from inside Instagram and the like */
function realBrowserLink(): string | null {
  const here = location.href.replace(/^https?:\/\//, '')
  if (isIOS()) return `x-safari-https://${here}`
  if (isAndroid()) return `intent://${here}#Intent;scheme=https;package=com.android.chrome;end`
  return null
}

function subFor(problem: Problem): string {
  const app = inAppBrowser()
  switch (problem) {
    case 'denied':
      return canOpenSettings ? 'Switch it on in Settings, then come back.'
        : isIOS() ? 'Tap aA in the address bar, then Website Settings, and allow the microphone.'
        : 'Tap the icon next to the address bar, allow the microphone, then try again.'
    case 'busy': return 'Close the call or the other recording, then try again.'
    case 'no_microphone': return 'Plug one in or check your sound settings, then try again.'
    case 'unsupported':
      return isFirefox() ? 'Firefox can\'t turn speech into words yet. Open this page in Chrome or Safari, or write your dream below.'
        : 'Open this page in Chrome or Safari, or write your dream below.'
    case 'speech_off':
      return isBrave() ? 'Brave blocks speech to text. Open this page in Chrome or Safari, or write your dream below.'
        : isIOS() ? 'Switch on Siri or Dictation in Settings, then try again. Or write your dream below.'
        : 'Open this page in Chrome or Safari, or write your dream below.'
    case 'in_app':
      return `${app && app !== 'this app' ? app : 'This app'} keeps the microphone to itself. Open the page in ${isAndroid() ? 'Chrome' : 'Safari'}: tap ••• and "Open in browser". Or write your dream below.`
    case 'insecure': return 'Open it from https://app.speakwithdreams.com.'
  }
}

/** Says what is wrong with the microphone and offers the way out. With onWrite, a box to type the dream instead. */
export function VoiceProblem({ problem, onRetry, onWrite }: { problem: Problem; onRetry: () => void; onWrite?: (text: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [text, setText] = useState('')
  const stuck = STUCK.includes(problem)
  const open = problem === 'in_app' ? realBrowserLink() : null

  function copy() {
    void navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})
  }

  return (
    <div className="voice-problem" role="alert">
      <p className="voice-problem-title">{PROBLEM_TEXT[problem]}</p>
      <p className="voice-problem-sub">{subFor(problem)}</p>
      {stuck && onWrite && (
        <textarea className="voice-problem-write" rows={5} value={text} onChange={e => setText(e.target.value)}
          placeholder="Write your dream here…" aria-label="Write your dream" />
      )}
      <div className="voice-problem-actions">
        {stuck && onWrite && <button className="btn-primary" disabled={!text.trim()} onClick={() => onWrite(text.trim())}>Save dream</button>}
        {open && <a className="btn-quiet" href={open}>Open in {isAndroid() ? 'Chrome' : 'Safari'}</a>}
        {problem === 'in_app' && <button className="btn-quiet" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>}
        {problem === 'denied' && canOpenSettings && <button className="btn-primary" onClick={openPhoneSettings}>Open Settings</button>}
        {(!stuck || problem === 'speech_off') && <button className="btn-quiet" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  )
}
