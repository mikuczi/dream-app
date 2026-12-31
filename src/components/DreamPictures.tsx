import { useState } from 'react'
import './DreamPictures.css'
import { DoorLogo } from './DoorLogo'
import { t } from '../lib/i18n'

/** A dream's picture. A long dream has one for each part: swipe from the first to the last. */
export function DreamPictures({ pictures, making }: { pictures: string[]; making: boolean }) {
  const [at, setAt] = useState(0)
  const count = pictures.length + (making ? 1 : 0)
  if (count === 1) return <img className="dd-hero-img" src={pictures[0]} alt="" />
  return (
    <>
      <div className="dream-pictures" tabIndex={0} role="group" aria-label={t('Pictures of this dream')}
        onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {pictures.map((src, i) => <img key={src} src={src} alt={t('Picture {n} of {all}', { n: i + 1, all: pictures.length })} />)}
        {making && <div className="dream-pictures-making" role="status"><DoorLogo size={96} /><p>{t('Making the next picture')}</p></div>}
      </div>
      <div className="dream-pictures-dots" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => <span key={i} className={i === at ? 'is-on' : ''} />)}
      </div>
    </>
  )
}
