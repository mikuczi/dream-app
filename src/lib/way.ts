// The way somebody has gone with the reader: how far they know each other, and how much they could do in each dream.
// Worked out on the phone. The same steps are counted for everybody, without names, in the dashboard (backend/adminFunnel.js).
import type { Dream, Hold } from '../types/dream'
import { rightSoFar, type DreamerProfile } from './dreamerProfile.ts'
import { returning, told } from './reading.ts'
import { ENOUGH_DREAMS } from './series.ts'
import { t as tr } from './i18n.ts'

/** From nothing to a lot: the light in the corridor */
export const HOLD_LIGHT: Record<Hold, number> = { watching: 0.12, swept: 0.12, running: 0.3, stuck: 0.42, trying: 0.7, managing: 1 }
export const HOLD_SAYS: Record<Hold, string> = {
  watching: 'You only looked on.', swept: 'It swept you along.', running: 'You got away.',
  stuck: 'You couldn’t get through.', trying: 'You stood up to it.', managing: 'You managed.',
}

export interface Step {
  key: 'met' | 'told' | 'answered' | 'read' | 'judged' | 'returns' | 'known'
  name: string
  /** What the reader can do since then */
  gives: string
  done: boolean
  /** Only where there is something to count */
  count?: { n: number; of: number }
}

/** Answers under readings before the reader's guesses count for something */
const ENOUGH_ANSWERS = 3

export function stepsOf(dreams: Dream[], profile: DreamerProfile | undefined, born: boolean): Step[] {
  const list = told(dreams)
  const chats = dreams.flatMap(d => d.chat ?? [])
  const answers = rightSoFar(profile).of
  const back = returning(list).find(r => r.in.length > 1)
  return [
    { key: 'met', name: tr('You told me who you are'), gives: tr('I can read a dream for you, not for anybody.'), done: Boolean(born || profile?.about || profile?.onMind || profile?.birthOrder) },
    { key: 'told', name: tr('You told me a dream'), gives: tr('I have your words to start from.'), done: list.length > 0 },
    { key: 'answered', name: tr('You answered a question'), gives: tr('I know who is who, and what the day before was like.'), done: chats.some((m, i) => m.role === 'user' && chats[i - 1]?.role === 'dream' && chats[i - 1].text.includes('?')) },
    { key: 'read', name: tr('You had one read'), gives: tr('You saw how one school looks at you.'), done: dreams.some(d => d.interpretations?.length || d.astro) },
    { key: 'judged', name: tr('You told me when I was wrong'), gives: tr('I stop saying what isn’t you.'), done: answers >= ENOUGH_ANSWERS, count: { n: Math.min(answers, ENOUGH_ANSWERS), of: ENOUGH_ANSWERS } },
    { key: 'returns', name: tr('Something came back'), gives: back ? tr('{what}, {n} times now.', { what: back.theme.label, n: back.in.length }) : tr('Then I can say what keeps coming back.'), done: Boolean(back) },
    { key: 'known', name: tr('Ten dreams'), gives: tr('I know what is usual for you, so I see what is new.'), done: list.length >= ENOUGH_DREAMS, count: { n: Math.min(list.length, ENOUGH_DREAMS), of: ENOUGH_DREAMS } },
  ]
}

/** Dreams on each side before a change is worth a word */
const EACH_SIDE = 3

/** One sentence on how the light changed, or null when there is too little to say anything */
export function changeOf(dreams: Dream[]): string | null {
  const light = told(dreams).map(t => t.dream.hold).filter((h): h is Hold => Boolean(h)).map(h => HOLD_LIGHT[h]) // newest first
  if (light.length < EACH_SIDE * 2) return null
  const half = Math.min(5, Math.floor(light.length / 2))
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
  const change = mean(light.slice(0, half)) - mean(light.slice(half, half * 2))
  if (change > 0.2) return tr('In your last {n} dreams you could do more than in the {n} before.', { n: half })
  if (change < -0.2) return tr('Your last {n} dreams gave you less room than the {n} before.', { n: half })
  return tr('Your last {n} dreams gave you about as much room as the {n} before.', { n: half })
}
