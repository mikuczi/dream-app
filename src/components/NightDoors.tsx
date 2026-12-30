import { useMemo, useState } from 'react'
import './NightDoors.css'
import type { Dream } from '../types/dream'
import { dreamPicture, smallPicture } from '../lib/analyze'
import { locale, plural, t } from '../lib/i18n'

const nightKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/** A month as a row of doors, one for each night. Nights with a dream are lit; tap or slide to open one. */
export function NightDoors({ dreams, waitingIds, selected, onSelect }: {
  dreams: Dream[]
  /** Dreams without their own picture yet: their night is a plain lit door, not a stock photo */
  waitingIds?: Set<string>
  selected: Date | null
  onSelect: (night: Date | null) => void
}) {
  const [back, setBack] = useState(0) // months before this one
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()

  const byNight = useMemo(() => {
    const m = new Map<string, Dream[]>()
    for (const d of dreams) {
      const k = nightKey(new Date(d.createdAt))
      m.set(k, [...(m.get(k) ?? []), d])
    }
    return m
  }, [dreams])
  const oldest = useMemo(() => dreams.reduce((t, d) => Math.min(t, new Date(d.createdAt).getTime()), Date.now()), [dreams])

  const nights = Array.from({ length: days }, (_, i) => {
    const date = new Date(first.getFullYear(), first.getMonth(), i + 1)
    return { date, dreams: byNight.get(nightKey(date)) ?? [], future: date > now }
  })
  const lit = nights.filter(n => n.dreams.length)
  const label = first.toLocaleDateString(locale(), { month: 'long', ...(first.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })

  function move(by: number) { setBack(b => b + by); onSelect(null) }

  // The doors are narrow, so a finger anywhere on the row opens the nearest lit one
  function pick(e: React.PointerEvent<HTMLDivElement>) {
    if (!lit.length) return
    let best: Date | null = null, gap = 28
    e.currentTarget.querySelectorAll<HTMLElement>('[data-lit]').forEach(el => {
      const r = el.getBoundingClientRect(), d = Math.max(r.left - e.clientX, e.clientX - r.right, 0)
      if (d < gap) { gap = d; best = nights[Number(el.dataset.lit)].date }
    })
    if (!best) return
    const same = selected && nightKey(selected) === nightKey(best)
    if (e.type === 'pointerdown') onSelect(same ? null : best)
    else if (!same) onSelect(best)
  }

  return (
    <section className="doors" aria-label={t('Nights in {month}', { month: label })}>
      <div className="doors-head">
        <h2>{label}</h2>
        <span>{lit.length === 0 ? t('No dreams') : plural(lit.length, '{n} night', '{n} nights')}</span>
        <button onClick={() => move(1)} disabled={first.getTime() <= oldest} aria-label={t('Earlier month')}><svg viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6" /></svg></button>
        <button onClick={() => move(-1)} disabled={back === 0} aria-label={t('Later month')}><svg viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6" /></svg></button>
      </div>
      <div className={`doors-row ${selected ? 'has-open' : ''}`} onPointerDown={pick} onPointerMove={e => { if (e.buttons && selected) pick(e) }}>
        {nights.map((n, i) => {
          if (!n.dreams.length) return <i key={i} className={n.future ? 'is-ahead' : ''} />
          const open = selected && nightKey(selected) === nightKey(n.date)
          const pic = n.dreams.filter(d => !waitingIds?.has(d.id)).map(dreamPicture).find(Boolean)
          return (
            <button key={i} data-lit={i} className={open ? 'is-open' : ''} aria-pressed={Boolean(open)}
              style={pic ? { backgroundImage: `url("${smallPicture(pic)}")` } : undefined}
              onClick={e => { if (e.detail === 0) onSelect(open ? null : n.date) }}
              aria-label={`${n.date.toLocaleDateString(locale(), { month: 'long', day: 'numeric' })}: ${n.dreams.map(d => d.title).join(', ')}`} />
          )
        })}
      </div>
    </section>
  )
}
