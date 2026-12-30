import { useState } from 'react'
import './CollectionsScreen.css'
import type { Dream } from '../types/dream'
import { locale, plural, t } from '../lib/i18n'

interface Props { dreams: Dream[] }

type Collection = { id: string; name: string; filter: (d: Dream) => boolean }

const BUILT_IN: Collection[] = [
  { id: 'lucid',     name: 'Lucid Dreams', filter: d => d.lucid },
  { id: 'peaceful',  name: 'Peaceful', filter: d => d.mood === 'peaceful' },
  { id: 'recurring', name: 'Recurring', filter: d => d.recurring },
  { id: 'joyful',    name: 'Joyful', filter: d => d.mood === 'joyful' },
  { id: 'anxious',   name: 'Anxious', filter: d => d.mood === 'anxious' },
  { id: 'scary',     name: 'Nightmares', filter: d => d.mood === 'scary' },
]

export function CollectionsScreen({ dreams }: Props) {
  const [active, setActive] = useState<string | null>(null)

  const activeCol = BUILT_IN.find(c => c.id === active)
  const colDreams = activeCol ? dreams.filter(activeCol.filter) : []

  if (active && activeCol) {
    return (
      <div className="col-screen">
        <div className="col-topbar">
          <button className="col-back-btn" onClick={() => setActive(null)} aria-label={t('Back')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></button>
          <h1 className="col-title">{t(activeCol.name)}</h1>
          <p className="col-sub">{plural(colDreams.length, '{n} dream', '{n} dreams')}</p>
        </div>
        <div className="col-scroll">
          {colDreams.length === 0 ? (
            <div className="col-empty">
              <p className="col-empty-text">{t('No dreams in this collection yet.')}</p>
            </div>
          ) : (
            colDreams.map(d => (
              <div key={d.id} className="col-dream-row">
                <span className="col-dream-title">{d.title}</span>
                <span className="col-dream-date">
                  {new Date(d.createdAt).toLocaleDateString(locale(), { month: 'short', day: 'numeric' })}
                </span>
              </div>
            ))
          )}
          <div style={{ height: 80 }} />
        </div>
      </div>
    )
  }

  return (
    <div className="col-screen">
      <div className="col-topbar">
        <h1 className="col-title">{t('Collections')}</h1>
        <p className="col-sub">{t('Curated dream groups')}</p>
      </div>
      <div className="col-scroll">
        <div className="col-grid">
          {BUILT_IN.map(col => {
            const count = dreams.filter(col.filter).length
            return (
              <button key={col.id} className="col-card" onClick={() => setActive(col.id)}>
                <span className="col-card-name">{t(col.name)}</span>
                <span className="col-card-count">{count}</span>
              </button>
            )
          })}
        </div>
        <div style={{ height: 80 }} />
      </div>
    </div>
  )
}
