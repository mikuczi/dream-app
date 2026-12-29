/**
 * Keeps what the AI costs, one record per day: ai_costs/{YYYY-MM-DD}. Days are in UTC, like the usage counts.
 *
 *   readings, readingUsd    readings that worked, and what they cost
 *   failed, failedUsd       paid for, but nothing usable came back
 *   tries, tryUsd           tried out in the admin dashboard
 *   talks, talkUsd          the onboarding oracle and "Talk to your dream" (talk.js)
 *   notes                   WhatsApp voice notes written down (the app's own recordings are in transcribe_usage)
 *   tokensIn, tokensOut
 *   versions.v3 = { n, usd } the same readings, by version of the instructions (readingGuide.js)
 *
 * There is no person and nothing from a dream in here. Keeping count must never break a reading, so
 * a problem here is only written to the server's log.
 */
import { costOf } from './aiPrices.js'

export function createCosts({ db, FieldValue, now = Date.now }) {
  const add = async fields => {
    const day = new Date(now()).toISOString().slice(0, 10)
    const more = v => typeof v === 'number' ? FieldValue.increment(v) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, more(x)]))
    try {
      await db.collection('ai_costs').doc(day).set({ day, ...more(fields) }, { merge: true })
    } catch (err) {
      console.error('[costs] could not count:', err?.message)
    }
  }
  return {
    /** @param {{model: string, usage?: object, ok: boolean, version: number}} spent from interpret.js */
    reading: ({ model, usage, ok, version }) => {
      const { usd, tokensIn, tokensOut } = costOf(model, usage)
      return add(ok
        ? { readings: 1, readingUsd: usd, tokensIn, tokensOut, versions: { [`v${version}`]: { n: 1, usd } } }
        : { failed: 1, failedUsd: usd, tokensIn, tokensOut })
    },
    trying: ({ model, usage }) => {
      const { usd, tokensIn, tokensOut } = costOf(model, usage)
      return add({ tries: 1, tryUsd: usd, tokensIn, tokensOut })
    },
    talk: ({ model, usage }) => {
      const { usd, tokensIn, tokensOut } = costOf(model, usage)
      return add({ talks: 1, talkUsd: usd, tokensIn, tokensOut })
    },
    voiceNote: () => add({ notes: 1 }),
  }
}
