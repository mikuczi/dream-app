# Email and support address

Added 29 Dec 2026. All of it runs on Vercel (`api/`), so it works on the website without the Railway server.

## Emails (`api/_lib/emails.js`)
- **Welcome**: sent once to a new account right after its first sign-in (`api/email/welcome.js`, asked by `src/lib/welcomeEmail.ts`).
- **Receipt**: sent by `api/stripe-webhook.js` when Stripe says a Checkout payment went through.
- Look at them, with sample words: `/api/email/preview?t=welcome`, `?t=receipt`.

Off until these Vercel env vars are set (Production), then redeploy:
| Variable | What |
|---|---|
| `EMAIL_ENABLED` | `true` |
| `RESEND_API_KEY` | from resend.com, after verifying speakwithdreams.com (3 DNS records at GoDaddy) |
| `EMAIL_FROM` | e.g. `Speak with Dreams <hello@speakwithdreams.com>` |
| `SUPPORT_EMAIL` | the support address; also used as reply-to |

## Support address
`SUPPORT_EMAIL` at build time fills /privacy, /terms and /support. Without it the yellow `[contact email]` gap stays,
so the pages never show a mailbox that doesn't exist. speakwithdreams.com has no MX record yet (no mailbox).

## Receipts from Stripe
Point a Stripe webhook (event `checkout.session.completed`) at `/api/stripe-webhook` and set `STRIPE_WEBHOOK_SECRET`.
Setting `tier` after a payment is not here yet: that is in the `stripe-ready` branch (backend).
