import { Capacitor } from '@capacitor/core'
import { useState } from 'react'
import './LoginScreen.css'
import { DoorMark } from '../components/DoorMark'

interface LoginScreenProps {
  onGoogleSignIn?: () => Promise<void>
  googleConfigured?: boolean
  deferredPrompt?: any
  onInstallSkipped?: () => void
  authError?: string | null
  // iOS app: Google's web sign-in can't run inside the app, so offer a device-only start.
  onStartWithoutAccount?: () => void
  nativeApp?: boolean
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  )
}

const isIOS     = /iphone|ipad|ipod/i.test(navigator.userAgent.toLowerCase())
const isAndroid = /android/i.test(navigator.userAgent.toLowerCase())

// The iPhone app opens the legal pages on the website.
const LEGAL_SITE = Capacitor.isNativePlatform() ? ((import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://speakwithdreams.vercel.app').replace(/\/$/, '') : ''

export function LoginScreen({ onGoogleSignIn, googleConfigured, deferredPrompt, onInstallSkipped, authError, onStartWithoutAccount, nativeApp }: LoginScreenProps) {
  const [googleLoading,   setGoogleLoading]   = useState(false)
  const [installing,      setInstalling]      = useState(false)
  const [installDismissed, setInstallDismissed] = useState(false)

  async function handleGoogleSignIn() {
    if (!onGoogleSignIn) return
    setGoogleLoading(true)
    try { await onGoogleSignIn() } catch { /* dismissed */ }
    finally { setGoogleLoading(false) }
  }

  async function handleInstall() {
    if (!deferredPrompt) return
    setInstalling(true)
    try {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
    } catch { /* dismissed */ }
    setInstalling(false)
  }

  function handleDismissInstall() {
    setInstallDismissed(true)
    onInstallSkipped?.()
  }

  const showInstallBanner = !nativeApp && !isStandalone() && !installDismissed && (deferredPrompt || isIOS)

  return (
    <div className="login-screen">

      {/* ── Wordmark ───────────────────────────────────────── */}
      <div className="login-top">
        <DoorMark size={168} />
        <h1 className="login-wordmark">Speak with Dreams</h1>
        <p className="login-tagline">Last night you were somewhere.</p>
      </div>

      {/* ── Sign in ────────────────────────────────────────── */}
      <div className="login-actions">
        {authError && (
          <p className="login-auth-error" role="alert">{authError}</p>
        )}
        {nativeApp ? (
          <>
            <button className="login-google-btn" onClick={onStartWithoutAccount} type="button">
              Start your journal
            </button>
            <p className="login-no-auth">Your dreams stay on this phone.</p>
          </>
        ) : googleConfigured ? (
          <button
            className="login-google-btn"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            type="button"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
              <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
            </svg>
            {googleLoading ? 'Signing in…' : 'Continue with Google'}
          </button>
        ) : (
          <p className="login-no-auth">Sign-in not configured.</p>
        )}
        <p className="login-legal">
          By continuing you agree to our <a href={`${LEGAL_SITE}/terms`} target="_blank" rel="noopener">Terms</a> and <a href={`${LEGAL_SITE}/privacy`} target="_blank" rel="noopener">Privacy policy</a>.
        </p>
      </div>

      {/* ── Install PWA banner ─────────────────────────────── */}
      {showInstallBanner && (
        <div className="login-install-banner">
          <div className="login-install-top">
            <div className="login-install-text">
              <span className="login-install-title">Add to Home Screen</span>
              <span className="login-install-sub">For the best experience</span>
            </div>
            <button className="login-install-dismiss" onClick={handleDismissInstall} aria-label="Dismiss">×</button>
          </div>

          {isIOS ? (
            <div className="login-install-steps">
              <div className="login-install-step">
                <span className="login-install-step-num">1</span>
                <span>Tap the <strong>Share</strong> button
                  <svg className="login-share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 12H4a1 1 0 00-1 1v7a1 1 0 001 1h16a1 1 0 001-1v-7a1 1 0 00-1-1h-4"/>
                    <polyline points="12 2 12 15"/>
                    <polyline points="9 5 12 2 15 5"/>
                  </svg>
                  in Safari
                </span>
              </div>
              <div className="login-install-step">
                <span className="login-install-step-num">2</span>
                <span>Scroll down and tap <strong>Add to Home Screen</strong></span>
              </div>
              <div className="login-install-step">
                <span className="login-install-step-num">3</span>
                <span>Tap <strong>Add</strong> — done!</span>
              </div>
            </div>
          ) : (
            <button
              className="login-install-btn"
              onClick={handleInstall}
              disabled={installing}
            >
              {installing ? 'Installing…' : `Install App${isAndroid ? ' on Android' : ''}`}
            </button>
          )}
        </div>
      )}

    </div>
  )
}
