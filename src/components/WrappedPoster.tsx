import type { CSSProperties } from 'react'
import './WrappedPoster.css'
import { nightPicture } from '../data/pictureStyles'
import { smallPicture } from '../lib/analyze'
import { num, type Wrapped } from '../lib/wrapped'
import { plural, t } from '../lib/i18n'

interface Props {
  w: Wrapped
  pictureStyle?: string
  onOpen: () => void
  /** Closes the poster. Left out for the small one, which stays in the profile. */
  onClose?: () => void
}

/** The year's last two digits, each a window onto one of their dreams: their own pictures first, then the app's for what came back most */
export function posterPictures(w: Wrapped, style?: string): [string, string] {
  const own = [...w.pictures].reverse().map(p => smallPicture(p.url))
  const themes = w.themes.map(th => (th.picture ? smallPicture(th.picture) : nightPicture(th.item.picture, style)))
  const all = [...new Set([...own, ...themes, nightPicture('horses', style), nightPicture('house', style)])]
  return [all[0], all[1]]
}

const title = (w: Wrapped) => (w.year ? t('Your {year} in dreams', { year: w.year }) : t('Your dreams, so far.'))

function Digits({ w, pictureStyle }: Pick<Props, 'w' | 'pictureStyle'>) {
  const pictures = posterPictures(w, pictureStyle)
  const digits = String(w.year ?? new Date().getFullYear()).slice(-2)
  const row = (turned: boolean) => (
    <span className={turned ? 'wp-water' : 'wp-digits'}>
      {[...digits].map((d, i) => <i key={i} style={{ '--picture': `url("${pictures[i].replace(/"/g, '%22')}")` } as CSSProperties}>{d}</i>)}
    </span>
  )
  return <span className="wp-year" aria-hidden="true">{row(false)}{row(true)}</span>
}

/**
 * Dreams wrapped, as a poster: the year stands on dark water, and its digits are windows onto the dreams.
 * With onClose it is the big one over the journal; without, the small one that stays in the profile.
 */
export function WrappedPoster({ w, pictureStyle, onOpen, onClose }: Props) {
  const lead = w.themes[0]?.item.label
  const line = [plural(w.dreams, '{n} dream', '{n} dreams', { n: num(w.dreams) }), lead && t('{theme} came back most', { theme: lead })].filter(Boolean).join('. ')
  return (
    <section className={`wp ${onClose ? '' : 'is-small'}`}>
      <button className="wp-open" onClick={onOpen}>
        <Digits w={w} pictureStyle={pictureStyle} />
        <span className="wp-words"><b>{title(w)}</b><small>{line}</small></span>
        {onClose && <span className="wp-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6.5v11l8.5-5.5z" /></svg></span>}
      </button>
      {onClose && (
        <button className="wp-close" onClick={onClose} aria-label={t('Close')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
        </button>
      )}
    </section>
  )
}
