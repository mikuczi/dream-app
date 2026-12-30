import { useEffect, useState } from 'react'
import './InviteScreen.css'
import { DoorMark } from '../components/DoorMark'
import { canSignIn } from '../lib/canSignIn'
import { REWARD, loadInvites, sayInvitedBy, type Invites } from '../lib/invites'
import { SuggestedPeople } from '../components/SuggestedPeople'
import type { Dream } from '../types/dream'
import { t, plural } from '../lib/i18n'

interface Props {
  hasAccount: boolean
  link: string
  /** There is a server that makes readings and pictures, so there is something to give */
  rewards: boolean
  onShare: () => void
  onSignIn: () => void
  onBack: () => void
  /** Signed in: people already in the app are suggested right away, with a Follow button */
  me?: string
  dreams?: Dream[]
  blocked?: Set<string>
  followingSet?: Set<string>
  onFollow?: (uid: string, name: string, username: string) => void
  onOpenPerson?: (uid: string) => void
}

const NONE = new Set<string>()


export function InviteScreen({ hasAccount, link, rewards, onShare, onSignIn, onBack, me, dreams = [], blocked = NONE, followingSet = NONE, onFollow, onOpenPerson }: Props) {
  const [state, setState] = useState<Invites | null>(null)
  const [problem, setProblem] = useState('')
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const gives = rewards && hasAccount

  useEffect(() => {
    if (!gives) return
    let live = true
    loadInvites().then(s => { if (live) setState(s) }).catch(e => { if (live) setProblem(e.message) })
    return () => { live = false }
  }, [gives])

  async function say(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || sending) return
    setSending(true)
    setProblem('')
    try { setState(await sayInvitedBy(name)) } catch (err) { setProblem((err as Error).message) } finally { setSending(false) }
  }

  return (
    <div className="invite">
      <button className="invite-back" onClick={onBack} aria-label={t('Back')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>

      <h1>{t('Invite a friend')}</h1>
      {rewards ? (
        <>
          <p className="invite-sub">{t('When they save their first dream, you both get')}</p>
          <div className="invite-gift">
            <p><b>{REWARD}</b>{t('more readings')}</p>
            <p><b>{REWARD}</b>{t('more pictures')}</p>
          </div>
        </>
      ) : <p className="invite-sub">{t('Send them your link and keep a dream journal together.')}</p>}

      {hasAccount || !canSignIn ? (
        <>
          <button className="btn-primary" onClick={onShare}>{t('Share your link')}</button>
          <p className="invite-link">{link.replace(/^https?:\/\//, '')}</p>
        </>
      ) : (
        <>
          <button className="btn-primary" onClick={onSignIn}>{t('Sign in to get your link')}</button>
          <button className="invite-plain" onClick={onShare}>{t('Share the app without one')}</button>
        </>
      )}

      {me && onFollow && (
        <div className="invite-people">
          <SuggestedPeople me={me} dreams={dreams} blocked={blocked} followingSet={followingSet} onFollow={onFollow}
            onOpen={p => onOpenPerson?.(p.uid)} title={t('Already here: suggested for you')} max={8} />
        </div>
      )}

      {gives && state && (
        <>
          <section className="invite-doors" aria-label={plural(state.friends, '{n} friend so far', '{n} friends so far')}>
            <div aria-hidden="true">{Array.from({ length: state.max }, (_, i) => <DoorMark key={i} size={36} lit={i < state.friends} />)}</div>
            <p>
              {state.friends
                ? `${plural(state.friends, '{n} friend so far', '{n} friends so far')}. ${t('That’s {n} readings and {n} pictures.', { n: state.friends * state.reward })}`
                : t('Every friend lights a door.')}
              {state.waiting > 0 && ` ${t('{n} still to save a first dream.', { n: state.waiting })}`}
            </p>
            <small>{t('It counts for up to {n} friends.', { n: state.max })}</small>
          </section>

          {state.invitedBy && (
            <p className="invite-by">{state.invitedBy.done
              ? t('{name} invited you. You both got your {n} readings and {n} pictures.', { name: state.invitedBy.name, n: state.reward })
              : t('{name} invited you. Save your first dream and you both get {n} readings and {n} pictures.', { name: state.invitedBy.name, n: state.reward })}</p>
          )}
          {state.canSay && (
            <form className="invite-say" onSubmit={say}>
              <label htmlFor="invite-name">{t('Did a friend invite you?')}</label>
              <div>
                <input id="invite-name" value={name} onChange={e => setName(e.target.value)} placeholder={t('Their username')} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={21} />
                <button className="btn-primary invite-add" disabled={!name.trim() || sending}>{sending ? t('Checking') : t('Add')}</button>
              </div>
            </form>
          )}
        </>
      )}
      {problem && <p className="invite-problem" role="alert">{problem}</p>}
    </div>
  )
}
