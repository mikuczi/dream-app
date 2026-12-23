import { useMemo, useState } from 'react'
import './EightWays.css'
import { readings } from '../data/schools'

/** One dream, eight doors. Works on the phone alone: nothing is sent anywhere. */
export function EightWays({ said }: { said: string }) {
  const all = useMemo(() => readings(said), [said])
  const [open, setOpen] = useState(0)
  const { school, text } = all[open]
  return (
    <section className="eight" aria-label="Eight ways to read this dream">
      <p className="eight-lead">Eight ways to read it. Each one asks a different question, and none of them has the last word.</p>
      <div className="eight-doors" role="tablist">
        {all.map(({ school: s }, i) => (
          <button key={s.id} role="tab" aria-selected={i === open} className={i === open ? 'is-open' : ''} onClick={() => setOpen(i)} aria-label={s.name}><i /></button>
        ))}
      </div>
      <div className="eight-reading" role="tabpanel" key={school.id}>
        <p className="eight-name">{school.name}</p>
        <p className="eight-question">{school.question}</p>
        <p className="eight-text">{text}</p>
        <a className="eight-more" href={`https://speakwithdreams.vercel.app/academy/${school.id}`} target="_blank" rel="noopener">How this school reads dreams</a>
      </div>
    </section>
  )
}
