import './MyCharactersScreen.css'
import type { Dream } from '../types/dream'
import { isBeing } from '../data/tagKinds'
import { t, plural } from '../lib/i18n'

interface Props { dreams: Dream[] }

export function MyCharactersScreen({ dreams }: Props) {
  // Count all tags across dreams
  const allCounts: Record<string, number> = {}
  dreams.forEach(d => d.tags.forEach(tag => { allCounts[tag] = (allCounts[tag] ?? 0) + 1 }))

  // Prefer being-like tags; fall back to all tags if none match
  const beingEntries = Object.entries(allCounts)
    .filter(([tag]) => isBeing(tag))
    .sort((a, b) => b[1] - a[1])

  const allEntries = Object.entries(allCounts).sort((a, b) => b[1] - a[1])
  const sorted = beingEntries.length > 0 ? beingEntries : allEntries
  const usingFallback = beingEntries.length === 0 && allEntries.length > 0

  return (
    <div className="chars-screen">
      <div className="chars-topbar">
        <h1 className="chars-title">{t('My Characters')}</h1>
        <p className="chars-sub">
          {sorted.length > 0
            ? plural(sorted.length, '{n} recurring figure', '{n} recurring figures')
            : t('No characters yet')}
        </p>
      </div>

      <div className="chars-scroll">
        {usingFallback && (
          <p className="chars-tip">
            {t('Tag people, animals, and beings by name (e.g. "Mom", "Stranger", "Black Cat") to track characters here.')}
          </p>
        )}

        {sorted.length === 0 ? (
          <div className="chars-empty">
            <p className="chars-empty-text">
              {t('Tag people, animals, and figures in your dreams to track recurring characters here.')}
            </p>
          </div>
        ) : (
          sorted.map(([name, count], i) => (
            <div key={name} className="char-row">
              <div className="char-avatar">{name.slice(0, 2).toUpperCase()}</div>
              <div className="char-info">
                <span className="char-name">{name}</span>
                <span className="char-count">{plural(count, 'Appeared in {n} dream', 'Appeared in {n} dreams')}</span>
              </div>
              <span className="char-rank">#{i + 1}</span>
            </div>
          ))
        )}
        <div style={{ height: 80 }} />
      </div>
    </div>
  )
}
