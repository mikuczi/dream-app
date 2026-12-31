/**
 * Dream Journal — WhatsApp Cloud API ingestion server
 *
 * Flow:
 *  1. Meta sends POST /webhook with voice note event
 *  2. We verify HMAC signature, immediately ACK the sender
 *  3. Download audio from Meta's short-lived URL
 *  4. Transcribe with OpenAI
 *  5. Save dream entry to Firestore
 *  6. Kick off async Claude analysis (patches record when done)
 *  7. Send confirmation reply to user
 */
import './env.js'
import express  from 'express'
import crypto   from 'crypto'
import { waitUntil } from '@vercel/functions'
import { db, adminAuth } from './firebase-admin.js'
import { FieldValue } from 'firebase-admin/firestore'
import { downloadMedia, transcribeAudio } from './transcribe.js'
import { interpretDream }  from './interpret.js'
import { analyzeHandler, readingsLeft } from './analyzeRoute.js'
import { astroHandler, readAgainstSky } from './astroReading.js'
import { oracleHandler, dreamChatHandler, askOracle, talkToDream } from './talk.js'
import { introSplitHandler, splitIntro } from './introSplit.js'
import { dreamTitleHandler, nameDream } from './dreamTitle.js'
import { transcribeHandler, audioBody } from './transcribeRoute.js'
import { forgetImageHandler, imageHandler } from './imageRoute.js'
import { imagineDream } from './imagine.js'
import { anyMakerReady, makeDreamImage } from './pictureMakers.js'
import { forgetDreamImages, keepDreamImage } from './keepImage.js'
import { createPipeline, makeLinkCode, CODE_TTL_MS } from './whatsappPipeline.js'
import { getAllDreams } from './db.js'
import { sendMessage } from './whatsapp.js'
import { registerAdminRoutes, deleteAccount, roleFromClaims } from './adminRoutes.js'
import { createInvites } from './invites.js'
import { closeOwnAccount } from './ownAccount.js'
import { appleVerifiers, createApple } from './apple.js'
import { createActivity } from './activity.js'
import { createAnalytics } from './analytics.js'
import { createCosts } from './costs.js'
import { createGuide } from './readingGuide.js'
import { createPlans } from './plans.js'
import { createPlanRoute } from './planRoute.js'
import { createErrors, watchAnswers } from './errors.js'
import { createWebPush } from './webPush.js'
import webpushLib from 'web-push'

const {
  WHATSAPP_VERIFY_TOKEN,
  WHATSAPP_APP_SECRET,
  PORT = 3000,
} = process.env

const app = express()

// ── CORS ───────────────────────────────────────────────────
// The website, the web app on its own address and on its first one, which stays open for people who
// already use it there, plus the iOS app, whose pages load from capacitor://localhost.
const ALLOWED_ORIGINS = new Set([
  'https://speakwithdreams.com',
  'https://app.speakwithdreams.com',
  'https://speakwithdreams.vercel.app',
  process.env.FRONTEND_URL,
  process.env.ADMIN_URL,            // the admin dashboard (admin/)
  'capacitor://localhost',
  'http://localhost:5173',
  process.env.NODE_ENV !== 'production' && 'http://localhost:5174', // admin dashboard, locally
].filter(Boolean))

app.use((req, res, next) => {
  const origin = req.headers.origin
  if (!process.env.FRONTEND_URL) {
    res.setHeader('Access-Control-Allow-Origin', '*')
  } else if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

// ── Raw body needed for HMAC verification ─────────────────
app.use(express.json({
  verify: (req, _res, buf) => { req.rawBody = buf }
}))

// ── Errors (backend/errors.js): kept in Firestore, shown in the admin dashboard ──
// On Vercel a function stops once it has answered; waitUntil lets the write finish.
const keep = promise => {
  try { waitUntil(promise) } catch { /* outside a request: the promise still runs */ }
  return promise
}
const errors = db && createErrors({ db, verifyToken: async token => adminAuth.verifyIdToken(token) })
if (errors) app.use(watchAnswers(errors, keep))
app.post('/errors', (req, res) => errors ? errors.report(req, res) : res.status(503).json({ error: 'try_again' }))

// ── Health check (Railway uses this) ─────────────────────
// Says which parts have their keys (never the keys), so a deploy can be checked from outside.
app.get('/health', (_req, res) => res.json({
  ok: true,
  readings: Boolean(adminAuth && process.env.ANTHROPIC_API_KEY),
  images: Boolean(adminAuth && anyMakerReady()),
  transcripts: Boolean(adminAuth && process.env.OPENAI_API_KEY), // the app asks this before it relies on /transcribe
  database: Boolean(db),
}))

// ── Webhook verification (GET) ────────────────────────────
app.get('/webhook', (req, res) => {
  const mode      = req.query['hub.mode']
  const token     = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (mode === 'subscribe' && token === WHATSAPP_VERIFY_TOKEN) {
    console.log('[webhook] verified')
    return res.status(200).send(challenge)
  }
  res.sendStatus(403)
})

// ── WhatsApp → journal ─────────────────────────────────────
const today = () => new Date().toISOString().slice(0, 10)
const usageDoc = (uid, day) => db.collection('analysis_usage').doc(`${uid}_${day}`)
/** Every day this person had a reading: [{ day, count }] */
const readingDays = async uid => (await db.collection('analysis_usage').where('uid', '==', uid).select('day', 'count').get()).docs.map(d => d.data())

const verifyToken = token => {
  if (!adminAuth) throw new Error('Firebase Admin not configured')
  return adminAuth.verifyIdToken(token)
}

// ── Premium through the App Store (backend/apple.js) ──────
const apple = db && createApple({
  db,
  verifiers: appleVerifiers({ appAppleId: process.env.APPLE_APP_ID }),
  verifyToken: async token => verifyToken(token),
})
// ── Web push (backend/webPush.js): reminders for the web app on desktop, Android and Home Screen iPhones ──
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY?.trim()
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY?.trim()
if (VAPID_PUBLIC && VAPID_PRIVATE) webpushLib.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || 'https://speakwithdreams.com', VAPID_PUBLIC, VAPID_PRIVATE)
const push = db && createWebPush({
  db,
  verifyToken: token => verifyToken(token),
  isAdmin: decoded => roleFromClaims(decoded) === 'admin',
  send: (subscription, payload) => webpushLib.sendNotification(subscription, payload, { TTL: 4 * 60 * 60, urgency: 'high' }),
  publicKey: VAPID_PUBLIC && VAPID_PRIVATE ? VAPID_PUBLIC : null,
  cronSecret: process.env.CRON_SECRET?.trim(),
})
const pushReady = (req, res, next) => (push && VAPID_PRIVATE ? next() : res.status(503).json({ error: 'try_again' }))
app.get('/push/key', pushReady, (req, res) => push.key(req, res))
app.post('/push/subscribe', pushReady, (req, res) => push.subscribe(req, res))
app.post('/push/unsubscribe', pushReady, (req, res) => push.unsubscribe(req, res))
app.post('/push/test', pushReady, (req, res) => push.test(req, res))
// Vercel Schedules calls this every 15 minutes (vercel.json), with CRON_SECRET
app.post('/push/cron', pushReady, (req, res) => push.cron(req, res))
app.get('/push/cron', pushReady, (req, res) => push.cron(req, res))

app.post('/apple/purchase', (req, res) => apple ? apple.purchase(req, res) : res.status(503).json({ error: 'try_again' }))
app.post('/apple/notifications', (req, res) => apple ? apple.notifications(req, res) : res.status(503).json({ error: 'try_again' }))

// ── Plans (backend/plans.js) ───────────────────────────────
const plans = db && createPlans({ db, FieldValue, syncStore: uid => apple.sync(uid) })
/** The plan as it is now: one given for a set time, or bought from Apple, may have ended since anybody looked. */
const tierOf = async uid => {
  const tier = async () => (await db.collection('users').doc(uid).get()).data()?.tier ?? null
  if (!await tier()) return null
  await plans.settle(uid)
  return tier()
}

// ── Which plan do I have (backend/planRoute.js) ────────────
const myPlan = db && createPlanRoute({ plans, verifyToken: async token => verifyToken(token) })
app.get('/plan', (req, res) => myPlan ? myPlan.show(req, res) : res.status(503).json({ error: 'try_again' }))
app.post('/plan/greeted', (req, res) => myPlan ? myPlan.greeted(req, res) : res.status(503).json({ error: 'try_again' }))

// ── How dreams are read, and what it costs (backend/readingGuide.js, backend/costs.js) ──
const guide = db && createGuide({ db })
const costs = db && createCosts({ db, FieldValue })
const readDream = async (dream, live) => {
  const { version, guide: how } = await guide.current()
  return interpretDream(dream, undefined, { ...live, guide: how, onSpent: spent => costs.reading({ ...spent, version }) })
}

// ── The app was opened (backend/activity.js) ───────────────
const seen = db && createActivity({ db, verifyToken: async token => verifyToken(token), onSeen: uid => plans.settle(uid) })
app.post('/seen', (req, res) => seen ? seen(req, res) : res.status(503).json({ error: 'try_again' }))

// ── Product analytics of our own (backend/analytics.js) ────
// Text bodies too, so a closing page can send its last events with sendBeacon (no preflight).
const analytics = db && createAnalytics({ db, adminAuth, verifyToken: async (token, checkRevoked) => adminAuth.verifyIdToken(token, checkRevoked) })
app.post('/events', express.text({ type: 'text/plain', limit: '64kb' }), (req, res) => analytics ? analytics.collect(req, res) : res.status(503).json({ error: 'try_again' }))
app.get('/analytics/report', (req, res) => analytics ? analytics.report(req, res) : res.status(503).json({ error: 'try_again' }))

// ── Invite a friend (backend/invites.js) ───────────────────
const invites = db && createInvites({
  db,
  verifyToken: async token => verifyToken(token),
  joinedAt: async uid => Date.parse((await adminAuth.getUser(uid)).metadata.creationTime),
  getUsage: readingDays,
})
for (const [method, path, work] of [['get', '/invites', 'show'], ['post', '/invites', 'say'], ['post', '/invites/forget', 'forget']]) {
  app[method](path, (req, res) => invites ? invites[work](req, res) : res.status(503).json({ error: 'try_again' }))
}

/** Every picture made from this person's dreams. Without the picture store there are none to delete. */
const forgetPictures = async uid => process.env.BLOB_READ_WRITE_TOKEN ? forgetDreamImages(uid) : 0

// ── Deleting your own account, everywhere (backend/ownAccount.js) ──
app.post('/account/delete', closeOwnAccount({
  verifyToken: async token => adminAuth.verifyIdToken(token, true),
  remove: uid => deleteAccount({ db, adminAuth, FieldValue, forgetPictures }, uid),
}))

const whatsapp = createPipeline({
  send: sendMessage,
  download: downloadMedia,
  transcribe: async (buffer, mimeType) => {
    const text = await transcribeAudio(buffer, mimeType)
    await costs.voiceNote()
    return text
  },
  interpret: readDream,
  // Meta can deliver the same message twice; only the first delivery is handled.
  claimMessage: async id => {
    try {
      await db.collection('whatsapp_messages').doc(id).create({ at: new Date().toISOString() })
      return true
    } catch (err) {
      if (err.code === 6) return false // ALREADY_EXISTS
      throw err
    }
  },
  findLink: async from => (await db.collection('whatsapp_links').doc(from).get()).data() ?? null,
  saveLink: (from, uid) => db.collection('whatsapp_links').doc(from).set({ uid, linkedAt: new Date().toISOString() }),
  takeCode: code => db.runTransaction(async tx => {
    const ref = db.collection('whatsapp_link_codes').doc(code)
    const snap = await tx.get(ref)
    if (!snap.exists) return null
    tx.delete(ref) // each code works once
    const { uid, expiresAt } = snap.data()
    return expiresAt > Date.now() ? { uid } : null
  }),
  saveDream: (uid, dream) => db.collection('users').doc(uid).collection('dreams').doc(dream.id)
    .set({ ...dream, _updatedAt: FieldValue.serverTimestamp() }),
  updateDream: (uid, id, fields) => db.collection('users').doc(uid).collection('dreams').doc(id)
    .set({ ...fields, _updatedAt: FieldValue.serverTimestamp() }, { merge: true }),
  saveInbox: (from, dream) => db.collection('whatsapp_inbox').doc(dream.id).set({ ...dream, from }),
  takeInbox: async from => {
    const snap = await db.collection('whatsapp_inbox').where('from', '==', from).get()
    const dreams = snap.docs.map(d => { const { from: _from, ...dream } = d.data(); return dream })
    await Promise.all(snap.docs.map(d => d.ref.delete()))
    return dreams
  },
  canRead: async uid => {
    const [tier, used, extra] = await Promise.all([tierOf(uid), readingDays(uid), invites.extra(uid)])
    return readingsLeft(tier, used, today(), extra) > 0
  },
  countRead: uid => usageDoc(uid, today()).set({ uid, day: today(), count: FieldValue.increment(1) }, { merge: true }),
})

app.post('/webhook', (req, res) => {
  // Meta signs every webhook with the app secret. Anything unsigned or wrongly signed is rejected.
  if (!WHATSAPP_APP_SECRET) {
    console.error('[webhook] WHATSAPP_APP_SECRET is not set, so webhooks are refused')
    return res.sendStatus(503)
  }
  const sig = String(req.headers['x-hub-signature-256'] ?? '')
  const expected = 'sha256=' + crypto.createHmac('sha256', WHATSAPP_APP_SECRET).update(req.rawBody ?? '').digest('hex')
  const valid = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  if (!valid) {
    console.warn('[webhook] bad signature')
    return res.sendStatus(401)
  }

  // Reply at once (Meta retries slow webhooks), then do the work.
  res.sendStatus(200)
  if (!db) return console.error('[webhook] Firestore is not configured')
  // Vercel stops a function once it has replied; waitUntil keeps it going until the dream is saved.
  waitUntil(whatsapp.handleWebhook(req.body).catch(err => console.error('[webhook] error:', err)))
})

// Without the server keys, say "not connected" (503) instead of "sign in" (401): the app then
// shows "Dream reading isn't connected yet" rather than asking a signed-in person to sign in.
const needs = (...checks) => (_req, res, next) =>
  checks.every(ok => ok()) ? next() : res.status(503).json({ error: 'not_connected' })
const accounts = () => Boolean(adminAuth && db)

async function accountFromRequest(req) {
  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token || !adminAuth) return null
  // Anonymous accounts are fine: they are how the app works without a login. The number
  // is proven by sending the code from WhatsApp; the account is only where dreams land.
  return adminAuth.verifyIdToken(token).catch(() => null)
}

// The app asks for a code; sending "LINK <code>" from WhatsApp connects that number.
app.post('/whatsapp/link-code', needs(accounts), async (req, res) => {
  const account = await accountFromRequest(req)
  if (!account) return res.status(401).json({ error: 'sign_in_required' })
  const code = makeLinkCode()
  const expiresAt = Date.now() + CODE_TTL_MS
  await db.collection('whatsapp_link_codes').doc(code).set({ uid: account.uid, expiresAt })
  res.json({ code, expiresAt })
})

// Whether this account has a WhatsApp number connected.
app.get('/whatsapp/status', needs(accounts), async (req, res) => {
  const account = await accountFromRequest(req)
  if (!account) return res.status(401).json({ error: 'sign_in_required' })
  const snap = await db.collection('whatsapp_links').where('uid', '==', account.uid).limit(1).get()
  res.json({ connected: !snap.empty })
})

// Old phone-number registration: replaced by link codes, because it let anyone claim any number.
app.post('/register', (_req, res) => res.status(410).json({ error: 'use_link_code' }))

// ── Debug: list WhatsApp dreams (old collection). Only with ADMIN_TOKEN. ──
app.get('/dreams', async (req, res) => {
  const admin = process.env.ADMIN_TOKEN
  const said = crypto.createHash('sha256').update(String(req.headers.authorization ?? '')).digest()
  const right = crypto.createHash('sha256').update(`Bearer ${admin}`).digest()
  if (!admin || !crypto.timingSafeEqual(said, right)) return res.sendStatus(404)
  res.json(await getAllDreams())
})

// ── Dream reading for the app (Claude) ────────────────────
app.post('/analyze', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), analyzeHandler({
  verifyToken: token => {
    if (!adminAuth) throw new Error('Firebase Admin not configured')
    return adminAuth.verifyIdToken(token)
  },
  getTier: tierOf,
  getUsage: readingDays,
  getExtra: uid => invites.extra(uid),
  addUsage: (uid, day) => db.collection('analysis_usage').doc(`${uid}_${day}`)
    .set({ uid, day, count: FieldValue.increment(1) }, { merge: true }),
  interpret: readDream,
}))

// ── Writing down a dream recorded in the app (OpenAI) ─────
// The dream read against the dreamer's sky (Co-Star style). Counted apart from the dream readings.
const astroDoc = (uid, day) => db.collection('astro_usage').doc(`${uid}_${day}`)
app.post('/astro-reading', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), astroHandler({
  verifyToken: token => adminAuth.verifyIdToken(token),
  getTier: async uid => (await db.collection('users').doc(uid).get()).data()?.tier ?? null,
  getUsage: async (uid, day) => (await astroDoc(uid, day).get()).data()?.count ?? 0,
  addUsage: (uid, day) => astroDoc(uid, day).set({ uid, day, count: FieldValue.increment(1) }, { merge: true }),
  read: (dream, clean) => readAgainstSky(dream, clean),
}))

// The fortune teller in onboarding, and "Talk to your dream" (backend/talk.js). Counted apart from readings.
const talkDoc = (kind, uid, day) => db.collection(`${kind}_usage`).doc(`${uid}_${day}`)
const talkUsage = kind => ({
  getUsage: async (uid, day) => (await talkDoc(kind, uid, day).get()).data()?.count ?? 0,
  addUsage: (uid, day) => talkDoc(kind, uid, day).set({ uid, day, count: FieldValue.increment(1) }, { merge: true }),
})
app.post('/oracle', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), oracleHandler({
  verifyToken: token => adminAuth.verifyIdToken(token),
  ...talkUsage('oracle'),
  ask: input => askOracle(input, undefined, { onSpent: spent => costs.talk(spent) }),
}))
// "Tell me about yourself" split up: a dream told in it goes into the journal when onboarding ends
app.post('/intro-split', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), introSplitHandler({
  verifyToken: token => adminAuth.verifyIdToken(token),
  ...talkUsage('intro'),
  split: input => splitIntro(input, undefined, { onSpent: spent => costs.talk(spent) }),
}))
// Every dream gets its own title right after it is saved, whether or not its chat is opened
app.post('/dream-title', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), dreamTitleHandler({
  verifyToken: token => adminAuth.verifyIdToken(token),
  ...talkUsage('title'),
  name: input => nameDream(input, undefined, { onSpent: spent => costs.talk(spent) }),
}))
app.post('/dream-chat', needs(accounts, () => Boolean(process.env.ANTHROPIC_API_KEY)), dreamChatHandler({
  verifyToken: token => adminAuth.verifyIdToken(token),
  getTier: tierOf,
  ...talkUsage('chat'),
  talk: clean => talkToDream(clean, undefined, { onSpent: spent => costs.talk(spent) }),
}))

const spokenDoc = (uid, day) => db.collection('transcribe_usage').doc(`${uid}_${day}`)
app.post('/transcribe', needs(accounts, () => Boolean(process.env.OPENAI_API_KEY)), audioBody, transcribeHandler({
  verifyToken: token => {
    if (!adminAuth) throw new Error('Firebase Admin not configured')
    return adminAuth.verifyIdToken(token)
  },
  getTier: tierOf,
  getUsage: async (uid, day) => (await spokenDoc(uid, day).get()).data()?.count ?? 0,
  addUsage: (uid, day) => spokenDoc(uid, day).set({ uid, day, count: FieldValue.increment(1) }, { merge: true }),
  transcribe: transcribeAudio,
}))

// ── A picture for a dream (Higgsfield), copied into Firebase Storage ──
const imageDoc = (uid, day) => db.collection('image_usage').doc(`${uid}_${day}`)
app.post('/dream-image', imageHandler({
  configured: () => anyMakerReady() && Boolean(adminAuth),
  verifyToken: token => adminAuth.verifyIdToken(token),
  getTier: tierOf,
  takeExtra: uid => invites.takePicture(uid),
  returnExtra: uid => invites.returnPicture(uid),
  getUsage: async (uid, day) => (await imageDoc(uid, day).get()).data()?.count ?? 0,
  addUsage: (uid, day) => imageDoc(uid, day).set({ uid, day, count: FieldValue.increment(1) }, { merge: true }),
  generate: (dream, opts) => makeDreamImage(dream, { ...opts, imagine: d => imagineDream(d, undefined, { onSpent: spent => costs.talk(spent) }) }),
  keep: keepDreamImage,
}))
app.delete('/dream-image/:dreamId', forgetImageHandler({
  configured: () => Boolean(adminAuth && process.env.BLOB_READ_WRITE_TOKEN),
  verifyToken: token => adminAuth.verifyIdToken(token),
  forget: forgetDreamImages,
}))

// ── Stripe checkout ───────────────────────────────────────
// Requires: STRIPE_SECRET_KEY in env
// Returns a Stripe Checkout session URL for the paid plan, by the year or by the month.
// Not ready to sell yet: the stripe package isn't installed, nothing sets `tier` after a payment,
// and nothing counts the 100 founding places. The app keeps payments closed (VITE_PAYMENTS_OPEN).
app.post('/create-checkout-session', async (req, res) => {
  const { period, userId } = req.body ?? {}
  if (!period || !userId) return res.status(400).json({ error: 'period and userId required' })

  const stripeKey = process.env.STRIPE_SECRET_KEY
  if (!stripeKey) return res.status(503).json({ error: 'Stripe not configured' })

  const Stripe = (await import('stripe')).default
  const stripe = new Stripe(stripeKey)

  const PRICE_IDS = {
    year:  process.env.STRIPE_PRICE_YEAR,  // €49.99
    month: process.env.STRIPE_PRICE_MONTH, // €7.99
  }
  const priceId = PRICE_IDS[period]
  if (!priceId) return res.status(400).json({ error: 'Unknown period' })

  const frontendUrl = process.env.FRONTEND_URL ?? 'https://app.speakwithdreams.com'

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode:                 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${frontendUrl}/?checkout=success`,
      cancel_url:  `${frontendUrl}/?checkout=cancel`,
      metadata: { userId, tier: 'premium', period },
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[stripe] checkout error:', err)
    res.status(500).json({ error: 'Failed to create checkout session' })
  }
})

// ── Admin dashboard API (/admin/api/*): staff only, checked on every request ──
registerAdminRoutes(app, {
  db, adminAuth, FieldValue, forgetPictures,
  ...(db && { plans, guide, costs, errors }),
  keep,
  tryReading: process.env.ANTHROPIC_API_KEY ? (dream, how, onSpent) => interpretDream(dream, undefined, { guide: how, onSpent }) : undefined,
  // The dashboard's "Add 2 pictures" for a shared dream: made and kept like the app's own
  makePicture: !anyMakerReady() ? undefined : async (dream, uid, id) => {
    const { url } = await makeDreamImage({ ...dream, dreamId: `${uid}:${id}` }, { imagine: d => imagineDream(d, undefined, { onSpent: spent => costs.talk(spent) }) })
    return keepDreamImage(url, uid, id)
  },
})

// Anything thrown that no route caught: kept with its stack, and a plain answer.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error(`[server] ${req.method} ${req.originalUrl} failed:`, err)
  const status = Number.isInteger(err?.status) && err.status >= 400 ? err.status : 500
  if (errors && status >= 500) {
    res.locals.errorKept = true
    keep(errors.server(err, { route: req.route?.path ?? req.path, method: req.method, status, ua: req.headers['user-agent'] }))
  }
  if (!res.headersSent) res.status(status).json({ error: status >= 500 ? 'server_error' : 'bad_request' })
})
process.on('unhandledRejection', err => {
  console.error('[server] unhandled rejection:', err)
  if (errors) keep(errors.server(err, { route: '(background)', method: null, status: 500 }))
})

// On Vercel the app is exported and Vercel runs it; anywhere else (Railway, locally) it listens.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[server] listening on http://localhost:${PORT}`)
  })
}

export default app
