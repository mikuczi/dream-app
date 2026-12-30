// Invite a friend: who invited me, and the readings and pictures that come from it (backend/invites.js).
import { t } from './i18n.ts'
import { idToken } from './analyze'

export const REWARD = 10 // readings, and as many pictures; the server says the same number
const WAITING = 'dj_invite_waiting'

export interface Invites {
  reward: number; max: number; friends: number; waiting: number; extra: number; pictures: number
  invitedBy: { name: string; done: boolean } | null
  /** New enough to say who invited them */
  canSay: boolean
}

const SAY: Record<string, string> = {
  nobody: 'Nobody has that username.', bad_name: 'Nobody has that username.', yourself: 'That’s you.',
  already: 'You already said who invited you.', not_new: 'This only works in your first two weeks.',
  each_other: 'You invited them, so it doesn’t work the other way round.', sign_in_required: 'Sign in first.',
}

async function ask(from?: string): Promise<Invites> {
  const server = import.meta.env.VITE_BACKEND_URL as string | undefined
  if (!server) throw new Error(t('Not open yet.'))
  const headers = { Authorization: `Bearer ${await idToken()}`, 'Content-Type': 'application/json' }
  const res = await fetch(`${server}/invites`, from === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify({ from }) })
    .catch(() => { throw new Error(t('No connection. Try again in a moment.')) })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || typeof body.reward !== 'number') throw new Error(t(SAY[body.error] ?? 'That didn’t work. Try again in a moment.'))
  if (body.invitedBy && !body.invitedBy.done) localStorage.setItem(WAITING, '1')
  else localStorage.removeItem(WAITING)
  return body as Invites
}

export const loadInvites = () => ask()
export const sayInvitedBy = (username: string) => ask(username)

/** After a dream is saved: if that was the first one after an invitation, both get their reward. */
export async function firstDreamDone(): Promise<string | null> {
  if (localStorage.getItem(WAITING) !== '1') return null
  const now = await ask().catch(() => null)
  return now?.invitedBy?.done ? now.invitedBy.name : null
}

/** Part of deleting your account: these records are the server's, so the app can't remove them itself. */
export async function forgetMyInvites(): Promise<void> {
  const server = import.meta.env.VITE_BACKEND_URL as string | undefined
  if (server) await fetch(`${server}/invites/forget`, { method: 'POST', headers: { Authorization: `Bearer ${await idToken()}` } })
}
