// Stripe's messages to us are signed; this checks that a message is really from Stripe.
import { createHmac, timingSafeEqual } from 'node:crypto'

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
