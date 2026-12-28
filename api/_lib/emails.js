// The emails Speak with Dreams sends: welcome, the founding offer and receipts.
// Sending is behind one switch: EMAIL_ENABLED=true plus RESEND_API_KEY and EMAIL_FROM (a verified sender).
// Until then nothing leaves, and every template can still be looked at on /api/email/preview.
// Words and look follow brand/BRAND.md: night background, one lamp-coloured button, sentence case, no emoji.

export const SITE = (process.env.PUBLIC_URL || 'https://speakwithdreams.com').replace(/\/$/, '')
export const APP = `${SITE}/app`
export const FOUNDING_PLACES = 100
export const PRICE = { month: '€7.99', year: '€49.99', founding: '€29.99' }

const C = { bg: '#07090c', card: '#11151b', text: '#f3ece1', soft: 'rgba(243,236,225,0.66)', faint: 'rgba(243,236,225,0.42)', line: 'rgba(255,255,255,0.08)', lamp: '#f1e3cc', onLamp: '#14171c' }
const FONT = "'Albert Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function supportEmail() {
  const s = (process.env.SUPPORT_EMAIL || '').trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : ''
}

/** One email in the house look. body is a list of paragraphs (already escaped HTML allowed via raw). */
function layout({ preheader, title, paras, button, small }) {
  const support = supportEmail()
  const p = t => `<p style="margin:0 0 16px;font:400 17px/1.5 ${FONT};color:${C.soft}">${t}</p>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 4px 28px;font:500 15px/1 ${FONT};color:${C.text};letter-spacing:-0.01em">
<span style="display:inline-block;width:10px;height:16px;border-radius:5px 5px 1px 1px;background:${C.lamp};vertical-align:-2px;margin-right:10px"></span>Speak with Dreams</td></tr>
<tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:20px;padding:32px 28px">
<h1 style="margin:0 0 20px;font:300 34px/1.05 ${FONT};letter-spacing:-0.035em;color:${C.text}">${esc(title)}</h1>
${paras.map(p).join('\n')}
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px"><tr><td style="background:${C.lamp};border-radius:999px"><a href="${esc(button.href)}" style="display:inline-block;padding:14px 26px;font:500 16px/1 ${FONT};color:${C.onLamp};text-decoration:none">${esc(button.label)}</a></td></tr></table>` : ''}
${small ? `<p style="margin:20px 0 0;font:400 14px/1.5 ${FONT};color:${C.faint}">${small}</p>` : ''}
</td></tr>
<tr><td style="padding:24px 4px 0;font:400 13px/1.6 ${FONT};color:${C.faint}">
${support ? `Questions? Just reply, or write to <a href="mailto:${esc(support)}" style="color:${C.soft}">${esc(support)}</a>.<br>` : ''}
<a href="${SITE}/privacy" style="color:${C.faint}">Privacy</a> · <a href="${SITE}/terms" style="color:${C.faint}">Terms</a> · <a href="${SITE}/support" style="color:${C.faint}">Help</a>
</td></tr></table></td></tr></table></body></html>`
}

function plain(title, paras, button) {
  const strip = s => s.replace(/<[^>]+>/g, '')
  return [title, '', ...paras.map(strip).flatMap(x => [x, '']), button ? `${button.label}: ${button.href}` : '', '', `${SITE}`].join('\n')
}

const firstName = name => esc(String(name || '').trim().split(/\s+/)[0] || '')

export function welcomeEmail({ name } = {}) {
  const hi = firstName(name)
  const title = hi ? `Welcome, ${hi}` : 'Welcome'
  const paras = [
    'Your journal is open. Tomorrow morning, before you move or open your eyes properly, press the button and say what you remember. One detail is enough.',
    'It’s written down for you, and stays private until you share a dream yourself.',
    'The first three dreams get an AI reading, then one a month for free.',
  ]
  const button = { label: 'Open my journal', href: APP }
  return { subject: 'Your dream journal is open', html: layout({ preheader: 'Say it before it’s gone.', title, paras, button }), text: plain(title, paras, button) }
}

export function foundingEmail({ name, placesLeft = FOUNDING_PLACES, link } = {}) {
  const hi = firstName(name)
  const title = 'A founding place'
  const paras = [
    `${hi ? `${hi}, the` : 'The'} first ${FOUNDING_PLACES} people who join pay ${PRICE.founding} for their first year, instead of ${PRICE.year}.`,
    'That’s a reading for every dream, and patterns from all of them, not just the last 30 days.',
    `<b style="color:${C.text};font-weight:500">${placesLeft} of ${FOUNDING_PLACES} places left.</b> After that it’s the normal price.`,
  ]
  const button = { label: `Take a place for ${PRICE.founding}`, href: link || `${APP}?plan=founding` }
  return {
    subject: `${placesLeft} founding places left`,
    html: layout({ preheader: `${PRICE.founding} for your first year, for the first ${FOUNDING_PLACES}.`, title, paras, button, small: 'You get this because you have a Speak with Dreams account and said yes to news. Switch it off in Settings any time.' }),
    text: plain(title, paras, button),
  }
}

const money = (cents, currency = 'eur') => new Intl.NumberFormat('en-IE', { style: 'currency', currency: currency.toUpperCase() }).format((cents || 0) / 100)

export function receiptEmail({ name, amount, currency = 'eur', plan = 'year', founding = false, date = new Date(), number } = {}) {
  const hi = firstName(name)
  const title = 'Thank you'
  const what = founding ? 'Founding place, first year' : plan === 'month' ? 'Premium, a month' : 'Premium, a year'
  const when = new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const row = (k, v) => `<tr><td style="padding:10px 0;border-top:1px solid ${C.line};font:400 15px/1.4 ${FONT};color:${C.soft}">${k}</td><td align="right" style="padding:10px 0;border-top:1px solid ${C.line};font:500 15px/1.4 ${FONT};color:${C.text}">${v}</td></tr>`
  const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px">${row('Plan', esc(what))}${row('Paid', esc(money(amount, currency)))}${row('Date', esc(when))}${number ? row('Receipt', esc(number)) : ''}</table>`
  const paras = [
    `${hi ? `${hi}, your` : 'Your'} payment came through. Premium is on: a reading for every dream, and patterns from all of them.`,
    table,
    founding ? 'You hold one of the first 100 places. Thank you for being early.' : `It renews every ${plan === 'month' ? 'month' : 'year'} until you cancel, which you can do any time from your account.`,
  ]
  const button = { label: 'Open my journal', href: APP }
  return {
    subject: `Receipt: ${what}, ${money(amount, currency)}`,
    html: layout({ preheader: `${money(amount, currency)} paid. Premium is on.`, title, paras, button, small: 'Prices include VAT where it applies. Within 14 days you can withdraw and get your money back.' }),
    text: plain(title, paras.filter(x => x !== table).concat(`${what}: ${money(amount, currency)}, ${when}`), button),
  }
}

export const TEMPLATES = {
  welcome: () => welcomeEmail({ name: 'Ola Nowak' }),
  founding: () => foundingEmail({ name: 'Ola Nowak', placesLeft: 100 }),
  receipt: () => receiptEmail({ name: 'Ola Nowak', amount: 2999, founding: true, number: 'SWD-0001' }),
}

export function emailOn() {
  return process.env.EMAIL_ENABLED === 'true' && Boolean(process.env.RESEND_API_KEY) && Boolean(process.env.EMAIL_FROM)
}

/** Sends one email through Resend. With the switch off it sends nothing and says why. */
export async function sendEmail({ to, subject, html, text, key }, fetchImpl = fetch) {
  if (!emailOn()) return { sent: false, reason: 'email is switched off' }
  if (!to) return { sent: false, reason: 'no address' }
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, text, ...(supportEmail() ? { reply_to: supportEmail() } : {}) }),
  })
  if (!res.ok) return { sent: false, reason: `resend answered ${res.status}` }
  const { id } = await res.json().catch(() => ({}))
  return { sent: true, id }
}
