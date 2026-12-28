// POST /api/stripe-webhook: Stripe tells us a payment went through. We send the receipt.
// The founding count needs nothing here: /api/founding reads the paid sessions from Stripe.
// Needs STRIPE_WEBHOOK_SECRET (whsec_…) from the webhook set up in the Stripe dashboard.
import { isFounding, verifyStripe } from './_lib/founding.js'
import { receiptEmail, sendEmail } from './_lib/emails.js'

export async function POST(request) {
  const raw = await request.text()
  if (!verifyStripe(raw, request.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET)) {
    return new Response('bad signature', { status: 400 })
  }
  const event = JSON.parse(raw)
  if (event.type !== 'checkout.session.completed') return Response.json({ received: true })
  const s = event.data.object
  if (s.payment_status !== 'paid') return Response.json({ received: true })
  const founding = isFounding(s)
  const r = await sendEmail({
    to: s.customer_details?.email,
    ...receiptEmail({
      name: s.customer_details?.name,
      amount: s.amount_total,
      currency: s.currency,
      plan: s.metadata?.period === 'month' ? 'month' : 'year',
      founding,
      date: s.created * 1000,
      number: s.id.slice(-10).toUpperCase(),
    }),
    key: `receipt-${s.id}`,
  })
  if (!r.sent) console.warn('[stripe] receipt not sent:', r.reason)
  return Response.json({ received: true, receipt: r.sent })
}
