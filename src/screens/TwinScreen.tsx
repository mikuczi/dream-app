import { useState } from 'react'
import './TwinScreen.css'
import { TwinDoors } from '../components/TwinDoors'
import { Words } from '../components/Glyphs'
import { canSignIn } from '../lib/canSignIn'
import { inWords, type Twin } from '../lib/twin'
import { t } from '../lib/i18n'

interface TwinScreenProps {
  hasAccount: boolean
  /** No birthday on file: they have to say they are an adult */
  askAge: boolean
  /** They said yes before, so others can find them */
  on: boolean
  /** The words others would see. Only from dreams they shared. */
  pictures: string[]
  /** The look they chose for their dream pictures */
  pictureStyle?: string
  found: Twin | null
  /** Says yes (if they hadn't yet) and looks. Throws when it can't look right now. */
  onFind: () => Promise<Twin | null>
  onStop: () => void
  onOpen: (uid: string) => void
  onSignIn: () => void
  onBack: () => void
}

export function TwinScreen({ hasAccount, askAge, on, pictures, pictureStyle, found, onFind, onStop, onOpen, onSignIn, onBack }: TwinScreenProps) {
  const [looking, setLooking] = useState(false)
  const [adult, setAdult] = useState(false)
  const [problem, setProblem] = useState('')

  async function look() {
    setProblem('')
    setLooking(true)
    try {
      // Long enough to see the second door flicker
      await Promise.all([onFind(), new Promise(r => setTimeout(r, 1400))])
    } catch (err) {
      console.error('[twin] looking failed:', err)
      setProblem(t('We couldn’t look for your twin just now. Try again in a moment.'))
    } finally {
      setLooking(false)
    }
  }

  const words = inWords(pictures)
  const met = found && !looking
  const nothingShared = hasAccount && !pictures.length && !met

  const title = looking ? t('Looking behind the doors.')
    : met ? t('{name} also dreams of {what}.', { name: found.name, what: inWords(found.shared) })
    : problem ? t('That didn’t work.')
    : nothingShared ? t('Your twin needs a dream to go by.')
    : on ? t('Nobody yet.')
    : t('Somebody out there dreams like you.')

  return (
    <div className="twin">
      <button className="twin-back" onClick={onBack} aria-label={t('Back')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>

      <div className="twin-stage"><TwinDoors height={216} pictureStyle={pictureStyle} state={looking ? 'looking' : met ? 'met' : 'alone'} shows={met ? found.shared[0] : pictures[0]} /></div>

      <div className="twin-say" aria-live="polite">
        <h1 key={title}><Words text={title} /></h1>
        {!looking && !met && !problem && (
          !hasAccount ? <p>{canSignIn ? t('Sign in first, so the two of you can find each other.') : t('Finding a twin opens together with signing in. Both are coming soon.')}</p>
            : nothingShared ? <p>{t('We only compare dreams you’ve shared with your circle or with everyone. Private dreams are never used. Share one that keeps coming back, then look again.')}</p>
            : on ? <p>{t('Nobody who is looking dreams of {what}. You can be found too, so somebody may turn up.', { what: words })}</p>
            : <>
                <p>{t('We compare what comes back in the dreams you’ve shared. Other people looking for a twin will see your name, your photo and these words:')} <b>{words}</b>.</p>
                <p>{t('Private dreams are never used. You can stop at any time.')}</p>
              </>
        )}
        {problem && <p className="twin-problem" role="alert">{problem}</p>}
      </div>

      <div className="twin-do">
        {!hasAccount ? canSignIn && <button className="btn-primary" onClick={onSignIn}>{t('Sign in')}</button>
          : met ? <>
              <button className="btn-primary" onClick={() => onOpen(found.uid)}>{t('See their profile')}</button>
              {pictures.length > 0 && <button className="btn-quiet" onClick={look}>{t('Look for somebody else')}</button>}
            </>
          : nothingShared ? <button className="btn-primary" onClick={onBack}>{t('OK')}</button>
          : <>
              {askAge && !on && (
                <label className="twin-age"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />{t('I’m 18 or older')}</label>
              )}
              <button className="btn-primary" onClick={look} disabled={looking || (askAge && !on && !adult)}>{looking ? t('Looking…') : on ? t('Look again') : t('Find my twin')}</button>
            </>}
        {hasAccount && on && !looking && <button className="twin-stop" onClick={onStop}>{t('Stop being found')}</button>}
      </div>
    </div>
  )
}
