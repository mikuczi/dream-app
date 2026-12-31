/**
 * A local demo of the admin API: the real routes (adminRoutes.js) over the in-memory stand-ins,
 * filled with invented people. No Firebase and no network. Every name, email, number and dream
 * here is made up.
 *
 * Used by `npm run demo` in admin/ (mounted inside the Vite dev server) and by
 * `node scripts/admin-demo.js` in backend/ (a standalone server).
 *
 * Demo sign-in tokens: 'demo-admin', 'demo-moderator', 'demo-member' (refused: not staff).
 */
import { readFileSync } from 'node:fs'
import express from 'express'
import { registerAdminRoutes } from '../adminRoutes.js'
import { createCosts } from '../costs.js'
import { createGuide, ORIGINAL } from '../readingGuide.js'
import { createPlans } from '../plans.js'
import { createErrors, fingerprint } from '../errors.js'
import { FakeFirestore, FakeAuth, FakeFieldValue } from './fakes.js'

export const DEMO_TOKENS = { admin: 'demo-admin', moderator: 'demo-moderator', member: 'demo-member' }

const DAY = 86_400_000

// A small seeded random generator, so the demo looks the same on every start.
function random(seed) {
  let a = seed
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PEOPLE = [
  ['Ada Okafor', 'ada'], ['Bruno Silva', 'bruno.s'], ['Chiara Romano', 'chiara'], ['Dmitri Volkov', 'dmitri'],
  ['Elif Yilmaz', 'elif'], ['Felix Wagner', 'felixw'], ['Grace Lin', 'gracelin'], ['Hana Sato', 'hana'],
  ['Ilse de Vries', 'ilse'], ['Jonas Berg', 'jonas'], ['Kofi Mensah', 'kofi'], ['Lena Fischer', 'lena.f'],
  ['Mateo Garcia', 'mateo'], ['Nadia Petrova', 'nadia'], ['Oskar Nowak', 'oskar'], ['Priya Raman', 'priya'],
  ['Quentin Moreau', 'quentin'], ['Rosa Martinez', 'rosa'], ['Sami Laine', 'sami'], ['Tess Murphy', 'tess'],
  ['Uma Iyer', 'uma'], ['Viktor Horvat', 'viktor'], ['Wren Ellis', 'wren'], ['Xiao Chen', 'xiao'],
  ['Yara Khalil', 'yara'], ['Zoe Adams', 'zoe'], ['Marta Kowalska', 'marta'], ['Leo Brandt', 'leo'],
]

const SHARED = [
  ['The library of windows', 'I was walking through a library where every book was a window. Opening one let in the smell of rain from a city I have never visited.', 'peaceful', ['library', 'rain']],
  ['An extra floor', 'My childhood house had an extra floor I had never noticed. The stairs were warm, as if someone had just been sitting on them.', 'strange', ['house', 'stairs']],
  ['Whale at the window', 'A whale swam slowly past the train window. Nobody else in the carriage looked up, and I did not want to be the first to say it.', 'peaceful', ['whale', 'train']],
  ['Moon keypad', 'I kept trying to call my sister, but the keypad was made of tiny moons that changed phase every time I pressed one.', 'anxious', ['phone', 'moon', 'sister']],
  ['Bread on the ice', 'We were baking bread in the middle of a frozen lake. The ice sang every time the oven door opened.', 'joyful', ['lake', 'bread']],
  ['Humming underwater', 'I could breathe underwater, but only while I hummed. The moment I stopped I woke up gasping.', 'scary', ['water', 'breath']],
  ['The fox in the raincoat', 'A fox in a yellow raincoat handed me a key and told me I was late for my own birthday.', 'joyful', ['fox', 'key']],
  ['Town rearranged', 'The streets of my town had been rearranged overnight like furniture. I found my front door on the beach.', 'strange', ['town', 'beach']],
  ['A class of me', 'I was teaching a class, but every student was me at a different age. The youngest kept asking why.', 'strange', ['school', 'self']],
  ['Low flight', 'I was flying, but only a metre above a field of sunflowers that turned to follow me.', 'joyful', ['flying', 'sunflowers']],
  ['Sideways elevator', 'The elevator only went sideways, and every floor was a different decade.', 'strange', ['elevator', 'time']],
  ['Paper storm', 'A storm was coming, but it was made of paper. I spent the whole dream folding it into cranes.', 'peaceful', ['storm', 'paper']],
  ['The rewriting departure board', 'I ran through an airport for a flight to a city that does not exist. The departure board kept rewriting itself.', 'anxious', ['airport', 'travel']],
  ['Teeth into birds', 'My teeth fell out one by one, and each turned into a small white bird and flew off.', 'scary', ['teeth', 'birds']],
  ['Grandmother\'s clocks', 'My grandmother was making tea and told me the clocks in her house run on the stories we tell.', 'peaceful', ['grandmother', 'clocks']],
  ['The sleeping office', 'A door at the back of my wardrobe opened onto my office, where everyone was asleep at their desks.', 'strange', ['office', 'door']],
]

const COMMENTS = ['This gave me chills', 'I have had almost this exact dream', 'So vivid', 'Beautiful', 'What do you think it means?', 'The ending!', 'I love this one']

export async function seedDemo(db, auth, { now = Date.now() } = {}) {
  const rnd = random(20261218)
  const pick = list => list[Math.floor(rnd() * list.length)]
  const iso = ms => new Date(ms).toISOString()
  const day = ms => iso(ms).slice(0, 10)
  const put = (path, data) => db.doc(path).set(data)

  // Staff
  auth.addUser({ uid: 'demo_admin', email: 'you@example.com', displayName: 'You (demo admin)', createdAt: now - 140 * DAY, lastActiveAt: now - 3600_000, claims: { admin: true, role: 'admin' } })
  auth.addUser({ uid: 'demo_mod', email: 'noor@example.com', displayName: 'Noor Haddad', createdAt: now - 96 * DAY, lastActiveAt: now - 2 * DAY, claims: { role: 'moderator' } })
  await put('users/demo_admin', { name: 'You (demo admin)', username: 'you', email: 'you@example.com', zodiacSign: 'scorpio' })
  await put('users/demo_mod', { name: 'Noor Haddad', username: 'noor', email: 'noor@example.com', role: 'moderator', zodiacSign: 'libra' })

  const people = []
  PEOPLE.forEach(([name, username], i) => {
    const uid = `demo_${username.replace(/\W/g, '')}`
    // More sign-ups recently, as a young app would have.
    const ageDays = Math.floor((1 - Math.sqrt(rnd())) * 75) + (i % 3)
    const createdAt = now - ageDays * DAY - Math.floor(rnd() * DAY)
    const lastActiveAt = Math.min(now - 600_000, createdAt + Math.floor(rnd() * (now - createdAt)))
    const disabled = i === 21
    auth.addUser({ uid, email: `${username}@example.com`, displayName: name, createdAt, lastSignInAt: lastActiveAt, lastActiveAt, disabled })
    const tier = i % 7 === 2 ? 'premium' : i % 9 === 4 ? 'ai' : null
    people.push({ uid, name, username, createdAt, tier, active: now - lastActiveAt < 9 * DAY })
  })
  for (let i = 0; i < 7; i++) {
    const uid = `demo_anon_${i + 1}`
    const createdAt = now - Math.floor(rnd() * 21 * DAY)
    auth.addUser({ uid, providers: [], createdAt, lastActiveAt: createdAt + Math.floor(rnd() * (now - createdAt)) })
    people.push({ uid, name: null, username: null, createdAt, tier: null, anonymous: true, active: rnd() > 0.4 })
  }

  let posts = 0
  let phone = 10
  for (const p of people) {
    if (!p.anonymous) {
      await put(`users/${p.uid}`, {
        name: p.name, username: p.username, email: `${p.username}@example.com`,
        zodiacSign: pick(['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']),
        ...(p.tier ? { tier: p.tier } : {}),
      })
    }
    const linked = !p.anonymous ? rnd() < 0.3 : rnd() < 0.5
    if (linked) {
      await put(`whatsapp_links/491510000${String(phone++).padStart(3, '0')}`, { uid: p.uid, linkedAt: iso(p.createdAt + DAY) })
    }
    const dreams = Math.floor(rnd() * (p.anonymous ? 6 : 34))
    for (let d = 0; d < dreams; d++) {
      const at = p.createdAt + Math.floor(rnd() * (now - p.createdAt))
      const id = `${p.uid}_d${d}`
      const r = rnd()
      const visibility = p.anonymous || r < 0.8 ? 'private' : r < 0.91 ? 'circle' : 'public'
      const source = linked && rnd() < 0.35 ? 'whatsapp' : 'app'
      if (visibility === 'private') {
        await put(`users/${p.uid}/dreams/${id}`, { id, title: 'Private dream', transcript: 'Private dream text. The admin never shows this.', visibility, source, createdAt: iso(at) })
        continue
      }
      const [title, text, mood, tags] = SHARED[posts % SHARED.length]
      posts++
      await put(`users/${p.uid}/dreams/${id}`, { id, title, transcript: text, mood, tags, visibility, source, createdAt: iso(at) })
      const likes = Math.floor(rnd() * 9)
      const comments = Math.floor(rnd() * 4)
      await put(`feed/${id}`, {
        id, dreamId: id, authorId: p.uid, authorName: p.name ?? 'Dreamer', title, transcript: text, mood, tags, visibility,
        inStory: now - at < DAY, createdAt: iso(at), likeCount: likes, commentCount: comments,
      })
      // Like docs as the app writes them (feed/{post}/likes/{uid}), picked without using rnd() so the rest stays the same.
      const fans = people.filter(x => !x.anonymous && x.uid !== p.uid)
      for (let l = 0; l < likes; l++) {
        const fan = fans[(posts * 7 + l) % fans.length]
        await put(`feed/${id}/likes/${fan.uid}`, { createdAt: iso(at + (l + 1) * 1800_000) })
      }
      for (let c = 0; c < comments; c++) {
        const by = pick(people.filter(x => !x.anonymous && x.uid !== p.uid))
        await put(`feed/${id}/comments/c${c}`, { id: `c${c}`, userId: by.uid, userName: by.name, text: pick(COMMENTS), createdAt: iso(at + (c + 1) * 3600_000) })
      }
    }
    if (p.active) {
      for (let back = 0; back < 7; back++) {
        const n = Math.floor(rnd() * (p.tier ? 6 : 3.4))
        if (n) await put(`analysis_usage/${p.uid}_${day(now - back * DAY)}`, { uid: p.uid, day: day(now - back * DAY), count: n })
      }
    }
  }

  // One post already hidden by the moderator.
  const feed = await db.collection('feed').where('visibility', '==', 'public').orderBy('createdAt', 'desc').limit(4).get()
  const hide = feed.docs[3]
  if (hide) {
    await hide.ref.update({
      visibility: 'hidden',
      moderation: { hiddenFrom: 'public', hiddenAt: iso(now - 2 * DAY), hiddenBy: { uid: 'demo_mod', email: 'noor@example.com' }, reason: 'Names a real person' },
    })
  }

  await put('config/whitelist', {
    mode: 'invite',
    emails: ['you@example.com', 'noor@example.com', 'ada@example.com', 'chiara@example.com', 'hana@example.com', 'kofi@example.com', 'priya@example.com', 'sam@example.com', 'jules@example.com'],
    updatedAt: iso(now - 10 * DAY),
    updatedBy: { uid: 'demo_admin', email: 'you@example.com' },
  })

  const log = [
    [41, 'demo_admin', 'access.update', { type: 'access', id: 'whitelist', label: 'Early access' }, null, { mode: { from: 'open', to: 'invite' }, added: ['you@example.com', 'noor@example.com', 'ada@example.com'], removed: [], listSize: 3 }],
    [30, 'demo_admin', 'user.role', { type: 'user', id: 'demo_mod', label: 'noor@example.com' }, 'demo_mod', { from: 'user', to: 'moderator' }],
    [10, 'demo_admin', 'access.update', { type: 'access', id: 'whitelist', label: 'Early access' }, null, { added: ['chiara@example.com', 'hana@example.com', 'kofi@example.com', 'priya@example.com', 'sam@example.com', 'jules@example.com'], removed: [], listSize: 9 }],
    [6, 'demo_admin', 'user.tier', { type: 'user', id: people[2].uid, label: `${people[2].username}@example.com` }, people[2].uid, { from: null, to: 'premium' }],
    [4, 'demo_admin', 'user.disable', { type: 'user', id: people[21].uid, label: `${people[21].username}@example.com` }, people[21].uid, {}],
  ]
  if (hide) {
    const h = hide.data()
    log.push([2, 'demo_mod', 'wall.hide', { type: 'post', id: hide.id, label: h.title }, h.authorId, { from: 'public', reason: 'Names a real person', author: h.authorName }])
  }
  for (const [daysAgo, actor, action, target, targetUid, details] of log) {
    const who = actor === 'demo_admin' ? { uid: 'demo_admin', email: 'you@example.com', role: 'admin' } : { uid: 'demo_mod', email: 'noor@example.com', role: 'moderator' }
    await db.collection('admin_log').add({ at: iso(now - daysAgo * DAY), action, actor: who, target, targetUid, details })
  }

  await seedUse(db, people, { now, iso, day, put })

  auth.tokenFor('demo_admin', DEMO_TOKENS.admin)
  auth.tokenFor('demo_mod', DEMO_TOKENS.moderator)
  auth.tokenFor(people[0].uid, DEMO_TOKENS.member)
}

/** Plans, visits and costs. It has its own random numbers, so the people and dreams above stay the same. */
async function seedUse(db, people, { now, iso, day, put }) {
  const rnd = random(77)
  const at = i => people[i].uid

  // Plans: bought in the App Store, on the web, with a test account, and given by hand
  const store = (i, { shop = 'apple', year = false, since, until, ...more }) => put(`${shop}_subscriptions/demo_${i}`, {
    uid: at(i), since: now - since * DAY, until: now + until * DAY, renews: true, ...more,
    ...(shop === 'apple' ? { productId: `com.speakwithdreams.premium.${year ? 'year' : 'month'}`, environment: more.environment ?? 'Production' } : { period: year ? 'year' : 'month' }),
  })
  await store(4, { since: 41, until: 19 })
  await store(9, { since: 25, until: 6, renews: false })
  await store(13, { since: 12, until: 353, year: true })
  await store(16, { shop: 'stripe', since: 8, until: 357, year: true })
  await store(23, { since: 3, until: 27, environment: 'Sandbox' })
  await store(5, { since: 48, until: -17 })
  await store(8, { since: 20, until: -14, revoked: true })
  const byHand = { by: { uid: 'demo_admin', email: 'you@example.com' } }
  await put(`plan_grants/${at(2)}`, { uid: at(2), tier: 'premium', at: iso(now - 6 * DAY), until: now + 24 * DAY, greetedAt: iso(now - 5 * DAY), label: `${people[2].username}@example.com`, ...byHand })
  await put(`plan_grants/${at(7)}`, { uid: at(7), tier: 'tester', at: iso(now - 15 * DAY), until: null, label: `${people[7].username}@example.com`, ...byHand })
  await put(`users/${at(7)}`, { ...(await db.doc(`users/${at(7)}`).get()).data(), tier: 'tester' })

  // Who opened the app, where, and with which version
  const COUNTING = 45
  for (const [i, p] of people.entries()) {
    if (i === 21 || i === 26) continue // still on a version that doesn't say so
    const where = p.anonymous || i % 5 === 3 ? ['ios'] : i % 6 === 0 ? ['web', 'ios'] : ['web']
    const joined = Math.floor((now - p.createdAt) / DAY)
    const stops = p.active ? 0 : Math.floor(joined * rnd())
    const habit = 0.25 + rnd() * 0.6
    const seen = {}
    for (let back = Math.min(joined, COUNTING); back >= stops; back--) {
      if (rnd() > habit && back !== stops) continue
      const on = where.filter(() => where.length === 1 || rnd() < 0.7)
      if (!on.length) continue
      const d = day(now - back * DAY)
      const record = { uid: p.uid, day: d }
      for (const w of on) {
        record[w] = true
        record[`${w}Version`] = w === 'ios' ? (back > 9 || i % 4 === 1 ? '1.0 (1)' : '1.0 (2)') : back > 5 ? '2026-12-10' : '2026-12-28'
        seen[w] = d; seen[`${w}Version`] = record[`${w}Version`]
        seen.last = seen[w]
        seen.first ??= seen[w]
      }
      await put(`app_activity/${p.uid}_${d}`, record)
    }
    if (seen.last) await put(`app_seen/${p.uid}`, { uid: p.uid, ...seen })
  }

  for (const [i, by, done] of [[11, 0, true], [18, 0, true], [24, 3, true], [27, 12, false]]) {
    await put(`invites/${at(i)}`, { by: at(by), byName: people[by].name, status: done ? 'done' : 'waiting', at: iso(now - (3 + i) * DAY) })
  }

  // The instructions, changed twice
  const guides = [
    { ...ORIGINAL, voice: ORIGINAL.voice.replace('50 to 90 words.', '40 to 70 words.') },
    { ...ORIGINAL, voice: ORIGINAL.voice.replace('50 to 90 words.', '40 to 70 words.'), question: 'one open question the dreamer could carry through today, in at most 15 words.' },
  ]
  for (const [i, guide] of guides.entries()) {
    const record = { version: i + 1, guide, note: ['Shorter readings', 'A shorter question at the end'][i], at: iso(now - [18, 5][i] * DAY), by: byHand.by }
    await put(`reading_guide/v${i + 1}`, record)
    if (i === guides.length - 1) await put('reading_guide/live', record)
  }

  // The welcome, talking to the reader, and yes or no under its readings
  const luck = random(5)
  const RIGHT = { jungian: 0.62, freudian: 0.5, symbolic: 0.44, continuity: 0.78, adlerian: 0.7, gestalt: 0.6, neuroscience: 0.66, existential: 0.58, narrative: 0.55 }
  for (const [i, p] of people.entries()) {
    if (luck() < 0.12) continue
    const fits = {}
    for (const [school, right] of Object.entries(RIGHT)) {
      if (p.anonymous || luck() > 0.28) continue
      const f = fits[school] = { yes: 0, no: 0, anybody: 0 }
      for (let n = 1 + Math.floor(luck() * 7); n > 0; n--) f[luck() < right ? 'yes' : luck() < 0.4 ? 'anybody' : 'no'] += 1
    }
    await put(`users/${p.uid}/private/settings`, { onboardedAt: p.createdAt + 200_000, profile: { about: 'Never shown here.', fits } })
    if (i % 4 === 3) continue
    for (let back = Math.min(60, Math.floor((now - p.createdAt) / DAY)); back >= 0; back--) {
      if (luck() < 0.3) await put(`chat_usage/${p.uid}_${day(now - back * DAY)}`, { uid: p.uid, day: day(now - back * DAY), count: 1 + Math.floor(luck() * 7) })
    }
  }

  // Readings, pictures and recordings, and what they cost. Measuring began 24 days ago.
  const dreamers = people.filter(p => !p.anonymous)
  for (let back = 45; back >= 0; back--) {
    const d = day(now - back * DAY)
    let readings = 0
    for (const [i, p] of dreamers.entries()) {
      if (p.createdAt > now - back * DAY) continue
      const doc = await db.doc(`analysis_usage/${p.uid}_${d}`).get()
      if (doc.exists) readings += doc.data().count
      else if (back > 6 && rnd() < 0.55) {
        const n = 1 + Math.floor(rnd() * (p.tier ? 4 : 2.6))
        await put(`analysis_usage/${p.uid}_${d}`, { uid: p.uid, day: d, count: n })
        readings += n
      }
      if (rnd() < (p.tier ? 0.3 : 0.07)) await put(`image_usage/${p.uid}_${d}`, { uid: p.uid, day: d, count: 1 + Math.floor(rnd() * 2) })
      if (i % 3 === 0 && rnd() < 0.2) await put(`transcribe_usage/${p.uid}_${d}`, { uid: p.uid, day: d, count: 1 })
    }
    if (back > 24) continue
    const version = back > 18 ? 0 : back > 5 ? 1 : 2
    const out = [2050, 1800, 1700][version] * (0.94 + rnd() * 0.12)
    const each = (940 * 4 + out * 20) / 1e6 // the price of Opus 5.5
    const failed = rnd() < 0.15 ? 1 : 0
    const tries = back === 18 ? 8 : back === 5 ? 5 : 0
    await put(`ai_costs/${d}`, {
      day: d, readings, readingUsd: readings * each, failed, failedUsd: failed * each, tries, tryUsd: tries * each, notes: Math.floor(rnd() * 3),
      tokensIn: (readings + failed + tries) * 940, tokensOut: (readings + failed + tries) * out, versions: { [`v${version}`]: { n: readings, usd: readings * each } },
    })
  }
}

/** Stands in for Claude: always the same invented reading, marked as made up. */
async function madeUpReading(_dream, guide, onSpent) {
  await new Promise(done => setTimeout(done, 1200))
  await onSpent({ model: guide.model, usage: { input_tokens: 940, output_tokens: { low: 1100, medium: 1700, high: 2900 }[guide.effort] }, ok: true, madeUp: true })
  return {
    title: 'Small white birds',
    mood: 'strange',
    tags: ['teeth', 'birds', 'school', 'mother'],
    interpretations: [
      { framework: 'jungian', text: 'Something you thought you were losing leaves the room alive. The birds may point to a part of you that no longer wants to be held in place, and the old school to where you first learned to keep it quiet.' },
      { framework: 'freudian', text: 'One way to read this is an old worry about being seen while something falls apart. Your mother counts instead of helping, which may be how that worry sounded when you were small.' },
      { framework: 'symbolic', text: 'Teeth have long stood for strength and for family, and birds for messages and for leaving. Here the first turns into the second. What goes may be going somewhere.' },
      { framework: 'neuroscience', text: 'Research suggests that dreams often replay a feeling and not an event. Embarrassment without pain could be the day’s small worries, sorted while you slept.' },
      { framework: 'narrative', text: 'The story starts with a loss and ends with an open window. Nobody closes it. You may be telling yourself that not everything that slips away has to be caught.' },
    ],
    reflection: 'What would you let fly today if nobody was counting?',
    supportNote: '',
  }
}

/** The demo as an Express app that serves /admin/api. */
export async function createDemoApp({ latency = [120, 320] } = {}) {
  const projectIndexes = JSON.parse(readFileSync(new URL('../../firestore.indexes.json', import.meta.url), 'utf8'))
  // The collection-group indexes the README recommends, so every number shows.
  const scope = queryScope => ({ order: 'ASCENDING', queryScope })
  const db = new FakeFirestore({
    indexes: {
      indexes: projectIndexes.indexes ?? [],
      fieldOverrides: [
        ...(projectIndexes.fieldOverrides ?? []),
        { collectionGroup: 'dreams', fieldPath: 'createdAt', indexes: [scope('COLLECTION'), scope('COLLECTION_GROUP')] },
        { collectionGroup: 'comments', fieldPath: 'userId', indexes: [scope('COLLECTION'), scope('COLLECTION_GROUP')] },
        { collectionGroup: 'circles', fieldPath: 'memberIds', indexes: [{ arrayConfig: 'CONTAINS', queryScope: 'COLLECTION_GROUP' }] },
      ],
    },
  })
  const auth = new FakeAuth()
  await seedDemo(db, auth)
  await seedErrors(db)

  const app = express()
  // A little network delay, so loading states look as they will for real.
  app.use('/admin/api', (_req, _res, next) => setTimeout(next, latency[0] + Math.random() * (latency[1] - latency[0])))
  const errors = createErrors({ db })
  // The demo's own errors land in the dashboard too, so a test error can be seen there.
  app.post('/errors', express.json(), (req, res) => errors.report(req, res))
  registerAdminRoutes(app, {
    db, adminAuth: auth, FieldValue: FakeFieldValue, errors,
    plans: createPlans({ db, FieldValue: FakeFieldValue }),
    guide: createGuide({ db }),
    costs: createCosts({ db, FieldValue: FakeFieldValue }),
    tryReading: madeUpReading,
  })
  return app
}

/** Invented errors from the last two weeks, so the Errors page has something to show. */
export async function seedErrors(db, { now = Date.now() } = {}) {
  const rnd = random(20261229)
  const KINDS = [
    { w: 9, source: 'app', kind: 'promise', message: "Failed to fetch", stack: 'TypeError: Failed to fetch\n    at analyzeDream (https://speakwithdreams.com/assets/analyze-Bx81kq2a.js:1:2207)\n    at async onRead (https://speakwithdreams.com/assets/DreamDetailScreen-Dk2LqP0a.js:1:9120)', page: '/app' },
    { w: 5, source: 'app', kind: 'error', message: "TypeError: Cannot read properties of undefined (reading 'tags')", stack: "TypeError: Cannot read properties of undefined (reading 'tags')\n    at SymbolsScreen (https://speakwithdreams.com/assets/SymbolsScreen-C2mQ9s1d.js:1:4410)\n    at renderWithHooks (https://speakwithdreams.com/assets/react-B2dwjR_T.js:1:51230)", page: '/app' },
    { w: 3, source: 'app', kind: 'react', message: 'Minified React error #310', stack: 'Error: Minified React error #310\n    at WrappedScreen (https://speakwithdreams.com/assets/WrappedScreen-DuaPO4AZ.js:1:9921)', page: '/app' },
    { w: 2, source: 'app', kind: 'promise', message: 'NotAllowedError: Permission denied', stack: 'NotAllowedError: Permission denied\n    at startRecording (https://speakwithdreams.com/assets/index-peSMKfj-.js:1:88211)', page: '/app' },
    { w: 4, source: 'server', kind: 'http', message: 'reading_upstream', route: '/analyze', method: 'POST', status: 502 },
    { w: 2, source: 'server', kind: 'server', message: "Cannot read properties of null (reading 'uid')", stack: "TypeError: Cannot read properties of null (reading 'uid')\n    at /var/task/backend/imageRoute.js:88:31\n    at Layer.handle (/var/task/backend/node_modules/express/lib/router/layer.js:95:5)", route: '/dream-image', method: 'POST', status: 500 },
    { w: 1, source: 'server', kind: 'http', message: 'not_connected', route: '/transcribe', method: 'POST', status: 503 },
    { w: 1, source: 'admin', kind: 'error', message: "TypeError: Cannot read properties of undefined (reading 'length')", stack: "TypeError: Cannot read properties of undefined (reading 'length')\n    at Weeks (https://speakwithdreams-admin.vercel.app/assets/index-a1B2c3D4.js:1:30211)", page: '/' },
  ]
  const total = KINDS.reduce((n, k) => n + k.w, 0)
  const pick = () => { let r = rnd() * total; return KINDS.find(k => (r -= k.w) < 0) ?? KINDS[0] }
  const UAS = [
    ['Safari 18', 'iOS'], ['iOS app', 'iOS'], ['Chrome 131', 'Android'], ['Chrome 131', 'macOS'], ['Safari 18', 'macOS'], ['Firefox 133', 'Windows'],
  ]
  const uids = ['demo_ada', 'demo_bruno', 'demo_chiara', 'demo_elif', 'demo_hana', 'demo_kofi', 'demo_lena', null, null]
  for (let i = 0; i < 140; i++) {
    const k = pick()
    // More errors lately, with a bump three days ago.
    const ago = Math.floor(rnd() ** 1.6 * 14 * DAY) + (rnd() < 0.15 ? 3 * DAY - Math.floor(rnd() * DAY) : 0)
    const at = new Date(now - Math.min(ago, 14 * DAY - 60_000))
    const [browser, os] = k.source === 'server' ? ['Server', null] : UAS[Math.floor(rnd() * UAS.length)]
    const row = {
      source: k.source, kind: k.kind, message: k.message, stack: k.stack ?? null, page: k.page ?? k.route,
      route: k.route ?? null, method: k.method ?? null, status: k.status ?? null, browser, os,
      platform: k.source === 'app' ? (browser === 'iOS app' ? 'ios' : 'web') : null, version: k.source === 'app' ? '0.9.4' : null,
      uid: k.source === 'admin' ? 'demo_admin' : uids[Math.floor(rnd() * uids.length)],
    }
    await db.collection('app_errors').add({ ...row, at: at.toISOString(), day: at.toISOString().slice(0, 10), fingerprint: fingerprint(row) })
  }
}
