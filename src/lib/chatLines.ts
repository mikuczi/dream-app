// Lines of the dream chat, as the reader and the readings get them.
import type { DreamChatMessage } from '../types/dream'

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

/** The analysis in one piece, so the reader remembers what it said */
export const analysisText = ({ text, analysis: a }: DreamChatMessage) =>
  a ? [text, a.gist, ...a.moments.map(m => `${m.detail}: ${m.means}`), a.together, a.today].filter(Boolean).join('\n') : text
