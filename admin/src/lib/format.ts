import type { Plan, Platform, Tier, Role } from './types'

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dateYearFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const fullFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const longDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** "just now", "5 min ago", "yesterday", "12 Dec". */
export function ago(iso: string | null | undefined): string {
  if (!iso) return '—'
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return '—'
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute')
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour')
  const days = Math.round(s / 86400)
  if (days < 7) return rtf.format(-days, 'day')
  const d = new Date(t)
  return d.getFullYear() === new Date().getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d)
}

export const fullDate = (iso: string | null | undefined) => (iso ? fullFmt.format(new Date(iso)) : '—')
export const clock = (iso: string | null | undefined) => (iso ? timeFmt.format(new Date(iso)) : '')

/** "Today", "Yesterday", "Monday 15 December" for grouping. */
export function dayLabel(iso: string | null): string {
  if (!iso) return 'Unknown date'
  const d = new Date(iso)
  const today = new Date()
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(today) - start(d)) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return longDay.format(d)
}

export const shortDay = (day: string) => dateFmt.format(new Date(`${day}T12:00:00Z`))

export const TIER_LABEL: Record<'free' | 'premium' | 'ai' | 'tester', string> = { free: 'Free', premium: 'Premium', ai: 'Premium', tester: 'Tester' }
export const tierLabel = (tier: Tier) => TIER_LABEL[tier ?? 'free']
export const ROLE_LABEL: Record<Role, string> = { user: 'Member', moderator: 'Moderator', admin: 'Admin' }

export const PROVIDER_LABEL: Record<string, string> = {
  google: 'Google', apple: 'Apple', email: 'Email', phone: 'Phone', github: 'GitHub', anonymous: 'No login',
}

export function displayName(p: { name: string | null; email: string | null; anonymous?: boolean; uid: string }): string {
  if (p.name) return p.name
  if (p.email) return p.email.split('@')[0]
  return p.anonymous ? 'Somebody without a login' : p.uid
}

export function initials(text: string): string {
  const words = text.replace(/@.*/, '').replace(/\(.*?\)/g, ' ').split(/[\s._-]+/)
    .map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
  return ([...(words[0] ?? '?')][0] + ([...(words[1] ?? '')][0] ?? '')).toUpperCase()
}

/** +49 ••• ••• 001: enough to recognise a number, not to read it out. */
export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '')
  if (d.length < 7) return '•••'
  return `+${d.slice(0, 2)} ••• ••• ${d.slice(-3)}`
}

export const APP_LABEL: Record<Platform, string> = { web: 'Web', ios: 'iPhone' }

/** For a day without an hour, like "2026-12-28" (UTC, as the server counts): today, yesterday, or the date. */
export function onDay(iso: string) {
  const back = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(iso.slice(0, 10))) / 864e5)
  return back <= 0 ? 'today' : back === 1 ? 'yesterday' : back < 7 ? `${back} days ago` : day(iso)
}

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
export const eur = (n: number) => euro.format(n)
/** Dollars: small amounts keep a third digit, or a reading would just be "$0.04". */
export const usd = (n: number) => (n === 0 ? '$0' : `$${n < 0.1 ? n.toFixed(3) : n < 1000 ? n.toFixed(2) : Math.round(n).toLocaleString('en')}`)
export const percent = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–')

export const day = (iso: string | null | undefined) => {
  if (!iso) return '–'
  const d = new Date(iso)
  return (d.getFullYear() === new Date().getFullYear() ? dateFmt : dateYearFmt).format(d)
}
export const SOURCE_LABEL: Record<Plan['source'], string> = { hand: 'By hand', apple: 'App Store', stripe: 'Web' }
const PERIOD = { month: 'monthly', year: 'yearly' } as const
export const planSource = (p: Plan) => (p.period ? `${SOURCE_LABEL[p.source]}, ${PERIOD[p.period]}` : SOURCE_LABEL[p.source])
/** "Ends 4 Jan", "Paid until 3 Dec 2027", "No end date". */
export function planEnd(p: Plan): string {
  if (p.status === 'ended') return `Ended ${day(p.until)}`
  if (p.status === 'refunded') return `Refunded, ended ${day(p.until)}`
  if (p.status === 'late') return `Was due ${day(p.until)}`
  if (!p.until) return 'No end date'
  return p.status === 'ending' ? `Ends ${day(p.until)}` : `Paid until ${day(p.until)}`
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
