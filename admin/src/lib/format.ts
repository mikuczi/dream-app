import type { Tier, Role } from './types'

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

export const TIER_LABEL: Record<'free' | 'premium' | 'ai' | 'tester', string> = { free: 'Free', premium: 'Premium', ai: 'Premium + AI', tester: 'Tester' }
export const tierLabel = (tier: Tier) => TIER_LABEL[tier ?? 'free']
export const ROLE_LABEL: Record<Role, string> = { user: 'Member', moderator: 'Moderator', admin: 'Admin' }

export const PROVIDER_LABEL: Record<string, string> = {
  google: 'Google', apple: 'Apple', email: 'Email', phone: 'Phone', github: 'GitHub', anonymous: 'No login',
}

export function displayName(p: { name: string | null; email: string | null; anonymous?: boolean; uid: string }): string {
  if (p.name) return p.name
  if (p.email) return p.email.split('@')[0]
  return p.anonymous ? 'Anonymous dreamer' : p.uid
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

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
