/**
 * Invite a friend: both people get 10 more AI readings and 10 more dream pictures (Miki, 28 December 2026).
 *
 * A new member says who invited them (from the link, or by typing the username). Nothing is given for
 * installing or signing up, which Apple doesn't allow (guidelines 3.2.2(x) and 5.6.3). They come
 * when the new member has saved a first dream. Only this server writes these records:
 *
 *   invites/{newUid}          { by, byName, status: 'waiting' | 'done', at, doneAt }
 *   reading_bonus/{uid}       { extra, pictures, friends }   extra = readings on top of the free ones,
 *                                                            pictures = still to use, once the day's own are gone
 */
import { FREE_READINGS } from './analyzeRoute.js'

export const REWARD = 10         // readings, and as many pictures, for each of the two; the app says the same number (src/lib/invites.ts)
export const MAX_FRIENDS = 10    // so one person can't run up the bill with made-up accounts
export const NEW_FOR_DAYS = 14   // only somebody new can have been invited
const NAME = /^[a-z0-9_]{2,20}$/

/**
 * @param {object} deps
 * @param {import('firebase-admin/firestore').Firestore} deps.db
 * @param {(token: string) => Promise<{uid: string, firebase?: {sign_in_provider?: string}}>} deps.verifyToken
 * @param {(uid: string) => Promise<number>} deps.joinedAt when the account was made, in ms
 * @param {(uid: string) => Promise<{day: string, count: number}[]>} deps.getUsage
 */
export function createInvites({ db, verifyToken, joinedAt, getUsage, now = () => Date.now() }) {
  const invites = db.collection('invites')
  const bonuses = db.collection('reading_bonus')
  const used = async uid => (await getUsage(uid)).reduce((n, u) => n + u.count, 0)
  const extra = async uid => (await bonuses.doc(uid).get()).data()?.extra ?? 0

  /** Uses one of the extra pictures. In a transaction, so two at once can't use the same one. */
  const takePicture = uid => db.runTransaction(async tx => {
    const bonus = (await tx.get(bonuses.doc(uid))).data()
    if (!(bonus?.pictures > 0)) return false
    tx.set(bonuses.doc(uid), { ...bonus, pictures: bonus.pictures - 1 })
    return true
  })
  const returnPicture = uid => db.runTransaction(async tx => {
    const bonus = (await tx.get(bonuses.doc(uid))).data()
    if (bonus) tx.set(bonuses.doc(uid), { ...bonus, pictures: (bonus.pictures ?? 0) + 1 })
  })

  /** Always adds exactly REWARD, also for someone who is already past the free ones and on one a month */
  const more = (had, count) => Math.max(had ?? 0, count - FREE_READINGS) + REWARD

  /** Gives both their readings once the new member has a dream. Safe to call as often as you like. */
  async function settle(uid) {
    const waiting = (await invites.doc(uid).get()).data()
    if (waiting?.status !== 'waiting') return false
    const dreams = await db.collection('users').doc(uid).collection('dreams').limit(5).get()
    if (!dreams.docs.some(d => String(d.data().transcript ?? '').trim().split(/\s+/).length >= 3)) return false

    const [mine, theirs] = await Promise.all([used(uid), used(waiting.by)])
    const done = await db.runTransaction(async tx => {
      const invite = (await tx.get(invites.doc(uid))).data()
      if (invite?.status !== 'waiting') return null
      const me = (await tx.get(bonuses.doc(uid))).data()
      const friend = (await tx.get(bonuses.doc(invite.by))).data()
      const theirAccount = await tx.get(db.collection('users').doc(invite.by))
      const at = new Date(now()).toISOString()
      const counts = theirAccount.exists && (friend?.friends ?? 0) < MAX_FRIENDS
      tx.set(invites.doc(uid), { ...invite, status: 'done', doneAt: at })
      tx.set(bonuses.doc(uid), { extra: more(me?.extra, mine), pictures: (me?.pictures ?? 0) + REWARD, friends: me?.friends ?? 0 })
      if (counts) tx.set(bonuses.doc(invite.by), { extra: more(friend?.extra, theirs), pictures: (friend?.pictures ?? 0) + REWARD, friends: (friend?.friends ?? 0) + 1 })
      return { by: invite.by, counts, at }
    })
    if (done?.counts) {
      const name = (await db.collection('users').doc(uid).get()).data()?.name
      await db.collection('users').doc(done.by).collection('notifications').doc(`invite_${uid}`).set({
        id: `invite_${uid}`, type: 'invite_done', fromUserId: uid, fromUserName: String(name ?? 'Your friend').slice(0, 80),
        read: false, createdAt: done.at,
      }).catch(err => console.warn('[invites] could not tell the inviter:', err.message))
    }
    return Boolean(done)
  }

  async function state(uid) {
    const [invite, bonus, waiting, joined] = await Promise.all([
      invites.doc(uid).get(), bonuses.doc(uid).get(),
      invites.where('by', '==', uid).where('status', '==', 'waiting').limit(50).get(),
      joinedAt(uid),
    ])
    const mine = invite.data()
    return {
      reward: REWARD, max: MAX_FRIENDS,
      friends: bonus.data()?.friends ?? 0,
      waiting: waiting.docs.length,
      extra: bonus.data()?.extra ?? 0,
      pictures: bonus.data()?.pictures ?? 0,
      invitedBy: mine ? { name: mine.byName, done: mine.status === 'done' } : null,
      canSay: !mine && now() - joined < NEW_FOR_DAYS * 864e5,
    }
  }

  /** Real accounts only: an account made by the phone itself costs nothing to make again */
  const route = work => async (req, res) => {
    const header = req.headers?.authorization ?? ''
    try {
      if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'sign_in_required' })
      const who = await verifyToken(header.slice(7)).catch(() => null)
      if (!who || who.firebase?.sign_in_provider === 'anonymous') return res.status(401).json({ error: 'sign_in_required' })
      return await work(who.uid, req, res)
    } catch (err) {
      console.error('[invites]', err)
      return res.status(500).json({ error: 'server_error' })
    }
  }

  return {
    extra,
    takePicture,
    returnPicture,
    settle,
    /** GET /invites — how it's going. Also pays out what is due. */
    show: route(async (uid, _req, res) => { await settle(uid); res.json(await state(uid)) }),

    /** POST /invites { from: "miki" } — "this person invited me" */
    say: route(async (uid, req, res) => {
      const name = String(req.body?.from ?? '').trim().toLowerCase().replace(/^@/, '')
      if (!NAME.test(name)) return res.status(400).json({ error: 'bad_name' })
      if (now() - await joinedAt(uid) >= NEW_FOR_DAYS * 864e5) return res.status(403).json({ error: 'not_new' })
      const by = (await db.collection('usernames').doc(name).get()).data()?.uid
      if (!by) return res.status(404).json({ error: 'nobody' })
      if (by === uid) return res.status(400).json({ error: 'yourself' })
      if ((await invites.doc(by).get()).data()?.by === uid) return res.status(409).json({ error: 'each_other' })
      const friend = (await db.collection('users').doc(by).get()).data()
      try {
        await invites.doc(uid).create({ by, byName: String(friend?.name ?? name).slice(0, 80), status: 'waiting', at: new Date(now()).toISOString() })
      } catch (err) {
        if (err.code === 6) return res.status(409).json({ error: 'already' })
        throw err
      }
      await settle(uid)
      res.json(await state(uid))
    }),

    /** POST /invites/forget — part of deleting your own account: only the server can remove these records */
    forget: route(async (uid, _req, res) => { await forgetInvites(db, uid); res.json({ ok: true }) }),
  }
}

/** What goes when an account goes. A friend keeps the readings they already got. */
export async function forgetInvites(db, uid) {
  const brought = await db.collection('invites').where('by', '==', uid).get()
  await Promise.all([
    db.collection('invites').doc(uid).delete(),
    db.collection('reading_bonus').doc(uid).delete(),
    ...brought.docs.map(d => d.ref.delete()),
  ])
}
