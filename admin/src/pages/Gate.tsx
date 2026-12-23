import { AnimatePresence, motion } from 'motion/react'
import { Crown, Info, Lock, MoonStar, RefreshCw, Shield, UserRound } from 'lucide-react'
import { DEMO } from '../lib/api'
import type { Me } from '../lib/types'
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
      <motion.div
        className="gate__card glass"
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.div
          className="gate__mark brand__mark"
          initial={{ rotate: -18, scale: 0.8, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        >
          <MoonStar />
        </motion.div>
        <h1>Speak with Dreams</h1>
        <div className="label">Admin</div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={session.state}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <GateBody session={session} onGoogle={onGoogle} onDemo={onDemo} onSignOut={onSignOut} onRetry={onRetry} />
          </motion.div>
        </AnimatePresence>
      </motion.div>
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
          <p>A demo with invented people and dreams, served by this dev server. Nothing here touches Firebase.</p>
          {session.notice && (
            <div className="notice" style={{ textAlign: 'left', marginBottom: 16 }}><Info /><span>{session.notice}</span></div>
          )}
          <div className="gate__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={() => onDemo('admin')}><Crown />Enter as admin</button>
            <button type="button" className="btn btn--lg" onClick={() => onDemo('moderator')}><Shield />Enter as moderator</button>
            <button type="button" className="btn btn--ghost" onClick={() => onDemo('member')}><UserRound />Try a member account</button>
          </div>
          <div className="gate__foot">Changes last until the dev server restarts.</div>
        </>
      ) : (
        <>
          <p>Sign in with the Google account that has admin or moderator access.</p>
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
          {session.email && <div className="faint" style={{ fontSize: 13, marginBottom: 22 }}>Signed in as {session.email}</div>}
          <div className="gate__actions">
            {session.canRetry && <button type="button" className="btn btn--primary btn--lg" onClick={onRetry}><RefreshCw />Check again</button>}
            <button type="button" className="btn btn--lg" onClick={onSignOut}><Lock />{DEMO ? 'Back' : 'Use another account'}</button>
          </div>
        </>
      )

    default:
      return null
  }
}
