// Signing in inside the iPhone app, with the phone's own Apple and Google sheets
// (ios/App/App/DreamSignInPlugin.swift). The website uses Firebase's popup instead.
import { registerPlugin } from '@capacitor/core'
import {
  GoogleAuthProvider, OAuthProvider, linkWithCredential, reauthenticateWithCredential, signInWithCredential, updateProfile,
  type AuthCredential, type User,
} from 'firebase/auth'
import { auth } from './firebase'
import { adoptGuestDreams } from '../hooks/useDreams'

export type NativeProvider = 'apple' | 'google'

interface DreamSignInPlugin {
  available(): Promise<{ apple: boolean; google: boolean }>
  apple(): Promise<{ idToken: string; nonce: string; name: string; code: string }>
  google(): Promise<{ idToken: string; accessToken: string }>
}
const Native = registerPlugin<DreamSignInPlugin>('DreamSignIn')

/** Google needs an iPhone client id from Firebase; until it is set the button isn't shown. */
export const signInOptions = () => Native.available().catch(() => ({ apple: false, google: false }))

const APPLE = () => new OAuthProvider('apple.com')

async function ask(provider: NativeProvider): Promise<{ credential: AuthCredential; name: string; code: string }> {
  if (provider === 'apple') {
    const r = await Native.apple()
    return { credential: APPLE().credential({ idToken: r.idToken, rawNonce: r.nonce }), name: r.name, code: r.code }
  }
  const r = await Native.google()
  return { credential: GoogleAuthProvider.credential(r.idToken, r.accessToken || null), name: '', code: '' }
}

/** Linking doesn't copy the name and picture onto the account, and Apple only tells the name the first time. */
async function fillProfile(user: User, name: string) {
  const from = user.providerData.find(p => p?.displayName || p?.photoURL)
  const displayName = user.displayName || name || from?.displayName || null
  const photoURL = user.photoURL || from?.photoURL || null
  if (displayName !== user.displayName || photoURL !== user.photoURL) {
    await updateProfile(user, { displayName, photoURL }).catch(() => {})
  }
}

/**
 * Signs in. A journal started without an account comes along: its anonymous account becomes the
 * real one, or, when that person already has an account, its dreams move into it.
 */
export async function signInNative(provider: NativeProvider): Promise<User> {
  if (!auth) throw { code: 'not_configured' }
  const { credential, name } = await ask(provider)
  const before = auth.currentUser?.isAnonymous ? auth.currentUser : null

  let user: User
  try {
    user = before ? (await linkWithCredential(before, credential)).user : (await signInWithCredential(auth, credential)).user
  } catch (err: any) {
    if (!before || (err?.code !== 'auth/credential-already-in-use' && err?.code !== 'auth/email-already-in-use')) throw err
    // An Apple token works only once, so Firebase hands back one that can still be used.
    const again = (provider === 'apple' ? OAuthProvider : GoogleAuthProvider).credentialFromError(err) ?? credential
    user = (await signInWithCredential(auth, again)).user
    adoptGuestDreams(user.uid, before.uid)
  }
  adoptGuestDreams(user.uid)
  await fillProfile(user, name)
  return user
}

/**
 * Asks once more who it is, which Firebase wants before it deletes an account.
 * Apple also wants the link with the app cut when the account goes, so that happens here too.
 */
export async function confirmNative(user: User): Promise<void> {
  const provider: NativeProvider = user.providerData.some(p => p?.providerId === 'apple.com') ? 'apple' : 'google'
  const { credential, code } = await ask(provider)
  await reauthenticateWithCredential(user, credential)
  if (provider === 'apple' && code) await revokeApple(user, code)
}

/** Firebase's web SDK can't pass Apple's one-time code, so this calls the same address its iPhone SDK uses. */
async function revokeApple(user: User, code: string) {
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v2/accounts:revokeToken?key=${auth!.config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: 'apple.com', tokenType: 'CODE', token: code, idToken: await user.getIdToken() }),
    })
    if (!res.ok) console.warn('[delete account] Apple link not cut:', res.status)
  } catch (err) {
    console.warn('[delete account] Apple link not cut:', err)
  }
}
