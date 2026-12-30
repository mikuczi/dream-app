import { useMemo, useState } from 'react'
import './NightsBoard.css'
import type { Dream } from '../types/dream'
import { monthOfNights, nightFacts, nightsFinding, topSymbols, weekdayNames } from '../lib/nights'
import { dreamFace } from '../lib/dreamFace'
import { t, locale } from '../lib/i18n'

interface NightsBoardProps {
  /** Every dream in the journal, private ones too: this is only ever shown to the dreamer */
  dreams: Dream[]
  pictureStyle?: string
  /** What came back, as words, for a journal without symbols of its own */
  themes?: { word: string; n: number }[]
  onOpenDream: (dream: Dream) => void
}

const monthName = (year: number, month: number) => {
  const s = new Date(year, month, 1).toLocaleDateString(locale() === 'pl-PL' ? 'pl-PL' : 'en-GB', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * The dashboard, inside Patterns: one finding about the nights in a sentence, the month with each dream's picture
 * in its day (tap a day to open the dream), and the symbols that show up most, as the words themselves.
 * A number that would be nothing isn't shown.
 */
export function NightsBoard({ dreams, pictureStyle, themes = [], onOpenDream }: NightsBoardProps) {
  const now = useMemo(() => new Date(), [])
  const [back, setBack] = useState(0)   // months before this one
  const shown = new Date(now.getFullYear(), now.getMonth() - back, 1)
  const year = shown.getFullYear(), month = shown.getMonth()

  const weeks = useMemo(() => monthOfNights(dreams, year, month, now), [dreams, year, month, now])
  const finding = useMemo(() => nightsFinding(dreams, now), [dreams, now])
  // A fact that only repeats the finding is left out
  const facts = useMemo(() => nightFacts(dreams, now).filter(f => f !== finding.replace(/\.$/, '')), [dreams, now, finding])
  const own = useMemo(() => topSymbols(dreams, 6), [dreams])
  const words = own.length ? own : themes.slice(0, 6)
  const days = useMemo(() => weekdayNames(locale() === 'pl-PL' ? 'pl-PL' : 'en-GB'), [])

  // As far back as the first dream
  const first = useMemo(() => dreams.reduce((min, d) => Math.min(min, Date.parse(d.createdAt) || min), now.getTime()), [dreams, now])
  const firstMonth = new Date(first)
  const canBack = year * 12 + month > firstMonth.getFullYear() * 12 + firstMonth.getMonth()

  if (!dreams.length) return null
  return (
    <section className="nb" aria-label={t('Your nights')}>
      <p className="nb-eyebrow">{t('Your nights')}</p>
      <h2 className="nb-finding">{finding}</h2>
      {facts.length > 0 && <p className="nb-facts">{facts.map(f => <span key={f}>{f}</span>)}</p>}

      <div className="nb-month">
        <button onClick={() => setBack(b => b + 1)} disabled={!canBack} aria-label={t('Month before')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
        </button>
        <p aria-live="polite">{monthName(year, month)}</p>
        <button onClick={() => setBack(b => Math.max(0, b - 1))} disabled={back === 0} aria-label={t('Month after')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
        </button>
      </div>

      <div className="nb-days" aria-hidden="true">{days.map(d => <span key={d}>{d}</span>)}</div>
      <div className="nb-grid" key={`${year}-${month}`}>
        {weeks.flat().map((night, i) => {
          if (night.out) return <i key={i} className="nb-out" />
          const n = night.date.getDate()
          const dream = night.dreams[0]
          if (!dream) return <span key={i} className={`nb-day ${night.today ? 'is-today' : ''} ${night.ahead ? 'is-ahead' : ''}`}><b>{n}</b></span>
          const picture = dreamFace(dream, pictureStyle)
          return (
            <button key={i} className={`nb-day has-dream ${picture ? '' : 'is-plain'} ${night.today ? 'is-today' : ''}`}
              style={picture ? { backgroundImage: `url("${picture.replace(/"/g, '%22')}")` } : undefined}
              aria-label={`${night.date.toLocaleDateString(locale() === 'pl-PL' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' })}: ${dream.title}`}
              onClick={() => onOpenDream(dream)}>
              <b>{n}</b>
              {night.dreams.length > 1 && <em>{night.dreams.length}</em>}
            </button>
          )
        })}
      </div>

      {words.length > 0 && (
        <div className="nb-words">
          <h3>{t('Shows up most')}</h3>
          <p>{words.map((w, i) => <span key={w.word} className={i === 0 && w.n > 1 ? 'is-first' : ''}>{w.word}{w.n > 1 && <small>{w.n}</small>}</span>)}</p>
        </div>
      )}
    </section>
  )
}
