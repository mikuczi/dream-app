// Words for the likes and comments under a shared dream. Pure, so tests/postResponses.test.ts can check them.

/** "Liked by Sofia", "Liked by Sofia and Alicja", "Liked by Sofia and 3 others" (names newest first) */
export function likedByLine(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return `Liked by ${names[0]}`
  if (names.length === 2) return `Liked by ${names[0]} and ${names[1]}`
  const rest = names.length - 1
  return `Liked by ${names[0]} and ${rest} others`
}

/** "Just now", "5m", "3h", "2d", then the date ("12 Nov") for older comments */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const mins = Math.floor((now - t) / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  if (mins < 1440) return `${Math.floor(mins / 60)}h`
  if (mins < 7 * 1440) return `${Math.floor(mins / 1440)}d`
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
