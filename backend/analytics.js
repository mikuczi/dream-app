/**
 * Product analytics of our own: no outside service, everything stays in our Firestore.
 *
 *   POST /events            a batch of events from the app or the website (src/lib/analytics.ts, site/track.js)
 *   GET  /analytics/report  the numbers for the Analytics screen, admins only (?from=YYYY-MM-DD&to=YYYY-MM-DD)
 *
 * What a batch holds, and nothing more: a random id for the browser or phone (anon), the account id once
 * signed in (uid, checked from the sign-in token, never taken from the body), the platform, and events:
 *   { t: time in ms, n: name, sid: session id, s: screen, p: a few small fields }
 * No names, no email, no dream text, no full addresses: a referrer is kept as its host only.
 * Browsers that ask not to be tracked (Do Not Track, Global Privacy Control) send nothing, and the
 * server drops a batch that still comes with DNT: 1.
 *
 *   analytics_batches/{auto}   { at, day, anon, uid, staff, platform, events[] }
 *
 * They go with the account (deleteAccount in adminRoutes.js). Staff accounts (admin, moderator) are
 * marked, and the report leaves those people out, so our own testing doesn't count.
 */
import { roleFromClaims } from './adminRoutes.js'

export const EVENT_NAMES = [
  'landing',        // the website was opened (site/track.js)
  'session_start',  // a visit begins: where it came from
  'open_app',       // the app was opened, once a session
  'screen',         // a screen was shown
  'session_end',    // the page was hidden or closed: the screen it was on and how long
  'alias',          // the website's id for this person, carried into the app by its links
  'sign_in',        // signed in now (new: a new account)
  'dream_saved',
  'picture_made',
  'paywall_view',
  'checkout_start',
  'paid',
]
const NAMES = new Set(EVENT_NAMES)
const PLATFORMS = new Set(['web', 'ios', 'site'])
const ID = /^[A-Za-z0-9_-]{8,64}$/
const SCREEN = /^[a-z0-9_-]{1,40}$/i
const MAX_EVENTS = 60
const DAY = 86_400_000
const SESSION_GAP = 30 * 60_000

const short = (v, n = 60) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined)

/** Only the small fields we know, cut to size. Anything else is dropped. */
function cleanProps(p) {
  if (!p || typeof p !== 'object') return undefined
  const out = {}
  for (const k of ['src', 'medium', 'campaign', 'ref', 'from', 'plan', 'path']) {
    const v = short(p[k], k === 'path' ? 80 : 60)
    if (v) out[k] = v
  }
  if (typeof p.ms === 'number' && Number.isFinite(p.ms) && p.ms >= 0) out.ms = Math.min(Math.round(p.ms), 6 * 3600_000)
  if (typeof p.new === 'boolean') out.new = p.new
  if (typeof p.aid === 'string' && ID.test(p.aid)) out.aid = p.aid
  return Object.keys(out).length ? out : undefined
}

/** One event as the app sent it, or null when it isn't one of ours. Times far from now are pulled in. */
export function cleanEvent(e, now) {
  if (!e || typeof e !== 'object' || !NAMES.has(e.n)) return null
  const t = Number(e.t)
  const at = Number.isFinite(t) && Math.abs(now - t) < 2 * DAY ? Math.round(t) : now
  const ev = { t: at, n: e.n }
  if (typeof e.sid === 'string' && ID.test(e.sid)) ev.sid = e.sid
  if (typeof e.s === 'string' && SCREEN.test(e.s)) ev.s = e.s
  const p = cleanProps(e.p)
  if (p) ev.p = p
  return ev
}

/** The body arrives as text/plain (so a closing page can send it with sendBeacon) or as JSON. */
function readBody(req) {
  if (typeof req.body === 'string') { try { return JSON.parse(req.body) } catch { return null } }
  return req.body && typeof req.body === 'object' ? req.body : null
}

/**
 * @param {object} deps
 * @param {(token: string) => Promise<object>} deps.verifyToken  decoded ID token (claims included)
 * @param {object} [deps.adminAuth] to check the account's role as it is now, for the report
 */
export function createAnalytics({ db, verifyToken, adminAuth, now = Date.now, maxBatches = 20_000 }) {
  async function collect(req, res) {
    if (req.headers?.dnt === '1' || req.headers?.['sec-gpc'] === '1') return res.status(204).end()
    const body = readBody(req)
    if (!body || !ID.test(body.anon ?? '') || !Array.isArray(body.events)) return res.status(400).json({ error: 'bad_batch' })
    const at = now()
    const events = body.events.slice(0, MAX_EVENTS).map(e => cleanEvent(e, at)).filter(Boolean)
    if (!events.length) return res.status(204).end()

    let uid = null
    let staff = false
    if (typeof body.token === 'string' && body.token.length > 20) {
      const who = await Promise.resolve().then(() => verifyToken(body.token)).catch(() => null)
      if (who && who.firebase?.sign_in_provider !== 'anonymous') {
        uid = who.uid ?? who.sub ?? null
        staff = roleFromClaims(who) !== 'user'
      }
    }
    try {
      await db.collection('analytics_batches').add({
        at,
        day: new Date(at).toISOString().slice(0, 10),
        anon: body.anon,
        uid,
        staff,
        platform: PLATFORMS.has(body.platform) ? body.platform : 'web',
        events,
      })
    } catch (err) {
      console.error('[events]', err?.message)
      return res.status(500).json({ error: 'server_error' })
    }
    res.status(204).end()
  }

  async function report(req, res) {
    const header = req.headers?.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    const who = token && await Promise.resolve().then(() => verifyToken(token, true)).catch(() => null)
    if (!who) return res.status(401).json({ error: 'sign_in_required' })
    let role = roleFromClaims(who)
    if (role === 'admin' && adminAuth) role = roleFromClaims((await adminAuth.getUser(who.uid)).customClaims)
    if (role !== 'admin') return res.status(403).json({ error: 'admins_only' })

    const today = new Date(now()).toISOString().slice(0, 10)
    const day = v => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v : null)
    const to = day(req.query?.to) ?? today
    const from = day(req.query?.from) ?? new Date(Date.parse(to) - 29 * DAY).toISOString().slice(0, 10)
    if (from > to) return res.status(400).json({ error: 'bad_range' })

    // Up to today, not only to `to`: retention needs to see who came back afterwards.
    const snap = await db.collection('analytics_batches').where('day', '>=', from).where('day', '<=', today).limit(maxBatches).get()
    const batches = snap.docs.map(d => d.data())
    res.json({ ...buildReport(batches, { from, to, now: now() }), truncated: batches.length >= maxBatches })
  }

  return { collect, report }
}

// ── The report ──────────────────────────────────────────────

export const FUNNEL = [
  { key: 'open_app', label: 'Opened the app' },
  { key: 'sign_in', label: 'Signed in' },
  { key: 'dream_saved', label: 'Recorded a dream' },
  { key: 'picture_made', label: 'Got a picture' },
  { key: 'paywall_view', label: 'Saw the plans' },
  { key: 'checkout_start', label: 'Started checkout' },
  { key: 'paid', label: 'Paid' },
]

const median = list => {
  if (!list.length) return null
  const s = [...list].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2)
}
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0)
const dayOf = t => new Date(t).toISOString().slice(0, 10)

/** Sources look the same however they are written: "Instagram", "l.instagram.com", "ig" → "instagram". */
export function sourceName(p) {
  const raw = (p?.src || p?.ref || '').toLowerCase().replace(/^www\.|^m\.|^l\.|^lm\./, '')
  if (!raw) return 'direct'
  const known = [
    ['instagram', /^(ig|instagram)/], ['tiktok', /tiktok/], ['facebook', /^(fb|facebook)/], ['google', /^google/],
    ['youtube', /youtube|youtu\.be/], ['x', /^(x\.com|t\.co|twitter)/], ['reddit', /reddit/], ['whatsapp', /whatsapp|wa\.me/],
    ['bing', /bing/], ['duckduckgo', /duckduckgo/], ['chatgpt', /chatgpt|openai/], ['speakwithdreams', /speakwithdreams/],
  ]
  for (const [name, re] of known) if (re.test(raw)) return name
  return raw.slice(0, 40)
}

/**
 * Pure: batches in, numbers out. `from`/`to` are UTC days; events after `to` only count for retention.
 */
export function buildReport(batches, { from, to, now = Date.now() }) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`) + DAY

  // Who is who: browser ids joined to accounts, and the website's id joined to the app's.
  const parent = new Map()
  const find = x => { while (parent.has(x) && parent.get(x) !== x) x = parent.get(x); return x }
  const join = (a, b) => { // the account id stays the name of the person
    const ra = find(a), rb = find(b)
    if (ra === rb) return
    if (rb.startsWith('u:') && !ra.startsWith('u:')) parent.set(ra, rb)
    else parent.set(rb, ra)
  }
  for (const b of batches) {
    const a = `a:${b.anon}`
    if (!parent.has(a)) parent.set(a, a)
    if (b.uid) { const u = `u:${b.uid}`; if (!parent.has(u)) parent.set(u, u); join(u, a) }
    for (const e of b.events ?? []) if (e.n === 'alias' && e.p?.aid) { const s = `a:${e.p.aid}`; if (!parent.has(s)) parent.set(s, s); join(a, s) }
  }
  const staff = new Set(batches.filter(b => b.staff).map(b => find(`a:${b.anon}`)))

  // Every event once, with its person, sorted by time.
  const all = []
  for (const b of batches) {
    const person = find(`a:${b.anon}`)
    if (staff.has(person)) continue
    for (const e of b.events ?? []) all.push({ ...e, person, signedIn: Boolean(b.uid), platform: b.platform })
  }
  all.sort((x, y) => x.t - y.t)
  const inRange = all.filter(e => e.t >= start && e.t < end)

  const people = new Map() // person → { steps: {name: [t]}, first, days:Set, source }
  const personOf = id => {
    if (!people.has(id)) people.set(id, { steps: {}, first: Infinity, days: new Set(), source: null, newAccount: false, platforms: new Set() })
    return people.get(id)
  }
  for (const e of all) {
    const p = personOf(e.person)
    p.days.add(dayOf(e.t))
    if (e.t < p.first) p.first = e.t
  }
  for (const e of inRange) {
    const p = personOf(e.person)
    p.platforms.add(e.platform)
    const mark = n => { (p.steps[n] ??= []).push(e.t) }
    if (e.n === 'screen' && e.platform !== 'site') mark('open_app')
    if (e.signedIn && e.platform !== 'site') mark('sign_in') // already signed in counts as signed in
    if (NAMES.has(e.n) && !['screen', 'session_end', 'alias'].includes(e.n)) mark(e.n)
    if (e.n === 'sign_in' && e.p?.new) p.newAccount = true
    if ((e.n === 'session_start' || e.n === 'landing') && !p.source) p.source = sourceName(e.p)
  }
  const inPeople = [...people.entries()].filter(([, p]) => Object.keys(p.steps).length)

  // ── Funnel: in order, each step at or after the one before ──
  const reached = FUNNEL.map(() => 0)
  const waits = FUNNEL.map(() => [])
  for (const [, p] of inPeople) {
    let at = -Infinity
    for (let i = 0; i < FUNNEL.length; i++) {
      const t = (p.steps[FUNNEL[i].key] ?? []).find(x => x >= at)
      if (t === undefined) break
      if (i > 0) waits[i].push(t - at)
      at = t
      reached[i]++
    }
  }
  const funnel = FUNNEL.map((s, i) => ({
    ...s,
    persons: reached[i],
    pctOfFirst: pct(reached[i], reached[0]),
    pctOfPrevious: i ? pct(reached[i], reached[i - 1]) : 100,
    dropped: i ? reached[i - 1] - reached[i] : 0,
    medianWaitMs: i ? median(waits[i]) : null,
  }))
  const landed = inPeople.filter(([, p]) => p.steps.landing).length
  const landedThenApp = inPeople.filter(([, p]) => p.steps.landing && p.steps.open_app).length

  // ── Sessions: length, screens, where they leave ──
  const sessions = new Map()
  for (const e of inRange) {
    if (!e.sid || e.platform === 'site') continue
    const key = `${e.person}|${e.sid}`
    if (!sessions.has(key)) sessions.set(key, { first: e.t, last: e.t, screens: [], end: null })
    const s = sessions.get(key)
    s.last = Math.max(s.last, e.t)
    if (e.n === 'screen' && e.s) s.screens.push({ s: e.s, t: e.t })
    if (e.n === 'session_end') s.end = e
  }
  const lengths = []
  const screenStats = new Map()
  const stat = name => { if (!screenStats.has(name)) screenStats.set(name, { screen: name, views: 0, times: [], exits: 0, exitTimes: [] }); return screenStats.get(name) }
  let bounces = 0
  let finished = 0
  for (const s of sessions.values()) {
    const over = now - s.last > SESSION_GAP
    const endAt = s.end ? Math.max(s.end.t, s.last) : s.last
    if (over || s.end) lengths.push(endAt - s.first)
    if (s.screens.length === 1) bounces++
    s.screens.forEach((v, i) => {
      const st = stat(v.s)
      st.views++
      const next = s.screens[i + 1]
      if (next) st.times.push(next.t - v.t)
    })
    const last = s.screens.at(-1)
    if (last && over) {
      finished++
      const st = stat(last.s)
      // How long on it: from the app's own goodbye, else the last thing that happened there. Unknown stays out.
      const spent = s.end?.s === last.s && typeof s.end.p?.ms === 'number' ? s.end.p.ms : endAt > last.t ? endAt - last.t : null
      st.exits++
      if (spent != null) { st.times.push(spent); st.exitTimes.push(spent) }
    }
  }
  const screens = [...screenStats.values()]
    .map(st => ({ screen: st.screen, views: st.views, medianTimeMs: median(st.times), exits: st.exits, exitShare: pct(st.exits, finished), medianTimeBeforeLeavingMs: median(st.exitTimes) }))
    .sort((a, b) => b.exits - a.exits || b.views - a.views)

  // ── Sources: where people first came from ──
  const bySource = new Map()
  for (const [, p] of inPeople) {
    const k = p.source ?? 'direct'
    if (!bySource.has(k)) bySource.set(k, { source: k, persons: 0, openedApp: 0, signedIn: 0, paid: 0 })
    const row = bySource.get(k)
    row.persons++
    if (p.steps.open_app) row.openedApp++
    if (p.steps.sign_in) row.signedIn++
    if (p.steps.paid) row.paid++
  }
  const sources = [...bySource.values()].sort((a, b) => b.persons - a.persons)

  // ── New accounts → paid ──
  const newAccounts = inPeople.filter(([, p]) => p.newAccount)
  const newPaid = newAccounts.filter(([, p]) => p.steps.paid)

  // ── Retention: first seen in the range, came back N days later or after ──
  const today = dayOf(now)
  const retention = [1, 7, 30].map(n => {
    let eligible = 0
    let back = 0
    for (const [, p] of inPeople) {
      if (!p.steps.open_app || !(p.first >= start && p.first < end)) continue
      const target = dayOf(Date.parse(dayOf(p.first)) + n * DAY)
      if (target > today) continue
      eligible++
      if ([...p.days].some(d => d >= target)) back++
    }
    return { day: n, eligible, returned: back, pct: pct(back, eligible) }
  })

  // ── Day by day ──
  const daily = []
  for (let t = start; t < end; t += DAY) {
    const d = dayOf(t)
    const active = new Set()
    let signUps = 0
    let paid = 0
    for (const e of inRange) {
      if (dayOf(e.t) !== d) continue
      active.add(e.person)
      if (e.n === 'sign_in' && e.p?.new) signUps++
      if (e.n === 'paid') paid++
    }
    daily.push({ day: d, persons: active.size, signUps, paid })
  }

  const sessionCount = sessions.size
  return {
    from, to,
    generatedAt: new Date(now).toISOString(),
    totals: {
      persons: inPeople.length,
      sessions: sessionCount,
      avgSessionMs: lengths.length ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length) : null,
      medianSessionMs: median(lengths),
      bounceRate: pct(bounces, sessionCount),
      events: inRange.length,
    },
    website: { persons: landed, openedApp: landedThenApp, pct: pct(landedThenApp, landed) },
    funnel,
    totalConversion: pct(reached.at(-1), reached[0]),
    screens,
    sources,
    signupsToPaid: { signUps: newAccounts.length, paid: newPaid.length, pct: pct(newPaid.length, newAccounts.length) },
    retention,
    daily,
  }
}
