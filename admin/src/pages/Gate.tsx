import { AnimatePresence, motion } from 'motion/react'
import { Info } from 'lucide-react'
import { DEMO } from '../lib/api'
import type { Me } from '../lib/types'
import { DoorMark } from '../components/DoorMark'
import { GoogleGlyph, Spinner } from '../components/ui'
import type { DemoRole } from '../App'

export type Session =
  | { state: 'loading' }
  | { state: 'unconfigured' }
  | { state: 'signed-out'; notice?: string }
  | { state: 'checking'; email: string | null }
  | { state: 'denied'; email: string | null; message: string; canRetry: boolean }
  | { state: 'ready'; me: Me }

export function Gate({ session, onGoogle, onDemo, onSignOut, onRetry }: {
  session: Session
  onGoogle: () => void
  onDemo: (role: DemoRole) => void
  onSignOut: () => void
  onRetry: () => void
}) {
  return (
    <div className="gate">
      <div className="gate__card">
        <div className="gate__mark"><DoorMark size={84} /></div>
        <h1>Behind the door</h1>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={session.state}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <GateBody session={session} onGoogle={onGoogle} onDemo={onDemo} onSignOut={onSignOut} onRetry={onRetry} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function GateBody({ session, onGoogle, onDemo, onSignOut, onRetry }: Parameters<typeof Gate>[0]) {
  switch (session.state) {
    case 'loading':
    case 'checking':
      return (
        <>
          <p>{session.state === 'checking' ? 'Checking your access…' : 'One moment…'}</p>
          <div style={{ display: 'grid', placeItems: 'center', paddingBottom: 12 }}><Spinner size={22} /></div>
        </>
      )

    case 'unconfigured':
      return (
        <>
          <p>Firebase isn't set up for this site yet.</p>
          <div className="notice notice--info" style={{ textAlign: 'left' }}>
            <Info />
            <span>
              Put the app's <code>VITE_FB_*</code> values in <code>.env.local</code> (the app's own file one folder up works
              too) and set <code>VITE_BACKEND_URL</code>. Or run <code>npm run demo</code> to look around with invented data.
            </span>
          </div>
        </>
      )

    case 'signed-out':
      return DEMO ? (
        <>
          <p>The admin side of Speak with Dreams, with made-up people. Nothing here is real.</p>
          {session.notice && (
            <div className="notice" style={{ textAlign: 'left', marginBottom: 16 }}><Info /><span>{session.notice}</span></div>
          )}
          <div className="gate__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={() => onDemo('admin')}>Enter as admin</button>
            <button type="button" className="btn btn--lg" onClick={() => onDemo('moderator')}>Enter as moderator</button>
            <button type="button" className="btn btn--ghost" onClick={() => onDemo('member')}>Try a member account</button>
          </div>
          <div className="gate__foot">What you change here is gone when the demo restarts.</div>
        </>
      ) : (
        <>
          <p>The admin side of Speak with Dreams. Sign in with the Google account that has a staff role.</p>
          {session.notice && (
            <div className="notice" style={{ textAlign: 'left', marginBottom: 16 }}><Info /><span>{session.notice}</span></div>
          )}
          <div className="gate__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={onGoogle}><GoogleGlyph />Continue with Google</button>
          </div>
          <div className="gate__foot">Only admins and moderators get in. Everything done here is logged.</div>
        </>
      )

    case 'denied':
      return (
        <>
          <p style={{ marginBottom: 16 }}>{session.message}</p>
          {session.email && <div className="faint" style={{ marginBottom: 22 }}>Signed in as {session.email}</div>}
          <div className="gate__actions">
            {session.canRetry && <button type="button" className="btn btn--primary btn--lg" onClick={onRetry}>Check again</button>}
            <button type="button" className="btn btn--lg" onClick={onSignOut}>{DEMO ? 'Back' : 'Use another account'}</button>
          </div>
        </>
      )

    default:
      return null
  }
}
