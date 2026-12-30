// Premium through the App Store, in the iPhone app (ios/App/App/DreamStorePlugin.swift).
// Apple takes the payment. The purchase, signed by Apple, goes to our server, which checks it and
// sets the plan on the account (backend/apple.js); that is what unlocks readings.
import { t } from './i18n'
import { useEffect, useState } from 'react'
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { idToken } from './analyze'

export interface StorePlan { id: string; period: 'year' | 'month'; price: string; perMonth?: string }
export interface StoreState { active: boolean; id?: string; until?: string; renews?: boolean; proof?: string }

interface DreamStorePlugin {
  plans(): Promise<{ plans: StorePlan[] }>
  current(): Promise<StoreState>
  buy(o: { id: string }): Promise<StoreState>
  restore(): Promise<StoreState>
  manage(): Promise<void>
  addListener(event: 'change', fn: (s: StoreState) => void): Promise<PluginListenerHandle>
}
const Native = registerPlugin<DreamStorePlugin>('DreamStore')
export const HAS_STORE = Capacitor.isNativePlatform()
const BACKEND = import.meta.env.VITE_BACKEND_URL as string | undefined

export const storePlans = () => Native.plans().then(r => r.plans).catch(() => [] as StorePlan[])
export const managePlan = () => Native.manage().catch(err => console.warn('[store] manage:', err))

/** What to tell somebody when buying or restoring didn't end in a plan. Null: they changed their mind. */
function problem(code: string | undefined): string | null {
  if (code === 'cancelled') return null
  if (code === 'pending') return t('Waiting for approval. Premium opens by itself once it’s approved.')
  if (code === 'unavailable') return t('The App Store isn’t answering. Nothing was charged. Try again in a moment.')
  return t('That didn’t go through. Nothing was charged. Try again in a moment.')
}

export type StoreAnswer = { state: StoreState } | { message: string | null }

export async function buyPlan(id: string): Promise<StoreAnswer> {
  try {
    const state = await Native.buy({ id })
    announce(state)
    return { state }
  } catch (err: any) { return { message: problem(err?.code) } }
}

export async function restorePlan(): Promise<StoreAnswer> {
  try {
    const state = await Native.restore()
    announce(state)
    return state.active ? { state } : { message: t('No Premium found for this Apple account.') }
  } catch (err: any) { return { message: err?.code === 'cancelled' ? null : t('The App Store isn’t answering. Try again in a moment.') } }
}

// Buying happens on the paywall, but the whole app has to know at once
const listeners = new Set<(s: StoreState) => void>()
const announce = (s: StoreState) => listeners.forEach(fn => fn(s))

/** Tells our server about the purchase, so readings open too. Safe to repeat. */
async function tellServer(proof: string): Promise<void> {
  if (!BACKEND) return
  try {
    const res = await fetch(`${BACKEND}/apple/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await idToken()}` },
      body: JSON.stringify({ proof }),
    })
    if (!res.ok) console.warn('[store] server did not accept the purchase:', res.status)
  } catch (err) { console.warn('[store] server not reached, trying again next time the app opens:', err) }
}

/** The App Store plan on this phone, kept up to date. `uid` is whose account it should count for. */
export function useStorePlan(uid: string | null): StoreState {
  const [state, setState] = useState<StoreState>({ active: false })

  useEffect(() => {
    if (!HAS_STORE) return
    let handle: PluginListenerHandle | undefined
    let live = true
    listeners.add(setState)
    Native.current().then(s => { if (live) setState(s) }).catch(() => {})
    void Native.addListener('change', setState).then(h => { if (live) handle = h; else void h.remove() })
    return () => { live = false; listeners.delete(setState); void handle?.remove() }
  }, [])

  useEffect(() => {
    if (uid && state.proof) void tellServer(state.proof)
  }, [uid, state.proof])

  return state
}
