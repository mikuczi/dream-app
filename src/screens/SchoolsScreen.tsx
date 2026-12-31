// Every way a dream can be read: what it asks, what it needs to know, how sure anybody can be of it, and how often
// it has been right about you. How each one works is in backend/schools/<name>/SKILL.md.
import { useState } from 'react'
import { rightSoFar, type DreamerProfile } from '../lib/dreamerProfile'
import { SCHOOLS, skillOf, type School } from '../lib/schools'
import type { Evidence } from '../data/schoolSkills'
import type { Dream } from '../types/dream'
import { t } from '../lib/i18n'
import './SchoolsScreen.css'

const EVIDENCE: Record<Evidence, string> = {
  strong: 'Well tested', mixed: 'Partly tested', weak: 'Hardly tested', tradition: 'A tradition, not a science',
}
const DOTS: Record<Evidence, number> = { strong: 3, mixed: 2, weak: 1, tradition: 0 }

interface SchoolsScreenProps {
  profile?: DreamerProfile
  /** The newest dream that can be read */
  dream?: Dream
  onRead?: (dream: Dream, school: School) => void
}

export function SchoolsScreen({ profile, dream, onRead }: SchoolsScreenProps) {
  const [open, setOpen] = useState<School | null>(null)
  const right = rightSoFar(profile)
  return (
    <div className="schools-screen">
      <div className="schools-topbar">
        <h1 className="schools-title">{t('Ways to read a dream')}</h1>
        <p className="schools-sub">
          {right.of
            ? t('So far the reader was right about you {yes} of {of} times.', { yes: right.yes, of: right.of })
            : t('Each one asks something else. Say yes or no under a reading, and the reader learns which ones fit you.')}
        </p>
      </div>
      <ul className="schools-list">
        {SCHOOLS.map(id => {
          const k = skillOf(id)
          const fit = id === 'stars' ? undefined : profile?.fits?.[id]
          const isOpen = open === id
          return (
            <li key={id} className={`school ${isOpen ? 'is-open' : ''}`}>
              <button className="school-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}>
                <span className="school-name">{t(k.label)}</span>
                <span className="school-question">{t(k.question)}</span>
              </button>
              {isOpen && (
                <div className="school-body">
                  <dl>
                    <dt>{t('Looks at')}</dt><dd>{t(k.looksAt)}</dd>
                    <dt>{t('Good for')}</dt><dd>{t(k.when)}</dd>
                    <dt>{t('Needs from you')}</dt><dd>{t(k.needs)}</dd>
                    <dt>
                      <span className="school-dots" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} className={n <= DOTS[k.evidence] ? 'on' : ''} />)}</span>
                      {t(EVIDENCE[k.evidence])}
                    </dt>
                    <dd>{t(k.evidenceLine)}</dd>
                    {fit && fit.yes + fit.no > 0 && <><dt>{t('About you')}</dt><dd>{t('Right {yes} of {of} times', { yes: fit.yes, of: fit.yes + fit.no })}</dd></>}
                  </dl>
                  {dream && onRead && <button className="school-read" onClick={() => onRead(dream, id)}>{t('Read “{title}” this way', { title: dream.title })}</button>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
