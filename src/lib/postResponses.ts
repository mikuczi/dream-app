// Words for the likes and comments under a shared dream. Pure, so tests/postResponses.test.ts can check them.
import { t as tr, plural, uiLang } from './i18n.ts'

/** "Liked by Sofia", "Liked by Sofia and Alicja", "Liked by Sofia and 3 others" (names newest first) */
export function likedByLine(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return tr('Liked by {a}', { a: names[0] })
  if (names.length === 2) return tr('Liked by {a} and {b}', { a: names[0], b: names[1] })
  const rest = names.length - 1
  return plural(rest, 'Liked by {a} and {n} other', 'Liked by {a} and {n} others', { a: names[0] })
}

/** "Just now", "5m", "3h", "2d", then the date ("12 Nov") for older comments */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const mins = Math.floor((now - t) / 60000)
  if (mins < 1) return tr('Just now')
  if (mins < 60) return tr('{n}m', { n: mins })
  if (mins < 1440) return tr('{n}h', { n: Math.floor(mins / 60) })
  if (mins < 7 * 1440) return tr('{n}d', { n: Math.floor(mins / 1440) })
  return new Date(t).toLocaleDateString(uiLang() === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'short' })
}
