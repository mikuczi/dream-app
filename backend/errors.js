/**
 * Errors: what went wrong in the app, the admin site and on this server, kept in our own Firestore
 * and shown in the admin dashboard (Errors). No outside service.
 *
 *   POST /errors { source, kind, message, stack, page, version, platform }   from the app and the admin
 *   errors.server(err, { route, method, status })                           from this server
 *
 *   app_errors/{id}  { at, day, source: 'app' | 'admin' | 'server', kind, message, stack, page,
 *                      method, status, browser, os, platform, version, uid, fingerprint }
 *
 * Kept 30 days. Messages, stacks and pages are cut short, and addresses lose their query and hash,
 * so a dream's words don't end up here. The uid only says how many people saw it, and goes with
 * the account (deleteAccount in adminRoutes.js).
 */
import { createHash } from 'node:crypto'

const DAY = 86_400_000
export const KEEP_DAYS = 30
export const SOURCES = ['app', 'admin', 'server']
const KINDS = new Set(['error', 'promise', 'react', 'server', 'http'])
const PER_GROUP_A_DAY = 200 // the same error more often than this on one day is counted once more, not stored
const PER_IP_A_MINUTE = 30

const cut = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

/** An address without its query, hash, or long ids, so it groups and says nothing private. */
export function cleanPage(v) {
  const s = cut(v, 500)
  if (!s) return null
  let path = s
  try { path = new URL(s, 'https://x.invalid').pathname } catch { path = s.split(/[?#]/)[0] }
  return path
    .split('/')
    .map(part => (/^[A-Za-z0-9_-]{16,}$/.test(part) || /^\d{4,}$/.test(part) ? ':id' : part))
    .join('/')
    .slice(0, 160) || '/'
}

/** "Chrome 131", "Safari 18" … and "iOS", "macOS" … from a user agent. Nothing else of it is kept. */
export function browserOf(ua = '') {
  const s = String(ua)
  const os = /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X|Macintosh/.test(s) ? 'macOS'
    : /Windows/.test(s) ? 'Windows' : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : null
  const found = [
    [/Edg\/(\d+)/, 'Edge'], [/OPR\/(\d+)/, 'Opera'], [/SamsungBrowser\/(\d+)/, 'Samsung'], [/FxiOS\/(\d+)/, 'Firefox'],
    [/CriOS\/(\d+)/, 'Chrome'], [/Firefox\/(\d+)/, 'Firefox'], [/Chrome\/(\d+)/, 'Chrome'], [/Version\/(\d+)[.\d]* .*Safari/, 'Safari'],
  ].find(([re]) => re.test(s))
  let browser = found ? `${found[1]} ${s.match(found[0])[1]}` : null
  if (!browser && /iPhone|iPad/.test(s) && /AppleWebKit/.test(s)) browser = 'iOS app' // the Capacitor web view
  if (!browser && /node|undici|axios|curl/i.test(s)) browser = 'Server'
  return { browser, os }
}

/** Numbers, ids and addresses out, so the same error from different people lands in one group. */
export function normalize(message) {
  return String(message ?? '')
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<id>')
    .replace(/\b[A-Za-z0-9_-]{20,}\b/g, '<id>')
    .replace(/\d+/g, 'n')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

/** The first line of a stack that is our own code, without line numbers that change with each build. */
function topFrame(stack) {
  const line = String(stack ?? '').split('\n').map(l => l.trim()).find(l => /^at |@/.test(l) && !/node_modules|node:internal/.test(l))
  return line ? line.replace(/:\d+:\d+\)?$/, '').replace(/-[A-Za-z0-9_]{8}\.js/, '.js').slice(0, 200) : ''
}

export function fingerprint({ source, message, stack, route }) {
  const key = [source, normalize(message), source === 'server' ? route ?? '' : topFrame(stack)].join('|')
  return createHash('sha1').update(key).digest('hex').slice(0, 16)
}

/**
 * @param {object} deps
 * @param {(token: string) => Promise<{uid: string}>} [deps.verifyToken]
 */
export function createErrors({ db, verifyToken = async () => null, now = Date.now }) {
  const col = () => db.collection('app_errors')
  const groupsToday = new Map() // fingerprint|day -> count stored by this server instance
  const perIp = new Map()

  async function save(entry) {
    const at = new Date(now())
    const day = at.toISOString().slice(0, 10)
    const fp = fingerprint(entry)
    const key = `${fp}|${day}`
    const seen = (groupsToday.get(key) ?? 0) + 1
    groupsToday.set(key, seen)
    if (groupsToday.size > 5000) groupsToday.clear()
    if (seen > PER_GROUP_A_DAY) return null
    const ref = await col().add({ ...entry, at: at.toISOString(), day, fingerprint: fp })
    return ref.id
  }

  /** POST /errors: open to everybody, because the app can break before anybody signs in. */
  async function report(req, res) {
    if (!db) return res.status(503).json({ error: 'try_again' })
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0].trim()
    const minute = Math.floor(now() / 60_000)
    const mine = perIp.get(ip)
    const n = mine?.minute === minute ? mine.n + 1 : 1
    perIp.set(ip, { minute, n })
    if (perIp.size > 5000) perIp.clear()
    if (n > PER_IP_A_MINUTE) return res.status(429).json({ error: 'too_many' })

    const b = req.body ?? {}
    const message = cut(b.message, 500)
    if (!message) return res.status(400).json({ error: 'no_message' })
    const header = req.headers?.authorization ?? ''
    const who = header.startsWith('Bearer ') ? await Promise.resolve().then(() => verifyToken(header.slice(7))).catch(() => null) : null
    const { browser, os } = browserOf(req.headers['user-agent'])
    try {
      await save({
        source: b.source === 'admin' ? 'admin' : 'app',
        kind: KINDS.has(b.kind) ? b.kind : 'error',
        message,
        stack: cut(b.stack, 4000),
        page: cleanPage(b.page),
        method: null,
        status: null,
        browser,
        os,
        platform: b.platform === 'ios' ? 'ios' : 'web',
        version: cut(b.version, 40),
        uid: who?.uid ?? null,
      })
    } catch (err) {
      console.error('[errors] not kept:', err?.message)
      return res.status(500).json({ error: 'server_error' })
    }
    res.status(204).end()
  }

  /** An error on this server: a thrown one (with its stack) or an answer of 500 or more. */
  async function server(err, { route, method, status = 500, uid = null, ua } = {}) {
    if (!db) return
    const message = cut(err?.message ?? String(err ?? ''), 500) ?? `HTTP ${status}`
    const { browser, os } = browserOf(ua)
    try {
      await save({
        source: 'server',
        kind: err instanceof Error ? 'server' : 'http',
        message,
        stack: cut(err?.stack, 4000),
        page: cleanPage(route),
        route: cleanPage(route),
        method: cut(method, 10),
        status: Number.isInteger(status) ? status : 500,
        browser,
        os,
        platform: null,
        version: cut(process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7), 40),
        uid,
      })
    } catch (e) {
      console.error('[errors] server error not kept:', e?.message)
    }
  }

  /** The last `days` of errors, newest first (at most `max`), and the old ones cleared away. */
  async function recent(days, max = 3000) {
    const since = new Date(now() - days * DAY).toISOString()
    const snap = await col().where('at', '>=', since).orderBy('at', 'desc').limit(max).get()
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
  }

  async function forgetOld() {
    const before = new Date(now() - KEEP_DAYS * DAY).toISOString()
    const old = await col().where('at', '<', before).limit(300).get()
    await Promise.all(old.docs.map(d => d.ref.delete()))
    return old.size
  }

  return { report, server, save, recent, forgetOld }
}

/**
 * Express middleware: every answer of 500 or more becomes an error, with the error code the route
 * sent. Thrown errors are recorded by the error handlers (with their stack); those set res.locals.errorKept.
 */
export function watchAnswers(errors, keep = p => p) {
  return (req, res, next) => {
    const json = res.json.bind(res)
    res.json = body => {
      if (body && typeof body === 'object' && typeof body.error === 'string') res.locals.errorCode = body.error
      return json(body)
    }
    res.on('finish', () => {
      if (res.statusCode < 500 || res.locals.errorKept) return
      const route = req.route?.path ? `${req.baseUrl ?? ''}${req.route.path}` : req.originalUrl
      const code = res.locals.errorCode
      keep(errors.server(code ? `${code}` : `HTTP ${res.statusCode}`, {
        route, method: req.method, status: res.statusCode, ua: req.headers['user-agent'],
      }))
    })
    next()
  }
}

// ── What the dashboard shows ─────────────────────────────────

const isoDay = ms => new Date(ms).toISOString().slice(0, 10)

/** The numbers for the Errors page from the stored errors (already limited to the range). */
export function summarize(rows, { days, now = Date.now() }) {
  const t = now
  const within = ms => r => Date.parse(r.at) >= t - ms
  const last24 = rows.filter(within(DAY))
  const prev24 = rows.filter(r => { const a = Date.parse(r.at); return a < t - DAY && a >= t - 2 * DAY })
  const last7 = rows.filter(within(7 * DAY))
  const prev7 = rows.filter(r => { const a = Date.parse(r.at); return a < t - 7 * DAY && a >= t - 14 * DAY })
  const inRange = rows.filter(within(days * DAY))
  const people = list => new Set(list.map(r => r.uid).filter(Boolean)).size

  const trend = Array.from({ length: days }, (_, i) => isoDay(t - (days - 1 - i) * DAY))
    .map(day => ({ day, app: 0, admin: 0, server: 0 }))
  const byDay = new Map(trend.map(d => [d.day, d]))
  for (const r of inRange) { const d = byDay.get(r.day); if (d && SOURCES.includes(r.source)) d[r.source] += 1 }

  const hours = Array.from({ length: 24 }, (_, i) => ({ hour: new Date(t - (23 - i) * 3600_000).toISOString().slice(0, 13), app: 0, admin: 0, server: 0 }))
  const byHour = new Map(hours.map(h => [h.hour, h]))
  for (const r of last24) { const h = byHour.get(r.at.slice(0, 13)); if (h && SOURCES.includes(r.source)) h[r.source] += 1 }

  const groups = new Map()
  for (const r of inRange) {
    let g = groups.get(r.fingerprint)
    if (!g) {
      g = { fingerprint: r.fingerprint, message: r.message, source: r.source, kind: r.kind, count: 0, uids: new Set(),
        first: r.at, last: r.at, last24: 0, pages: new Map(), browsers: new Map(), status: r.status ?? null, example: r.id }
      groups.set(r.fingerprint, g)
    }
    g.count += 1
    if (r.uid) g.uids.add(r.uid)
    if (r.at < g.first) g.first = r.at
    if (r.at > g.last) g.last = r.at
    if (Date.parse(r.at) >= t - DAY) g.last24 += 1
    const page = r.method ? `${r.method} ${r.page ?? ''}` : r.page
    if (page) g.pages.set(page, (g.pages.get(page) ?? 0) + 1)
    const br = [r.browser, r.os].filter(Boolean).join(' · ')
    if (br) g.browsers.set(br, (g.browsers.get(br) ?? 0) + 1)
  }
  const top = (m, n = 3) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }))
  const tally = (list, key) => {
    const m = new Map()
    for (const r of list) { const k = key(r); if (k) m.set(k, (m.get(k) ?? 0) + 1) }
    return top(m, 8)
  }

  return {
    range: days,
    keepDays: KEEP_DAYS,
    counts: {
      last24: last24.length, prev24: prev24.length, last7: last7.length, prev7: prev7.length,
      people24: people(last24), people7: people(last7),
      groups24: new Set(last24.map(r => r.fingerprint)).size,
      bySource: Object.fromEntries(SOURCES.map(s => [s, inRange.filter(r => r.source === s).length])),
      lastAt: rows[0]?.at ?? null,
    },
    trend,
    hours,
    groups: [...groups.values()]
      .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : -1))
      .slice(0, 40)
      .map(({ uids, pages, browsers, ...g }) => ({ ...g, people: uids.size, pages: top(pages), browsers: top(browsers) })),
    pages: tally(inRange, r => (r.method ? `${r.method} ${r.page ?? ''}` : r.page)),
    browsers: tally(inRange.filter(r => r.source !== 'server'), r => r.browser),
    systems: tally(inRange.filter(r => r.source !== 'server'), r => r.os),
    recent: inRange.slice(0, 60).map(r => ({
      id: r.id, at: r.at, source: r.source, kind: r.kind, message: r.message, stack: r.stack ?? null, page: r.page ?? null,
      method: r.method ?? null, status: r.status ?? null, browser: r.browser ?? null, os: r.os ?? null,
      platform: r.platform ?? null, version: r.version ?? null, signedIn: Boolean(r.uid), fingerprint: r.fingerprint,
    })),
  }
}
