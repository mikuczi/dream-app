// Nobody is asked whether an AI may read their dreams: it's part of the terms, on the web and on the iPhone
// (Miki, 31 Dec 2026). The iPhone app used to ask once, because Apple wants a clear yes before personal data goes to
// an AI (App Review Guidelines 5.1.2(i)). If a review comes back with that, `ASKS_ABOUT_AI = ON_IPHONE` brings the
// question back everywhere, and the terms, the privacy policy and the reviewer notes have to say so again.
import { Capacitor } from '@capacitor/core'
import { loadLocalSettings } from './userSettings'

export const ON_IPHONE = Capacitor.isNativePlatform()
export const ASKS_ABOUT_AI: boolean = false

type Answer = (yes: boolean) => void

/** Puts the question on the screen (App does that). Null while there is no app to show it. */
let show: ((answer: Answer) => void) | null = null
let asking: Promise<boolean> | null = null

export function onAskAboutAI(cb: (answer: Answer) => void): () => void {
  show = cb
  return () => { if (show === cb) show = null }
}

/**
 * May this go to an AI? Asks when they haven't answered yet. After a no it only asks again when they
 * tap something that needs it (`theyAskedForIt`). Several at once wait for the same answer.
 */
export function mayUseAI(theyAskedForIt: boolean): Promise<boolean> {
  if (!ASKS_ABOUT_AI) return Promise.resolve(true)
  const said = loadLocalSettings().aiSharing
  if (said === 'yes') return Promise.resolve(true)
  if (asking) return asking
  if (!show || (said === 'no' && !theyAskedForIt)) return Promise.resolve(false)
  asking = new Promise<boolean>(show).finally(() => { asking = null })
  return asking
}
