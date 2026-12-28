import { useRef, type CSSProperties } from 'react'
import './SpokenWords.css'

const STEP = 55 // ms between two words that arrive together

/** What somebody is saying, word by word: each new word pops in, and dots show that more is being written down. */
export function SpokenWords({ settled, partial = '', waiting = false }: { settled: string; partial?: string; waiting?: boolean }) {
  const done = settled.split(/\s+/).filter(Boolean)
  const words = [...done, ...partial.split(/\s+/).filter(Boolean)]

  // A phrase from our server arrives all at once, so its words are let in one after another.
  // Each word keeps its own delay: changing it later would play the word again.
  const delays = useRef<number[]>([])
  const nextAt = useRef(0)
  if (words.length < delays.current.length) delays.current.length = words.length
  for (let i = delays.current.length; i < words.length; i++) {
    const now = performance.now()
    const at = Math.max(now, nextAt.current)
    nextAt.current = at + STEP
    delays.current.push(Math.min(at - now, 1600))
  }

  return (
    <p className="spoken">
      {words.map((w, i) => (
        <span key={i}><span className={`spoken-word ${i >= done.length ? 'is-new' : ''}`} style={{ '--d': `${Math.round(delays.current[i])}ms` } as CSSProperties}>{w}</span>{' '}</span>
      ))}
      {waiting && <span className="spoken-dots" aria-hidden="true"><i /><i /><i /></span>}
    </p>
  )
}
