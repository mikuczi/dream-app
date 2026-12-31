// The first dream, told before there is an account (screens/FirstDreamScreen). It waits on this device
// until they sign in, then goes into their journal with its picture and the conversation (App.tsx).
// Pictures and chat cost money, so a visitor without an account gets one picture and a few questions.
import type { Dream, DreamChatMessage, DreamMood } from '../types/dream'

const KEY = 'dj_first_dream'
const KEY_SPENT = 'dj_first_dream_spent'

/** Pictures made for visitors on this device, ever. One, plus one retry if it failed. */
export const GUEST_PICTURES = 2
/** Questions a visitor may ask the dream before "Keep this dream" is the only way on */
export const GUEST_QUESTIONS = 4

export interface FirstDream {
  id: string
  createdAt: string
  transcript: string
  spokenSeconds?: number
  /** Its recording is kept on this device (lib/dreamVoice.ts) */
  voiceNote?: boolean
  title?: string
  mood?: DreamMood
  tags?: string[]
  imageUrl?: string
  chat: DreamChatMessage[]
}

function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null } catch { return null }
}

/** The dream waiting for an account, if any. Ignored after a week: whoever opens the app then may be somebody else. */
export function loadFirstDream(): FirstDream | null {
  const d = read<FirstDream>(KEY)
  if (!d || typeof d.transcript !== 'string' || !d.transcript.trim() || !Array.isArray(d.chat)) return null
  if (!(Date.now() - Date.parse(d.createdAt) < 7 * 86_400_000)) return null
  return d
}

export function storeFirstDream(d: FirstDream): void {
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* private mode: it lives as long as the page */ }
}

export function forgetFirstDream(): void {
  try { localStorage.removeItem(KEY) } catch { /* nothing to forget */ }
}

/** Questions they asked (their own lines in the chat) */
export const questionsAsked = (chat: DreamChatMessage[]) => chat.filter(m => m.role === 'user').length

interface Spent { pictures: number }
const spent = (): Spent => ({ pictures: 0, ...read<Spent>(KEY_SPENT) })

/** May this device ask for one more visitor picture? Counts it when it may. */
export function takeGuestPicture(): boolean {
  const s = spent()
  if (s.pictures >= GUEST_PICTURES) return false
  try { localStorage.setItem(KEY_SPENT, JSON.stringify({ ...s, pictures: s.pictures + 1 })) } catch { /* counted for this page only */ }
  return true
}

/** The waiting dream as a journal dream: the conversation, the picture and the name the dream gave itself */
export function toJournalDream(first: FirstDream, base: Dream): Dream {
  return {
    ...base,
    id: first.id,
    createdAt: first.createdAt,
    ...(first.spokenSeconds && { spokenSeconds: first.spokenSeconds }),
    ...(first.voiceNote && { voiceNote: true }),
    ...(first.title && { title: first.title, quickTitle: false }),
    ...(first.mood && { mood: first.mood }),
    ...(first.tags?.length && { tags: first.tags }),
    ...(first.imageUrl && { imageUrl: first.imageUrl }),
    chat: first.chat,
  }
}
