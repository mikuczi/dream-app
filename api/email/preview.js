// GET /api/email/preview?t=welcome|founding|receipt: shows an email with sample words. Sends nothing.
import { TEMPLATES } from '../_lib/emails.js'

export function GET(request) {
  const t = new URL(request.url).searchParams.get('t') || 'welcome'
  const make = TEMPLATES[t]
  if (!make) return new Response(`Unknown email. Try: ${Object.keys(TEMPLATES).join(', ')}`, { status: 404 })
  const { subject, html } = make()
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Email-Subject': encodeURIComponent(subject), 'Cache-Control': 'no-store' } })
}
