import './StylePicker.css'
import { Tick } from './Tick'
import { PICTURE_STYLES } from '../data/pictureStyles'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'

/** The looks a dream picture can have, each with an example */
export function StylePicker({ value, onChange }: { value?: string; onChange: (id: string) => void }) {
  return (
    <div className="style-picker" role="radiogroup" aria-label={t('How your dream pictures look')}>
      {PICTURE_STYLES.map(s => (
        <button key={s.id} className={value === s.id ? 'is-on' : ''} role="radio" aria-checked={value === s.id}
          onClick={() => { haptic('selection'); onChange(s.id) }}>
          <img src={s.picture} alt="" />
          <span>{t(s.name)}<Tick on={value === s.id} /></span>
        </button>
      ))}
    </div>
  )
}
