// Sends the founding offer to a list of people who said yes to news.
//   node scripts/email/send-founding.mjs list.txt            (looks only: prints who would get it)
//   node scripts/email/send-founding.mjs list.txt --send     (sends, needs EMAIL_ENABLED, RESEND_API_KEY, EMAIL_FROM)
// list.txt: one person per line, "email" or "email,First name". FOUNDING_URL: the Stripe Payment Link, if there is one.
import { readFileSync } from 'node:fs'
import { foundingEmail, sendEmail, emailOn } from '../../api/_lib/emails.js'
import { countFounding } from '../../api/_lib/founding.js'

const [file, flag] = process.argv.slice(2)
if (!file) { console.log('Give a file with one email per line.'); process.exit(1) }
const people = readFileSync(file, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  .map(l => { const [email, name] = l.split(',').map(s => s.trim()); return { email, name } })
const { left } = await countFounding()
if (left === 0) { console.log('All founding places are taken. Nothing sent.'); process.exit(0) }
const send = flag === '--send'
if (send && !emailOn()) { console.log('Email is switched off: set EMAIL_ENABLED=true, RESEND_API_KEY and EMAIL_FROM.'); process.exit(1) }
for (const p of people) {
  const mail = foundingEmail({ name: p.name, placesLeft: left, link: process.env.FOUNDING_URL })
  if (!send) { console.log(`would send "${mail.subject}" to ${p.email}`); continue }
  const r = await sendEmail({ to: p.email, ...mail, key: `founding-${p.email}` })
  console.log(r.sent ? `sent to ${p.email}` : `NOT sent to ${p.email}: ${r.reason}`)
}
