/**
 * GET /admin/api/funnel?days=7|30|90
 *
 * The way from a new account to somebody the reader knows, for the people who joined in these days: how many got to
 * each step. And over everybody: how often each school of dream reading was right, by their answers under it.
 *
 * Privacy: counts and dates only. From somebody's private settings it reads three fields, never a word they said:
 * when they finished the welcome, and how many times they tapped each answer under readings.
 */
import { ALL_SCHOOLS } from './lenses.js'
import { SKILLS } from './schools/skills.js'

const DAY = 864e5
const RANGES = [7, 30, 90]
const num = v => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
/** Dreams told before the counters can compare anything (src/lib/series.ts ENOUGH_DREAMS) */
export const KNOWN_AFTER = 10

/** The steps in order. `test` looks at one person's numbers. */
export const STEPS = [
  { key: 'joined', test: () => true },
  { key: 'met', test: p => p.met },
  { key: 'told', test: p => p.dreams > 0 },
  // The reader's opening line is one turn per dream, so more turns than dreams means they answered
  { key: 'answered', test: p => p.turns > p.dreams },
  { key: 'read', test: p => p.readings > 0 },
  { key: 'judged', test: p => p.answers > 0 },
  { key: 'returned', test: p => p.nights > 1 },
  { key: 'known', test: p => p.dreams >= KNOWN_AFTER },
  { key: 'pays', test: p => p.pays },
]

const inGroups = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

export function addFunnelRoute(router, { db, adminOnly, scanAccounts, loadProfiles, orNull, tiers }) {
  router.get('/funnel', adminOnly, async (req, res) => {
    const range = RANGES.includes(Number(req.query.days)) ? Number(req.query.days) : 30
    const now = Date.now()
    const from = new Date(now - (range - 1) * DAY).toISOString().slice(0, 10)
    const since = name => db.collection(name).where('day', '>=', from).get()
    const [{ accounts, truncated }, profiles, dreams, chats, readings, skies] = await Promise.all([
      scanAccounts(), loadProfiles(),
      orNull(() => db.collectionGroup('dreams').where('createdAt', '>=', from).select('createdAt').get()),
      since('chat_usage'), since('analysis_usage'), since('astro_usage'),
    ])
    const settings = new Map()
    for (const group of inGroups(accounts.map(a => a.uid), 200)) {
      const docs = await db.getAll(...group.map(uid => db.doc(`users/${uid}/private/settings`)), { fieldMask: ['onboardedAt', 'profile.fits'] })
      docs.forEach((d, i) => settings.set(group[i], d.exists ? d.data() : {}))
    }

    const people = new Map()
    for (const a of accounts) {
      const joined = Date.parse(a.metadata?.creationTime ?? '') || 0
      if (joined < Date.parse(from)) continue
      const s = settings.get(a.uid) ?? {}
      const fits = Object.values(s.profile?.fits ?? {})
      people.set(a.uid, {
        met: Boolean(s.onboardedAt), dreams: 0, days: new Set(), turns: 0, readings: 0,
        answers: fits.reduce((n, f) => n + num(f?.yes) + num(f?.no) + num(f?.anybody), 0),
        pays: tiers.has(profiles.get(a.uid)?.tier) && profiles.get(a.uid).tier !== 'tester',
      })
    }
    for (const d of dreams?.docs ?? []) {
      const p = people.get(d.ref.parent.parent?.id)
      if (p) { p.dreams += 1; p.days.add(String(d.get('createdAt')).slice(0, 10)) }
    }
    const add = (docs, key) => docs.docs.forEach(d => { const p = people.get(d.get('uid')); if (p) p[key] += num(d.get('count')) })
    add(chats, 'turns'); add(readings, 'readings'); add(skies, 'readings')

    const list = [...people.values()].map(p => ({ ...p, nights: p.days.size }))
    // Null while the index for counting dreams isn't there: unknown, not nobody
    const needsDreams = new Set(['told', 'answered', 'returned', 'known'])
    const right = new Map(ALL_SCHOOLS.map(id => [id, { yes: 0, no: 0, anybody: 0, people: 0 }]))
    for (const s of settings.values()) for (const [id, f] of Object.entries(s.profile?.fits ?? {})) {
      const one = right.get(id)
      if (!one || !(num(f?.yes) + num(f?.no) + num(f?.anybody))) continue
      one.yes += num(f.yes); one.no += num(f.no); one.anybody += num(f.anybody); one.people += 1
    }
    res.json({
      range, from, truncated,
      steps: STEPS.map(({ key, test }) => ({ key, people: !dreams && needsDreams.has(key) ? null : list.filter(test).length })),
      knownAfter: KNOWN_AFTER,
      schools: [...right].map(([id, r]) => ({ id, name: SKILLS[id].label, ...r })).sort((a, b) => (b.yes + b.no + b.anybody) - (a.yes + a.no + a.anybody)),
    })
  })
}
