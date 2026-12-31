// One dream on its way through the app: who dreamt it, what was asked, what came back. Shared by the page and by the
// script that records the examples (backend/scripts/how-examples.mjs), so both go exactly the way the app goes.
import { analysisText, answersIn } from '../lib/chatLines.ts'
import { forReading, type DreamerProfile } from '../lib/dreamerProfile.ts'
import { rankSchools, skillOf, SCHOOLS, type School } from '../lib/schools.ts'
import { seriesOf } from '../lib/series.ts'
import type { Dream, DreamAnalysis, DreamChatMessage, DreamInterpretation, DreamMood, Framework, Hold, ReadingClaim } from '../types/dream'

export interface Sent { system: string; user: string; model: string; effort?: string }
export interface Turn {
  reply: string
  question?: string | null
  answers?: string[]
  learned?: string[]
  analysis?: DreamAnalysis
  title?: string
  mood?: DreamMood
  tags?: string[]
  hold?: Hold
  supportNote?: string
  sent?: Sent
}
export interface SchoolReading { interp: DreamInterpretation; claims: ReadingClaim[]; reflection?: string; sent?: Sent }

export interface Run {
  id: string
  name: string
  /** Who dreamt it, in one line */
  who: string
  madeUp: boolean
  dream: Dream
  profile?: DreamerProfile
  dob?: string
  earlier: Dream[]
  open?: Turn
  /** What they said to the reader's question */
  answer?: string
  analysis?: Turn
  readings: Partial<Record<Framework, SchoolReading>>
}

export type Post = (path: '/dream-chat' | '/analyze', body: object) => Promise<Record<string, unknown>>

const ASKS = new Set(SCHOOLS.map(s => skillOf(s).ask))
export const chatOf = (run: Run): DreamChatMessage[] => {
  const at = run.dream.createdAt
  return [
    ...(run.open ? [{ role: 'dream' as const, text: run.open.reply, at }] : []),
    ...(run.answer ? [{ role: 'user' as const, text: run.answer, at }] : []),
    ...(run.analysis ? [{ role: 'dream' as const, text: run.analysis.reply, at, analysis: run.analysis.analysis }] : []),
  ]
}

/** The dream with what the opening gave it, and what the phone counts and ranks by itself */
export function onThePhone(run: Run, profile = run.profile) {
  const o = run.open
  const dream: Dream = { ...run.dream, ...(o?.title ? { title: o.title } : {}), ...(o?.mood ? { mood: o.mood } : {}), ...(o?.tags?.length ? { tags: o.tags } : {}), ...(o?.hold ? { hold: o.hold } : {}) }
  const series = seriesOf(dream, [dream, ...run.earlier])
  const answers = answersIn(chatOf(run), text => ASKS.has(text)).length
  return { dream, series, dreamer: forReading(profile, run.dob), ranked: rankSchools({ dream, profile, series, born: Boolean(run.dob), answers }) }
}

const about = (d: Dream) => ({ title: d.title, transcript: d.transcript, date: d.createdAt.slice(0, 10), mood: d.mood, tags: d.tags, readings: [] })

export async function openDream(run: Run, post: Post): Promise<Turn> {
  const { dream, series, dreamer } = onThePhone(run)
  return await post('/dream-chat', { dream: about(dream), dreamer, series, messages: [], start: true, cards: true, how: true }) as unknown as Turn
}

export async function analyse(run: Run, post: Post): Promise<Turn> {
  const { dream, series, dreamer } = onThePhone(run)
  const messages = chatOf({ ...run, analysis: undefined }).map(m => (m.analysis ? { role: m.role, text: analysisText(m), analysis: true } : { role: m.role, text: m.text }))
  return await post('/dream-chat', { dream: about(dream), dreamer, series, messages, cards: true, how: true }) as unknown as Turn
}

export async function readThrough(run: Run, school: Framework, post: Post, profile = run.profile): Promise<SchoolReading> {
  const { dream, series, dreamer } = onThePhone(run, profile)
  const r = await post('/analyze', {
    transcript: dream.transcript, dreamDate: dream.createdAt.slice(0, 10), mood: dream.mood, lucid: dream.lucid,
    dreamer, series, lens: school, said: answersIn(chatOf(run), text => ASKS.has(text)), how: true,
  })
  return { interp: (r.interpretations as DreamInterpretation[])[0], claims: (r.claims as ReadingClaim[]) ?? [], reflection: r.reflection as string, sent: r.sent as Sent }
}

/** The schools offered under a dream, without the stars: that one is read against the sky, by another route */
export const firstSchools = (run: Run, n: number, profile = run.profile): Framework[] =>
  onThePhone(run, profile).ranked.map(s => s.school).filter((s: School): s is Framework => s !== 'stars').slice(0, n)
