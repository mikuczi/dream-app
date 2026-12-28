/**
 * The numbers and the reading instructions in the admin dashboard. Admins only, under /admin/api:
 *
 *   GET  /subscriptions               who has a plan, where it's from and when it ends
 *   GET  /analytics?days=7|30|90      growth and return, money, what gets used, what the AI costs
 *   GET  /readings                    how dreams are read now, every version, and what a reading costs
 *   POST /readings/try     { guide, dream }        one real reading with a draft; nothing is saved
 *   POST /readings/publish { guide, from, note }   makes a draft the version everybody gets
 *
 * Privacy: only counts, dates and names of accounts. From people's dreams it reads the date and whether
 * they came from WhatsApp, never a word of them.
 */
import { ESTIMATE, costOf } from './aiPrices.js'
import { describeEnded, describePlan, PRICES, storeRuns } from './plans.js'
import { checkGuide, EFFORTS, FIXED, LENSES, MODELS, ORIGINAL, sameGuide } from './readingGuide.js'
import { InterpretError } from './interpret.js'

const DAY = 864e5
const RANGES = [7, 30, 90]
const TRIES_A_DAY = 40 // each one costs money
const MAX_TRY_CHARS = 6000
const isoDay = ms => new Date(ms).toISOString().slice(0, 10)
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const sum = (list, pick) => list.reduce((n, x) => n + pick(x), 0)
const daysUntil = (n, now) => Array.from({ length: n }, (_, i) => isoDay(now - (n - 1 - i) * DAY))
const STATUS = { busy: 503, config: 503, upstream: 502, refusal: 422, bad_output: 502 }

/**
 * What the AI cost on each of these days. Readings are measured (costs.js); a reading from before measuring
 * began, pictures and recordings are counted and multiplied by an estimate.
 */
export async function costDays(db, days) {
  const from = days[0]
  const since = name => db.collection(name).where('day', '>=', from).get().then(s => s.docs.map(d => d.data()))
  const [measured, readings, pictures, recordings] = await Promise.all(['ai_costs', 'analysis_usage', 'image_usage', 'transcribe_usage'].map(since))

  const read = sum(measured, d => num(d.readings))
  const perReading = read ? sum(measured, d => num(d.readingUsd)) / read : ESTIMATE.reading
  const perDay = new Map(days.map(day => [day, {
    day, readings: 0, pictures: 0, recordings: 0, readingUsd: 0, pictureUsd: 0, recordingUsd: 0, failedUsd: 0, tryUsd: 0, tries: 0, failed: 0,
  }]))
  const people = new Map()
  const count = (docs, kind) => docs.forEach(d => {
    const day = perDay.get(d.day)
    if (!day || !d.uid) return
    day[kind] += num(d.count)
    const one = people.get(d.uid) ?? { uid: d.uid, readings: 0, pictures: 0, recordings: 0 }
    one[kind] += num(d.count)
    people.set(d.uid, one)
  })
  count(readings, 'readings'); count(pictures, 'pictures'); count(recordings, 'recordings')

  const records = new Map(measured.map(d => [d.day, d]))
  for (const day of perDay.values()) {
    const m = records.get(day.day) ?? {}
    day.readings = Math.max(day.readings, num(m.readings)) // counts go when an account is deleted, costs don't
    day.recordings += num(m.notes)
    day.readingUsd = num(m.readingUsd) + (day.readings - num(m.readings)) * perReading
    day.pictureUsd = day.pictures * ESTIMATE.picture
    day.recordingUsd = day.recordings * ESTIMATE.recording
    Object.assign(day, { failedUsd: num(m.failedUsd), failed: num(m.failed), tryUsd: num(m.tryUsd), tries: num(m.tries) })
    day.usd = day.readingUsd + day.pictureUsd + day.recordingUsd + day.failedUsd + day.tryUsd
  }
  const list = [...perDay.values()]
  const answers = sum(measured, d => num(d.readings) + num(d.failed) + num(d.tries))
  return {
    days: list,
    usd: sum(list, d => d.usd),
    perReading: { usd: perReading, measured: read, tokensIn: answers ? sum(measured, d => num(d.tokensIn)) / answers : null, tokensOut: answers ? sum(measured, d => num(d.tokensOut)) / answers : null },
    measuredSince: measured.map(d => d.day).sort()[0] ?? null,
    people: [...people.values()].map(p => ({
      ...p, usd: p.readings * perReading + p.pictures * ESTIMATE.picture + p.recordings * ESTIMATE.recording,
    })).sort((a, b) => b.usd - a.usd),
    versions: measured.reduce((all, d) => {
      for (const [v, x] of Object.entries(d.versions ?? {})) {
        const one = all[v] ??= { n: 0, usd: 0 }
        one.n += num(x.n); one.usd += num(x.usd)
      }
      return all
    }, {}),
  }
}

/** From the first of this month until today, in UTC. */
export const monthDays = now => daysUntil(new Date(now).getUTCDate(), now)

// ── Growth ──────────────────────────────────────────────────

/** Who came back at least N days after joining, out of everybody who joined at least N days ago. */
const cameBack = (people, now) => [1, 7, 30].map(after => {
  const could = people.filter(p => now - p.joined >= after * DAY)
  return { after, of: could.length, back: could.filter(p => p.lastSeen - p.joined >= after * DAY).length }
})

/** People by the week they joined, and how many were still coming 1, 2, 3… weeks later. Null: too early to say. */
function weekGroups(people, now, weeks = 8) {
  const today = new Date(now)
  const monday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (today.getUTCDay() + 6) % 7)
  return Array.from({ length: weeks }, (_, i) => {
    const start = monday - (weeks - 1 - i) * 7 * DAY
    const joined = people.filter(p => p.joined >= start && p.joined < start + 7 * DAY)
    return {
      week: isoDay(start),
      joined: joined.length,
      stayed: Array.from({ length: weeks - 2 }, (_, k) => {
        const later = (k + 1) * 7 * DAY
        return start + 7 * DAY + later > now ? null : joined.filter(p => p.lastSeen - p.joined >= later).length
      }),
    }
  })
}

// ── Routes ──────────────────────────────────────────────────

/** @param {object} ctx what adminRoutes.js shares: its helpers, and guide, costs, plans, tryReading */
export function addStatsRoutes(router, ctx) {
  const { db, adminOnly, audit, HttpError, scanAccounts, loadProfiles, personRow, loadSeen, orNull, guide, costs, plans, tryReading, tiers } = ctx

  const small = p => ({ uid: p.uid, name: p.name, username: p.username, email: p.email, photoURL: p.photoURL, anonymous: p.anonymous })

  /** Everybody with a plan now, and store plans that ended. */
  async function allPlans(accounts, profiles, now) {
    const [subs, grants] = await Promise.all([plans.bought(), plans.grants()])
    const byUid = Map.groupBy(subs.filter(s => s.uid), s => s.uid)
    const records = new Map(accounts.map(a => [a.uid, a]))
    const uids = new Set([...byUid.keys(), ...grants.keys(), ...[...profiles].filter(([, p]) => tiers.has(p.tier)).map(([uid]) => uid)])
    const rows = []
    for (const uid of uids) {
      if (!records.has(uid) && !profiles.has(uid)) continue
      const profile = profiles.get(uid) ?? {}
      const mine = byUid.get(uid) ?? []
      const plan = describePlan({ tier: tiers.has(profile.tier) ? profile.tier : null, grant: grants.get(uid), subs: mine }, now)
      const over = mine.filter(s => !storeRuns(s, now)).sort((a, b) => b.until - a.until)[0]
      const person = small(personRow(uid, records.get(uid), profile))
      if (plan) rows.push({ person, ...plan })
      else if (over) rows.push({ person, ...describeEnded(over) })
    }
    return { rows, subs }
  }

  function money(rows) {
    const paying = rows.filter(r => r.source !== 'hand' && !r.test && ['running', 'ending', 'late'].includes(r.status))
    const month = paying.filter(r => r.period === 'month').length
    const year = paying.length - month
    const byHand = rows.filter(r => r.source === 'hand' && r.tier !== 'tester').length
    return {
      paying: paying.length, month, year,
      apple: paying.filter(r => r.source === 'apple').length,
      stripe: paying.filter(r => r.source === 'stripe').length,
      eurPerMonth: month * PRICES.month + year * PRICES.year / 12,
      byHand,
      testers: rows.filter(r => r.tier === 'tester').length,
      testPurchases: rows.filter(r => r.test && r.status !== 'ended').length,
      leaving: paying.filter(r => r.status === 'ending').length,
      prices: PRICES,
    }
  }

  router.get('/subscriptions', adminOnly, async (_req, res) => {
    const now = Date.now()
    await plans.settleDue()
    const [{ accounts, truncated }, profiles] = await Promise.all([scanAccounts(), loadProfiles()])
    const { rows, subs } = await allPlans(accounts, profiles, now)
    const order = { late: 0, ending: 1, running: 2, ended: 3, refunded: 3 }
    rows.sort((a, b) => order[a.status] - order[b.status] || (a.until ?? '9').localeCompare(b.until ?? '9') || (a.person.name ?? '').localeCompare(b.person.name ?? ''))
    res.json({ totals: money(rows), everPaid: subs.some(s => !s.test), plans: rows, truncated })
  })

  router.get('/analytics', adminOnly, async (req, res) => {
    const range = RANGES.includes(Number(req.query.days)) ? Number(req.query.days) : 30
    const now = Date.now()
    const days = daysUntil(range, now)
    const from = days[0]
    const start = Date.parse(from)
    const inRange = day => typeof day === 'string' && day.slice(0, 10) >= from
    await plans.settleDue()
    const [{ accounts, truncated }, profiles, seen, activity, firstDay, cost, dreams, wall, links, invites] = await Promise.all([
      scanAccounts(), loadProfiles(), loadSeen(),
      db.collection('app_activity').where('day', '>=', from).get(),
      db.collection('app_activity').orderBy('day').limit(1).get(),
      costDays(db, days),
      // Needs the collection-group index in firestore.indexes.json; null until it's there. Dates only.
      orNull(() => db.collectionGroup('dreams').where('createdAt', '>=', from).select('createdAt', 'source').get()),
      db.collection('feed').where('createdAt', '>=', from).select('authorId').get(),
      db.collection('whatsapp_links').select('uid').get(),
      db.collection('invites').where('at', '>=', from).get(),
    ])
    const { rows } = await allPlans(accounts, profiles, now)

    const people = accounts.map(a => {
      const row = personRow(a.uid, a, profiles.get(a.uid))
      const joined = Date.parse(row.createdAt ?? '') || 0
      return { ...row, joined, lastSeen: Math.max(Date.parse(row.lastActiveAt ?? '') || 0, Date.parse(seen.get(a.uid)?.last ?? '') || 0, joined) }
    })
    const byUid = new Map(people.map(p => [p.uid, p]))

    const signups = new Map(days.map(day => [day, { day, signedIn: 0, anonymous: 0 }]))
    for (const p of people) {
      const bucket = signups.get(p.createdAt?.slice(0, 10))
      if (bucket) bucket[p.anonymous ? 'anonymous' : 'signedIn'] += 1
    }
    const active = new Map(days.map(day => [day, { day, web: 0, ios: 0, both: 0 }]))
    const apps = new Map()
    for (const doc of activity.docs) {
      const d = doc.data()
      const bucket = active.get(d.day)
      if (bucket) bucket[d.web && d.ios ? 'both' : d.ios ? 'ios' : 'web'] += 1
      const one = apps.get(d.uid) ?? { web: false, ios: false }
      apps.set(d.uid, { web: one.web || Boolean(d.web), ios: one.ios || Boolean(d.ios) })
    }
    const versions = new Map()
    for (const s of seen.values()) for (const platform of ['web', 'ios']) {
      if (!inRange(s[platform])) continue
      const key = `${platform} ${s[`${platform}Version`] ?? ''}`
      const one = versions.get(key) ?? { platform, version: s[`${platform}Version`] ?? null, people: 0 }
      one.people += 1
      versions.set(key, one)
    }

    const used = (key, uses, uids) => ({ key, uses, people: new Set(uids).size })
    const usage = kind => used(kind, sum(cost.days, d => d[kind]), cost.people.filter(p => p[kind] > 0).map(p => p.uid))
    const kept = dreams?.docs.map(d => ({ uid: d.ref.parent.parent?.id ?? null, source: d.get('source') })).filter(d => d.uid)
    const linked = new Set(links.docs.map(d => d.get('uid')))
    // Somebody who only sends dreams on WhatsApp never opens the app, and still uses it.
    const usedIt = new Set([...cost.people.map(p => p.uid), ...(kept ?? []).map(d => d.uid)])

    res.json({
      range, from, truncated,
      growth: {
        signups: [...signups.values()],
        active: [...active.values()],
        countingSince: firstDay.docs[0]?.get('day') ?? null,
        newPeople: people.filter(p => p.joined >= start).length,
        newBefore: people.filter(p => p.joined >= start - range * DAY && p.joined < start).length,
        people: people.length,
        activePeople: people.filter(p => p.lastSeen >= start || usedIt.has(p.uid)).length,
        apps: {
          web: [...apps.values()].filter(a => a.web && !a.ios).length,
          ios: [...apps.values()].filter(a => a.ios && !a.web).length,
          both: [...apps.values()].filter(a => a.ios && a.web).length,
        },
        cameBack: cameBack(people, now),
        weeks: weekGroups(people, now),
        versions: [...versions.values()].sort((a, b) => b.people - a.people),
      },
      money: {
        ...money(rows),
        startedPaying: rows.filter(r => r.source !== 'hand' && !r.test && r.since && Date.parse(r.since) >= start).length,
        stopped: rows.filter(r => ['ended', 'refunded'].includes(r.status) && !r.test && Date.parse(r.until ?? '') >= start).length,
        aiUsd: cost.usd,
      },
      features: [
        kept ? used('dreams', kept.length, kept.map(d => d.uid)) : { key: 'dreams', uses: null, people: null },
        usage('readings'), usage('pictures'), usage('recordings'),
        used('wall', wall.size, wall.docs.map(d => d.get('authorId'))),
        kept ? used('whatsapp', kept.filter(d => d.source === 'whatsapp').length, kept.filter(d => d.source === 'whatsapp').map(d => d.uid)) : { key: 'whatsapp', uses: null, people: linked.size },
        used('invites', invites.size, invites.docs.map(d => d.get('by'))),
      ],
      costs: {
        ...cost,
        versions: undefined,
        users: cost.people.length,
        people: cost.people.slice(0, 8).map(p => ({ ...p, person: byUid.has(p.uid) ? small(byUid.get(p.uid)) : null })),
        estimates: ESTIMATE,
      },
    })
  })

  // ── How dreams are read ──
  async function readingState() {
    const now = Date.now()
    const days = daysUntil(30, now)
    const [live, versions, cost, month] = await Promise.all([guide.live(), guide.versions(), costDays(db, days), costDays(db, monthDays(now))])
    const typical = { input_tokens: cost.perReading.tokensIn ?? 900, output_tokens: cost.perReading.tokensOut ?? 2070 }
    return {
      live,
      versions: versions.map(v => {
        const c = cost.versions[`v${v.version}`]
        return { ...v, readings: c?.n ?? 0, perReading: c?.n ? c.usd / c.n : null }
      }),
      original: ORIGINAL,
      fixed: FIXED,
      lenses: LENSES,
      // The same length of reading at each model's price. A guess until it has been tried.
      models: [...new Set([...MODELS, live.guide.model])].map(id => ({ id, perReading: costOf(id, typical).usd })),
      efforts: EFFORTS,
      connected: Boolean(tryReading),
      costs: {
        perReading: cost.perReading.usd,
        measured: cost.perReading.measured,
        today: cost.days.at(-1),
        // Tries and answers that didn't work included, like today's
        month: {
          usd: month.usd,
          readings: sum(month.days, d => d.readings),
          tries: sum(month.days, d => d.tries),
          readingUsd: sum(month.days, d => d.readingUsd + d.failedUsd + d.tryUsd),
        },
        days: cost.days.map(d => ({ day: d.day, readings: d.readings, usd: d.readingUsd + d.failedUsd + d.tryUsd })),
      },
    }
  }

  router.get('/readings', adminOnly, async (_req, res) => res.json(await readingState()))

  const guideFrom = body => {
    const { guide: ok, problem } = checkGuide(body?.guide)
    if (problem) throw new HttpError(400, 'bad_guide', { field: problem })
    return ok
  }

  router.post('/readings/try', adminOnly, async (req, res) => {
    const draft = guideFrom(req.body)
    const dream = typeof req.body.dream === 'string' ? req.body.dream.trim() : ''
    if (dream.length < 3) throw new HttpError(400, 'empty_dream')
    if (dream.length > MAX_TRY_CHARS) throw new HttpError(413, 'dream_too_long')
    if (!tryReading) throw new HttpError(503, 'readings_not_connected')
    const today = (await db.collection('ai_costs').doc(isoDay(Date.now())).get()).data()
    if (num(today?.tries) >= TRIES_A_DAY) throw new HttpError(429, 'try_limit')

    const began = Date.now()
    let spent = null
    try {
      const reading = await tryReading({ transcript: dream }, draft, s => { spent = s })
      res.json({ reading, usd: costOf(spent?.model ?? draft.model, spent?.usage).usd, model: spent?.model ?? draft.model, seconds: (Date.now() - began) / 1000, madeUp: Boolean(spent?.madeUp) })
    } catch (err) {
      if (!(err instanceof InterpretError)) throw err
      res.status(STATUS[err.code] ?? 500).json({ error: `reading_${err.code}` })
    } finally {
      if (spent) await costs.trying(spent)
    }
  })

  router.post('/readings/publish', adminOnly, async (req, res) => {
    const draft = guideFrom(req.body)
    const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 200) || null : null
    const before = await guide.live()
    if (req.body.from !== before.version) throw new HttpError(409, 'changed_meanwhile')
    if (sameGuide(draft, before.guide)) throw new HttpError(400, 'no_change')
    const saved = await guide.publish(draft, { from: before.version, note, by: { uid: req.staff.uid, email: req.staff.email } })
    if (!saved) throw new HttpError(409, 'changed_meanwhile')
    const changed = [...LENSES.filter(l => draft.lenses[l] !== before.guide.lenses[l]), ...['voice', 'title', 'question', 'model', 'effort'].filter(f => draft[f] !== before.guide[f])]
    await audit(req, 'readings.publish', { type: 'readings', id: `v${saved.version}`, label: `Version ${saved.version}` }, {
      from: before.version, to: saved.version, changed, note,
      ...(draft.model !== before.guide.model ? { model: { from: before.guide.model, to: draft.model } } : {}),
    })
    res.json(await readingState())
  })
}
