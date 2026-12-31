import { useState } from 'react'
import { canOpenSettings, inAppBrowser, openPhoneSettings, type VoiceProblem as Problem } from '../lib/voice'
import { t } from '../lib/i18n'

const PROBLEM_EN: Record<Problem, string> = {
  denied: 'The microphone is off for this app.',
  no_microphone: 'There is no microphone right now.',
  busy: 'Another app is using the microphone.',
  unsupported: 'This browser can\'t write down what you say.',
  speech_off: 'Speech to text is switched off in this browser.',
  no_words: 'No words are coming through.',
  in_app: 'The microphone doesn\'t work inside this app\'s browser.',
  insecure: 'The microphone only works on the secure page.',
}
/** What is wrong, in the person's language (read when shown, so it follows a language change) */
export const PROBLEM_TEXT = Object.defineProperties({} as Record<Problem, string>,
  Object.fromEntries((Object.keys(PROBLEM_EN) as Problem[]).map(k => [k, { get: () => t(PROBLEM_EN[k]), enumerable: true }])))

/** Problems that trying again in the same browser won't fix */
const STUCK: Problem[] = ['unsupported', 'speech_off', 'no_words', 'in_app', 'insecure']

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

function subFor(problem: Problem, canWrite: boolean): string {
  const orWrite = canWrite ? ` ${t('Or write your dream below.')}` : ''
  const app = inAppBrowser()
  switch (problem) {
    case 'denied':
      return (canOpenSettings ? t('Switch it on in Settings, then come back.')
        : isIOS() ? t('Tap aA in the address bar, then Website Settings, and allow the microphone.')
        : t('Tap the icon next to the address bar, allow the microphone, then try again.')) + orWrite
    case 'busy': return t('Close the call or the other recording, then try again.') + orWrite
    case 'no_microphone': return t('Plug one in or check your sound settings, then try again.') + orWrite
    case 'unsupported':
      return isFirefox() ? t('Firefox can\'t turn speech into words yet. Open this page in Chrome or Safari, or write your dream below.')
        : t('Open this page in Chrome or Safari, or write your dream below.')
    case 'speech_off':
      return isBrave() ? t('Brave blocks speech to text. Open this page in Chrome or Safari, or write your dream below.')
        : isIOS() ? t('Switch on Siri or Dictation in Settings, then try again. Or write your dream below.')
        : t('Open this page in Chrome or Safari, or write your dream below.')
    case 'no_words': return t('Try again, or tap below and speak with the microphone on your keyboard.')
    case 'in_app':
      return t('{app} keeps the microphone to itself. Open the page in {browser}: tap ••• and "Open in browser". Or write your dream below.', { app: app && app !== 'this app' ? app : t('This app'), browser: isAndroid() ? 'Chrome' : 'Safari' })
    case 'insecure': return t('Open it from https://app.speakwithdreams.com.')
  }
}

/** Says what is wrong with the microphone and offers the way out. With onWrite, a box to type the dream instead. */
export function VoiceProblem({ problem, onRetry, onWrite }: { problem: Problem; onRetry: () => void; onWrite?: (text: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [text, setText] = useState('')
  /** Somebody is writing: with the keyboard open there is only room for the box and Save */
  const [focused, setFocused] = useState(false)
  const writing = focused || text.trim() !== ''
  const stuck = STUCK.includes(problem)
  const open = problem === 'in_app' ? realBrowserLink() : null

  function copy() {
    void navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})
  }

  return (
    <div className="voice-problem" role="alert">
      <p className="voice-problem-title">{PROBLEM_TEXT[problem]}</p>
      <p className="voice-problem-sub">{subFor(problem, Boolean(onWrite))}</p>
      {onWrite && (
        <textarea className="voice-problem-write" rows={4} value={text} onChange={e => setText(e.target.value)}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          placeholder={t('Write your dream here…')} aria-label={t('Write your dream')} />
      )}
      <div className="voice-problem-actions">
        {onWrite && (stuck || writing) && <button className="btn-primary" disabled={!text.trim()} onClick={() => onWrite(text.trim())}>{t('Save dream')}</button>}
        {!writing && <>
        {open && <a className="btn-quiet" href={open}>{t('Open in {browser}', { browser: isAndroid() ? 'Chrome' : 'Safari' })}</a>}
        {problem === 'in_app' && <button className="btn-quiet" onClick={copy}>{copied ? t('Link copied') : t('Copy link')}</button>}
        {problem === 'denied' && canOpenSettings && <button className="btn-primary" onClick={openPhoneSettings}>{t('Open Settings')}</button>}
        {(!stuck || problem === 'speech_off' || problem === 'no_words') && <button className="btn-quiet" onClick={onRetry}>{t('Try again')}</button>}
        </>}
      </div>
    </div>
  )
}
