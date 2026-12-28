// What is free and what the paid plan costs, in one place. Decided by Miki on 23 December 2026.
import { Capacitor } from '@capacitor/core'
import type { Dream } from '../types/dream'

export const PRICE = { month: '€7.99', year: '€49.99', yearPerMonth: '€4.17', founding: '€29.99' }
export const FOUNDING_PLACES = 100

/** Free: as many dreams as you like, this many AI readings and then one a month (counted in backend/analyzeRoute.js) */
export const FREE_READINGS = 3
/** Free: patterns look back this many days */
export const FREE_PATTERN_DAYS = 30

/**
 * Its own switch, so connecting the server for readings doesn't start selling.
 * Turn it on only once a payment also unlocks the plan (sets `tier` on the account).
 * The iPhone app does that through the App Store (backend/apple.js), and only sells while there is a
 * server, because Premium is mostly readings and those come from it.
 */
export const PAYMENTS_OPEN = import.meta.env.VITE_PAYMENTS_OPEN === 'true'
  && (!Capacitor.isNativePlatform() || Boolean(import.meta.env.VITE_BACKEND_URL))

/** 'ai' was a second paid plan before there was one plan */
export const isPaid = (tier: string | null | undefined) => tier === 'premium' || tier === 'ai' || isTester(tier)

/** Testers have no limits. Set by the server (Admin → People), never by the app. */
export function isTester(tier: string | null | undefined) { return tier === 'tester' }

/** The dreams that patterns are made from: all of them when paid, the last 30 days when free */
export function dreamsForPatterns(dreams: Dream[], paid: boolean, now = Date.now()): Dream[] {
  if (paid) return dreams
  const from = now - FREE_PATTERN_DAYS * 864e5
  return dreams.filter(d => Date.parse(d.createdAt) >= from)
}
