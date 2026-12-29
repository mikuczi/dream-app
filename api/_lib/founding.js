// Counts the 100 founding places from real payments in Stripe. Nothing else can take a place,
// so with no Stripe key there are no payments and all 100 are left.
// A founding payment is a paid Checkout session that came from the founding Payment Link
// (STRIPE_FOUNDING_LINK, plink_…) or carries metadata plan=founding.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const TOTAL = 100

export function isFounding(session, link = process.env.STRIPE_FOUNDING_LINK) {
  if (!session || session.payment_status !== 'paid') return false
  return session.metadata?.plan === 'founding' || (Boolean(link) && session.payment_link === link)
}

export function summary(taken, counting) {
  const t = Math.min(TOTAL, Math.max(0, taken | 0))
  return { total: TOTAL, taken: t, left: TOTAL - t, counting }
}

export async function countFounding(fetchImpl = fetch) {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return summary(0, false)
  const link = process.env.STRIPE_FOUNDING_LINK
  let taken = 0
  let after = ''
  for (let page = 0; page < 20 && taken < TOTAL; page++) {
    const q = new URLSearchParams({ status: 'complete', limit: '100' })
    if (link) q.set('payment_link', link)
    if (after) q.set('starting_after', after)
    const res = await fetchImpl(`https://api.stripe.com/v1/checkout/sessions?${q}`, { headers: { Authorization: `Bearer ${key}` } })
    if (!res.ok) throw new Error(`stripe answered ${res.status}`)
    const { data = [], has_more } = await res.json()
    taken += data.filter(s => isFounding(s, link)).length
    if (!has_more || !data.length) break
    after = data[data.length - 1].id
  }
  return summary(taken, true)
}

/** Checks the Stripe-Signature header (t=…,v1=…) against the raw body. */
export function verifyStripe(raw, header, secret, now = Date.now(), tolerance = 300) {
  if (!header || !secret) return false
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k, v]))
  const sigs = header.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3))
  const t = Number(parts.t)
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > tolerance) return false
  const want = Buffer.from(createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex'))
  return sigs.some(s => s.length === want.length && timingSafeEqual(Buffer.from(s), want))
}
