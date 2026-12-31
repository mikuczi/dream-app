// "Tell me about yourself" from onboarding, split into what to do with it (backend/introSplit.js):
// a dream told in it becomes a dream in the journal when onboarding ends; the rest stays the portrait.
// The birthday, birth order and the like come from the oracle (talk.ts) and fill in the later questions.

export interface IntroSplit {
  /** The dreams they actually told, in their own words, without the facts about themselves */
  dreams: string[]
  /** What the split came from: the AI, or the app's own careful rules when the server can't */
  by: 'ai' | 'rules'
}

const backend = () => import.meta.env.VITE_BACKEND_URL as string | undefined

/** Lower case, no accents: "Śniło" → "snilo" */
const plain = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')

// Telling one particular dream, in the past: "I dreamt that", "last night I had a dream", "śniło mi się, że", "miałam sen".
// "I keep dreaming", "I dream a lot", "często mi się śni" are not one dream: they stay in the portrait.
const TOLD_EN = /\b(?:i (?:dreamt|dreamed|dreamd)|i had (?:a|this|the|such a|one) (?:\w+ ){0,2}dream|i was dreaming)\b/
const TOLD_PL = /\b(?:(?:mi )?(?:snilo|snil|snila|snily|przysnilo|przysnil|przysnila|przysnily)(?: mi)? sie|mial(?:em|am) (?:\w+ ){0,2}sen)\b/
const NOT_ONE = /\b(?:keep|kept|always|often|sometimes|usually|never|rarely) (?:\w+ )?(?:dream|dreamt|dreamed|dreaming)|dream(?:ed|t)? (?:of|about) (?:becoming|being|having|going|visiting|living|working)|my dream (?:is|was)|czesto|ciagle|wciaz|zawsze|nigdy|marz/
// When it was: kept in front of the dream
const WHEN = /(?:last night|tonight|this morning|yesterday|the other night|a few (?:days|nights) ago|recently|(?:dzis|dzisiaj|wczoraj|tej|ostatniej) (?:w )?nocy|dzis|dzisiaj|wczoraj|ostatnio|niedawno)\s*,?\s*$/

// What is about them, not the dream: it ends the dream where it starts
const ABOUT_ME = /\b(?:i was born|i'?m born|born (?:on|in|at)|my birthday|(?:i'?m|i am) (?:the )?(?:oldest|eldest|youngest|middle|only)|(?:i'?m|i am) an only|i have (?:\w+ )?(?:brothers?|sisters?|siblings?)|i'?m \d+|i am \d+|years old|i work|i'?m a (?:student|teacher|developer|designer|nurse|doctor|mother|father|mom|dad)|i live|i'?m from|i come from|urodzil\w* sie|jestem (?:\w+ )?(?:najstarsz|najmlodsz|srodkow|jedyna|jedynak)|mam (?:\w+ )?(?:brat|siostr|rodzenstw)|mam \d+ lat|pracuj|mieszkam|jestem z |pochodze|studiuj)/

/** The app's own split, when the AI isn't there: only a dream that was plainly told, never a guess */
export function localSplit(about: string): IntroSplit {
  const said = about.replace(/\s+/g, ' ').trim()
  const low = plain(said) // same length as `said`: accents are dropped letter by letter
  const dreams: string[] = []
  let from = 0
  while (dreams.length < 3) {
    const rest = low.slice(from)
    const m = [TOLD_EN.exec(rest), TOLD_PL.exec(rest)].filter(Boolean).sort((a, b) => a!.index - b!.index)[0]
    if (!m) break
    let start = from + m.index
    const markEnd = start + m[0].length
    const sentenceStart = Math.max(low.lastIndexOf('. ', start), low.lastIndexOf('! ', start), low.lastIndexOf('? ', start)) + 1
    const lead = low.slice(sentenceStart, start)
    // "I often dream that…" or "my dream is to…": not one dream
    if (NOT_ONE.test(low.slice(sentenceStart, markEnd + 30))) { from = markEnd; continue }
    const when = WHEN.exec(lead.replace(/\b(?:and|but|so|i|a|ale|no|wiec)\s*$/, ''))
    if (when) start = sentenceStart + lead.lastIndexOf(when[0].trim())
    // The dream runs until they talk about themselves again
    let end = said.length
    const after = low.slice(markEnd)
    const me = ABOUT_ME.exec(after)
    if (me) {
      const at = markEnd + me.index
      const cut = Math.max(low.lastIndexOf('. ', at), low.lastIndexOf('! ', at), low.lastIndexOf('? ', at), low.lastIndexOf(', ', at), low.lastIndexOf(' and ', at), low.lastIndexOf(' a ', at), low.lastIndexOf(' i ', at))
      end = cut > markEnd ? cut + 1 : at
    }
    // Another dream told after this one starts its own entry
    const nextOne = [TOLD_EN.exec(after), TOLD_PL.exec(after)].filter(Boolean).sort((a, b) => a!.index - b!.index)[0]
    if (nextOne) {
      const at = markEnd + nextOne.index
      const sentence = Math.max(low.lastIndexOf('. ', at), low.lastIndexOf('! ', at), low.lastIndexOf('? ', at))
      if (sentence > markEnd && sentence + 1 < end) end = sentence + 1
    }
    let text = said.slice(start, end)
    for (let was = ''; was !== text;) { was = text; text = text.replace(/[\s,;:–—-]+$/, '').replace(/\s+(?:and|i|a|but|ale)$/i, '') }
    // A dream says what happened: a few words at least after "I dreamt"
    const told = low.slice(markEnd, start + text.length).match(/[\p{L}\p{N}]+/gu) ?? []
    if (told.length >= 5) dreams.push(text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?…]$/.test(text) ? '' : '.'))
    from = Math.max(end, markEnd)
  }
  return { dreams, by: 'rules' }
}

async function askServer(about: string): Promise<IntroSplit> {
  const base = backend()
  if (!base) throw new Error('not_connected')
  // On the iPhone nothing goes to an AI before they said yes; the app's own rules split it then
  const { mayUseAI } = await import('./aiPermission')
  if (!(await mayUseAI(false))) throw new Error('no_permission')
  const { idToken } = await import('./analyze')
  const token = await idToken()
  const res = await fetch(`${base}/intro-split`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ about }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !Array.isArray(json.dreams)) throw new Error(typeof json.error === 'string' ? json.error : 'server_error')
  const dreams = (json.dreams as unknown[]).map(d => (d && typeof d === 'object' ? (d as { text?: unknown }).text : null))
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .map(t => t.trim()).map(t => t.charAt(0).toLocaleUpperCase() + t.slice(1)).slice(0, 3)
  return { dreams, by: 'ai' }
}

const asked = new Map<string, Promise<IntroSplit>>()

/**
 * Splits the intro once (asked again for the same words, the same answer comes back): the AI first, and the
 * app's own careful rules when the server can't be reached. Never throws.
 */
export function splitIntro(about: string, timeoutMs = 20000): Promise<IntroSplit> {
  const said = about.trim()
  if (!said) return Promise.resolve({ dreams: [], by: 'rules' })
  const known = asked.get(said)
  if (known) return known
  const p = Promise.race([
    askServer(said),
    new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), timeoutMs)),
  ]).catch(() => localSplit(said))
  asked.set(said, p)
  return p
}

/** The same dream told again (a reload, onboarding replayed) gets the same key, so it is saved once */
export function introDreamKey(text: string): string {
  const s = plain(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `i${(h >>> 0).toString(36)}${s.length.toString(36)}`
}
