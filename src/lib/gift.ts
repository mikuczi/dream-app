// Something we gave them: more readings, patterns from every dream, for a while or for good (backend/planRoute.js).
// The words of the welcome (screens/GiftScreen.tsx) are made here. They never name the plan: the iPhone app
// says nothing about plans, and what they can do matters more than what it's called.
import type { Dream } from '../types/dream'

export interface Gift { id: string; tier: string; until: string | null; readingsADay: number }

const DAY = 864e5

/** What the server said, or null when there is nothing to tell */
export function giftFrom(answer: unknown, now = Date.now()): Gift | null {
  const { gift, readingsADay } = (answer ?? {}) as { gift?: Partial<Gift> | null; readingsADay?: unknown }
  if (!gift || typeof gift.id !== 'string' || typeof gift.tier !== 'string') return null
  if (gift.tier !== 'tester' && !(typeof readingsADay === 'number' && readingsADay > 0)) return null
  const until = typeof gift.until === 'string' ? gift.until : null
  if (until !== null && !(Date.parse(until) > now)) return null
  return { id: gift.id, tier: gift.tier, until, readingsADay: Number(readingsADay) || 0 }
}

/** "29 January", with the year when that is a long way off */
export function lastDay(until: string, now = Date.now()): string {
  const far = Date.parse(until) - now > 300 * DAY
  return new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(far ? { year: 'numeric' } : {}) })
}

export const nightsLeft = (until: string, now = Date.now()) => Math.max(1, Math.round((Date.parse(until) - now) / DAY))

export interface GiftWords {
  /** Only when it ends */
  time: { headline: string; nights: number; until: string } | null
  things: { what: string; more: string }[]
  after: string
}

/** `freeDays`: how far back patterns look without it (FREE_PATTERN_DAYS) */
export function giftWords(gift: Gift, dreams: Pick<Dream, 'createdAt'>[], freeDays: number, now = Date.now()): GiftWords {
  const older = dreams.some(d => now - Date.parse(d.createdAt) > freeDays * DAY)
  const patterns = {
    what: 'Patterns from every dream',
    more: older ? `All ${dreams.length} of them, not only the last ${freeDays} days.` : `However far back they go, not only the last ${freeDays} days.`,
  }
  const more = 'Tell a dream, or open an old one, and read what it might mean.'
  const things = gift.tier === 'tester'
    ? [{ what: 'As many readings as you like', more }, { what: 'As many pictures as you like', more: 'There’s no daily limit any more.' }, patterns]
    : [{ what: gift.readingsADay === 1 ? 'A reading every day' : `${gift.readingsADay} readings a day`, more }, patterns]
  if (!gift.until) return { time: null, things, after: 'There’s no end date.' }
  const nights = nightsLeft(gift.until, now), until = lastDay(gift.until, now)
  return {
    time: { headline: nights === 1 ? 'Open for one night.' : nights <= 62 ? `Open for ${nights} nights.` : `Open until ${until}.`, nights, until: `Until ${until}.` },
    things,
    after: `Until ${until}. Then it goes back by itself. There’s nothing to pay, and your dreams stay.`,
  }
}
