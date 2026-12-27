import { Capacitor } from '@capacitor/core'
import { useEffect, useState } from 'react'
import './LoginScreen.css'
import { DoorMark } from '../components/DoorMark'
import { signInOptions } from '../lib/nativeSignIn'

interface LoginScreenProps {
  onGoogleSignIn?: () => Promise<void>
  /** iPhone app only */
  onAppleSignIn?: () => Promise<void>
  googleConfigured?: boolean
  deferredPrompt?: any
  onInstallSkipped?: () => void
  authError?: string | null
  /** iPhone app: keep the journal on this phone, without an account */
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

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

const AppleMark = () => (
  <svg width="17" height="20" viewBox="0 0 814 1000" fill="currentColor" aria-hidden="true">
    <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"/>
  </svg>
)

// The iPhone app opens the legal pages on the website.
const LEGAL_SITE = Capacitor.isNativePlatform() ? ((import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://speakwithdreams.vercel.app').replace(/\/$/, '') : ''

export function LoginScreen({ onGoogleSignIn, onAppleSignIn, googleConfigured, deferredPrompt, onInstallSkipped, authError, onStartWithoutAccount, nativeApp }: LoginScreenProps) {
  const [googleLoading,   setGoogleLoading]   = useState(false)
  const [installing,      setInstalling]      = useState(false)
  const [installDismissed, setInstallDismissed] = useState(false)

  const [busy, setBusy] = useState<'apple' | 'google' | null>(null)
  const [options, setOptions] = useState({ apple: false, google: false })
  useEffect(() => { if (nativeApp) void signInOptions().then(setOptions) }, [nativeApp])

  async function native(provider: 'apple' | 'google', signIn?: () => Promise<void>) {
    if (!signIn || busy) return
    setBusy(provider)
    try { await signIn() } finally { setBusy(null) }
  }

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
            {googleConfigured && options.apple && (
              <button className="login-google-btn login-apple" onClick={() => void native('apple', onAppleSignIn)} disabled={busy !== null} type="button">
                <AppleMark />{busy === 'apple' ? 'Signing in…' : 'Continue with Apple'}
              </button>
            )}
            {googleConfigured && options.google && (
              <button className="login-google-btn login-second" onClick={() => void native('google', onGoogleSignIn)} disabled={busy !== null} type="button">
                <GoogleMark />{busy === 'google' ? 'Signing in…' : 'Continue with Google'}
              </button>
            )}
            <button className="login-without" onClick={onStartWithoutAccount} disabled={busy !== null} type="button">
              Start without an account
            </button>
          </>
        ) : googleConfigured ? (
          <button
            className="login-google-btn"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            type="button"
          >
            <GoogleMark />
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
