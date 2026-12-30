// What the notifications screen shows: who did what, when, in which group.
import { t } from './i18n.ts'
import type { AppNotification } from '../types/dream'

export interface Notice {
  id: string
  kind: AppNotification['type'] | 'saved' | 'pattern'
  /** What happened. With a person, the sentence goes on after their name. */
  text: string
  /** ISO date */
  at: string
  read: boolean
  /** The person who did it. Tapping them opens their profile. */
  uid?: string
  name?: string
  dreamId?: string
}

const SENTENCE: Record<AppNotification['type'], (n: AppNotification) => string> = {
  like:          n => n.dreamTitle ? t('liked your dream “{title}”.', { title: n.dreamTitle }) : t('liked your dream.'),
  comment:       n => n.dreamTitle ? t('commented on your dream “{title}”.', { title: n.dreamTitle }) : t('commented on your dream.'),
  follow:        () => t('started following you.'),
  circle_invite: n => n.circleName ? t('added you to their circle “{name}”.', { name: n.circleName }) : t('added you to their circle.'),
  invite_done:   () => t('saved their first dream. You both got 10 readings and 10 pictures.'),
}

export function noticeFrom(n: AppNotification): Notice {
  return {
    id: n.id, kind: n.type, text: SENTENCE[n.type]?.(n) ?? '', at: n.createdAt, read: n.read,
    uid: n.fromUserId || undefined, name: n.fromUserName || t('Someone'), dreamId: n.dreamId,
  }
}

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR

/** "now", "5m", "3h", "2d", "4w": short, like Instagram */
export function shortAgo(iso: string, now = Date.now()): string {
  const ms = Math.max(0, now - new Date(iso).getTime())
  if (Number.isNaN(ms) || ms < MIN) return t('now')
  if (ms < HOUR) return t('{n}m', { n: Math.floor(ms / MIN) })
  if (ms < DAY) return t('{n}h', { n: Math.floor(ms / HOUR) })
  if (ms < 7 * DAY) return t('{n}d', { n: Math.floor(ms / DAY) })
  return t('{n}w', { n: Math.floor(ms / (7 * DAY)) })
}

export interface NoticeGroup { title: string; notices: Notice[] }

/** New ones first (what was unread when the screen opened), then today, this week and earlier. Newest on top. */
export function groupNotices(notices: Notice[], fresh: Set<string>, now = Date.now()): NoticeGroup[] {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0)
  const groups: NoticeGroup[] = ['New', 'Today', 'This week', 'Earlier'].map(title => ({ title: t(title), notices: [] }))
  const at = (n: Notice) => new Date(n.at).getTime() || 0
  for (const n of [...notices].sort((a, b) => at(b) - at(a))) {
    const i = fresh.has(n.id) ? 0 : at(n) >= startOfToday ? 1 : at(n) >= startOfToday - 6 * DAY ? 2 : 3
    groups[i].notices.push(n)
  }
  return groups.filter(g => g.notices.length > 0)
}

// ── Patterns found in your own dreams ─────────────────────
// They are worked out again every time the app opens. This remembers when each was first
// found and whether you have seen it, so an old one doesn't come back as new.
const KEY = 'dj_pattern_notices'
type Known = Record<string, { at: string; read?: boolean; cleared?: boolean }>
const known = (): Known => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }

export function patternNotices(found: { id: string; notifText: string }[], now = new Date().toISOString()): Notice[] {
  const all = known()
  for (const c of found) all[c.id] ??= { at: now }
  localStorage.setItem(KEY, JSON.stringify(all))
  return found.filter(c => !all[c.id].cleared).map(c => ({ id: c.id, kind: 'pattern', text: c.notifText, at: all[c.id].at, read: Boolean(all[c.id].read) }))
}

export function rememberPatterns(notices: Notice[], change: { read?: boolean; cleared?: boolean }): void {
  const all = known()
  for (const n of notices) if (n.kind === 'pattern' && all[n.id]) Object.assign(all[n.id], change)
  localStorage.setItem(KEY, JSON.stringify(all))
}

export function forgetPatterns(): void { localStorage.removeItem(KEY) }
