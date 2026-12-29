import { useEffect, useRef, useState } from 'react'
import './DreamChatScreen.css'
import { SayOrType } from '../components/SayOrType'
import { DoorLogo } from '../components/DoorLogo'
import { haptic } from '../lib/haptics'
import { talkToDream } from '../lib/talk'
import { ReadingError, readingMessage, dreamPicture, smallPicture } from '../lib/analyze'
import type { DreamerForReading } from '../lib/dreamerProfile'
import type { Dream, DreamChatMessage } from '../types/dream'

interface Props {
  dream: Dream
  /** The portrait from onboarding, as the dream gets it */
  dreamer?: DreamerForReading
  onBack: () => void
  /** Keeps the conversation on the dream (private, like the dream) */
  onSave: (chat: DreamChatMessage[]) => void
}

const ORDER_ASK: Record<NonNullable<DreamerForReading['birthOrder']>, string> = {
  eldest: 'Is this about being the eldest?',
  middle: 'Is this about being the middle one?',
  youngest: 'Is this about being the youngest?',
  only: 'Is this about growing up alone?',
}

/** Things to ask first, from the dream and from the portrait */
export function firstQuestions(dream: Dream, dreamer?: DreamerForReading): string[] {
  const tag = dream.tags.find(t => t.length > 2)
  return [
    tag ? `Why did you show me ${tag.startsWith('a ') || tag.startsWith('the ') ? tag : `the ${tag}`}?` : 'Why did you come last night?',
    'What are you trying to tell me?',
    dreamer?.onMind ? 'Is this about what’s on my mind?' : dreamer?.birthOrder ? ORDER_ASK[dreamer.birthOrder] : 'Which part of you is me?',
    dreamer?.sign ? `What would a ${dreamer.sign[0].toUpperCase()}${dreamer.sign.slice(1)} miss in you?` : 'How should you have ended?',
  ]
}

/**
 * Talk to your dream: the dream answers in the first person (Gestalt dreamwork), knowing
 * what it was, how it was read and who dreamt it.
 */
export function DreamChatScreen({ dream, dreamer, onBack, onSave }: Props) {
  const [chat, setChat] = useState<DreamChatMessage[]>(dream.chat ?? [])
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const bottom = useRef<HTMLDivElement>(null)
  const picture = dreamPicture(dream)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [chat.length, waiting, error])

  async function say(words: string, before: DreamChatMessage[] = chat) {
    const text = words.trim()
    if (!text || waiting) return
    haptic('light')
    const end = before[before.length - 1]
    const asked = end?.role === 'user' && end.text === text ? before : [...before, { role: 'user' as const, text, at: new Date().toISOString() }]
    setChat(asked)
    setDraft('')
    setError('')
    setWaiting(true)
    try {
      const reply = await talkToDream(dream, dreamer, asked)
      const all = [...asked, { role: 'dream' as const, text: reply, at: new Date().toISOString() }]
      setChat(all)
      onSave(all)
      haptic('selection')
    } catch (err) {
      setError(err instanceof ReadingError ? err.message : readingMessage('server_error'))
      onSave(asked)
    } finally {
      setWaiting(false)
    }
  }

  const last = chat[chat.length - 1]

  return (
    <div className="dc">
      <header className="dc-top">
        <button className="glass glass-circle" onClick={onBack} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dc-who">
          <span className="dc-face" aria-hidden="true">{picture ? <img src={smallPicture(picture)} alt="" /> : <DoorLogo size={22} />}</span>
          <span className="dc-who-text">
            <span className="dc-name">{dream.title}</span>
            <span className="dc-sub">{waiting ? 'Your dream is answering…' : 'Your dream, talking back'}</span>
          </span>
        </span>
      </header>

      <div className="dc-scroll">
        <div className="dc-intro">
          <h1 className="dc-title rise">Talk to your dream</h1>
          <p className="dc-why rise" style={{ '--d': '80ms' } as React.CSSProperties}>
            Fritz Perls, who began Gestalt therapy, had people speak with every part of a dream, because every part is you. Here the dream answers, knowing its reading{dreamer ? ' and your portrait' : ''}.
          </p>
        </div>

        <div className="dc-messages" aria-live="polite">
          {chat.map((m, i) => (
            <div key={i} className={`dc-msg is-${m.role}`}>
              <p>{m.text}</p>
            </div>
          ))}
          {waiting && <div className="dc-msg is-dream is-waiting" role="status"><p><span /><span /><span /></p></div>}
          {error && (
            <div className="dc-error" role="alert">
              <p>{error}</p>
              {last?.role === 'user' && <button onClick={() => void say(last.text, chat)}>Try again</button>}
            </div>
          )}
        </div>

        {chat.length === 0 && !waiting && (
          <div className="dc-starts" role="group" aria-label="Things to ask">
            {firstQuestions(dream, dreamer).map((q, i) => (
              <button key={q} className="dc-start rise" style={{ '--d': `${160 + i * 60}ms` } as React.CSSProperties} onClick={() => void say(q)}>{q}</button>
            ))}
          </div>
        )}
        <div ref={bottom} />
      </div>

      <footer className="dc-bar">
        <SayOrType line={false} sendLabel="Send" value={draft} onChange={setDraft} onSaid={words => void say(words)}
          label="Ask your dream" placeholder="Ask it something" />
      </footer>
    </div>
  )
}
