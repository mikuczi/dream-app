// Turns a page of notes into separate dreams: by dates, numbers, dashes or empty lines, whichever is there.

export interface DreamPiece { text: string; /** YYYY-MM-DD, when the notes said so */ date?: string }

// January to December in English, German and Polish (also as in "3 grudnia")
const MONTHS = ['jan|sty', 'feb|lut', 'mar|mär|mrz', 'apr|kwi', 'may|mai|maj', 'jun|cze', 'jul|lip', 'aug|sie', 'sep|wrz', 'oct|okt|paź|paz', 'nov|lis', 'dec|dez|gru']
const MONTH = `(${MONTHS.join('|')})\\p{L}*\\.?`
const DAYS = '(?:(?:mon|tue|wed|thu|fri|sat|sun|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|poniedz|wtorek|środa|czwartek|piątek|sobota|niedziela)\\p{L}*[.,]?\\s+)?'
const DATE = new RegExp(`^\\s*${DAYS}(?:(\\d{4})-(\\d{1,2})-(\\d{1,2})|(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?\\.?|(\\d{1,2})(?:st|nd|rd|th)?\\.?\\s+${MONTH}(?:,?\\s+(\\d{4}))?|${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?|(today|heute|dzisiaj|dziś|last night|letzte nacht)|(yesterday|gestern|wczoraj))\\s*(?:[:–—-]\\s*|$)(.*)$`, 'iu')

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The date a line starts with, and what comes after it. Null when it doesn't start with one. */
export function dateLine(line: string, now = new Date()): { date: string; rest: string } | null {
  const m = DATE.exec(line)
  if (!m) return null
  const [, y1, mo1, d1, d2, mo2, y2, d3, name3, y3, name4, d4, y4, today, yesterday, rest] = m
  if (today) return { date: dayKey(now), rest }
  if (yesterday) return { date: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)), rest }
  const named = (n: string) => MONTHS.findIndex(x => x.split('|').includes(n.toLowerCase())) + 1
  const day = Number(d1 ?? d2 ?? d3 ?? d4)
  const month = mo1 ? Number(mo1) : mo2 ? Number(mo2) : named(name3 ?? name4)
  const said = y1 ?? y2 ?? y3 ?? y4
  let year = said ? Number(said) + (said.length === 2 ? 2000 : 0) : now.getFullYear()
  // Without a year it's the last time that day came round
  if (!said && new Date(year, month - 1, day) > now) year--
  const date = new Date(year, month - 1, day)
  if (date.getMonth() !== month - 1 || date.getDate() !== day || date > now || year < 1900) return null
  return { date: dayKey(date), rest }
}

export function splitDreams(notes: string, now = new Date()): DreamPiece[] {
  const lines = notes.replace(/\r\n?/g, '\n').split('\n')
  const clean = (list: DreamPiece[]) => list.map(p => ({ ...p, text: p.text.trim() })).filter(p => p.text)

  if (lines.some(l => dateLine(l, now))) {
    const out: DreamPiece[] = [{ text: '' }]
    for (const l of lines) {
      const at = dateLine(l, now)
      if (at) out.push({ date: at.date, text: at.rest })
      else out[out.length - 1].text += `\n${l}`
    }
    return clean(out)
  }
  for (const mark of [/^\s*\d{1,2}[.)]\s+/, /^\s*[-•*–]\s+/]) {
    if (lines.filter(l => mark.test(l)).length < 2) continue
    const out: DreamPiece[] = [{ text: '' }]
    for (const l of lines) mark.test(l) ? out.push({ text: l.replace(mark, '') }) : (out[out.length - 1].text += `\n${l}`)
    return clean(out)
  }
  return clean(notes.replace(/\r\n?/g, '\n').split(/\n\s*\n+/).map(text => ({ text })))
}
