import { useEffect, useState } from 'react'
import './InviteScreen.css'
import { DoorMark } from '../components/DoorMark'
import { canSignIn } from '../lib/canSignIn'
import { REWARD, loadInvites, sayInvitedBy, type Invites } from '../lib/invites'

interface Props {
  hasAccount: boolean
  link: string
  /** There is a server that makes readings and pictures, so there is something to give */
  rewards: boolean
  onShare: () => void
  onSignIn: () => void
  onBack: () => void
}

const some = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function InviteScreen({ hasAccount, link, rewards, onShare, onSignIn, onBack }: Props) {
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
      <button className="invite-back" onClick={onBack} aria-label="Back">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>

      <h1>Invite a friend</h1>
      {rewards ? (
        <>
          <p className="invite-sub">When they save their first dream, you both get</p>
          <div className="invite-gift">
            <p><b>{REWARD}</b>more readings</p>
            <p><b>{REWARD}</b>more pictures</p>
          </div>
        </>
      ) : <p className="invite-sub">Send them your link and keep a dream journal together.</p>}

      {hasAccount || !canSignIn ? (
        <>
          <button className="btn-primary" onClick={onShare}>Share your link</button>
          <p className="invite-link">{link.replace(/^https?:\/\//, '')}</p>
        </>
      ) : (
        <>
          <button className="btn-primary" onClick={onSignIn}>Sign in to get your link</button>
          <button className="invite-plain" onClick={onShare}>Share the app without one</button>
        </>
      )}

      {gives && state && (
        <>
          <section className="invite-doors" aria-label={`${some(state.friends, 'friend', 'friends')} so far`}>
            <div aria-hidden="true">{Array.from({ length: state.max }, (_, i) => <DoorMark key={i} size={36} lit={i < state.friends} />)}</div>
            <p>
              {state.friends
                ? `${some(state.friends, 'friend', 'friends')} so far. That’s ${state.friends * state.reward} readings and ${state.friends * state.reward} pictures.`
                : 'Every friend lights a door.'}
              {state.waiting > 0 && ` ${state.waiting} still to save a first dream.`}
            </p>
            <small>It counts for up to {state.max} friends.</small>
          </section>

          {state.invitedBy && (
            <p className="invite-by">{state.invitedBy.done
              ? `${state.invitedBy.name} invited you. You both got your ${state.reward} readings and ${state.reward} pictures.`
              : `${state.invitedBy.name} invited you. Save your first dream and you both get ${state.reward} readings and ${state.reward} pictures.`}</p>
          )}
          {state.canSay && (
            <form className="invite-say" onSubmit={say}>
              <label htmlFor="invite-name">Did a friend invite you?</label>
              <div>
                <input id="invite-name" value={name} onChange={e => setName(e.target.value)} placeholder="Their username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={21} />
                <button className="btn-quiet" disabled={!name.trim() || sending}>{sending ? 'Checking' : 'Add'}</button>
              </div>
            </form>
          )}
        </>
      )}
      {problem && <p className="invite-problem" role="alert">{problem}</p>}
    </div>
  )
}
