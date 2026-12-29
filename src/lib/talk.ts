// The oracle in onboarding and "Talk to your dream" (backend/talk.js).
import { idToken, ReadingError, readingMessage } from './analyze'
import type { DreamerForReading } from './dreamerProfile'
import type { Dream, DreamChatMessage, ZodiacSign } from '../types/dream'

const backend = () => import.meta.env.VITE_BACKEND_URL as string | undefined

const MESSAGES: Record<string, string> = {
  chat_daily_limit: 'Your dream needs a rest. Talk again tomorrow.',
  oracle_daily_limit: 'Let’s carry on.',
}
const message = (code: string) => MESSAGES[code] ?? readingMessage(code)

async function post<T>(path: string, body: unknown): Promise<T> {
  const base = backend()
  if (!base) throw new ReadingError('not_connected', message('not_connected'))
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

/** One remark back and one follow-up question, after "tell me about yourself". Throws when the server can't. */
export async function askOracle(about: string, sign?: ZodiacSign | null): Promise<{ remark: string; question: string }> {
  const said = await post<{ remark?: unknown; question?: unknown }>('/oracle', { about, sign: sign ?? undefined })
  if (typeof said.remark !== 'string' || typeof said.question !== 'string') throw new ReadingError('server_error', message('server_error'))
  return { remark: said.remark, question: said.question }
}

/** The dream answers the last thing said */
export async function talkToDream(dream: Dream, dreamer: DreamerForReading | undefined, messages: DreamChatMessage[]): Promise<string> {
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
    messages: messages.slice(-20).map(m => ({ role: m.role, text: m.text })),
  }
  const r = await post<{ reply?: unknown }>('/dream-chat', body)
  if (typeof r.reply !== 'string' || !r.reply.trim()) throw new ReadingError('server_error', message('server_error'))
  return r.reply.trim()
}
