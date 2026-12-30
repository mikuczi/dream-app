import { useMemo, useState } from 'react'
import './SearchScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import type { Dream } from '../types/dream'
import { locale, t } from '../lib/i18n'

interface Props {
  dreams: Dream[]
  onClose: () => void
  onOpenDream: (d: Dream) => void
}

export function SearchScreen({ dreams, onClose, onOpenDream }: Props) {
  const [query, setQuery] = useState('')

  // Every word has to be in the dream somewhere: "red house" finds "the house was red"
  const wanted = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const results = wanted.length === 0 ? [] : dreams.filter(d => {
    const all = `${d.title} ${d.transcript} ${d.tags.join(' ')} ${d.mood ?? ''}`.toLowerCase()
    return wanted.every(w => all.includes(w))
  })

  const common = useMemo(() => {
    const counts = new Map<string, number>()
    dreams.forEach(d => d.tags.forEach(t => counts.set(t, (counts.get(t) ?? 0) + 1)))
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag]) => tag)
  }, [dreams])

  return (
    <div className="search-screen">
      <div className="search-bar-row">
        <VoiceInput value={query} onChange={setQuery} onLive={setQuery} label={t('Search')} placeholder={t('Say what you\'re looking for')} autoStart maxLength={80}>
          {query && <button className="voice-input-side is-quiet" onClick={() => setQuery('')}>{t('Clear')}</button>}
        </VoiceInput>
        <button className="voice-input-side" onClick={onClose}>{t('Close')}</button>
      </div>

      <div className="search-results">
        {wanted.length > 0 && results.length === 0 && (
          <p className="search-empty">{t('No dreams with “{query}”', { query })}</p>
        )}

        {wanted.length === 0 && common.length > 0 && (
          <div className="search-hint">
            <p className="search-hint-text">{t('Often in your dreams')}</p>
            <div className="search-chips">
              {common.map(tag => <button key={tag} className="log-chip" onClick={() => setQuery(tag)}>{tag}</button>)}
            </div>
          </div>
        )}

        {results.map(d => (
          <button key={d.id} className="search-result-row" onClick={() => { onClose(); onOpenDream(d) }}>
            <span className="search-result-left">
              <span className="search-result-title">{d.title}</span>
              <span className="search-result-meta">
                {new Date(d.createdAt).toLocaleDateString(locale(), { month: 'short', day: 'numeric' })}
                {d.mood && <> · {t(d.mood)}</>}
                {d.tags.length > 0 && <> · {d.tags.slice(0, 2).join(', ')}</>}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
