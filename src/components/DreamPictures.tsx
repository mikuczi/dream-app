import { useRef, useState } from 'react'
import './DreamPictures.css'
import { DoorLogo } from './DoorLogo'
import { t } from '../lib/i18n'

/** A dream's picture. A dream can have several, one for each part: swipe from the first to the last. */
export function DreamPictures({ pictures, making = false }: { pictures: string[]; making?: boolean }) {
  const [at, setAt] = useState(0)
  const row = useRef<HTMLDivElement>(null)
  const count = pictures.length + (making ? 1 : 0)
  if (count === 1) return <img className="dd-hero-img" src={pictures[0]} alt="" />
  const go = (to: number) => row.current?.scrollTo({ left: to * row.current.clientWidth, behavior: 'smooth' })
  return (
    <>
      <div ref={row} className="dream-pictures" tabIndex={0} role="group" aria-label={t('Pictures of this dream')}
        onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {pictures.map((src, i) => (
          <img key={src} src={src} alt={t('Picture {n} of {all}', { n: i + 1, all: pictures.length })} loading="lazy" decoding="async"
            onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
        ))}
        {making && <div className="dream-pictures-making" role="status"><DoorLogo size={96} /><p>{t('Making the next picture')}</p></div>}
      </div>
      {/* For a mouse, which can't swipe */}
      {at > 0 && <button className="dream-pictures-arrow is-back" onClick={e => { e.stopPropagation(); go(at - 1) }} aria-label={t('Previous picture')}><Arrow /></button>}
      {at < count - 1 && <button className="dream-pictures-arrow" onClick={e => { e.stopPropagation(); go(at + 1) }} aria-label={t('Next picture')}><Arrow /></button>}
      <div className="dream-pictures-dots" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => <span key={i} className={i === at ? 'is-on' : ''} />)}
      </div>
    </>
  )
}

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
