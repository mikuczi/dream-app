// One analysis in the dream chat, as a card that folds into a line: its name, what it says in short, and a tap opens it.
import { useId, type ReactNode } from 'react'
import './ReadingCard.css'
import type { DreamAnalysis } from '../types/dream'
import { t } from '../lib/i18n'

interface ReadingCardProps {
  name: string
  /** What it looks at, under the name while it is open */
  about?: string
  /** What it says in one sentence, under the name while it is closed */
  short?: string
  open: boolean
  onToggle: () => void
  className?: string
  children: ReactNode
}

export function ReadingCard({ name, about, short, open, onToggle, className = '', children }: ReadingCardProps) {
  const id = useId()
  const line = open ? about : short ?? about
  return (
    <section className={`reading-card ${open ? 'is-open' : ''} ${className}`}>
      <h3>
        <button className="reading-card-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span className="reading-card-words">
            <span className="reading-card-name">{name}</span>
            {line && <span className="reading-card-line">{line}</span>}
          </span>
          <svg className="reading-card-chevron" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h3>
      {/* Hidden, not taken away: a birthday being typed inside stays */}
      <div id={id} className="reading-card-body" hidden={!open}>{children}</div>
    </section>
  )
}

/** The plain analysis: what it may be about, the moments behind that, how they join, and something for today */
export function AnalysisText({ analysis }: { analysis: DreamAnalysis }) {
  return (
    <div className="analysis">
      <p className="analysis-gist">{analysis.gist}</p>
      <ul className="analysis-moments">
        {analysis.moments.map((m, i) => (
          <li key={i}>
            <p className="analysis-detail">{m.detail}</p>
            <p className="analysis-means">{m.means}</p>
          </li>
        ))}
      </ul>
      <p className="analysis-together">{analysis.together}</p>
      {analysis.today && (
        <div className="analysis-today">
          <h4>{t('For today')}</h4>
          <p>{analysis.today}</p>
        </div>
      )}
    </div>
  )
}
