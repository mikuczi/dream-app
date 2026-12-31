// The oracle in onboarding and the reader in the dream chat (backend/talk.js).
import { t } from './i18n.ts'
import { askFirst, idToken, ReadingError, readingMessage } from './analyze'
import type { DreamerForReading } from './dreamerProfile'
import { SCHOOLS, type School } from './schools'
import type { DreamSeries } from './series'
import type { Dream, DreamAnalysis, DreamChatMessage, DreamMood, Hold, ZodiacSign } from '../types/dream'

const backend = () => import.meta.env.VITE_BACKEND_URL as string | undefined

const MESSAGES: Record<string, string> = {
  chat_daily_limit: 'That’s enough talking for today. Come back tomorrow and we’ll carry on.',
  oracle_daily_limit: 'Let’s carry on.',
}
const message = (code: string) => MESSAGES[code] ? t(MESSAGES[code]) : readingMessage(code)

async function post<T>(path: string, body: unknown): Promise<T> {
  const base = backend()
  if (!base) throw new ReadingError('not_connected', message('not_connected'))
  await askFirst()
  const token = await idToken()
  let res: Response
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ReadingError('offline', message('offline'))
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const code = typeof json.error === 'string' ? json.error : 'server_error'
    throw new ReadingError(code, message(code))
  }
  return json as T
}

/** What the AI heard in "tell me about yourself" that answers a later question */
export interface OracleFacts { dob?: string; bornAt?: string; bornWhen?: 'morning' | 'afternoon' | 'evening' | 'night'; birthOrder?: 'eldest' | 'middle' | 'youngest' | 'only'; bornPlace?: string; onMind?: string; recurring?: string; themes?: string[] }

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
function readFacts(raw: unknown): OracleFacts | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const f: OracleFacts = {}
  const dob = str(r.birthDate); if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob)) f.dob = dob
  const at = str(r.birthTime); if (at && /^([01]\d|2[0-3]):[0-5]\d$/.test(at)) f.bornAt = at
  if (['morning', 'afternoon', 'evening', 'night'].includes(r.bornWhen as string)) f.bornWhen = r.bornWhen as OracleFacts['bornWhen']
  if (['eldest', 'middle', 'youngest', 'only'].includes(r.birthOrder as string)) f.birthOrder = r.birthOrder as OracleFacts['birthOrder']
  const place = str(r.birthPlace); if (place) f.bornPlace = place.slice(0, 60)
  const onMind = str(r.onMind); if (onMind) f.onMind = onMind.slice(0, 300)
  const recurring = str(r.recurring); if (recurring) f.recurring = recurring.slice(0, 400)
  if (Array.isArray(r.themes)) f.themes = r.themes.filter((x): x is string => typeof x === 'string')
  return Object.keys(f).length ? f : undefined
}

/** One remark back, one follow-up question and the later answers already given, after "tell me about yourself". Throws when the server can't. */
export async function askOracle(about: string, sign?: ZodiacSign | null): Promise<{ remark: string; question: string; facts?: OracleFacts }> {
  const said = await post<{ remark?: unknown; question?: unknown; facts?: unknown }>('/oracle', { about, sign: sign ?? undefined })
  if (typeof said.remark !== 'string' || typeof said.question !== 'string') throw new ReadingError('server_error', message('server_error'))
  return { remark: said.remark, question: said.question, facts: readFacts(said.facts) }
}

export type { School }
const MOODS: DreamMood[] = ['peaceful', 'joyful', 'anxious', 'scary', 'strange']
const HOLDS: Hold[] = ['watching', 'swept', 'running', 'stuck', 'trying', 'managing']

/** What the reader asked last, for an answer that says nothing without it ("My boss") */
export const questionIn = (line?: DreamChatMessage) => (line?.role === 'dream' ? /[^.!?…\n]+\?(?=["”’)\s]*$)/.exec(line.text)?.[0].trim() : undefined)

/** Their own answers in a chat, each with the question it answers. `asks`: the line asks for something instead of answering. */
export function answersIn(chat: DreamChatMessage[], asks: (text: string) => boolean): string[] {
  return chat.flatMap((m, i) => {
    if (m.role !== 'user' || asks(m.text)) return []
    const asked = questionIn(chat[i - 1])
    return [asked ? `(Asked: ${asked}) ${m.text}` : m.text]
  })
}

/** A title for a dream, from all of it. Throws when the server can't: the first guess stays until the next time. */
export async function askTitle(transcript: string): Promise<string> {
  const { title } = await post<{ title?: unknown }>('/dream-title', { transcript })
  if (typeof title !== 'string' || !title.trim()) throw new ReadingError('server_error', message('server_error'))
  return title.trim()
}

/** One turn of the reader in the dream chat */
export interface ReaderTurn {
  reply: string
  /** They asked for a reading through this school */
  reading: School | null
  /** Short facts about them from what they just said, for their portrait */
  learned: string[]
  /** The question it ended with, when it is one from the bank (backend/schools/questions.js) */
  question?: string
  /** Short answers to its question, to tap: yes and no, or the things to choose from. Empty for an open question. */
  answers: string[]
  /** The analysis of the dream: comes once, after their first answer */
  analysis?: DreamAnalysis
  /** Only when the reader opens the conversation */
  title?: string
  mood?: DreamMood
  tags?: string[]
  hold?: Hold
  supportNote?: string
}

/** The analysis in one piece, so the reader remembers what it said */
const analysisText = ({ text, analysis: a }: DreamChatMessage) =>
  a ? [text, a.gist, ...a.moments.map(m => `${m.detail}: ${m.means}`), a.together, a.today].filter(Boolean).join('\n') : text

function readAnalysis(raw: unknown): DreamAnalysis | undefined {
  const r = (raw ?? {}) as Record<string, unknown>
  const moments = (Array.isArray(r.moments) ? r.moments : []).map(m => ({ detail: str(m?.detail) ?? '', means: str(m?.means) ?? '' })).filter(m => m.detail && m.means)
  const gist = str(r.gist), together = str(r.together)
  return gist && together && moments.length ? { gist, moments, together, today: str(r.today) ?? '' } : undefined
}

/**
 * The reader's next line in the dream chat. With no messages it opens the conversation (and names the dream).
 * `asked`: the questions this person was asked in their other chats.
 */
export async function talkAboutDream(dream: Dream, dreamer: DreamerForReading | undefined, messages: DreamChatMessage[], { series, asked, voice }: { series?: DreamSeries; asked?: string[]; voice?: 'dream' } = {}): Promise<ReaderTurn> {
  // A reading card is the reader's turn too: it is sent as a short line, so the conversation keeps taking turns
  const lines = messages
    .map(m => (m.school && !m.text.trim() ? { ...m, text: `(The ${m.school} reading was shown here.)` } : m))
    .filter(m => m.text.trim())
  const body = {
    dream: {
      title: dream.title,
      transcript: dream.transcript,
      date: dream.createdAt,
      mood: dream.mood,
      tags: dream.tags,
      readings: (dream.interpretations ?? []).map(i => ({ lens: i.framework, gist: (i.parts as { gist?: string } | undefined)?.gist ?? i.text.slice(0, 600) })),
      reflection: dream.reflection,
    },
    dreamer,
    series,
    asked: asked?.length ? asked : undefined,
    messages: lines.slice(-20).map(m => (m.analysis ? { role: m.role, text: analysisText(m), analysis: true } : { role: m.role, text: m.text })),
    // The first dream's page has no room for the analysis card: there the dream says it in its own words
    cards: !voice,
    ...(lines.length ? {} : { start: true }),
    // The first dream, before there is an account: the dream answers itself, in the first person
    ...(voice && { voice }),
  }
  const r = await post<Record<string, unknown>>('/dream-chat', body)
  if (typeof r.reply !== 'string' || !r.reply.trim()) throw new ReadingError('server_error', message('server_error'))
  const turn: ReaderTurn = {
    reply: r.reply.trim(),
    reading: SCHOOLS.includes(r.reading as School) ? r.reading as School : null,
    learned: Array.isArray(r.learned) ? r.learned.filter((l): l is string => typeof l === 'string' && l.trim().length > 3).slice(0, 6) : [],
    answers: Array.isArray(r.answers) ? r.answers.filter((a): a is string => typeof a === 'string' && a.trim().length > 0).map(a => a.trim()).slice(0, 4) : [],
  }
  const analysis = readAnalysis(r.analysis)
  if (analysis) turn.analysis = analysis
  if (typeof r.question === 'string' && r.question) turn.question = r.question
  if (typeof r.title === 'string' && r.title.trim()) turn.title = r.title.trim()
  if (MOODS.includes(r.mood as DreamMood)) turn.mood = r.mood as DreamMood
  if (Array.isArray(r.tags)) turn.tags = r.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map(t => t.trim().toLowerCase()).slice(0, 7)
  if (HOLDS.includes(r.hold as Hold)) turn.hold = r.hold as Hold
  if (typeof r.supportNote === 'string' && r.supportNote.trim()) turn.supportNote = r.supportNote.trim()
  return turn
}
