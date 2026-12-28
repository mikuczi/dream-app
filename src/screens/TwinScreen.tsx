import { useState } from 'react'
import './TwinScreen.css'
import { TwinDoors } from '../components/TwinDoors'
import { Words } from '../components/Glyphs'
import { canSignIn } from '../lib/canSignIn'
import { inWords, type Twin } from '../lib/twin'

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
      setProblem('We couldn’t look for your twin just now. Try again in a moment.')
    } finally {
      setLooking(false)
    }
  }

  const words = inWords(pictures)
  const met = found && !looking
  const nothingShared = hasAccount && !pictures.length && !met

  const title = looking ? 'Looking behind the doors.'
    : met ? `${found.name} also dreams of ${inWords(found.shared)}.`
    : problem ? 'That didn’t work.'
    : nothingShared ? 'Your twin needs a dream to go by.'
    : on ? 'Nobody yet.'
    : 'Somebody out there dreams like you.'

  return (
    <div className="twin">
      <button className="twin-back" onClick={onBack} aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>

      <div className="twin-stage"><TwinDoors height={216} pictureStyle={pictureStyle} state={looking ? 'looking' : met ? 'met' : 'alone'} shows={met ? found.shared[0] : pictures[0]} /></div>

      <div className="twin-say" aria-live="polite">
        <h1 key={title}><Words text={title} /></h1>
        {!looking && !met && !problem && (
          !hasAccount ? <p>{canSignIn ? 'Sign in first, so the two of you can find each other.' : 'Finding a twin opens together with signing in. Both are coming soon.'}</p>
            : nothingShared ? <p>We only compare dreams you’ve shared with your circle or with everyone. Private dreams are never used. Share one that keeps coming back, then look again.</p>
            : on ? <p>Nobody who is looking dreams of {words}. You can be found too, so somebody may turn up.</p>
            : <>
                <p>We compare what comes back in the dreams you’ve shared. Other people looking for a twin will see your name, your photo and these words: <b>{words}</b>.</p>
                <p>Private dreams are never used. You can stop at any time.</p>
              </>
        )}
        {problem && <p className="twin-problem" role="alert">{problem}</p>}
      </div>

      <div className="twin-do">
        {!hasAccount ? canSignIn && <button className="btn-primary" onClick={onSignIn}>Sign in</button>
          : met ? <>
              <button className="btn-primary" onClick={() => onOpen(found.uid)}>See their profile</button>
              {pictures.length > 0 && <button className="btn-quiet" onClick={look}>Look for somebody else</button>}
            </>
          : nothingShared ? <button className="btn-primary" onClick={onBack}>OK</button>
          : <>
              {askAge && !on && (
                <label className="twin-age"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />I’m 18 or older</label>
              )}
              <button className="btn-primary" onClick={look} disabled={looking || (askAge && !on && !adult)}>{looking ? 'Looking…' : on ? 'Look again' : 'Find my twin'}</button>
            </>}
        {hasAccount && on && !looking && <button className="twin-stop" onClick={onStop}>Stop being found</button>}
      </div>
    </div>
  )
}
