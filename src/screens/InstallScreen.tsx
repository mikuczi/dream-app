import { useState } from 'react'
import './InstallScreen.css'
import { DoorMark } from '../components/DoorMark'

const BENEFITS = [
  {
    title: 'Capture dreams before they vanish',
    desc: 'Dreams fade within minutes of waking. One tap from your home screen — no browser, no delay.',
  },
  {
    title: 'Works without internet',
    desc: 'Journal offline at 3am. Your entries sync automatically when you reconnect.',
  },
  {
    title: 'Built for your phone',
    desc: 'Full-screen, edge to edge. No browser bars, no distractions — just your dream world.',
  },
]

interface InstallScreenProps {
  deferredPrompt: any
  onInstalled: () => void
  onSkip: () => void
}

export function InstallScreen({ deferredPrompt, onInstalled, onSkip }: InstallScreenProps) {
  const [installing, setInstalling] = useState(false)
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent.toLowerCase())
  const canInstall = !!deferredPrompt

  async function handleInstall() {
    if (!deferredPrompt) return
    setInstalling(true)
    try {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') onInstalled()
      else onSkip()
    } catch {
      onSkip()
    } finally {
      setInstalling(false)
    }
  }

  return (
    <div className="install-screen">

      {/* ── Top: visual + wordmark ────────────────────────── */}
      <div className="install-top">
        <DoorMark size={120} />
        <h1 className="install-wordmark">Speak with Dreams</h1>
        <p className="install-subtitle">Your dream journal, always within reach.</p>
      </div>

      {/* ── Benefits ─────────────────────────────────────── */}
      <div className="install-benefits">
        {BENEFITS.map(b => (
          <div key={b.title} className="install-benefit-row">
            <div className="install-benefit-text">
              <span className="install-benefit-title">{b.title}</span>
              <span className="install-benefit-desc">{b.desc}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Actions ──────────────────────────────────────── */}
      <div className="install-actions">
        {isIOS ? (
          <>
            <div className="install-ios-hint">
                            Tap <strong>Share</strong> then <strong>Add to Home Screen</strong> in Safari to install.
            </div>
            <button className="install-skip-btn" onClick={onSkip}>
              Skip for now
            </button>
          </>
        ) : canInstall ? (
          <>
            <button
              className="install-btn"
              onClick={handleInstall}
              disabled={installing}
            >
              {installing ? 'Installing…' : 'Install App'}
            </button>
            <button className="install-skip-btn" onClick={onSkip}>
              Skip for now
            </button>
          </>
        ) : (
          /* Browser doesn't support prompt (desktop, or already dismissed) */
          <button className="install-skip-btn install-skip-solo" onClick={onSkip}>
            Continue to the app
          </button>
        )}
      </div>

    </div>
  )
}
