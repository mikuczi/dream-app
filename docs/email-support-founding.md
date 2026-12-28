# Email, support address and the founding counter

Added 29 Dec 2026. All of it runs on Vercel (`api/`), so it works on the website without the Railway server.

## Emails (`api/_lib/emails.js`)
- **Welcome**: sent once to a new account right after its first sign-in (`api/email/welcome.js`, asked by `src/lib/welcomeEmail.ts`).
- **Founding offer**: `node scripts/email/send-founding.mjs list.txt` shows who would get it; add `--send` to send.
- **Receipt**: sent by `api/stripe-webhook.js` when Stripe says a Checkout payment went through.
- Look at them, with sample words: `/api/email/preview?t=welcome`, `?t=founding`, `?t=receipt`.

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

## Founding counter (`api/founding.js`)
Counts paid Stripe Checkout sessions from the founding Payment Link. Shown in the paywall and in the site FAQ.
Needs `STRIPE_SECRET_KEY` and `STRIPE_FOUNDING_LINK` (plink_…). Without them nobody can pay, so it shows 100 of 100 left.
Webhook: point a Stripe webhook (event `checkout.session.completed`) at `/api/stripe-webhook` and set `STRIPE_WEBHOOK_SECRET`.
Setting `tier` after a payment is not here yet: that is in the `stripe-ready` branch (backend).
