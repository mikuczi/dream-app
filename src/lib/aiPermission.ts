// The iPhone app asks once before anything goes to an AI service, because Apple wants a clear yes first
// (App Review Guidelines 5.1.2). On the web it's part of the terms and nobody is asked (Miki, 29 Dec 2026).
import { Capacitor } from '@capacitor/core'
import { loadLocalSettings } from './userSettings'

export const ASKS_ABOUT_AI = Capacitor.isNativePlatform()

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
