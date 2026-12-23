import { Capacitor } from '@capacitor/core'
import { auth } from './firebase'

/** Google sign-in works on the web. The iPhone app doesn't have it yet, so it must not offer it. */
export const canSignIn = Boolean(auth) && !Capacitor.isNativePlatform()
