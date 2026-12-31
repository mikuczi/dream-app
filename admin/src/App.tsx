import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Activity, BookOpen, Bug, ChartNoAxesColumn, Filter, KeyRound, LayoutGrid, LogOut, MessagesSquare, Users, WalletCards, type LucideIcon } from 'lucide-react'
import { ApiError, apiGet, DEMO, errorText, setLostAccessHandler, setTokenProvider } from './lib/api'
import { auth, firebaseConfigured, signInWithGoogle, signOut, watchUser, type User } from './lib/firebase'
import type { Me } from './lib/types'
import { ROLE_LABEL } from './lib/format'
import { DoorMark } from './components/DoorMark'
import { Avatar } from './components/ui'
import { ConfirmProvider, ToastProvider } from './components/feedback'
import { Gate, type Session } from './pages/Gate'
import { Overview } from './pages/Overview'
import { People } from './pages/People'
import { Subscriptions } from './pages/Subscriptions'
import { Analytics } from './pages/Analytics'
import { Funnel } from './pages/Funnel'
import { Readings } from './pages/Readings'
import { Access } from './pages/Access'
import { Wall } from './pages/Wall'
import { ActivityLog } from './pages/Activity'
import { Errors } from './pages/Errors'
import { Crash } from './components/Crash'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <ConfirmProvider>
          <Root />
        </ConfirmProvider>
      </ToastProvider>
    </MotionConfig>
  )
}

// ── Session ─────────────────────────────────────────────────

const DEMO_KEY = 'dream-admin-demo-role'
const DEMO_TOKEN = { admin: 'demo-admin', moderator: 'demo-moderator', member: 'demo-member' } as const
export type DemoRole = keyof typeof DEMO_TOKEN
const noToken = async (): Promise<string> => { throw new ApiError(401, 'sign_in_required') }

const isStaffClaim = (claims: Record<string, unknown>) =>
  claims.admin === true || claims.role === 'admin' || claims.role === 'moderator'

const SIGN_IN_ERRORS: Record<string, string> = {
  'auth/unauthorized-domain': "This site's address isn't in Firebase Authentication's authorized domains yet.",
  'auth/operation-not-allowed': 'Google sign-in is turned off in Firebase Authentication.',
  'auth/network-request-failed': "Couldn't reach Google. Check your connection.",
  'auth/user-disabled': 'This account is disabled.',
}

function useSession() {
  const [session, setSession] = useState<Session>(() =>
    DEMO ? { state: 'signed-out' } : firebaseConfigured ? { state: 'loading' } : { state: 'unconfigured' })

  /** The backend has the last word: it checks the claim on every request. */
  const verify = useCallback(async (email: string | null) => {
    setSession({ state: 'checking', email })
    try {
      const me = await apiGet<Me>('/me')
      setSession({ state: 'ready', me })
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError(0, 'network')
      if (e.status === 401 && e.code !== 'account_disabled') {
        if (DEMO) sessionStorage.removeItem(DEMO_KEY)
        else await signOut()
        // Demo tokens never expire, so a refused one means that invented account was deleted.
        const notice = DEMO && e.code === 'invalid_token'
          ? 'That demo account was deleted earlier in this demo. Restart the dev server to bring everyone back.'
          : errorText(e)
        setSession({ state: 'signed-out', notice })
      } else {
        setSession({ state: 'denied', email, message: errorText(e), canRetry: e.status === 0 || e.status >= 500 || e.code === 'not_staff' })
      }
    }
  }, [])

  const checkUser = useCallback(async (user: User) => {
    setTokenProvider(() => user.getIdToken())
    setSession({ state: 'checking', email: user.email })
    if (user.isAnonymous) {
      setSession({ state: 'denied', email: null, message: errorText(new ApiError(403, 'not_staff')), canRetry: false })
      return
    }
    try {
      // A fresh token, so a role given a minute ago already counts.
      const { claims } = await user.getIdTokenResult(true)
      if (!isStaffClaim(claims)) {
        setSession({
          state: 'denied',
          email: user.email,
          message: "This account isn't an admin or a moderator. An admin can give it a role here, or run the make-admin script.",
          canRetry: true,
        })
        return
      }
    } catch {
      // Offline or blocked: the backend decides below.
    }
    await verify(user.email)
  }, [verify])

  const signInDemo = useCallback((role: DemoRole) => {
    sessionStorage.setItem(DEMO_KEY, role)
    setTokenProvider(async () => DEMO_TOKEN[role])
    void verify(null)
  }, [verify])

  useEffect(() => {
    if (DEMO) {
      const saved = sessionStorage.getItem(DEMO_KEY)
      if (saved && saved in DEMO_TOKEN) signInDemo(saved as DemoRole)
      return
    }
    if (!auth) return
    return watchUser(user => {
      if (user) {
        void checkUser(user)
      } else {
        setTokenProvider(noToken)
        setSession(s => (s.state === 'signed-out' ? s : { state: 'signed-out' }))
      }
    })
  }, [checkUser, signInDemo])

  const signOutNow = useCallback(async (notice?: string) => {
    if (DEMO) {
      sessionStorage.removeItem(DEMO_KEY)
      setTokenProvider(noToken)
    }
    setSession({ state: 'signed-out', notice })
    if (!DEMO) await signOut()
  }, [])

  // Access lost mid-session (role removed, account disabled, sessions revoked): back to the gate.
  useEffect(() => {
    setLostAccessHandler(err => {
      if (err.code === 'not_staff' || err.code === 'account_disabled') {
        setSession(s => (s.state === 'ready' ? { state: 'denied', email: s.me.email, message: errorText(err), canRetry: false } : s))
      } else {
        void signOutNow(errorText(err))
      }
    })
  }, [signOutNow])

  const signInGoogle = useCallback(async () => {
    try {
      await signInWithGoogle()
    } catch (err) {
      const code = (err as { code?: string })?.code ?? ''
      setSession({ state: 'signed-out', notice: SIGN_IN_ERRORS[code] ?? `Sign-in didn't work${code ? ` (${code})` : ''}.` })
    }
  }, [])

  const retry = useCallback(() => {
    if (DEMO) {
      const saved = sessionStorage.getItem(DEMO_KEY)
      if (saved && saved in DEMO_TOKEN) signInDemo(saved as DemoRole)
      else setSession({ state: 'signed-out' })
    } else if (auth?.currentUser) {
      void checkUser(auth.currentUser)
    }
  }, [checkUser, signInDemo])

  return { session, signInGoogle, signInDemo, signOutNow, retry }
}

function Root() {
  const { session, signInGoogle, signInDemo, signOutNow, retry } = useSession()
  return (
    <AnimatePresence mode="wait">
      {session.state === 'ready' ? (
        <motion.div key="shell" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          <Shell me={session.me} onSignOut={() => void signOutNow()} />
        </motion.div>
      ) : (
        <motion.div key="gate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          <Gate session={session} onGoogle={signInGoogle} onDemo={signInDemo} onSignOut={() => void signOutNow()} onRetry={retry} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ── Routes: #/overview, #/people, #/people/<uid>, #/subscriptions/<uid> … ──

type Page = 'overview' | 'people' | 'subscriptions' | 'analytics' | 'funnel' | 'readings' | 'errors' | 'access' | 'wall' | 'activity'

const NAV: { page: Page; label: string; Icon: LucideIcon; adminOnly: boolean }[] = [
  { page: 'overview', label: 'Overview', Icon: LayoutGrid, adminOnly: true },
  { page: 'people', label: 'People', Icon: Users, adminOnly: true },
  { page: 'subscriptions', label: 'Subscriptions', Icon: WalletCards, adminOnly: true },
  { page: 'analytics', label: 'Analytics', Icon: ChartNoAxesColumn, adminOnly: true },
  { page: 'funnel', label: 'Funnel', Icon: Filter, adminOnly: true },
  { page: 'readings', label: 'Dream readings', Icon: BookOpen, adminOnly: true },
  { page: 'errors', label: 'Errors', Icon: Bug, adminOnly: true },
  { page: 'access', label: 'Access', Icon: KeyRound, adminOnly: true },
  { page: 'wall', label: 'Wall', Icon: MessagesSquare, adminOnly: false },
  { page: 'activity', label: 'Activity', Icon: Activity, adminOnly: true },
]

function readRoute() {
  const [page = '', id = ''] = window.location.hash.replace(/^#\/?/, '').split('/')
  let uid: string | null = null
  try { uid = id ? decodeURIComponent(id) : null } catch { uid = null }
  return { page, uid }
}

function useRoute() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const update = () => setRoute(readRoute())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}

function Shell({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const route = useRoute()
  const allowed = NAV.filter(n => me.role === 'admin' || !n.adminOnly)
  const current = allowed.find(n => n.page === route.page) ?? allowed[0]
  const page = current.page

  useEffect(() => {
    if (route.page !== page) window.history.replaceState(null, '', `#/${page}`)
    document.title = `${current.label} · Speak with Dreams Admin`
  }, [route.page, page, current.label])

  useEffect(() => { window.scrollTo({ top: 0 }) }, [page])

  const name = me.name ?? me.email ?? 'You'
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href={`#/${allowed[0].page}`}>
          <DoorMark />
          <span className="brand__text">
            <span className="brand__name">Speak with Dreams</span>
            <span className="label">Admin</span>
          </span>
        </a>
        <nav className="nav" aria-label="Sections">
          {allowed.map(n => (
            <a key={n.page} href={`#/${n.page}`} className="nav__item" aria-current={n.page === page ? 'page' : undefined} title={n.label}>
              <n.Icon />
              <span className="nav__label">{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar__foot">
          {DEMO && <span className="badge demo-pill" title="Invented people and dreams. Nothing here is real.">Made-up people</span>}
          <div className="me">
            <Avatar id={me.uid} name={name} photo={me.photoURL} size={34} />
            <div className="me__text">
              <div className="ellipsis" title={me.email ?? undefined}>{name}</div>
              <div className="label">{ROLE_LABEL[me.role]}</div>
            </div>
            <button type="button" className="btn btn--ghost btn--icon" onClick={onSignOut} title="Sign out" aria-label="Sign out">
              <LogOut />
            </button>
          </div>
        </div>
      </aside>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={page}
          className="main"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {page === 'overview' && <Overview me={me} />}
          {page === 'people' && <People me={me} uid={route.page === 'people' ? route.uid : null} />}
          {page === 'subscriptions' && <Subscriptions me={me} uid={route.page === 'subscriptions' ? route.uid : null} />}
          {page === 'analytics' && <Analytics />}
          {page === 'funnel' && <Funnel />}
          {page === 'readings' && <Readings />}
          {page === 'errors' && <Crash><Errors /></Crash>}
          {page === 'access' && <Access me={me} />}
          {page === 'wall' && <Wall me={me} />}
          {page === 'activity' && <ActivityLog me={me} />}
        </motion.main>
      </AnimatePresence>
    </div>
  )
}
