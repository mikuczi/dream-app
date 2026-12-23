import { auth } from './firebase'

/** Google on the web; Apple and Google in the iPhone app. */
export const canSignIn = Boolean(auth)
