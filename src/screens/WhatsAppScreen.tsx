import { useEffect, useState } from 'react'
import { whatsappReady, formatNumber, whatsappUrl, getLinkCode, isWhatsAppConnected } from '../lib/whatsappLink'
import './WhatsAppScreen.css'
import { t } from '../lib/i18n'

interface WhatsAppScreenProps {
  onBack: () => void
  /** There is an account (signed in, or this phone's own) for dreams to land in */
  hasAccount: boolean
}

const ERRORS: Record<string, string> = {
  sign_in_required: 'Your journal isn\'t online yet. Check your connection and try again.',
  no_account: 'Your journal isn\'t online yet. Check your connection and try again.',
}

export function WhatsAppScreen({ onBack, hasAccount }: WhatsAppScreenProps) {
  const [connected, setConnected] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Check on open, and again whenever the person comes back from WhatsApp.
  useEffect(() => {
    if (!whatsappReady || !hasAccount) return
    let alive = true
    const check = () => isWhatsAppConnected()
      .then(c => { if (alive && c) { setConnected(true); setCode(null) } })
      .catch(() => {})
    check()
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    // While a code is waiting, look every few seconds (the message can arrive any moment).
    const timer = code ? window.setInterval(check, 4000) : undefined
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); window.clearInterval(timer) }
  }, [hasAccount, code])

  async function handleConnect() {
    setBusy(true); setError(null)
    try {
      const { code } = await getLinkCode()
      setCode(code)
    } catch (err) {
      const key = err instanceof Error ? err.message : ''
      setError(t(ERRORS[key] ?? 'Couldn\'t get a code right now. Try again in a minute.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="whatsapp-screen screen">
      {/* Header */}
      <div className="wa-header">
        <button className="wa-back-btn" onClick={onBack} aria-label={t('Go back')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <span className="wa-header-title">WhatsApp</span>
      </div>

      <div className="wa-scroll">
        {/* Hero illustration */}
        <div className="wa-hero">
          <div className="wa-phone-mock">
            <div className="wa-phone-screen">
              <div className="wa-chat-header">
                <div className="wa-chat-avatar" />
                <div className="wa-chat-name-block">
                  <span className="wa-chat-name">Speak with Dreams</span>
                  <span className="wa-chat-status">
                    <span className="wa-status-dot" />
                    {t('online')}
                  </span>
                </div>
              </div>
              <div className="wa-chat-body">
                <div className="wa-bubble wa-bubble-right">
                  <div className="wa-voice-note">
                    <div className="wa-voice-play"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg></div>
                    <div className="wa-voice-bars">
                      {Array.from({ length: 22 }, (_, i) => (
                        <div
                          key={i}
                          className="wa-voice-bar"
                          style={{
                            height: `${6 + Math.abs(Math.sin(i * 0.9) * 16)}px`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="wa-voice-time">0:18</span>
                  </div>
                </div>
                <div className="wa-bubble wa-bubble-left">
                  <span className="wa-bubble-text">{t('Got it. Reading your dream…')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Title + description */}
        <div className="wa-content">
          <h1 className="wa-title">{t('Just send a voice note.')}</h1>
          <p className="wa-desc">
            {t('Send a voice note to the dream line when you wake up. It appears in your journal right away, then gets transcribed and read while you get on with your morning.')}
          </p>

          {!whatsappReady ? (
            <p className="wa-state">{t('The dream line isn’t open yet. It’s coming soon.')}</p>
          ) : !hasAccount ? (
            <p className="wa-state">{t('Your journal needs to be online once to connect WhatsApp. Check your connection and come back.')}</p>
          ) : connected ? (
            <>
              <div className="wa-number-card">
                <div className="wa-connected">
                  <span className="wa-connected-label">{t('Connected')}</span>
                  <span className="wa-number">{formatNumber()}</span>
                </div>
                <a className="wa-copy-btn" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
                  {t('Open')}
                </a>
              </div>
              <p className="wa-hint">{t('Send a voice note any time. You’ll see it here while it’s being read.')}</p>
            </>
          ) : code ? (
            <>
              <div className="wa-code-card" role="status">
                <span className="wa-code-label">{t('Your code')}</span>
                <span className="wa-code">{code}</span>
                <span className="wa-code-hint">{t('Send "LINK {code}" from WhatsApp. It works once, for 15 minutes.', { code })}</span>
              </div>
              <a className="wa-connect-btn" href={whatsappUrl(`LINK ${code}`)} target="_blank" rel="noopener noreferrer">
                {t('Open WhatsApp and send')}
              </a>
              <p className="wa-hint">{t('Waiting for your message…')}</p>
            </>
          ) : (
            <>
              <button className="wa-connect-btn" onClick={handleConnect} disabled={busy}>
                {busy ? t('Getting your code…') : t('Connect WhatsApp')}
              </button>
              <div className="wa-steps">
                {[
                  'Tap Connect. WhatsApp opens with a short code typed in',
                  'Send it, so we know the number is yours',
                  'From then on, voice notes go straight into your journal',
                ].map((step, i) => (
                  <div key={i} className="wa-step">
                    <span className="wa-step-num">{i + 1}</span>
                    <p className="wa-step-text">{t(step)}</p>
                  </div>
                ))}
              </div>
            </>
          )}
          {error && <p className="wa-error" role="alert">{error}</p>}

          <button className="btn-quiet wa-done" onClick={onBack}>{connected ? t('Go to my journal') : t('Not now')}</button>

          <p className="wa-disclaimer">
            {t('Voice notes are transcribed and read by AI. They start private in your journal.')}
          </p>
        </div>

        <div className="wa-bottom-pad" />
      </div>
    </div>
  )
}
