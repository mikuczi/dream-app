/**
 * Local check of the Analytics screen with INVENTED visitors: the real report code (analytics.js) over
 * the in-memory Firestore stand-in. No Firebase, no network, never deployed or written to a database.
 *
 *   node scripts/analytics-demo.js          → http://localhost:3987/analytics/report (token: demo-admin)
 *   then in the app folder: npm run dev, and open /?analytics-demo
 */
import express from 'express'
import { createAnalytics } from '../analytics.js'
import { FakeFirestore } from '../admin/fakes.js'

const DAY = 86_400_000
const MIN = 60_000

function random(seed) {
  let a = seed
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** About 1,000 invented visitors over the last 30 days, dropping off the way real apps tend to. */
export function sampleBatches(now = Date.now(), seed = 7) {
  const rnd = random(seed)
  const pick = list => list[Math.floor(rnd() * list.length)]
  const SOURCES = [{ src: 'instagram' }, { src: 'tiktok' }, { ref: 'www.google.com' }, {}, {}, { ref: 'l.facebook.com' }, { src: 'reddit' }]
  const batches = []
  for (let i = 0; i < 1000; i++) {
    const anon = `demo-${i.toString().padStart(5, '0')}`
    const uid = `demo-user-${i}`
    const startAt = now - Math.floor(rnd() * 30 * DAY)
    const origin = pick(SOURCES)
    const sid = `${anon}-s1`
    let t = startAt
    const anonEvents = []
    const userEvents = []
    const screen = (list, s, stay) => { list.push({ t, n: 'screen', s, sid }); t += stay }
    if (rnd() < 0.45) batches.push({ anon: `site-${anon}`, uid: null, staff: false, platform: 'site', at: t, day: new Date(t).toISOString().slice(0, 10), events: [{ t: t - 40_000, n: 'landing', p: origin }] })
    anonEvents.push({ t, n: 'session_start', sid, p: origin }, { t, n: 'open_app', sid })
    if (batches.at(-1)?.anon === `site-${anon}`) anonEvents.push({ t, n: 'alias', sid, p: { aid: `site-${anon}` } })
    screen(anonEvents, 'login', 8_000 + rnd() * 50_000)
    let last = 'login'
    const steps = [
      [0.82, () => { userEvents.push({ t, n: 'sign_in', sid, p: { new: true } }); screen(userEvents, last = 'onboarding', 40_000 + rnd() * 120_000) }],
      [0.6, () => { screen(userEvents, last = 'recording', 30_000 + rnd() * 90_000); userEvents.push({ t, n: 'dream_saved', sid }); screen(userEvents, last = 'dream', 20_000 + rnd() * 60_000) }],
      [0.85, () => { userEvents.push({ t, n: 'picture_made', sid }); screen(userEvents, last = 'me', 15_000 + rnd() * 40_000) }],
      [0.55, () => { userEvents.push({ t, n: 'paywall_view', sid }); screen(userEvents, last = 'paywall', 10_000 + rnd() * 40_000) }],
      [0.3, () => { userEvents.push({ t, n: 'checkout_start', sid }); t += 60_000 + rnd() * 120_000 }],
      [0.7, () => { userEvents.push({ t, n: 'paid', sid }); screen(userEvents, last = 'me', 20_000) }],
    ]
    for (const [chance, act] of steps) { if (rnd() > chance) break; act() }
    const endList = userEvents.length ? userEvents : anonEvents
    endList.push({ t, n: 'session_end', s: last, sid, p: { ms: 5_000 + rnd() * 30_000 } })
    batches.push({ anon, uid: null, staff: false, platform: 'web', at: startAt, day: new Date(startAt).toISOString().slice(0, 10), events: anonEvents })
    if (userEvents.length) {
      // Some come back on later days
      for (const [after, chance] of [[1, 0.42], [3, 0.3], [8, 0.22], [31, 0.12]]) {
        const at = startAt + after * DAY + rnd() * 6 * 3600_000
        if (at < now && rnd() < chance) {
          const s2 = `${anon}-d${after}`
          const back = at + 3 * MIN + rnd() * 5 * MIN
          userEvents.push({ t: at, n: 'session_start', sid: s2, p: {} }, { t: at, n: 'screen', s: 'social', sid: s2 }, { t: back, n: 'screen', s: 'me', sid: s2 }, { t: back + 40_000, n: 'session_end', s: 'me', sid: s2, p: { ms: 20_000 + rnd() * 120_000 } })
        }
      }
      batches.push({ anon, uid, staff: false, platform: 'web', at: startAt, day: new Date(startAt).toISOString().slice(0, 10), events: userEvents })
    }
  }
  // Website visitors who never opened the app
  for (let i = 0; i < 380; i++) {
    const t = now - Math.floor(rnd() * 30 * DAY)
    batches.push({ anon: `site-only-${i}`, uid: null, staff: false, platform: 'site', at: t, day: new Date(t).toISOString().slice(0, 10), events: [{ t, n: 'landing', p: pick(SOURCES) }] })
  }
  return batches
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = new FakeFirestore()
  for (const b of sampleBatches()) await db.collection('analytics_batches').add(b)
  const verifyToken = async t => { if (t !== 'demo-admin') throw new Error('bad token'); return { uid: 'demo-admin', admin: true, role: 'admin' } }
  const analytics = createAnalytics({ db, verifyToken })
  const app = express()
  app.use((req, res, next) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type'); if (req.method === 'OPTIONS') return res.sendStatus(204); next() })
  app.get('/analytics/report', analytics.report)
  app.listen(3987, () => console.log('[analytics-demo] invented data on http://localhost:3987/analytics/report'))
}
