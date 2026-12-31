/**
 * Admin API for Speak with Dreams: people, plans, roles, access, wall moderation and the
 * activity log. The numbers and the reading instructions are in adminStats.js.
 *
 *   registerAdminRoutes(app, { db, adminAuth, FieldValue })
 *
 * Everything lives under /admin/api. Each request needs "Authorization: Bearer <Firebase ID
 * token>" from an account whose custom claims make it staff:
 *   admin      admin === true, or role 'admin'   every endpoint
 *   moderator  role 'moderator'                  GET /me and the /wall endpoints only
 * The claims are checked on the token and on the account as it is now, so taking a role away
 * works at once, although old tokens carry the old claims for up to an hour.
 *
 * Privacy: the text of dreams in people's journals (users/{uid}/dreams) never reaches a
 * response, only counts and dates. Wall posts show the text their authors chose to share.
 *
 * Only GET and POST are used, so the server's CORS setup (GET, POST, OPTIONS) covers it.
 * Every change is written to the admin_log collection: who, what, which target, when.
 */
import { forgetInvites } from './invites.js'
import express from 'express'
import { dailyLimit } from './analyzeRoute.js'
import { createApple } from './apple.js'
import { createCosts } from './costs.js'
import { createGuide } from './readingGuide.js'
import { createPlans, describePlan, storeRuns } from './plans.js'
import { MOST_PICTURES, addPostPictures, picturesOf } from './postPictures.js'
import { addStatsRoutes, costDays, monthDays } from './adminStats.js'
import { addFunnelRoute } from './adminFunnel.js'
import { createErrors, summarize } from './errors.js'

const DAY = 86_400_000
const TIERS = new Set(['premium', 'ai', 'tester']) // a tester has no limits and doesn't pay
const ROLES = ['user', 'moderator', 'admin']
const RANK = { user: 0, moderator: 1, admin: 2 }
const WALL = ['public', 'circle']
const REPORT_REASONS = new Set(['hate', 'sexual', 'harassment', 'self-harm', 'spam', 'other']) // as in src/lib/safety.ts
const MAX_PLAN_MS = 10 * 366 * DAY // the furthest end date a plan given by hand can have
const SCAN_PAGES = 10 // Auth lists 1000 accounts per call, so the admin reads up to 10,000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PROVIDERS = { 'google.com': 'google', 'apple.com': 'apple', password: 'email', phone: 'phone', 'github.com': 'github' }
// The only profile fields the admin reads; anything else in users/{uid} (birth date, tokens…) stays put.
const PROFILE_FIELDS = ['name', 'username', 'email', 'photoURL', 'tier', 'role', 'zodiacSign']

// ── Roles ───────────────────────────────────────────────────

/** 'admin', 'moderator' or 'user', from custom claims (or a decoded ID token). */
export function roleFromClaims(claims) {
  if (claims?.admin === true || claims?.role === 'admin') return 'admin'
  if (claims?.role === 'moderator') return 'moderator'
  return 'user'
}

/** The custom claims for a role, keeping any unrelated claims the account already has. */
export function claimsForRole(existing, role) {
  const { admin: _admin, role: _role, ...rest } = existing ?? {}
  if (role === 'admin') return { ...rest, admin: true, role: 'admin' }
  if (role === 'moderator') return { ...rest, role: 'moderator' }
  return rest
}

/** Sets a staff role: custom claims are the authority, mirrored into users/{uid}.role. */
export async function setStaffRole({ db, adminAuth, FieldValue }, uid, role) {
  if (!ROLES.includes(role)) throw new Error(`unknown role ${role}`)
  const record = await adminAuth.getUser(uid)
  const claims = claimsForRole(record.customClaims, role)
  await adminAuth.setCustomUserClaims(uid, Object.keys(claims).length ? claims : null)
  await db.collection('users').doc(uid).set(
    { role: role === 'user' ? null : role, _updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
  return record
}

// ── Small helpers ───────────────────────────────────────────

class HttpError extends Error {
  constructor(status, error, extra = {}) {
    super(error)
    this.status = status
    this.extra = extra
  }
}

function toIso(v) {
  if (v == null || v === '') return null
  if (typeof v === 'string' || typeof v === 'number') {
    const t = typeof v === 'number' ? v : Date.parse(v)
    return Number.isNaN(t) ? null : new Date(t).toISOString()
  }
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString()
  if (typeof v.toDate === 'function') return v.toDate().toISOString() // Firestore Timestamp
  return null
}

const isoDay = ms => new Date(ms).toISOString().slice(0, 10)
const lastDays = (n, now = Date.now()) => Array.from({ length: n }, (_, i) => isoDay(now - (n - 1 - i) * DAY))
const text = (v, max = 200) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
// Only real image links: the app can store whole data: URLs as avatars, far too big for a list.
const safeUrl = v => (typeof v === 'string' && v.startsWith('https://') && v.length <= 2048 ? v : null)
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const count = query => query.count().get().then(s => s.data().count)
const clampInt = (v, min, max, fallback) => {
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 128
  && !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id)
const isNotFound = err => err?.code === 'auth/user-not-found'
const needsIndex = err => err?.code === 9 || /requires an index/i.test(String(err?.message ?? ''))
const maskPhone = phone => {
  const d = String(phone).replace(/\D/g, '')
  return d.length > 6 ? `+${d.slice(0, 2)} ••• ${d.slice(-3)}` : '•••'
}
const maskEmail = email => {
  const [name, domain] = String(email).split('@')
  return domain ? `${name.slice(0, 2)}•••@${domain}` : '•••'
}
// Strips undefined (Firestore refuses it) and anything that isn't plain data.
const plain = v => JSON.parse(JSON.stringify(v ?? {}))

/** Runs a query that may need an index not created yet; returns null in that case. */
async function orNull(fn) {
  try {
    return await fn()
  } catch (err) {
    if (needsIndex(err)) return null
    throw err
  }
}

const byDesc = key => (a, b) => {
  if (a[key] === b[key]) return 0
  if (a[key] == null) return 1
  if (b[key] == null) return -1
  return a[key] < b[key] ? 1 : -1
}
const byAsc = key => (a, b) => {
  if (a[key] === b[key]) return 0
  if (a[key] == null) return 1
  if (b[key] == null) return -1
  return a[key] < b[key] ? -1 : 1
}

// ── Shapes sent to the admin app ────────────────────────────

/** Where somebody opens the app, as counted by activity.js. Empty until they've opened a version that says so. */
const appsOf = seen => ['web', 'ios'].filter(p => seen?.[p]).map(p => ({ platform: p, last: seen[p], version: text(seen[`${p}Version`], 40) }))

function personRow(uid, record, profile = {}, phones = [], seen = null) {
  const providers = (record?.providerData ?? []).map(p => PROVIDERS[p.providerId] ?? p.providerId)
  const anonymous = Boolean(record) && providers.length === 0
  return {
    uid,
    name: text(profile.name) ?? text(record?.displayName),
    username: text(profile.username, 60),
    email: record?.email ?? text(profile.email),
    photoURL: safeUrl(record?.photoURL) ?? safeUrl(profile.photoURL),
    providers: anonymous ? ['anonymous'] : providers,
    anonymous,
    createdAt: toIso(record?.metadata?.creationTime),
    lastSignInAt: toIso(record?.metadata?.lastSignInTime),
    lastActiveAt: toIso(record?.metadata?.lastRefreshTime) ?? toIso(record?.metadata?.lastSignInTime),
    disabled: Boolean(record?.disabled),
    tier: TIERS.has(profile.tier) ? profile.tier : null,
    role: roleFromClaims(record?.customClaims),
    whatsapp: phones.length > 0,
    apps: appsOf(seen),
    authMissing: !record, // data left behind without an account
  }
}

/** A wall post as moderators see it. Only text its author shared to the wall is ever returned. */
function wallPost(snap) {
  const d = snap.data() ?? {}
  const hidden = d.visibility === 'hidden'
  const audience = hidden ? d.moderation?.hiddenFrom : d.visibility
  if (!WALL.includes(audience)) return null
  return {
    id: snap.id,
    authorId: text(d.authorId, 128),
    authorName: text(d.authorName, 120),
    authorPhoto: safeUrl(d.authorPhoto),
    title: text(d.title, 300),
    text: typeof d.transcript === 'string' ? d.transcript.slice(0, 5000) : '',
    mood: text(d.mood, 20),
    tags: Array.isArray(d.tags) ? d.tags.filter(t => typeof t === 'string').slice(0, 20) : [],
    visibility: audience,
    hidden,
    moderation: hidden ? {
      hiddenAt: toIso(d.moderation?.hiddenAt),
      hiddenBy: d.moderation?.hiddenBy?.email ?? null,
      reason: text(d.moderation?.reason, 500),
    } : null,
    inStory: Boolean(d.inStory),
    pictures: picturesOf(d).slice(0, MOST_PICTURES),
    createdAt: toIso(d.createdAt),
    likeCount: num(d.likeCount),
    commentCount: num(d.commentCount),
  }
}

function logEntry(snap) {
  const d = snap.data() ?? {}
  return {
    id: snap.id,
    at: toIso(d.at),
    action: d.action ?? 'unknown',
    actor: { uid: d.actor?.uid ?? null, email: d.actor?.email ?? null, role: d.actor?.role ?? null },
    target: { type: d.target?.type ?? null, id: d.target?.id ?? null, label: d.target?.label ?? null },
    targetUid: d.targetUid ?? null,
    details: d.details ?? {},
  }
}

function userTarget(uid, record, profile = {}) {
  const anonymous = Boolean(record) && !(record.providerData?.length)
  const label = record?.email ?? text(profile.name) ?? (anonymous ? 'Anonymous account' : uid)
  return { type: 'user', id: uid, label, uid }
}

const postTarget = (id, post) => ({
  type: 'post', id, label: text(post.title, 120) ?? 'Untitled dream', uid: text(post.authorId, 128),
})

// ── Access (the early-access list the app checks) ───────────

function readAccess(data) {
  const norm = list => [...new Set((Array.isArray(list) ? list : [])
    .filter(e => typeof e === 'string').map(e => e.trim().toLowerCase()).filter(Boolean))].sort()
  const emails = norm(data?.emails)
  // src/lib/firestore.ts checkWhitelisted lets everyone in when config/whitelist is missing or
  // its `emails` list is empty. So "open" keeps the list aside in `heldEmails`.
  const mode = emails.length ? 'invite' : 'open'
  return {
    mode,
    list: mode === 'invite' ? emails : norm(data?.heldEmails),
    updatedAt: toIso(data?.updatedAt),
    updatedBy: data?.updatedBy?.email ?? null,
  }
}

// ── Account deletion ────────────────────────────────────────

async function deleteRefs(db, refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch()
    refs.slice(i, i + 400).forEach(ref => batch.delete(ref))
    await batch.commit()
  }
}

/**
 * Deletes an account and its data: the Auth user, users/{uid} with every subcollection, their
 * wall posts (with comments and likes), their WhatsApp links, inbox and link codes, reading
 * counters, the days they opened the app, a plan given by hand, their entries in other people's
 * follow lists, and old top-level WhatsApp dreams.
 * Comments on other people's posts and places in other people's circles need collection-group
 * indexes; without them those counts come back as 'needs_index'.
 * The account is disabled first and deleted last, so a run that fails part-way can be repeated.
 */
export async function deleteAccount({ db, adminAuth, FieldValue, forgetPictures = async () => 0 }, uid, { hasAuth = true } = {}) {
  const users = db.collection('users')
  const user = users.doc(uid)

  if (hasAuth) {
    await adminAuth.updateUser(uid, { disabled: true })
    await adminAuth.revokeRefreshTokens(uid)
  }

  // Read what points into other people's data before the profile goes.
  const [following, followers, links, posts, dreams, codes, usage, legacy] = await Promise.all([
    user.collection('following').select().get(),
    user.collection('followers').select().get(),
    db.collection('whatsapp_links').where('uid', '==', uid).select().get(),
    db.collection('feed').where('authorId', '==', uid).select().get(),
    count(user.collection('dreams')),
    db.collection('whatsapp_link_codes').where('uid', '==', uid).select().get(),
    db.collection('analysis_usage').where('uid', '==', uid).select().get(),
    db.collection('dreams').where('userId', '==', uid).select().get(),
  ])

  for (const post of posts.docs) await db.recursiveDelete(post.ref)
  await db.recursiveDelete(user)

  // Reports they sent or that were about them. An App Store plan is only let go: Apple still bills it
  // until they cancel it there, and it can be used again with a new account.
  for (const field of ['reporterId', 'authorId']) {
    await deleteRefs(db, (await db.collection('reports').where(field, '==', uid).select().get()).docs.map(d => d.ref))
  }
  const plans = await db.collection('apple_subscriptions').where('uid', '==', uid).get()
  await Promise.all(plans.docs.map(d => d.ref.update({ uid: null, gaveTier: false })))

  await forgetInvites(db, uid)
  const pictures = await forgetPictures(uid)
  for (const counter of ['image_usage', 'transcribe_usage', 'chat_usage', 'oracle_usage', 'astro_usage', 'app_activity', 'app_errors', 'analytics_batches', 'web_push']) {
    await deleteRefs(db, (await db.collection(counter).where('uid', '==', uid).select().get()).docs.map(d => d.ref))
  }
  await deleteRefs(db, [db.collection('app_seen').doc(uid), db.collection('plan_grants').doc(uid)])
  const emails = await db.collection('emails').where('uid', '==', uid).get() // finds people by address for circle invites
  await deleteRefs(db, emails.docs.map(d => d.ref))

  let inboxCount = 0
  for (const link of links.docs) {
    const inbox = await db.collection('whatsapp_inbox').where('from', '==', link.id).select().get()
    await deleteRefs(db, inbox.docs.map(d => d.ref))
    inboxCount += inbox.size
  }
  await forgetInvites(db, uid)
  await deleteRefs(db, [...links.docs, ...codes.docs, ...usage.docs, ...legacy.docs].map(d => d.ref))

  // Follow alerts have the day in their id, so look them up by who sent them.
  const alerts = await Promise.all(following.docs.map(d =>
    orNull(() => users.doc(d.id).collection('notifications').where('fromUserId', '==', uid).select().get())))
  await deleteRefs(db, alerts.flatMap(snap => snap?.docs.map(d => d.ref) ?? []))

  await deleteRefs(db, [
    ...following.docs.flatMap(d => [
      users.doc(d.id).collection('followers').doc(uid),
      users.doc(d.id).collection('notifications').doc(`follow_from_${uid}`),
    ]),
    ...followers.docs.map(d => users.doc(d.id).collection('following').doc(uid)),
  ])

  const comments = await orNull(async () => {
    const snap = await db.collectionGroup('comments').where('userId', '==', uid).select().get()
    for (const c of snap.docs) {
      await c.ref.delete()
      await c.ref.parent.parent?.update({ commentCount: FieldValue.increment(-1) }).catch(() => {})
    }
    return snap.size
  })
  const circles = await orNull(async () => {
    const snap = await db.collectionGroup('circles').where('memberIds', 'array-contains', uid).select().get()
    await Promise.all(snap.docs.map(c => c.ref.update({ memberIds: FieldValue.arrayRemove(uid) })))
    return snap.size
  })

  if (hasAuth) {
    await adminAuth.deleteUser(uid).catch(err => { if (!isNotFound(err)) throw err })
  }

  return {
    account: hasAuth ? 'deleted' : 'none',
    dreams,
    wallPosts: posts.size,
    pictures,
    whatsappNumbers: links.size,
    whatsappInbox: inboxCount,
    linkCodes: codes.size,
    readingDays: usage.size,
    follows: following.size + followers.size,
    legacyDreams: legacy.size,
    comments: comments ?? 'needs_index',
    circles: circles ?? 'needs_index',
  }
}

// ── Routes ──────────────────────────────────────────────────

const FILTERS = {
  all: () => true,
  signed_in: p => !p.anonymous,
  anonymous: p => p.anonymous,
  paid: p => p.tier === 'premium' || p.tier === 'ai',
  tester: p => p.tier === 'tester',
  staff: p => p.role !== 'user',
  disabled: p => p.disabled,
  whatsapp: p => p.whatsapp,
  web: p => p.apps.some(a => a.platform === 'web'),
  iphone: p => p.apps.some(a => a.platform === 'ios'),
}
const SORTS = {
  newest: byDesc('createdAt'),
  oldest: byAsc('createdAt'),
  active: byDesc('lastActiveAt'),
  name: (a, b) => (a.name ?? a.email ?? '\uffff').localeCompare(b.name ?? b.email ?? '\uffff'),
}

/**
 * @param {object} deps
 * @param {(dream: object, guide: object, onSpent: Function) => Promise<object>} [deps.tryReading]
 * @param {(dream: object, uid: string, id: string) => Promise<string>} [deps.makePicture]  makes and keeps one dream picture
 *        reads one example dream with a draft of the instructions; left out when readings aren't connected
 * `plans`, `guide` and `costs` are the server's own, so a change here is live there at once.
 */
export function registerAdminRoutes(app, {
  db, adminAuth, FieldValue, forgetPictures, tryReading, makePicture,
  plans = db && createPlans({ db, FieldValue, syncStore: createApple({ db }).sync }),
  guide = db && createGuide({ db }),
  costs = db && createCosts({ db, FieldValue }),
  errors = db && createErrors({ db }),
  keep = p => p, // on Vercel: waitUntil, so a write after the answer still happens
}) {
  const router = express.Router()
  const deps = { db, adminAuth, FieldValue, forgetPictures }

  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  router.use(express.json({ limit: '200kb' }))

  // ── Who is asking ──
  router.use(async (req, res, next) => {
    const header = req.get('authorization') ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    if (!token) return res.status(401).json({ error: 'sign_in_required' })
    if (!db || !adminAuth) return res.status(503).json({ error: 'firebase_not_configured' })
    let decoded
    try {
      decoded = await adminAuth.verifyIdToken(token, true) // also refuses revoked sessions and disabled accounts
    } catch (err) {
      if (!String(err?.code ?? '').startsWith('auth/')) throw err
      const error = {
        'auth/id-token-revoked': 'session_revoked',
        'auth/user-disabled': 'account_disabled',
        'auth/id-token-expired': 'token_expired',
      }[err.code] ?? 'invalid_token'
      return res.status(401).json({ error })
    }
    if (decoded.firebase?.sign_in_provider === 'anonymous') return res.status(403).json({ error: 'not_staff' })
    const tokenRole = roleFromClaims(decoded)
    if (tokenRole === 'user') return res.status(403).json({ error: 'not_staff' })
    const account = await adminAuth.getUser(decoded.uid)
    const accountRole = roleFromClaims(account.customClaims)
    const role = RANK[accountRole] < RANK[tokenRole] ? accountRole : tokenRole
    if (role === 'user') return res.status(403).json({ error: 'not_staff' })
    req.staff = {
      uid: account.uid,
      email: account.email ?? null,
      name: account.displayName ?? null,
      photoURL: safeUrl(account.photoURL),
      role,
    }
    next()
  })

  const adminOnly = (req, res, next) => (req.staff.role === 'admin' ? next() : res.status(403).json({ error: 'admins_only' }))
  const notSelf = (req, res, next) => (req.params.uid === req.staff.uid ? res.status(400).json({ error: 'not_on_yourself' }) : next())
  for (const name of ['uid', 'id']) {
    router.param(name, (_req, res, next, value) => (validId(value) ? next() : res.status(400).json({ error: 'bad_id' })))
  }

  // Log times never repeat within this server, so entries keep their order even when two
  // actions land in the same millisecond.
  let lastLogMs = 0
  const logTime = () => {
    lastLogMs = Math.max(Date.now(), lastLogMs + 1)
    return new Date(lastLogMs).toISOString()
  }

  async function audit(req, action, target, details = {}) {
    const { uid, ...rest } = target
    try {
      await db.collection('admin_log').add({
        at: logTime(),
        action,
        actor: { uid: req.staff.uid, email: req.staff.email, role: req.staff.role },
        target: plain(rest),
        targetUid: uid ?? null,
        details: plain(details),
        _at: FieldValue.serverTimestamp(),
      })
    } catch (err) {
      console.error(`[admin] could not log ${action}:`, err)
    }
  }

  // ── Reading accounts ──
  async function scanAccounts() {
    const accounts = []
    let pageToken
    let pages = 0
    do {
      const page = await adminAuth.listUsers(1000, pageToken)
      accounts.push(...page.users)
      pageToken = page.pageToken
      pages += 1
    } while (pageToken && pages < SCAN_PAGES)
    return { accounts, truncated: Boolean(pageToken) }
  }

  async function loadProfiles() {
    const snap = await db.collection('users').select(...PROFILE_FIELDS).get()
    return new Map(snap.docs.map(d => [d.id, d.data()]))
  }

  async function loadLinks() {
    const snap = await db.collection('whatsapp_links').select('uid').get()
    const byUid = new Map()
    for (const d of snap.docs) {
      const uid = d.get('uid')
      if (typeof uid !== 'string') continue
      if (!byUid.has(uid)) byUid.set(uid, [])
      byUid.get(uid).push(d.id)
    }
    return { byUid, numbers: snap.size }
  }

  const loadSeen = async () => new Map((await db.collection('app_seen').get()).docs.map(d => [d.id, d.data()]))

  async function getRecord(uid) {
    try {
      return await adminAuth.getUser(uid)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  /** The Auth account and the profile fields the admin may read. 404 if neither exists. */
  async function findAccount(uid) {
    const [record, [profile]] = await Promise.all([
      getRecord(uid),
      db.getAll(db.collection('users').doc(uid), { fieldMask: PROFILE_FIELDS }),
    ])
    if (!record && !profile.exists) throw new HttpError(404, 'not_found')
    return { record, profile: profile.exists ? profile.data() : {} }
  }

  async function phonesOf(uid) {
    const snap = await db.collection('whatsapp_links').where('uid', '==', uid).select('linkedAt').get()
    return snap.docs
  }

  async function personFor(uid) {
    const [{ record, profile }, phones, seen] = await Promise.all([findAccount(uid), phonesOf(uid), db.collection('app_seen').doc(uid).get()])
    return personRow(uid, record, profile, phones.map(d => d.id), seen.data())
  }

  async function requireRecord(uid) {
    const record = await getRecord(uid)
    if (!record) throw new HttpError(404, 'not_found')
    return record
  }

  /**
   * Pages continue after a document, given by id: a document cursor also orders by document
   * name, so entries with the same time are never skipped. A cursor that has since been
   * deleted starts from the top again.
   */
  async function after(query, collection, id) {
    if (typeof id !== 'string' || !validId(id)) return query
    const cursor = await collection.doc(id).get()
    return cursor.exists ? query.startAfter(cursor) : query
  }

  // ── Me ──
  router.get('/me', (req, res) => res.json(req.staff))

  // ── Overview ──
  router.get('/overview', adminOnly, async (_req, res) => {
    const now = Date.now()
    const weekAgo = now - 7 * DAY
    const days = lastDays(30, now)
    const week = days.slice(-7)
    await plans.settleDue()
    const [seen, month, tester, { accounts, truncated }, links, usage, premium, ai, dreamsTotal, dreamsWeek, wall, whitelist, recent] = await Promise.all([
      loadSeen(),
      costDays(db, monthDays(now)),
      count(db.collection('users').where('tier', '==', 'tester')),
      scanAccounts(),
      loadLinks(),
      db.collection('analysis_usage').where('day', '>=', week[0]).select('day', 'count').get(),
      count(db.collection('users').where('tier', '==', 'premium')),
      count(db.collection('users').where('tier', '==', 'ai')),
      orNull(() => count(db.collectionGroup('dreams'))),
      // Needs a collection-group index on dreams.createdAt; null until it exists.
      orNull(() => count(db.collectionGroup('dreams').where('createdAt', '>=', new Date(weekAgo).toISOString()))),
      Promise.all(['public', 'circle', 'hidden'].map(v => count(db.collection('feed').where('visibility', '==', v)))),
      db.collection('config').doc('whitelist').get(),
      db.collection('admin_log').orderBy('at', 'desc').limit(6).get(),
    ])

    const signups = new Map(days.map(day => [day, { day, signedIn: 0, anonymous: 0 }]))
    const people = { total: accounts.length, signedIn: 0, anonymous: 0, newThisWeek: 0, activeThisWeek: 0, disabled: 0, admins: 0, moderators: 0, byProvider: {} }
    for (const a of accounts) {
      const row = personRow(a.uid, a)
      if (row.anonymous) people.anonymous += 1; else people.signedIn += 1
      for (const p of row.providers) people.byProvider[p] = (people.byProvider[p] ?? 0) + 1
      const created = Date.parse(row.createdAt ?? '')
      if (created >= weekAgo) people.newThisWeek += 1
      if (Date.parse(row.lastActiveAt ?? '') >= weekAgo) people.activeThisWeek += 1
      if (row.disabled) people.disabled += 1
      if (row.role === 'admin') people.admins += 1
      if (row.role === 'moderator') people.moderators += 1
      const bucket = signups.get(row.createdAt?.slice(0, 10))
      if (bucket) bucket[row.anonymous ? 'anonymous' : 'signedIn'] += 1
    }

    const readings = new Map(week.map(day => [day, 0]))
    for (const d of usage.docs) {
      const day = d.get('day')
      if (readings.has(day)) readings.set(day, readings.get(day) + num(d.get('count')))
    }
    const access = readAccess(whitelist.data())

    res.json({
      generatedAt: new Date(now).toISOString(),
      truncated,
      people: { ...people, signups: [...signups.values()] },
      plans: { free: Math.max(0, accounts.length - premium - ai - tester), premium, ai, tester },
      apps: {
        web: [...seen.values()].filter(s => s.web).length,
        ios: [...seen.values()].filter(s => s.ios).length,
      },
      aiCost: { month: month.usd, today: month.days.at(-1).usd, perReading: month.perReading.usd },
      dreams: { total: dreamsTotal, thisWeek: dreamsWeek },
      readings: { today: readings.get(week.at(-1)), last7: [...readings].map(([day, n]) => ({ day, count: n })) },
      whatsapp: { linkedAccounts: links.byUid.size, linkedNumbers: links.numbers },
      wall: { public: wall[0], circle: wall[1], hidden: wall[2] },
      access: { mode: access.mode, listSize: access.list.length },
      recentActivity: recent.docs.map(logEntry),
    })
  })

  // ── People ──
  router.get('/users', adminOnly, async (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase().slice(0, 100)
    const filter = Object.hasOwn(FILTERS, req.query.filter) ? req.query.filter : 'all'
    const sort = Object.hasOwn(SORTS, req.query.sort) ? req.query.sort : 'newest'
    const limit = clampInt(req.query.limit, 1, 200, 50)
    const offset = clampInt(req.query.offset, 0, 1_000_000, 0)

    const [{ accounts, truncated }, profiles, links, seen] = await Promise.all([scanAccounts(), loadProfiles(), loadLinks(), loadSeen()])
    let rows = accounts.map(a => personRow(a.uid, a, profiles.get(a.uid), links.byUid.get(a.uid), seen.get(a.uid)))
    if (q) {
      const digits = q.replace(/\D/g, '')
      const handle = q.replace(/^@/, '')
      rows = rows.filter(p => {
        const fields = [p.uid, p.email, p.name, p.username].filter(Boolean).map(s => s.toLowerCase())
        if (fields.some(f => f.includes(handle))) return true
        return digits.length >= 4 && (links.byUid.get(p.uid) ?? []).some(phone => phone.replace(/\D/g, '').includes(digits))
      })
    }
    const counts = Object.fromEntries(Object.entries(FILTERS).map(([k, f]) => [k, rows.filter(f).length]))
    rows = rows.filter(FILTERS[filter]).sort(SORTS[sort])
    res.json({ people: rows.slice(offset, offset + limit), total: rows.length, counts, scanned: accounts.length, truncated })
  })

  router.get('/users/:uid', adminOnly, async (req, res) => {
    const { uid } = req.params
    await findAccount(uid) // 404 before anything is written
    await plans.settle(uid)
    const { record, profile } = await findAccount(uid)
    const dreams = db.collection('users').doc(uid).collection('dreams')
    const days = lastDays(7)
    const [seen, activity, grant, subs, phones, total, shared, circle, whatsappDreams, latest, usage, posts, history] = await Promise.all([
      db.collection('app_seen').doc(uid).get(),
      db.getAll(...lastDays(14).map(day => db.collection('app_activity').doc(`${uid}_${day}`))),
      plans.grant(uid),
      plans.bought(uid),
      phonesOf(uid),
      count(dreams),
      count(dreams.where('visibility', '==', 'public')),
      count(dreams.where('visibility', '==', 'circle')),
      count(dreams.where('source', '==', 'whatsapp')),
      dreams.orderBy('createdAt', 'desc').limit(1).select('createdAt').get(), // the date only
      db.getAll(...days.map(day => db.collection('analysis_usage').doc(`${uid}_${day}`)), { fieldMask: ['count'] }),
      db.collection('feed').where('authorId', '==', uid).orderBy('createdAt', 'desc').limit(12).get(),
      db.collection('admin_log').where('targetUid', '==', uid).get(),
    ])
    const tier = TIERS.has(profile.tier) ? profile.tier : null
    const last7 = days.map((day, i) => ({ day, count: num(usage[i].get('count')) }))

    res.json({
      person: {
        ...personRow(uid, record, profile, phones.map(d => d.id), seen.data()),
        emailVerified: Boolean(record?.emailVerified),
        zodiacSign: text(profile.zodiacSign, 20),
        sessionsValidSince: toIso(record?.tokensValidAfterTime),
      },
      plan: describePlan({ tier, grant, subs }),
      opened: {
        since: seen.data()?.first ?? null,
        last14: lastDays(14).map((day, i) => ({ day, web: Boolean(activity[i].get('web')), ios: Boolean(activity[i].get('ios')) })),
      },
      dreams: {
        total,
        public: shared,
        circle,
        private: Math.max(0, total - shared - circle),
        fromWhatsApp: whatsappDreams,
        lastAt: latest.empty ? null : toIso(latest.docs[0].get('createdAt')),
      },
      readings: { today: last7.at(-1).count, limit: dailyLimit(tier), last7 },
      whatsapp: phones.map(d => ({ phone: d.id, linkedAt: toIso(d.get('linkedAt')) })),
      posts: posts.docs.map(wallPost).filter(Boolean),
      history: history.docs.map(logEntry).sort(byDesc('at')).slice(0, 15),
    })
  })

  router.post('/users/:uid/tier', adminOnly, async (req, res) => {
    if (!req.body || !Object.hasOwn(req.body, 'tier')) throw new HttpError(400, 'bad_tier')
    const tier = req.body.tier
    if (tier !== null && !TIERS.has(tier)) throw new HttpError(400, 'bad_tier')
    // `until` (ISO) makes a plan end by itself; without it, it has no end
    const until = tier && req.body.until ? Date.parse(req.body.until) : null
    if (until !== null && !(until > Date.now() && until < Date.now() + MAX_PLAN_MS)) throw new HttpError(400, 'bad_until')
    const { uid } = req.params
    const { record, profile } = await findAccount(uid)
    const from = TIERS.has(profile.tier) ? profile.tier : null
    const [grant, subs] = await Promise.all([plans.grant(uid), plans.bought(uid)])
    // Only the person (or the shop) can end a plan they pay for
    if (tier === null && !grant && subs.some(s => storeRuns(s))) throw new HttpError(409, 'store_plan_running')
    if (from !== tier || (grant?.until ?? null) !== until) {
      const target = userTarget(uid, record, profile)
      await plans.give(uid, { tier, until }, { by: { uid: req.staff.uid, email: req.staff.email }, label: target.label })
      await audit(req, 'user.tier', target, { from, to: tier, ...(until ? { until: new Date(until).toISOString() } : {}) })
    }
    const person = await personFor(uid)
    res.json({ ok: true, person, plan: describePlan({ tier: person.tier, grant: await plans.grant(uid), subs }) })
  })

  router.post('/users/:uid/role', adminOnly, notSelf, async (req, res) => {
    const role = req.body?.role
    if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role')
    const { uid } = req.params
    const record = await requireRecord(uid)
    if (role !== 'user' && !record.providerData?.length) throw new HttpError(400, 'anonymous_account')
    const from = roleFromClaims(record.customClaims)
    if (from !== role) {
      await setStaffRole(deps, uid, role)
      await audit(req, 'user.role', userTarget(uid, record), { from, to: role })
    }
    res.json({ ok: true, person: await personFor(uid) })
  })

  for (const [path, disabled] of [['disable', true], ['enable', false]]) {
    router.post(`/users/:uid/${path}`, adminOnly, notSelf, async (req, res) => {
      const { uid } = req.params
      const record = await requireRecord(uid)
      if (record.disabled !== disabled) {
        await adminAuth.updateUser(uid, { disabled })
        // Disabling stops new sign-ins; revoking also ends the sessions that are open now.
        if (disabled) await adminAuth.revokeRefreshTokens(uid)
        await audit(req, disabled ? 'user.disable' : 'user.enable', userTarget(uid, record))
      }
      res.json({ ok: true, person: await personFor(uid) })
    })
  }

  router.post('/users/:uid/revoke-sessions', adminOnly, notSelf, async (req, res) => {
    const { uid } = req.params
    const record = await requireRecord(uid)
    await adminAuth.revokeRefreshTokens(uid)
    await audit(req, 'user.revoke_sessions', userTarget(uid, record))
    res.json({ ok: true, person: await personFor(uid) })
  })

  router.post('/users/:uid/whatsapp/unlink', adminOnly, async (req, res) => {
    const { uid } = req.params
    const phone = req.body?.phone
    if (!validId(phone)) throw new HttpError(400, 'bad_phone')
    const ref = db.collection('whatsapp_links').doc(phone)
    const link = await ref.get()
    if (!link.exists || link.get('uid') !== uid) throw new HttpError(404, 'not_linked')
    const { record, profile } = await findAccount(uid)
    await ref.delete()
    await audit(req, 'user.whatsapp_unlink', userTarget(uid, record, profile), { phone: maskPhone(phone) })
    res.json({ ok: true, person: await personFor(uid) })
  })

  router.post('/users/:uid/delete', adminOnly, notSelf, async (req, res) => {
    const { uid } = req.params
    const { record, profile } = await findAccount(uid)
    // Typed confirmation: the account's email, or its uid when it has none.
    const expected = (record?.email ?? uid).toLowerCase()
    if (String(req.body?.confirm ?? '').trim().toLowerCase() !== expected) {
      throw new HttpError(400, 'confirmation_mismatch', { expected: record?.email ? 'email' : 'uid' })
    }
    const target = userTarget(uid, record, profile)
    if (record?.email) target.label = maskEmail(record.email) // the log keeps no full email of someone deleted
    const deleted = await deleteAccount(deps, uid, { hasAuth: Boolean(record) })
    await audit(req, 'user.delete', target, { deleted })
    res.json({ ok: true, deleted })
  })

  // ── Access ──
  const whitelist = () => db.collection('config').doc('whitelist')

  async function accessState() {
    const state = readAccess((await whitelist().get()).data())
    const joined = new Map()
    const list = state.list.slice(0, 1000)
    for (let i = 0; i < list.length; i += 100) {
      const { users } = await adminAuth.getUsers(list.slice(i, i + 100).map(email => ({ email })))
      users.forEach(u => { if (u.email) joined.set(u.email.toLowerCase(), u.uid) })
    }
    return {
      mode: state.mode,
      emails: state.list.map(email => ({ email, uid: joined.get(email) ?? null })),
      updatedAt: state.updatedAt,
      updatedBy: state.updatedBy,
    }
  }

  router.get('/access', adminOnly, async (_req, res) => res.json(await accessState()))

  router.post('/access', adminOnly, async (req, res) => {
    const { mode, add = [], remove = [] } = req.body ?? {}
    if (mode !== undefined && mode !== 'open' && mode !== 'invite') throw new HttpError(400, 'bad_mode')
    if (!Array.isArray(add) || !Array.isArray(remove) || add.length + remove.length > 2000) throw new HttpError(400, 'bad_list')
    const norm = list => [...new Set(list.map(e => String(e).trim().toLowerCase()).filter(Boolean))]
    const toAdd = norm(add)
    const toRemove = norm(remove)
    const invalid = toAdd.filter(e => !EMAIL_RE.test(e) || e.length > 254)
    if (invalid.length) throw new HttpError(400, 'invalid_emails', { invalid })

    const change = await db.runTransaction(async tx => {
      const ref = whitelist()
      const before = readAccess((await tx.get(ref)).data())
      const list = new Set(before.list)
      const added = toAdd.filter(e => !list.has(e))
      added.forEach(e => list.add(e))
      const removed = toRemove.filter(e => list.has(e))
      removed.forEach(e => list.delete(e))
      const next = mode ?? before.mode
      // An empty list would let everyone in, which is "open", not invite-only.
      if (next === 'invite' && list.size === 0) throw new HttpError(400, 'empty_list')
      if (next === before.mode && !added.length && !removed.length) return null
      const sorted = [...list].sort()
      tx.set(ref, {
        mode: next,
        emails: next === 'invite' ? sorted : [],
        heldEmails: next === 'invite' ? FieldValue.delete() : sorted,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: { uid: req.staff.uid, email: req.staff.email },
      }, { merge: true })
      return { from: before.mode, to: next, added, removed, size: sorted.length }
    })

    if (change) {
      await audit(req, 'access.update', { type: 'access', id: 'whitelist', label: 'Early access' }, {
        ...(change.from !== change.to ? { mode: { from: change.from, to: change.to } } : {}),
        added: change.added,
        removed: change.removed,
        listSize: change.size,
      })
    }
    res.json(await accessState())
  })

  // ── Wall moderation (moderators too) ──
  // Reports come from the app (src/lib/safety.ts): reports/{post or person}_{who reported}.
  const openReports = async () => (await db.collection('reports').where('status', '==', 'open').limit(500).get()).docs
  const closeReports = async (field, id, req, how) => {
    const open = (await db.collection('reports').where(field, '==', id).get()).docs
      .filter(d => d.get('status') === 'open' && (field === 'postId' || !d.get('postId')))
    await Promise.all(open.map(d => d.ref.update({ status: how, closedAt: new Date().toISOString(), closedBy: req.staff.uid })))
    return open.length
  }

  /** What people reported and nobody has looked at yet, the most reported first. */
  async function reported() {
    const about = new Map()
    for (const doc of await openReports()) {
      const r = doc.data()
      const key = r.postId ?? `person:${r.authorId}`
      const one = about.get(key) ?? { postId: r.postId ?? null, authorId: text(r.authorId, 128), count: 0, reasons: [], lastAt: null }
      one.count++
      if (REPORT_REASONS.has(r.reason) && !one.reasons.includes(r.reason)) one.reasons.push(r.reason)
      if (!one.lastAt || r.createdAt > one.lastAt) one.lastAt = text(r.createdAt, 40)
      about.set(key, one)
    }
    const all = [...about.values()].filter(r => validId(r.postId ?? r.authorId)).sort((a, b) => b.count - a.count || (b.lastAt ?? '').localeCompare(a.lastAt ?? ''))
    const refs = all.map(r => r.postId ? db.collection('feed').doc(r.postId) : db.collection('users').doc(r.authorId))
    const snaps = refs.length ? await db.getAll(...refs) : []
    const note = ({ count, reasons, lastAt }) => ({ count, reasons, lastAt })
    return {
      // A post its author has already taken down, or made private, needs nothing more
      posts: all.flatMap((r, i) => { const post = r.postId && snaps[i].exists ? wallPost(snaps[i]) : null; return post ? [{ ...post, reports: note(r) }] : [] }),
      people: all.flatMap((r, i) => r.postId || !snaps[i].exists ? [] : [{ uid: r.authorId, name: text(snaps[i].get('name'), 120), username: text(snaps[i].get('username'), 40), reports: note(r) }]),
    }
  }

  router.get('/wall', async (req, res) => {
    if (req.query.status === 'reported') return res.json({ ...await reported(), nextBefore: null })
    const status = ['live', 'hidden', 'all'].includes(req.query.status) ? req.query.status : 'live'
    const only = WALL.includes(req.query.visibility) ? req.query.visibility : null
    const audiences = only ? [only] : WALL
    const values = status === 'live' ? audiences : status === 'hidden' ? ['hidden'] : [...audiences, 'hidden']
    const limit = clampInt(req.query.limit, 1, 100, 30)

    let q = db.collection('feed')
      .where('visibility', values.length === 1 ? '==' : 'in', values.length === 1 ? values[0] : values)
      .orderBy('createdAt', 'desc')
    q = await after(q, db.collection('feed'), req.query.before)
    const snap = await q.limit(limit + 1).get()
    const page = snap.docs.slice(0, limit)
    res.json({
      posts: page.map(wallPost).filter(p => p && (!only || p.visibility === only)),
      nextBefore: snap.size > limit ? page.at(-1).id : null,
    })
  })

  // Looked at, and it's fine: the reports are closed and the post stays
  router.post('/wall/:id/keep', async (req, res) => {
    const snap = await db.collection('feed').doc(req.params.id).get()
    if (!snap.exists) throw new HttpError(404, 'not_found')
    const closed = await closeReports('postId', snap.id, req, 'kept')
    if (closed) await audit(req, 'wall.keep', postTarget(snap.id, snap.data()), { reports: closed, author: text(snap.get('authorName'), 120) })
    res.json({ ok: true, closed })
  })

  router.post('/reports/people/:uid/close', async (req, res) => {
    const snap = await db.collection('users').doc(req.params.uid).get()
    const closed = await closeReports('authorId', req.params.uid, req, 'closed')
    if (closed) await audit(req, 'report.close', { uid: req.params.uid, type: 'user', id: req.params.uid, label: text(snap.get('name'), 120) }, { reports: closed })
    res.json({ ok: true, closed })
  })

  router.post('/wall/:id/hide', async (req, res) => {
    const reason = text(req.body?.reason, 500)
    const ref = db.collection('feed').doc(req.params.id)
    const post = await db.runTransaction(async tx => {
      const snap = await tx.get(ref)
      if (!snap.exists) throw new HttpError(404, 'not_found')
      const d = snap.data()
      if (d.visibility === 'hidden') return null
      if (!WALL.includes(d.visibility)) throw new HttpError(409, 'not_on_wall')
      // The app's feed and story queries ask for 'public' or 'circle', so a hidden post drops out
      // of them; hiddenFrom remembers where it goes back to.
      tx.update(ref, {
        visibility: 'hidden',
        moderation: {
          hiddenFrom: d.visibility,
          hiddenAt: new Date().toISOString(),
          hiddenBy: { uid: req.staff.uid, email: req.staff.email },
          reason,
        },
      })
      return d
    })
    await closeReports('postId', ref.id, req, 'hidden')
    if (post) await audit(req, 'wall.hide', postTarget(ref.id, post), { from: post.visibility, reason, author: text(post.authorName, 120) })
    res.json({ ok: true, post: wallPost(await ref.get()) })
  })

  router.post('/wall/:id/restore', async (req, res) => {
    const ref = db.collection('feed').doc(req.params.id)
    const post = await db.runTransaction(async tx => {
      const snap = await tx.get(ref)
      if (!snap.exists) throw new HttpError(404, 'not_found')
      const d = snap.data()
      if (d.visibility !== 'hidden') return null
      // If the old audience is unknown, the narrower one.
      const to = WALL.includes(d.moderation?.hiddenFrom) ? d.moderation.hiddenFrom : 'circle'
      tx.update(ref, { visibility: to, moderation: FieldValue.delete() })
      return { ...d, to }
    })
    if (post) await audit(req, 'wall.restore', postTarget(ref.id, post), { to: post.to, author: text(post.authorName, 120) })
    res.json({ ok: true, post: wallPost(await ref.get()) })
  })

  // Up to two more pictures, made from the text the author shared. They cost money, so admins only.
  router.post('/wall/:id/pictures', adminOnly, async (req, res) => {
    if (!makePicture) throw new HttpError(503, 'image_not_connected')
    const add = Math.min(Math.max(Math.trunc(Number(req.body?.count)) || 1, 1), MOST_PICTURES - 1)
    const now = await db.collection('feed').doc(req.params.id).get()
    if (!now.exists) throw new HttpError(404, 'not_found')
    if (!WALL.includes(now.get('visibility'))) throw new HttpError(409, 'not_on_wall')
    const { added, post } = await addPostPictures({ db, makePicture })(req.params.id, add).catch(err => {
      console.warn('[admin] no picture for a post:', err.message)
      throw new HttpError(502, 'image_failed')
    })
    if (added) await audit(req, 'wall.pictures', postTarget(req.params.id, post), { added, author: text(post.authorName, 120) })
    res.json({ ok: true, added, post: wallPost(await db.collection('feed').doc(req.params.id).get()) })
  })

  router.post('/wall/:id/remove', async (req, res) => {
    if (req.body?.confirm !== true) throw new HttpError(400, 'confirmation_required')
    const ref = db.collection('feed').doc(req.params.id)
    const snap = await ref.get()
    if (!snap.exists) throw new HttpError(404, 'not_found')
    const post = snap.data()
    const [comments, likes] = await Promise.all([count(ref.collection('comments')), count(ref.collection('likes'))])
    await db.recursiveDelete(ref)
    await closeReports('postId', ref.id, req, 'removed')

    // The dream stays in its author's journal, set back to private so it isn't shared again by accident.
    let dreamMadePrivate = false
    const dreamId = validId(post.dreamId) ? post.dreamId : ref.id
    if (validId(post.authorId)) {
      const dreamRef = db.collection('users').doc(post.authorId).collection('dreams').doc(dreamId)
      const [dream] = await db.getAll(dreamRef, { fieldMask: ['visibility'] })
      if (dream.exists && dream.get('visibility') !== 'private') {
        await dreamRef.update({ visibility: 'private', _updatedAt: FieldValue.serverTimestamp() })
        dreamMadePrivate = true
      }
    }
    await audit(req, 'wall.remove', postTarget(ref.id, post), {
      comments, likes, dreamMadePrivate, wasHidden: post.visibility === 'hidden', author: text(post.authorName, 120),
    })
    res.json({ ok: true, removed: { comments, likes }, dreamMadePrivate })
  })

  // ── Activity log ──
  router.get('/log', adminOnly, async (req, res) => {
    const limit = clampInt(req.query.limit, 1, 100, 40)
    const q = await after(db.collection('admin_log').orderBy('at', 'desc'), db.collection('admin_log'), req.query.before)
    const snap = await q.limit(limit + 1).get()
    const page = snap.docs.slice(0, limit)
    res.json({ entries: page.map(logEntry), nextBefore: snap.size > limit ? page.at(-1).id : null })
  })

  // ── Errors (backend/errors.js) ──
  router.get('/errors', adminOnly, async (req, res) => {
    const days = [1, 7, 14, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 7
    const rows = await errors.recent(Math.max(days, 14))
    keep(errors.forgetOld().catch(err => console.error('[errors] old ones not cleared:', err?.message)))
    res.json(summarize(rows, { days }))
  })

  addStatsRoutes(router, { db, adminOnly, audit, HttpError, scanAccounts, loadProfiles, loadSeen, personRow, orNull, guide, costs, plans, tryReading, tiers: TIERS })
  addFunnelRoute(router, { db, adminOnly, scanAccounts, loadProfiles, orNull, tiers: TIERS })

  router.use((_req, res) => res.status(404).json({ error: 'not_found' }))

  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra })
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' })
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' })
    if (isNotFound(err)) return res.status(404).json({ error: 'not_found' })
    console.error(`[admin] ${req.method} ${req.originalUrl} failed:`, err)
    if (errors) {
      res.locals.errorKept = true
      keep(errors.server(err, { route: `/admin/api${req.route?.path ?? req.path}`, method: req.method, status: 500, uid: req.staff?.uid, ua: req.get('user-agent') }))
    }
    res.status(500).json({ error: needsIndex(err) ? 'needs_index' : 'server_error' })
  })

  app.use('/admin/api', router)
  return router
}
