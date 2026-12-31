// Answers to tap under the reader's question, so a yes or a no doesn't have to be written.
import { dreamLanguage } from './newDream.ts'
import type { DreamChatMessage } from '../types/dream'

const YES_NO = { pl: ['Tak', 'Nie', 'Nie wiem'], en: ['Yes', 'No', 'Not sure'], de: ['Ja', 'Nein', 'Weiß nicht'] }

// How a yes-or-no question starts. In Polish that is one word; "Czyja" and "Czym" are other questions.
const ASKS = {
  pl: /^(a |i |ale |no |więc )?czy /iu,
  en: /^(and |but |so )?(did|do|does|was|were|is|are|am|have|has|had|could|can|would|will|should)(n['’]t)? /iu,
  de: /^(und |aber )?(war|warst|waren|ist|bist|sind|hast|hat|hattest|hatte|haben|kennst|kanntest|kennt|könnte|konntest|kannst|gab|gibt|fühlst|fühlte|fühlten|willst|wolltest|würdest|glaubst|erinnert|erinnerst) /iu,
}
/** "Yours or somebody else's?" isn't answered with yes */
const CHOICE = { pl: /[ ,](czy|albo|lub|bądź) /iu, en: / or /iu, de: / oder /iu }

/** The answers the reader sent, or yes and no when an older line (or an older server) asked a yes-or-no question */
export function quickAnswers(line: Pick<DreamChatMessage, 'text' | 'answers'>): string[] {
  if (line.answers?.length) return line.answers
  const said = line.text.trim()
  if (!said.endsWith('?')) return []
  const question = said.slice(0, -1).split(/[.!?…:]\s+/).pop()!.trim()
  // Only Polish asks with "czy", also in a line too short to tell its language
  const lang = ASKS.pl.test(question) ? 'pl' : dreamLanguage(said)
  const start = question.match(ASKS[lang])
  return start && !CHOICE[lang].test(question.slice(start[0].length - 1)) ? YES_NO[lang] : []
}
