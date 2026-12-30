import { useState } from 'react'
import './DreamSky.css'
import type { Dream } from '../types/dream'
import { chartWords, transitWords, type Birth } from '../lib/sky'
import { skyFor } from '../lib/astroReading'
import { locale, t } from '../lib/i18n'

interface DreamSkyProps {
  dream: Dream
  /** Null until they give a birthday */
  birth: Birth | null
  /** The server can write readings */
  canRead: boolean
  reading: boolean
  error?: string | null
  onRequest: () => void
  onBirthday: (dob: string) => void
  onOpenSettings: () => void
}

const night = (iso: string) => new Date(iso).toLocaleDateString(locale() === 'pl-PL' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' }).toLowerCase()

/** The dream against the dreamer's sky: short, blunt lines, then why, tied to the planets. */
export function DreamSky({ dream, birth, canRead, reading, error, onRequest, onBirthday, onOpenSettings }: DreamSkyProps) {
  const [dob, setDob] = useState('')
  const astro = dream.astro
  const made = birth ? skyFor(birth, dream) : null

  if (!birth || !made) {
    return (
      <div className="sky">
        <h2 className="sky-headline">{t('your dream, against your sky.')}</h2>
        <p className="sky-copy">{t('This reading puts the dream next to where the planets were when you were born, and where they were on the night you dreamt it. It needs your birthday, which stays private and is never shown.')}</p>
        <div className="sky-ask">
          <input className="sky-date" type="date" value={dob} max={new Date().toISOString().slice(0, 10)} onChange={e => setDob(e.target.value)} aria-label={t('Birthday')} />
          <button className="btn-quiet sky-btn" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(dob)} onClick={() => onBirthday(dob)}>{t('Save')}</button>
        </div>
      </div>
    )
  }

  const { chart, sky } = made
  const missing = !chart.has.time ? 'time and place' : !chart.has.place ? 'place' : ''

  return (
    <div className="sky">
      <p className="sky-chart">{astro?.chart ?? chartWords(chart)}</p>
      <p className="sky-night">{t('night of {date}. moon in {sign}, {phase}', { date: night(astro?.skyAt ?? sky.at), sign: sky.moon.sign, phase: sky.moon.phase })}{sky.retrograde.length ? t('. {planets} retrograde', { planets: sky.retrograde.join(', ') }) : ''}.</p>

      {astro ? (
        <>
          <h2 className="sky-headline">{astro.headline}</h2>
          <ul className="sky-lines">{astro.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>

          <section className="sky-why" aria-label={t('Why')}>
            <h3 className="sky-label">{t('Why')}</h3>
            {astro.why.map((w, i) => (
              <div key={i} className="sky-why-row">
                <p className="sky-about">{w.about}</p>
                <p className="sky-why-text">{w.text}</p>
              </div>
            ))}
          </section>

          <div className="sky-dodont">
            <section><h3 className="sky-label">{t('Do')}</h3><ul>{astro.do.map(d => <li key={d}>{d}</li>)}</ul></section>
            <section><h3 className="sky-label">{t('Don’t')}</h3><ul>{astro.dont.map(d => <li key={d}>{d}</li>)}</ul></section>
          </div>
        </>
      ) : (
        <>
          <section className="sky-why" aria-label={t('That night')}>
            <h3 className="sky-label">{t('That night')}</h3>
            {sky.transits.length ? sky.transits.map(t => (
              <div key={transitWords(t)} className="sky-why-row"><p className="sky-about is-lit">{transitWords(t)}</p></div>
            )) : <div className="sky-why-row"><p className="sky-about is-lit">{t('moon in {sign}', { sign: sky.moon.sign })}</p></div>}
          </section>
          {canRead && (
            <div className="sky-do">
              {error && <p className="sky-error" role="alert">{error}</p>}
              <button className="btn-quiet sky-btn" onClick={onRequest} disabled={reading}>
                {reading ? t('Reading your sky…') : error ? t('Try again') : t('Read it against my sky')}
              </button>
            </div>
          )}
        </>
      )}

      {missing && (
        <button className="sky-more" onClick={onOpenSettings}>
          {missing === 'place'
            ? t('Add your birth place in Settings to bring in your rising sign.')
            : t('Add your birth time and place in Settings to bring in your moon and rising.')}
        </button>
      )}
      <p className="sky-foot">{t('Written by AI from your chart and that night’s sky. A way to look at the dream, not a forecast.')}</p>
    </div>
  )
}
