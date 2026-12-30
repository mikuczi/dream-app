import { useMemo, useState } from 'react'
import './EightWays.css'
import { readings } from '../data/schoolsApp'
import { t } from '../lib/i18n'

/** One dream, eight doors. Works on the phone alone: nothing is sent anywhere. */
export function EightWays({ said }: { said: string }) {
  const all = useMemo(() => readings(said), [said])
  const [open, setOpen] = useState(0)
  const { school, text } = all[open]
  return (
    <section className="eight" aria-label={t('Eight ways to read this dream')}>
      <p className="eight-lead">{t('Eight ways to read it. Each one asks a different question, and none of them has the last word.')}</p>
      <div className="eight-doors" role="tablist">
        {all.map(({ school: s }, i) => (
          <button key={s.id} role="tab" aria-selected={i === open} className={i === open ? 'is-open' : ''} onClick={() => setOpen(i)} aria-label={t(s.name)}><i /></button>
        ))}
      </div>
      <div className="eight-reading" role="tabpanel" key={school.id}>
        <p className="eight-name">{t(school.name)}</p>
        <p className="eight-question">{t(school.question)}</p>
        <p className="eight-text">{text}</p>
        <a className="eight-more" href={`https://speakwithdreams.com/academy/${school.id}`} target="_blank" rel="noopener">{t('How this school reads dreams')}</a>
      </div>
    </section>
  )
}
