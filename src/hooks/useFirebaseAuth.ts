import { useState, useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  auth, CONFIGURED,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, fbSignOut,
  onAuthStateChanged, type FBUser,
} from '../lib/firebase'
import { signInNative, type NativeProvider } from '../lib/nativeSignIn'
import { t } from '../lib/i18n'

const NATIVE = Capacitor.isNativePlatform()

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out'

export interface FirebaseAuthState {
  fbUser:   FBUser | null
  status:   AuthStatus
  signIn:   () => Promise<void>
  /** iPhone app only */
  signInWithApple: () => Promise<void>
  signOut:  () => Promise<void>
  configured: boolean
  authError: string | null
}

function describeAuthError(code: string): string {
  if (code === 'auth/unauthorized-domain') return t('This domain is not authorised for sign-in yet.')
  if (code === 'auth/network-request-failed') return t('No connection. Check your internet and try again.')
  if (code === 'offline') return t('No connection. Check your internet and try again.')
  if (code === 'auth/operation-not-allowed') return t('This way of signing in isn’t switched on yet. Try the other one.')
  if (code === 'no_apple_account') return t('Sign in to your Apple Account in iPhone Settings first, then try again.')
  if (code === 'failed') return t('Sign-in didn’t work. Please try again.')
  if (code === 'timeout') return t('Sign-in took too long. Please try again.')
  return t('Sign-in failed ({code}). Please try again.', { code: code || t('unknown error') })
}

// Never leave the button on "Signing in…" forever if the popup result never arrives.
const POPUP_TIMEOUT_MS = 120_000
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject({ code: 'timeout' }), ms)
    p.then(v => { clearTimeout(t); resolve(v) }, e => { clearTimeout(t); reject(e) })
  })
}

// Only force redirect when running as an installed PWA (standalone display mode)
// where window.open / popups are blocked by the OS.
//
// On regular mobile browsers (iOS Safari, Chrome Android) we prefer popup:
// it opens a new tab, avoids Safari ITP wiping IndexedDB state on full-page
// navigation, and returns auth result via postMessage instead of a redirect
// round-trip that ITP can silently break.
function shouldUseRedirect(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  )
}

export function useFirebaseAuth(): FirebaseAuthState {
  const [fbUser, setFbUser] = useState<FBUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    if (!auth || !CONFIGURED) {
      setStatus('signed-out')
      return
    }

    // We need getRedirectResult to resolve before trusting a null from
    // onAuthStateChanged — otherwise the login screen flashes on redirect return.
    //
    // BUG FIXED: if onAuthStateChanged(null) fires first (before getRedirectResult
    // resolves) we skip it. But then getRedirectResult returns null (no pending
    // redirect) and sets redirectResolved = true — onAuthStateChanged will never
    // fire again, leaving the app stuck in 'loading' forever.
    //
    // Fix: after getRedirectResult resolves, always apply auth.currentUser so
    // we never get stuck regardless of which callback won the race.
    let redirectResolved = NATIVE // the iPhone app never redirects

    function applyUser(user: FBUser | null) {
      // Anonymous accounts only back dream readings for people without an account;
      // for the rest of the app they count as signed out.
      const real = user && !user.isAnonymous ? user : null
      setFbUser(real)
      setStatus(real ? 'signed-in' : 'signed-out')
    }

    if (!NATIVE) getRedirectResult(auth)
      .then(result => {
        redirectResolved = true
        // If there was no redirect result, onAuthStateChanged(null) was already
        // skipped by our guard — apply current auth state now so we don't hang.
        if (!result) applyUser(auth!.currentUser)
      })
      .catch(err => {
        console.error('[auth] getRedirectResult error:', err)
        redirectResolved = true
        if (err?.code) setAuthError(describeAuthError(err.code))
        applyUser(auth!.currentUser)
      })

    const unsub = onAuthStateChanged(auth, user => {
      if (!redirectResolved && !user) return // wait for redirect result first
      applyUser(user ?? null)
    })
    return unsub
  }, [])

  async function native(provider: NativeProvider) {
    if (!auth) return
    setAuthError(null)
    try {
      const user = await signInNative(provider)
      // An anonymous account that becomes a real one keeps its id, so Firebase doesn't announce it.
      setFbUser(user)
      setStatus('signed-in')
    } catch (err: any) {
      const code = err?.code ?? ''
      if (code === 'cancelled' || code === 'busy') return
      console.error('[auth] native sign-in failed:', code, err)
      setAuthError(describeAuthError(code))
    }
  }

  async function signIn() {
    if (NATIVE) return native('google')
    if (!auth) return
    setAuthError(null)
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })

    // On mobile / installed PWA, popups are blocked — go straight to redirect.
    if (shouldUseRedirect()) {
      await signInWithRedirect(auth, provider)
      return
    }

    // Desktop: popup first (no redirect chain, no bounce-tracking risk).
    // Firebase v12 uses BroadcastChannel for popup messaging so Google's
    // COOP:same-origin no longer causes 40s polling hangs.
    // Fallback to redirect if the popup is blocked or hits any unexpected error.
    try {
      await withTimeout(signInWithPopup(auth, provider), POPUP_TIMEOUT_MS)
    } catch (err: any) {
      const code = err?.code ?? ''
      console.warn('[auth] popup sign-in error:', code, err)
      if (code === 'timeout' || code === 'auth/unauthorized-domain' || code === 'auth/network-request-failed') {
        setAuthError(describeAuthError(code))
        return
      }
      // User deliberately closed the popup — let them retry, don't redirect.
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return
      }
      console.warn('[auth] popup failed, falling back to redirect:', code)
      try {
        await signInWithRedirect(auth, provider)
      } catch (e: any) {
        setAuthError(describeAuthError(e?.code ?? code))
      }
    }
  }

  async function signOut() {
    if (!auth) return
    await fbSignOut(auth)
  }

  return { fbUser, status, signIn, signInWithApple: () => native('apple'), signOut, configured: CONFIGURED, authError }
}
