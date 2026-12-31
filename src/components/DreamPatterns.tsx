import { useMemo, useState } from 'react'
import './DreamPatterns.css'
import type { Dream } from '../types/dream'
import type { DreamMatch } from '../lib/matches'
import { patternsOf } from '../lib/dreamPatterns'
import { shortDate } from '../lib/reading'
import { haptic } from '../lib/haptics'
import { plural, t } from '../lib/i18n'

interface Props {
  dream: Dream
  /** Your own dreams, to see what comes back */
  dreams: Dream[]
  /** People who shared a dream close to this one */
  matches?: DreamMatch[] | null
  onOpenMatches?: () => void
  onOpenDream?: (dream: Dream) => void
}

/** The other tab of a dream: who dreamt something close, and what in it has come back */
export function DreamPatterns({ dream, dreams, matches, onOpenMatches, onOpenDream }: Props) {
  const patterns = useMemo(() => patternsOf(dream, dreams), [dream, dreams])
  const back = patterns.filter(p => p.also.length > 0)
  const first = patterns.filter(p => !p.also.length)
  const [open, setOpen] = useState<string | null>(null)

  return (
    <div className="dp">
      {matches && matches.length > 0 && onOpenMatches && (
        <button className="dp-row dp-others" onClick={onOpenMatches}>
          <span className="dp-faces" aria-hidden="true">
            {matches.slice(0, 3).map(m => (
              <span key={m.post.id}>{m.post.authorPhoto ? <img src={m.post.authorPhoto} alt="" /> : (m.post.authorName || 'D').charAt(0)}</span>
            ))}
          </span>
          <span className="dp-name">{matches.length === 1 ? t('Somebody dreamt something close') : plural(matches.length, '{n} person dreamt something close', '{n} people dreamt something close')}</span>
          <span className="dp-chev" aria-hidden="true">›</span>
        </button>
      )}

      {back.length > 0 && (
        <section>
          <h2 className="dp-title">{t('Came back')}</h2>
          <ul className="dp-list">
            {back.map(p => (
              <li key={p.id}>
                <button className="dp-row" aria-expanded={open === p.id} onClick={() => { haptic('selection'); setOpen(o => (o === p.id ? null : p.id)) }}>
                  <span className="dp-name">{p.label}</span>
                  <span className="dp-count">{plural(p.also.length, 'in {n} other dream', 'in {n} other dreams')}</span>
                  <span className={`dp-chev ${open === p.id ? 'is-open' : ''}`} aria-hidden="true">›</span>
                </button>
                {open === p.id && (
                  <ul className="dp-dreams">
                    {p.also.slice(0, 5).map(d => (
                      <li key={d.id}>
                        <button onClick={() => onOpenDream?.(d)}>
                          <span>{d.title}</span>
                          <span>{shortDate(d.createdAt)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {first.length > 0 && (
        <section>
          <h2 className="dp-title">{t('Here for the first time')}</h2>
          <p className="dp-first">{first.map(p => p.label).join(', ')}</p>
        </section>
      )}

      {!patterns.length && <p className="dp-first">{t('Nothing in this dream has come back yet. A few more dreams, and patterns start to show.')}</p>}
    </div>
  )
}
