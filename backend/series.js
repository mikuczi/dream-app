/**
 * The dreamer's earlier dreams, as a reading gets them: numbers and symbols, never the dreams themselves.
 * One dream says little; what comes back over many says more (Hall, Domhoff), so a reading may only claim
 * "this keeps coming back" when it is counted here. The phone counts (src/lib/series.ts); nothing is guessed.
 *
 * Body field: series: { total, days, back: [{ label, n }], moods: { anxious: 3 }, last: [{ date, title, mood?, tags }] }
 */
const MOODS = ['peaceful', 'joyful', 'anxious', 'scary', 'strange']
const words = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '')
const count = (v, max) => (Number.isInteger(v) && v > 0 && v <= max ? v : 0)

export function cleanSeries(raw) {
  if (!raw || typeof raw !== 'object') return null
  const total = count(raw.total, 5000)
  if (!total) return null
  const back = (Array.isArray(raw.back) ? raw.back : [])
    .map(b => ({ label: words(b?.label, 40), n: count(b?.n, total + 1) })).filter(b => b.label && b.n > 1).slice(0, 8)
  const moods = Object.fromEntries(MOODS.map(m => [m, count(raw.moods?.[m], total)]).filter(([, n]) => n))
  const last = (Array.isArray(raw.last) ? raw.last : []).map(d => ({
    date: typeof d?.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d.date) ? d.date.slice(0, 10) : '',
    title: words(d?.title, 80),
    mood: MOODS.includes(d?.mood) ? d.mood : '',
    tags: (Array.isArray(d?.tags) ? d.tags : []).map(t => words(t, 30)).filter(Boolean).slice(0, 6),
  })).filter(d => d.date && (d.title || d.tags.length)).slice(0, 8)
  return { total, days: count(raw.days, 20000), back, moods, last }
}

export function seriesBlock(s) {
  if (!s) return ''
  const lines = [
    `Earlier dreams they told: ${s.total}${s.days ? `, over ${s.days} days` : ''}`,
    s.back.length && `Came back, counting this dream: ${s.back.map(b => `${b.label} in ${b.n} of ${s.total + 1}`).join('; ')}`,
    Object.keys(s.moods).length && `How the earlier ones felt: ${Object.entries(s.moods).map(([m, n]) => `${m} ${n}`).join(', ')}`,
    ...s.last.map(d => `${d.date}: ${d.title}${d.mood ? ` (${d.mood})` : ''}${d.tags.length ? `: ${d.tags.join(', ')}` : ''}`),
  ].filter(Boolean)
  return `<series>\n${lines.join('\n')}\n</series>`
}

export const SERIES_RULE = 'When a <series> section is given, it counts their earlier dreams. Only say that something keeps coming back, or is new, when the numbers there show it, and give the number. Fewer than ten dreams is a hint, not a pattern: say so. Compare them only with themselves, never with other people. Without a <series>, never claim anything about other dreams.'
