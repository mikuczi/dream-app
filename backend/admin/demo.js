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

  auth.tokenFor('demo_admin', DEMO_TOKENS.admin)
  auth.tokenFor('demo_mod', DEMO_TOKENS.moderator)
  auth.tokenFor(people[0].uid, DEMO_TOKENS.member)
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

  const app = express()
  // A little network delay, so loading states look as they will for real.
  app.use('/admin/api', (_req, _res, next) => setTimeout(next, latency[0] + Math.random() * (latency[1] - latency[0])))
  registerAdminRoutes(app, { db, adminAuth: auth, FieldValue: FakeFieldValue })
  return app
}
