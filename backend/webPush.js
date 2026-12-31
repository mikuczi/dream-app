// Web push for the web app (desktop, Android, and iPhone once it is on the Home Screen, iOS 16.4+).
// The iPhone app (Capacitor) keeps its own reminders on the phone; this is only for browsers.
//
// One document per browser in web_push/{sha256(endpoint)}:
//   { uid, endpoint, keys, frequency, time, tz, lang, lastLoggedAt, nextAt, createdAt, updatedAt }
// A scheduled run (POST /push/cron, every 15 minutes) sends every reminder that is due and works out the next one,
// with the same rules as the phone: at the chosen local time, daily or every third day, never on a day
// a dream was already recorded.
import crypto from 'crypto'

export const REMINDER_LINES = {
  en: [
    'Did you dream last night? Say it before it fades.',
    'Still half asleep? That is the best moment to tell it.',
    'One sentence is enough. What did you see?',
    'Your dream is still warm. Record it now.',
    'Before the day begins: anything from the night?',
    'Even a fragment counts. A colour, a face, a place.',
    'Speak it out loud. The details come back as you talk.',
  ],
  pl: [
    'Śniło ci się coś tej nocy? Powiedz to, zanim zblednie.',
    'Jeszcze w półśnie? To najlepszy moment, żeby to opowiedzieć.',
    'Wystarczy jedno zdanie. Co widziałeś?',
    'Twój sen jest jeszcze ciepły. Nagraj go teraz.',
    'Zanim zacznie się dzień: coś z nocy?',
    'Liczy się nawet urywek. Kolor, twarz, miejsce.',
    'Powiedz to na głos. Szczegóły wracają, kiedy mówisz.',
  ],
}

const TEST_LINE = {
  en: 'Notifications work. This is how your morning question will arrive.',
  pl: 'Powiadomienia działają. Tak przyjdzie twoje poranne pytanie.',
}

export const FEW_DAYS_GAP = 3
/** A reminder found more than this late (the scheduler was down) is skipped, not sent at noon. */
export const TOO_LATE_MS = 3 * 60 * 60 * 1000
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com|android\.googleapis\.com)$/

// ── Time in the person's own time zone ─────────────────────
export function validZone(tz) {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return 'UTC'
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz } catch { return 'UTC' }
}

function parts(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]))
  return p
}

function offsetMs(tz, ms) {
  const p = parts(ms, tz)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}

/** The moment it is y-m-d h:min on the clock in that zone. */
export function zonedToUtc(y, m, d, h, min, tz) {
  const guess = Date.UTC(y, m - 1, d, h, min)
  const off = offsetMs(tz, guess)
  let at = guess - off
  const off2 = offsetMs(tz, at)
  if (off2 !== off) at = guess - off2
  return at
}

function localDay(ms, tz) {
  const p = parts(ms, tz)
  return { y: p.year, m: p.month, d: p.day }
}

function plusDays({ y, m, d }, n) {
  const x = new Date(Date.UTC(y, m - 1, d + n))
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }
}

export function parseTime(time) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time ?? '')
  if (!m) return [7, 30]
  return [Math.min(23, Number(m[1])), Math.min(59, Number(m[2]))]
}

/**
 * When the next reminder should come, in ms, or null when reminders are off.
 * Same rules as upcomingReminderDates() on the phone: the next chosen time after now, and no earlier than
 * the chosen time on (day of the last recorded dream + gap).
 */
export function nextReminderAt({ frequency, time, tz, lastLoggedAt }, now) {
  if (frequency !== 'daily' && frequency !== 'few-days') return null
  const zone = validZone(tz)
  const [h, min] = parseTime(time)
  const gap = frequency === 'daily' ? 1 : FEW_DAYS_GAP
  let day = localDay(now, zone)
  let at = zonedToUtc(day.y, day.m, day.d, h, min, zone)
  if (at <= now) { day = plusDays(day, 1); at = zonedToUtc(day.y, day.m, day.d, h, min, zone) }
  if (lastLoggedAt) {
    const e = plusDays(localDay(lastLoggedAt, zone), gap)
    const earliest = zonedToUtc(e.y, e.m, e.d, h, min, zone)
    while (at < earliest) { day = plusDays(day, 1); at = zonedToUtc(day.y, day.m, day.d, h, min, zone) }
  }
  return at
}

export function reminderLine(lang, at, tz) {
  const lines = REMINDER_LINES[lang === 'pl' ? 'pl' : 'en']
  return lines[localDay(at, validZone(tz)).d % lines.length]
}

export const subId = endpoint => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40)

/** A real browser subscription, going to a known push service over https. */
export function cleanSubscription(sub) {
  if (!sub || typeof sub !== 'object') return null
  const { endpoint, keys } = sub
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return null
  let url
  try { url = new URL(endpoint) } catch { return null }
  if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname)) return null
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string' || keys.p256dh.length > 200 || keys.auth.length > 100) return null
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}

export function cleanPrefs(body = {}) {
  const frequency = ['daily', 'few-days', 'off'].includes(body.frequency) ? body.frequency : 'off'
  const time = /^\d{1,2}:\d{2}$/.test(body.time ?? '') ? body.time : '07:30'
  const lastLoggedAt = Number.isFinite(Number(body.lastLoggedAt)) && Number(body.lastLoggedAt) > 0 ? Number(body.lastLoggedAt) : null
  return { frequency, time, tz: validZone(body.tz), lang: body.lang === 'pl' ? 'pl' : 'en', lastLoggedAt }
}

/**
 * Routes. deps: { db, verifyToken, isAdmin(decoded), send(subscription, payloadString), publicKey, cronSecret, now }
 */
export function createWebPush({ db, verifyToken, send, publicKey, cronSecret, isAdmin = d => d?.admin === true, now = () => Date.now() }) {
  const col = db.collection('web_push')

  async function who(req) {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '')
    if (!token) return null
    try { return await verifyToken(token) } catch { return null }
  }

  /** Sends one message; a subscription the push service no longer knows is deleted. */
  async function deliver(doc, message) {
    const s = doc.data()
    try {
      await send({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(message))
      return 'sent'
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) { await doc.ref.delete(); return 'gone' }
      console.error('[push] send failed:', err?.statusCode ?? err?.message ?? err)
      return 'failed'
    }
  }

  return {
    key(_req, res) {
      if (!publicKey) return res.status(503).json({ error: 'not_configured' })
      res.json({ key: publicKey })
    },

    /** Saves (or refreshes) this browser's subscription with the person's reminder choice. */
    async subscribe(req, res) {
      const user = await who(req)
      if (!user) return res.status(401).json({ error: 'sign_in' })
      const sub = cleanSubscription(req.body?.subscription)
      if (!sub) return res.status(400).json({ error: 'bad_subscription' })
      const prefs = cleanPrefs(req.body)
      const at = now()
      const ref = col.doc(subId(sub.endpoint))
      const old = await ref.get()
      if (old.exists && old.data().uid !== user.uid) await ref.delete() // the same browser, now someone else's account
      await ref.set({
        uid: user.uid, ...sub, ...prefs,
        nextAt: nextReminderAt(prefs, at),
        ua: String(req.headers['user-agent'] ?? '').slice(0, 200),
        updatedAt: at,
        ...(!old.exists || old.data().uid !== user.uid ? { createdAt: at } : {}),
      }, { merge: true })
      // The same choice on this person's other browsers
      const others = await col.where('uid', '==', user.uid).get()
      await Promise.all(others.docs.filter(d => d.id !== ref.id).map(d => {
        const p = { ...prefs, tz: d.data().tz ?? prefs.tz }
        return d.ref.update({ frequency: p.frequency, time: p.time, lastLoggedAt: p.lastLoggedAt, nextAt: nextReminderAt(p, at), updatedAt: at })
      }))
      res.json({ ok: true, nextAt: nextReminderAt(prefs, at) })
    },

    /** Turned off on this browser: forget its subscription. */
    async unsubscribe(req, res) {
      const user = await who(req)
      if (!user) return res.status(401).json({ error: 'sign_in' })
      const endpoint = req.body?.endpoint
      if (typeof endpoint !== 'string') return res.status(400).json({ error: 'bad_request' })
      const ref = col.doc(subId(endpoint))
      const doc = await ref.get()
      if (doc.exists && doc.data().uid === user.uid) await ref.delete()
      res.json({ ok: true })
    },

    /** A test notification to your own browsers; an admin may name someone else's uid. */
    async test(req, res) {
      const user = await who(req)
      if (!user) return res.status(401).json({ error: 'sign_in' })
      const uid = req.body?.uid && isAdmin(user) ? String(req.body.uid) : user.uid
      const subs = await col.where('uid', '==', uid).get()
      if (subs.empty) return res.status(404).json({ error: 'no_subscription' })
      const results = await Promise.all(subs.docs.map(d => deliver(d, {
        title: 'Speak with Dreams', body: TEST_LINE[d.data().lang === 'pl' ? 'pl' : 'en'],
        url: '/?reminder=1', tag: 'dream-test',
      })))
      res.json({ ok: true, sent: results.filter(r => r === 'sent').length, gone: results.filter(r => r === 'gone').length, failed: results.filter(r => r === 'failed').length })
    },

    /** Every 15 minutes: send what is due, then plan the next one. */
    async cron(req, res) {
      if (!cronSecret || req.headers.authorization !== `Bearer ${cronSecret}`) return res.status(401).json({ error: 'unauthorized' })
      const result = await this.sendDue()
      res.json({ ok: true, ...result })
    },

    async sendDue() {
      const at = now()
      const due = await col.where('nextAt', '<=', at + 60_000).limit(500).get()
      let sent = 0, skipped = 0, gone = 0, failed = 0
      for (const doc of due.docs) {
        // Claim it first, so two overlapping runs never send the same reminder twice
        const claimed = await db.runTransaction(async tx => {
          const fresh = await tx.get(doc.ref)
          if (!fresh.exists || fresh.data().nextAt !== doc.data().nextAt) return null
          const s = fresh.data()
          const next = nextReminderAt({ ...s, lastLoggedAt: Math.max(s.lastLoggedAt ?? 0, at) }, at)
          tx.update(doc.ref, { nextAt: next, lastSentAt: at })
          return s
        })
        if (!claimed) continue
        if (at - claimed.nextAt > TOO_LATE_MS) { skipped++; continue }
        const r = await deliver(doc, {
          title: 'Speak with Dreams', body: reminderLine(claimed.lang, claimed.nextAt, claimed.tz),
          url: '/?reminder=1', tag: 'dream-reminder',
        })
        if (r === 'sent') sent++; else if (r === 'gone') gone++; else failed++
      }
      return { due: due.size, sent, skipped, gone, failed }
    },
  }
}
