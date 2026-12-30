import { useState, useRef, useEffect } from 'react'
import './AskDreamsScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import type { Dream } from '../types/dream'
import { plural, t } from '../lib/i18n'

interface Props { dreams: Dream[] }

type Message = { id: string; role: 'user' | 'assistant'; text: string }

const SUGGESTIONS = [
  'What does water mean in my dreams?',
  'Why do I keep dreaming about falling?',
  'What does it mean to dream about flying?',
  'Are my recurring symbols connected?',
]

const CANNED: Record<string, string> = {
  water: 'Water in dreams often represents the unconscious mind, emotions, and the flow of life. Still water suggests inner calm; turbulent water may reflect emotional unrest.',
  falling: 'Falling dreams often arise during transitions or periods of anxiety. They can signal a loss of control or fear of failure — but they rarely predict anything literal.',
  flying: 'Flying dreams are among the most positive. They suggest freedom, ambition, and transcendence. Often they correlate with waking confidence or a feeling of breaking free.',
  default: 'That\'s a fascinating dream pattern. Your symbols suggest a deeper emotional narrative worth exploring. Try journaling about what those images evoke for you in waking life.',
}

function generateReply(question: string): string {
  const q = question.toLowerCase()
  if (q.includes('water') || q.includes('ocean') || q.includes('river')) return CANNED.water
  if (q.includes('fall') || q.includes('falling')) return CANNED.falling
  if (q.includes('fly') || q.includes('flying')) return CANNED.flying
  return CANNED.default
}

export function AskDreamsScreen({ dreams }: Props) {
  const [messages, setMessages] = useState<Message[]>([
    { id: '0', role: 'assistant', text: t('Ask me anything about your dreams. I can help you interpret symbols, patterns, and recurring themes.') }
  ])
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  function send(text: string, key = text) {
    if (!text.trim() || loading) return
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: text.trim() }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)

    setTimeout(() => {
      const reply = t(generateReply(key))
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', text: reply }])
      setLoading(false)
    }, 1000 + Math.random() * 800)
  }

  return (
    <div className="ask-screen">
      <div className="ask-topbar">
        <h1 className="ask-title">{t('Ask your dreams')}</h1>
        <p className="ask-sub">{plural(dreams.length, '{n} dream in your journal', '{n} dreams in your journal')}</p>
      </div>

      <div className="ask-messages">
        {messages.map(msg => (
          <div key={msg.id} className={`ask-msg ${msg.role}`}>
            <p className="ask-msg-text">{msg.text}</p>
          </div>
        ))}
        {loading && (
          <div className="ask-msg assistant">
            <p className="ask-msg-text ask-loading">···</p>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {messages.length <= 1 && (
        <div className="ask-suggestions">
          {SUGGESTIONS.map(s => (
            <button key={s} className="ask-suggestion-chip" onClick={() => send(t(s), s)}>
              {t(s)}
            </button>
          ))}
        </div>
      )}

      <div className="ask-input-bar">
        <VoiceInput value="" onChange={() => {}} onSaid={send} label={t('Your question')} placeholder={t('Ask out loud')} maxLength={300} />
      </div>
    </div>
  )
}
