// New versions of the iPhone app without TestFlight or the App Store. Only screens, words and fixes: everything the
// phone itself has to know (plugins, permissions, the icon) still needs a new build. How it works: docs/iphone-updates.md.
//
// The app asks our own update server when it opens and when somebody comes back to it. A new version is loaded in the
// background, its signature is checked by the phone, and it starts the next time the app opens. If it doesn't start, the
// phone goes back by itself to the version inside the app. Nothing about the person or the phone is sent.
import { Capacitor } from '@capacitor/core'
import { reportError } from './errorReport'
import { choose, readLatest } from './liveUpdateChoice'

const FROM = ((import.meta.env.VITE_UPDATES_URL as string | undefined) ?? '').trim().replace(/\/+$/, '')
const BUILT = Number(import.meta.env.VITE_BUILT_AT) || 0 // set in vite.config.ts
const ON = Capacitor.isNativePlatform() && Boolean(FROM)
/** Asking again sooner would only cost battery */
const EVERY_MS = 15 * 60_000
/** After this long away nobody is in the middle of something, so a waiting version may start right away */
const AWAY_MS = Number(import.meta.env.VITE_UPDATE_AWAY_MS) || 10 * 60_000

let broke = false, waiting = false, looking = false, lookedAt = 0, awayAt = 0
/** Nothing is open on top of the main screens. App.tsx keeps this up to date. */
let calm = false
export const setCalm = (yes: boolean): void => { calm = yes }

/** In a box: a Capacitor plugin answers to every name, `then` too, so on its own a promise would wait for it forever */
const plugin = async () => ({ phone: (await import('@capawesome/capacitor-live-update')).LiveUpdate })
const writing = () => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])')]
  .some(field => field === document.activeElement || field.value.trim() !== '')

/** The app is on the screen: this version works, so the phone keeps it. */
export function appStarted(): void {
  if (!ON) return
  // A screen can still break in the first moments; then appBroke() comes first and the phone goes back
  setTimeout(() => {
    if (broke) return
    void plugin().then(({ phone }) => phone.ready()).then(({ rollback, previousBundleId }) => {
      if (rollback) reportError(new Error(`Update ${previousBundleId} did not start, the phone went back`))
      return look()
    }).catch(err => reportError(err, 'promise'))
  }, 1500)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { awayAt = Date.now(); return }
    if (waiting && awayAt && Date.now() - awayAt >= AWAY_MS && calm && !writing()) void plugin().then(({ phone }) => phone.reload())
    else void look()
  })
}

/** A screen broke. A newer version may already have the fix, so look for it at once. */
export function appBroke(): void {
  broke = true
  if (ON) void look(true)
}

/** "Start again" after something broke: with the newer version if one is waiting */
export function startAgain(): void {
  if (ON && waiting) void plugin().then(({ phone }) => phone.reload()).catch(() => location.reload())
  else location.reload()
}

async function look(now = false): Promise<void> {
  if (looking || (!now && Date.now() - lookedAt < EVERY_MS)) return
  looking = true
  try {
    const answer = await fetch(`${FROM}/latest.json?${Date.now()}`, { cache: 'no-store' }).catch(() => null) // offline is fine
    const latest = answer?.ok ? readLatest(await answer.json().catch(() => null)) : null
    if (!latest) return
    lookedAt = Date.now()
    const { phone: p } = await plugin()
    const [{ versionCode }, { bundleId: current }, { bundleId: next }, { bundleIds: blocked }, { bundleIds: here }] = await Promise.all([
      p.getVersionCode(), p.getCurrentBundle(), p.getNextBundle(), p.getBlockedBundles(), p.getDownloadedBundles(),
    ])
    waiting = next !== current
    const step = choose(latest, { app: versionCode, running: BUILT, current, next, blocked })
    if (step === 'nothing') return
    if (step === 'go-back') await p.setNextBundle({ bundleId: null })
    else {
      const id = latest.id as string
      if (!here.includes(id)) await p.downloadBundle({ bundleId: id, url: `${FROM}/bundles/${id}.zip`, signature: latest.signature })
      await p.setNextBundle({ bundleId: id })
    }
    waiting = true
  } catch (err) {
    reportError(err instanceof Error ? new Error(`Update: ${err.message}`) : err, 'promise')
  } finally {
    looking = false
  }
}
