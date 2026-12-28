import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { Capacitor } from '@capacitor/core'
import { useDreams } from './hooks/useDreams'
import { getZodiacSign } from './utils/astro'
import { useFirebaseAuth } from './hooks/useFirebaseAuth'
import {
  saveUserProfile, saveFeedPost, removeFeedPost, checkWhitelisted,
  subscribeNotifications, markAllNotificationsRead, clearNotificationsCollection,
  subscribeFollowing, subscribeFollowers, followUser, unfollowUser, repairFollowGraph, createNotification, saveFcmToken,
  saveDefaultCircle, subscribeDefaultCircle, fetchPublicProfile, lookupUserByUsername, setFeedPostPicture,
  fetchFollowedStories,
} from './lib/firestore'
import { feedPicture } from './lib/feedPicture'
import { getFcmToken } from './lib/firebase'
import { forgetPatterns, noticeFrom, patternNotices, rememberPatterns, type Notice } from './lib/notices'
import { newDream } from './lib/newDream'
import { takeFromSite, waitingFromSite } from './lib/fromSite'
import { dreamsForPatterns, isPaid, isTester } from './lib/plan'
import { firstDreamDone, sayInvitedBy, REWARD } from './lib/invites'
import { twinPictures } from './lib/reading'
import { findTwin, forgetTwin, keptTwin, oldEnough, setFindable, stillTwin, TWIN_PREVIEW, type Twin } from './lib/twin'
import type { DreamTab } from './screens/DreamDetailScreen'
import { useDeviceAccount } from './hooks/useDeviceAccount'
import { dreamStage } from './utils/dreamStatus'
import { requestReading, requestDreamImage, readingToDreamPatch, readingMessage, ReadingError, dreamPicture } from './lib/analyze'
import { analyzeConnections } from './utils/dreamConnections'
import { applyReminders, markDreamLogged, lastLoggedAt, onReminderOpened, storeReminderPrefs } from './lib/reminders'
import {
  loadLocalSettings, storeLocalSettings, clearLocalSettings, fetchSettings, saveSettings, claimUsername,
  resolveUsername, profileLink, type UserSettings,
} from './lib/userSettings'
import type { OnboardingResult } from './screens/OnboardingScreen'

// Eagerly loaded (needed for auth flow)
import { LoginScreen }          from './screens/LoginScreen'
import { OnboardingScreen }     from './screens/OnboardingScreen'
import type { DreamCircle }     from './screens/DreamCircleScreen'

// Lazy-loaded screens (split off from main bundle)
const TwinScreen             = lazy(() => import('./screens/TwinScreen').then(m => ({ default: m.TwinScreen })))
const PaywallScreen          = lazy(() => import('./screens/PaywallScreen').then(m => ({ default: m.PaywallScreen })))
const RecordingScreen        = lazy(() => import('./screens/RecordingScreen').then(m => ({ default: m.RecordingScreen })))
const LogScreen              = lazy(() => import('./screens/LogScreen').then(m => ({ default: m.LogScreen })))
const InviteScreen           = lazy(() => import('./screens/InviteScreen').then(m => ({ default: m.InviteScreen })))
const NotificationsScreen    = lazy(() => import('./screens/NotificationsScreen').then(m => ({ default: m.NotificationsScreen })))
const PeopleScreen           = lazy(() => import('./screens/PeopleScreen').then(m => ({ default: m.PeopleScreen })))
const GalleryScreen          = lazy(() => import('./screens/GalleryScreen').then(m => ({ default: m.GalleryScreen })))
const MySymbolsScreen        = lazy(() => import('./screens/MySymbolsScreen').then(m => ({ default: m.MySymbolsScreen })))
const MyCharactersScreen     = lazy(() => import('./screens/MyCharactersScreen').then(m => ({ default: m.MyCharactersScreen })))
const MyPlacesScreen         = lazy(() => import('./screens/MyPlacesScreen').then(m => ({ default: m.MyPlacesScreen })))
const CollectionsScreen      = lazy(() => import('./screens/CollectionsScreen').then(m => ({ default: m.CollectionsScreen })))
const DashboardScreen        = lazy(() => import('./screens/DashboardScreen').then(m => ({ default: m.DashboardScreen })))
const DreamerDigestScreen    = lazy(() => import('./screens/DreamerDigestScreen').then(m => ({ default: m.DreamerDigestScreen })))
const DraftsScreen           = lazy(() => import('./screens/DraftsScreen').then(m => ({ default: m.DraftsScreen })))
const BookmarksScreen        = lazy(() => import('./screens/BookmarksScreen').then(m => ({ default: m.BookmarksScreen })))
const InsightsScreen         = lazy(() => import('./screens/InsightsScreen').then(m => ({ default: m.InsightsScreen })))
const AskDreamsScreen        = lazy(() => import('./screens/AskDreamsScreen').then(m => ({ default: m.AskDreamsScreen })))
const LibraryScreen          = lazy(() => import('./screens/LibraryScreen').then(m => ({ default: m.LibraryScreen })))
const MeScreen               = lazy(() => import('./screens/MeScreen').then(m => ({ default: m.MeScreen })))
const SocialScreen           = lazy(() => import('./screens/SocialScreen').then(m => ({ default: m.SocialScreen })))
const DreamConstellationScreen = lazy(() => import('./screens/DreamConstellationScreen').then(m => ({ default: m.DreamConstellationScreen })))
const DreamDetailScreen      = lazy(() => import('./screens/DreamDetailScreen').then(m => ({ default: m.DreamDetailScreen })))
const WhatsAppScreen         = lazy(() => import('./screens/WhatsAppScreen').then(m => ({ default: m.WhatsAppScreen })))
const SettingsScreen         = lazy(() => import('./screens/SettingsScreen').then(m => ({ default: m.SettingsScreen })))
const StoryViewer            = lazy(() => import('./screens/StoryViewer').then(m => ({ default: m.StoryViewer })))
const SearchScreen           = lazy(() => import('./screens/SearchScreen').then(m => ({ default: m.SearchScreen })))
const WrappedScreen          = lazy(() => import('./screens/WrappedScreen').then(m => ({ default: m.WrappedScreen })))
const UserProfileScreen      = lazy(() => import('./screens/UserProfileScreen').then(m => ({ default: m.UserProfileScreen })))
const DreamCircleScreen      = lazy(() => import('./screens/DreamCircleScreen').then(m => ({ default: m.DreamCircleScreen })))
const PatternsScreen         = lazy(() => import('./screens/PatternsScreen').then(m => ({ default: m.PatternsScreen })))
import { BottomBar }            from './components/BottomBar'
import { DoorMark } from './components/DoorMark'
import { canFollow } from './lib/followGraph'
import type { PeopleTab } from './screens/PeopleScreen'
import type { ActiveView }      from './components/BottomBar'
import type { Dream, User, DreamVisibility, FeedPost } from './types/dream'
import { getEarnedBadgeIds, BADGES, type BadgeFlags } from './data/badges'
import { STORY_DREAMS, COMMUNITY_USERS } from './data/mockCommunity'
import type { CommunityDream, CommunityUser } from './data/mockCommunity'

const KEY_USER              = 'dj_user'
const KEY_GUEST             = 'dj_guest'     // '1' = using the app without an account (iOS, device-only)
const IS_NATIVE             = Capacitor.isNativePlatform()
const KEY_ONBOARDED         = 'dj_onboarded' // legacy key — new code uses per-user key below
function onboardedKey(uid: string) { return `dj_onboarded_${uid}` }
const KEY_SEEN_BADGES       = 'dj_seen_badges'
const KEY_CHECKIN_DATE      = 'dj_checkin_date'
const KEY_FEED_PICS         = 'dj_feed_pics' // feed posts already given their dream's picture: "uid:dreamId:url"

function loadUser(): User | null {
  try { return JSON.parse(localStorage.getItem(KEY_USER) ?? 'null') }
  catch { return null }
}

/** The reading/picture server is set for this build */
const HAS_SERVER = Boolean(import.meta.env.VITE_BACKEND_URL)

/** A dream's background in stories: its picture, else its artwork */
function storyVisual(d: Dream): string {
  const pic = dreamPicture(d)
  return pic ? `center / cover no-repeat url("${pic}")` : (d.artwork ?? '#1a2230')
}

// Screens opened from Patterns get a back button that returns there
const SUB_PARENT: Partial<Record<ActiveView, ActiveView>> = {
  gallery: 'patterns', symbols: 'patterns', characters: 'patterns', places: 'patterns',
  collections: 'patterns', dashboard: 'patterns', digest: 'patterns', drafts: 'patterns',
  bookmarks: 'patterns', insights: 'patterns', ask: 'patterns', library: 'patterns',
}

// Someone opened an invite link like /u/miki: remember whose, through sign-in
function readInviteFrom(): string | null {
  const m = /^\/u\/([a-z0-9_]{2,20})\/?$/.exec(window.location.pathname)
  if (m) { sessionStorage.setItem('dj_open_profile', m[1]); return m[1] }
  return sessionStorage.getItem('dj_open_profile')
}

type AppState = 'login' | 'onboarding' | 'app' | 'blocked'
type Overlay  = 'recording' | 'invite' | 'log' | 'settings' | 'whatsapp' | 'dreamdetail' | null


export function App() {
  const { fbUser, status: fbStatus, signIn: fbSignIn, signOut: fbSignOut, configured, authError } = useFirebaseAuth()
  const [guest, setGuest] = useState(() => localStorage.getItem(KEY_GUEST) === '1')
  // Without an account, this phone gets its own anonymous account so WhatsApp dreams have
  // somewhere to land. Until it exists (or if it's off), dreams stay on the device.
  const deviceUid = useDeviceAccount(guest && !fbUser)
  const { dreams, addDream, updateDream, deleteDream } = useDreams(
    fbUser?.uid ?? (guest ? (deviceUid ?? 'guest') : null),
    guest && !fbUser && !deviceUid,
  )

  // Other people see a shared dream through its feed post, so the post needs the dream's picture.
  // The picture is often made after the dream is shared, and older posts were saved without one:
  // put each shared dream's picture on its post, once per picture on this device.
  const feedPicsDone = useRef<Set<string> | null>(null)
  const feedPicsTried = useRef(new Set<string>())
  useEffect(() => {
    if (!fbUser) return
    if (!feedPicsDone.current) {
      try { feedPicsDone.current = new Set(JSON.parse(localStorage.getItem(KEY_FEED_PICS) ?? '[]')) }
      catch { feedPicsDone.current = new Set() }
    }
    const done = feedPicsDone.current
    for (const d of dreams) {
      const pic = d.visibility !== 'private' ? feedPicture(d) : undefined
      if (!pic) continue
      const key = `${fbUser.uid}:${d.id}:${pic}`
      if (done.has(key) || feedPicsTried.current.has(key)) continue
      feedPicsTried.current.add(key)
      // Fails quietly when the dream has no post (shared but never posted): nothing to show then
      setFeedPostPicture(d.id, pic).then(() => {
        done.add(key)
        localStorage.setItem(KEY_FEED_PICS, JSON.stringify([...done].slice(-500)))
      }).catch(() => {})
    }
  }, [fbUser, dreams])

  const [appState, setAppState] = useState<AppState>(() => {
    const user = loadUser()
    if (!user) return 'login'
    if (!localStorage.getItem(KEY_ONBOARDED)) return 'onboarding'
    return 'app'
  })
  const [deferredInstall, setDeferredInstall]   = useState<any>(null)
  const [installSkipped,  setInstallSkipped]    = useState(false)

  const [user,              setUser]              = useState<User | null>(loadUser)
  const userNameRef = useRef<string | undefined>(undefined)
  userNameRef.current = user?.name
  const [activeView,        setActiveView]        = useState<ActiveView>('social')
  const [overlay,           setOverlay]           = useState<Overlay>(null)
  // The dream that was just saved, while the "Add more" card is up
  const [dreamTab, setDreamTab] = useState<DreamTab>('dream')
  // Dreams whose reading (Claude) is in progress
  const [readingIds, setReadingIds] = useState<Set<string>>(() => new Set())
  // Why the last reading or picture for a dream didn't come (shown on the dream, with "Try again")
  const [readingErrors, setReadingErrors] = useState<Record<string, string>>({})
  // Dreams whose picture (Higgsfield) is being made, and why one didn't come
  const [imageIds, setImageIds] = useState<Set<string>>(() => new Set())
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({})

  // A dream sent from WhatsApp shows up while it's still being processed. Say when one
  // starts arriving and when it's ready, so a half-finished card doesn't look broken.
  const whatsappStages = useRef<Map<string, string> | null>(null)
  useEffect(() => {
    const now = new Map(dreams.filter(d => d.source === 'whatsapp').map(d => [d.id, dreamStage(d) ?? 'ready']))
    const before = whatsappStages.current
    whatsappStages.current = now
    if (!before) return // first load: nothing new to announce
    let message = ''
    for (const [id, stage] of now) {
      const prev = before.get(id)
      if (!prev && stage !== 'ready' && stage !== 'failed') message = 'A dream from WhatsApp is arriving'
      else if (prev && prev !== 'ready' && stage === 'ready') message = 'Your WhatsApp dream is ready'
    }
    if (!message) return
    setSaveToast(message)
    // Not cleared on the next change: status updates come quickly and would leave the toast up.
    setTimeout(() => setSaveToast(''), 3500)
  }, [dreams])
  const [focusDream,        setFocusDream]        = useState<Dream | null>(null)
  const [storyIndex,        setStoryIndex]        = useState<number | null>(null)
  // Other people's live stories (from the wall's story strip)
  const [storyDeck,         setStoryDeck]         = useState<{ stories: CommunityDream[]; users: CommunityUser[]; startIndex: number } | null>(null)
  const [myStories,         setMyStories]         = useState<Dream[]>([])
  const [circle,            setCircle]            = useState<DreamCircle>({ name: 'Inner Circle', color: '#f1e3cc', memberIds: [] })
  const [badgeFlags,        setBadgeFlags]        = useState<BadgeFlags>({ viewedConstellation: false, createdCircle: false })
  const [paywallOpen,       setPaywallOpen]       = useState(false)
  const [tier,              setTier]              = useState<string | null>(null)
  const [avatarUrl,         setAvatarUrl]         = useState<string | undefined>(undefined)
  const [checkInOpen,       setCheckInOpen]       = useState(false)
  const [newBadge,          setNewBadge]          = useState<{ name: string } | null>(null)
  const seenBadgeIds = useRef<Set<string>>(new Set(JSON.parse(localStorage.getItem(KEY_SEEN_BADGES) ?? '[]')))
  const [settings,          setSettings]          = useState<UserSettings>(loadLocalSettings)
  const [inviteFrom,        setInviteFrom]        = useState<string | null>(readInviteFrom)
  const [searchOpen,        setSearchOpen]        = useState(false)
  const [notifOpen,         setNotifOpen]         = useState(false)
  const [notifications,     setNotifications]     = useState<Notice[]>([])
  const [freshNotices,      setFreshNotices]      = useState<Set<string>>(new Set())
  const [saveToast,         setSaveToast]         = useState('')
  const [followingSet,      setFollowingSet]      = useState<Set<string>>(new Set())
  const [followers,         setFollowers]         = useState<string[]>([])
  const [peopleTab,         setPeopleTab]         = useState<PeopleTab | null>(null)
  // Opened profiles, the last one on top: from a profile you can go on to the people in its lists, and back
  const [profiles,          setProfiles]          = useState<string[]>([])
  const [wrappedOpen,       setWrappedOpen]       = useState(false)
  const [twinOpen,          setTwinOpen]          = useState(false)
  const [twin,              setTwin]              = useState<Twin | null>(null)
  const seenConnectionIds = useRef<Set<string>>(new Set())

  // ── Reminders: top them up when the app opens ─────────
  useEffect(() => {
    if (appState !== 'app') return
    void applyReminders(settings.reminders)
  }, [appState]) // eslint-disable-line react-hooks/exhaustive-deps

  // A dream that arrived from WhatsApp counts as recorded for the day
  const newestWhatsApp = dreams.reduce((m, d) => (d.source === 'whatsapp' ? Math.max(m, Date.parse(d.createdAt) || 0) : m), 0)
  useEffect(() => {
    if (!newestWhatsApp || newestWhatsApp <= (lastLoggedAt() ?? 0)) return
    markDreamLogged(newestWhatsApp)
    if (appState === 'app') void applyReminders(settings.reminders)
  }, [newestWhatsApp]) // eslint-disable-line react-hooks/exhaustive-deps

  // Opening the app from a reminder goes straight to recording
  useEffect(() => onReminderOpened(() => setOverlay('recording')), [])

  // Invite link (/u/name): once signed in, open that person's profile
  useEffect(() => {
    if (appState !== 'app' || !inviteFrom || !fbUser) return
    let cancelled = false
    ;(async () => {
      const uid = (await resolveUsername(inviteFrom)) ?? (await lookupUserByUsername(inviteFrom).catch(() => null))?.uid ?? null
      if (cancelled) return
      sessionStorage.removeItem('dj_open_profile')
      window.history.replaceState(null, '', IS_NATIVE ? '/' : '/app')
      setInviteFrom(null)
      if (uid && uid !== fbUser.uid) { setActiveView('social'); setProfiles([uid]) }
      // The server only counts it for somebody new
      if (HAS_SERVER && uid && uid !== fbUser.uid) sayInvitedBy(inviteFrom).catch(() => {})
    })()
    return () => { cancelled = true }
  }, [appState, fbUser, inviteFrom])

  // ── Capture PWA install prompt ────────────────────────
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredInstall(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  // ── Firestore notifications subscription ──────────────
  useEffect(() => {
    if (!fbUser) {
      // Clear state when signed out so a new user doesn't see stale data
      setNotifications([])
      setFollowingSet(new Set())
      return
    }
    return subscribeNotifications(fbUser.uid, (fsNotifs) => {
      setNotifications(prev => {
        const prevIds = new Set(prev.map(n => n.id))
        const incoming = fsNotifs
          .filter(n => !prevIds.has(n.id))
          .map(noticeFrom)
        return incoming.length ? [...incoming, ...prev] : prev
      })
    })
  }, [fbUser]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Follow graph subscription ──────────────────────────
  useEffect(() => {
    if (!fbUser) return
    const uid = fbUser.uid
    const repaired = new Set<string>()
    const stopFollowing = subscribeFollowing(uid, uids => {
      setFollowingSet(new Set(uids.filter(u => canFollow(uid, u))))
      // Follows saved before the followers rule went live only exist on this side: put them back
      void repairFollowGraph(uid, userNameRef.current ?? fbUser.displayName ?? 'Someone', uids, repaired)
    })
    const stopFollowers = subscribeFollowers(fbUser.uid, setFollowers)
    return () => { stopFollowing(); stopFollowers() }
  }, [fbUser])

  // ── Your own live stories ──────────────────────────────
  // After a reload or on another device, your bubble still shows the stories you have out (24 h)
  const restoredStoriesFor = useRef<string | null>(null)
  useEffect(() => {
    if (!fbUser || dreams.length === 0 || restoredStoriesFor.current === fbUser.uid) return
    restoredStoriesFor.current = fbUser.uid
    fetchFollowedStories([fbUser.uid]).then(posts => {
      const live = new Set(posts.map(p => p.id))
      const mine = dreams.filter(d => live.has(d.id) && d.visibility !== 'private')
      if (mine.length) setMyStories(prev => [...prev, ...mine.filter(d => !prev.some(p => p.id === d.id))])
    }).catch(() => {})
  }, [fbUser, dreams])

  // ── Circle real-time sync ──────────────────────────────
  useEffect(() => {
    if (!fbUser) return
    return subscribeDefaultCircle(fbUser.uid, c => {
      setCircle(c)
      if (c.memberIds.length > 0) setBadgeFlags(f => ({ ...f, createdCircle: true }))
    })
  }, [fbUser])

  // ── Dream connections → notifications ─────────────────
  useEffect(() => {
    if (dreams.length < 2) return
    const connections = analyzeConnections(dreams)
    const newOnes = connections.filter(c => !seenConnectionIds.current.has(c.id))
    if (!newOnes.length) return
    newOnes.forEach(c => seenConnectionIds.current.add(c.id))
    setNotifications(prev => [
      ...patternNotices(newOnes),
      ...prev,
    ])
  }, [dreams])

  // ── Badge unlock toasts ────────────────────────────────
  useEffect(() => {
    if (appState !== 'app') return
    const earned = getEarnedBadgeIds(dreams, badgeFlags)
    for (const id of earned) {
      if (!seenBadgeIds.current.has(id)) {
        seenBadgeIds.current.add(id)
        localStorage.setItem(KEY_SEEN_BADGES, JSON.stringify([...seenBadgeIds.current]))
        const badge = BADGES.find(b => b.id === id)
        if (badge) {
          setNewBadge({ name: badge.name })
          setTimeout(() => setNewBadge(null), 3500)
          break // show one at a time
        }
      }
    }
  }, [dreams, badgeFlags, appState])

  // ── Morning check-in (6am–11am, once per day) ─────────
  useEffect(() => {
    if (appState !== 'app') return
    const hour = new Date().getHours()
    if (hour < 6 || hour >= 11) return
    const today = new Date().toDateString()
    if (localStorage.getItem(KEY_CHECKIN_DATE) === today) return
    const timer = setTimeout(() => setCheckInOpen(true), 1200)
    return () => clearTimeout(timer)
  }, [appState])

  // ── Sync Firebase auth → local user profile ───────────
  useEffect(() => {
    if (fbStatus === 'loading') return
    if (fbUser) {
      // Load this user's avatar (per-user key)
      const savedAvatar = localStorage.getItem(`dj_avatar_${fbUser.uid}`) ?? undefined
      setAvatarUrl(savedAvatar)

      // Build / merge a local User from the Google profile
      const existing = loadUser()
      const merged: User = {
        id:           fbUser.uid,
        name:         fbUser.displayName ?? existing?.name ?? 'Dreamer',
        username:     existing?.username ?? fbUser.email?.split('@')[0] ?? fbUser.uid.slice(0, 8),
        email:        fbUser.email ?? '',
        dob:          existing?.dob ?? '',
        zodiacSign:   existing?.zodiacSign ?? (existing?.dob ? getZodiacSign(existing.dob).sign : 'pisces'),
        createdAt:    existing?.createdAt ?? new Date().toISOString(),
        photoURL:     avatarUrl ?? fbUser.photoURL ?? undefined,
      }
      // Check email whitelist before granting access (fails open if the check itself fails)
      const finishSignIn = async (allowed: boolean) => {
        if (!allowed) {
          fbSignOut().catch(() => {})
          setAppState('blocked')
          return
        }
        // The account may already have a name and settings from another device
        const [remote, remoteSettings] = await Promise.all([
          fetchPublicProfile(fbUser.uid).catch(() => null),
          fetchSettings(fbUser.uid).catch(() => null),
        ])
        setTier(remote?.tier ?? null)
        const local = loadLocalSettings()
        const mergedSettings = remoteSettings && (remoteSettings.updatedAt ?? 0) >= (local.updatedAt ?? 0) ? remoteSettings : local
        const dob = mergedSettings.dob || merged.dob
        const signedIn: User = {
          ...merged,
          username: remote?.username || merged.username,
          dob: dob ?? '',
          zodiacSign: dob ? getZodiacSign(dob).sign : merged.zodiacSign,
        }
        localStorage.setItem(KEY_USER, JSON.stringify(signedIn))
        setUser(signedIn)
        setSettings(mergedSettings)
        storeLocalSettings(mergedSettings)
        storeReminderPrefs(mergedSettings.reminders)
        saveUserProfile(fbUser.uid, {
          name: signedIn.name,
          email: signedIn.email.toLowerCase(),
          username: signedIn.username,
          zodiacSign: mergedSettings.showSign ? signedIn.zodiacSign : null,
          photoURL: signedIn.photoURL ?? null,
        }).catch(err => console.error('[profile] saveUserProfile failed:', err))
        // Register FCM token for push notifications (non-blocking)
        getFcmToken().then(token => {
          if (token) saveFcmToken(fbUser.uid, token).catch(() => {})
        }).catch(() => {})
        // Onboarded on this device, on an older build (legacy key), or on another device
        const hasOnboarded = localStorage.getItem(onboardedKey(fbUser.uid)) || localStorage.getItem(KEY_ONBOARDED) || mergedSettings.onboardedAt
        if (!hasOnboarded) {
          setAppState('onboarding')
        } else {
          localStorage.setItem(onboardedKey(fbUser.uid), '1')
          setAppState('app')
        }
      }
      checkWhitelisted(merged.email).then(finishSignIn).catch(() => finishSignIn(true))
    } else if (fbStatus === 'signed-out') {
      if (configured && !guest) {
        localStorage.removeItem(KEY_USER)
        // Do NOT clear KEY_ONBOARDED here — the auth listener fires signed-out
        // transiently on every page load, which would wipe onboarding progress.
        // KEY_ONBOARDED is only cleared by handleSignOut (explicit sign-out).
        setUser(null)
        setAppState('login')
        // Clear all user-specific state so it doesn't bleed into the next account
        clearUserState()
      }
    }
  }, [fbUser, fbStatus])


  /** Opens someone's profile on top of whatever is open. Your own is the You tab. */
  function openProfile(uid: string) {
    setStoryDeck(null)
    if (uid === fbUser?.uid) {
      setProfiles([]); setPeopleTab(null); setTwinOpen(false); setNotifOpen(false)
      setActiveView('me')
      return
    }
    setProfiles(open => open[open.length - 1] === uid ? open : [...open, uid])
  }

  function openNotifications() {
    setFreshNotices(new Set(notifications.filter(n => !n.read).map(n => n.id)))
    rememberPatterns(notifications, { read: true })
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    if (fbUser) markAllNotificationsRead(fbUser.uid).catch(() => {})
    setNotifOpen(true)
  }

  function handleFollow(targetUid: string, targetName: string, targetUsername: string) {
    if (!fbUser || !user) return
    if (!canFollow(fbUser.uid, targetUid)) return
    if (followingSet.has(targetUid)) {
      setFollowingSet(prev => { const s = new Set(prev); s.delete(targetUid); return s })
      unfollowUser(fbUser.uid, targetUid).catch(err => {
        console.warn('[follow] unfollow failed:', err?.code ?? err)
        setFollowingSet(prev => new Set([...prev, targetUid]))
        flashToast('Couldn’t unfollow. Try again.')
      })
    } else {
      setFollowingSet(prev => new Set([...prev, targetUid]))
      followUser(fbUser.uid, user.name, { uid: targetUid, name: targetName, username: targetUsername, photoURL: avatarUrl ?? fbUser.photoURL ?? undefined })
        .then(() => sendFollowNotification(targetUid))
        .catch(err => {
          console.warn('[follow] follow failed:', err?.code ?? err)
          setFollowingSet(prev => { const s = new Set(prev); s.delete(targetUid); return s })
          flashToast('Couldn’t follow. Try again.')
        })
    }
  }

  function flashToast(message: string) {
    setSaveToast(message)
    setTimeout(() => setSaveToast(''), 3500)
  }

  function sendFollowNotification(targetUid: string) {
    if (!fbUser || !user) return
    const now = new Date().toISOString()
    createNotification(targetUid, {
      // One alert per person per day. Only its owner may change an alert, so a fixed id would be
      // refused when somebody follows again.
      id: `follow_from_${fbUser.uid}_${now.slice(0, 10)}`,
      type: 'follow',
      fromUserId: fbUser.uid,
      fromUserName: user.name,
      fromUserPhoto: avatarUrl ?? fbUser.photoURL ?? undefined,
      read: false,
      createdAt: now,
    }).catch(err => console.warn('[follow] notification failed:', err?.code ?? err))
  }

  // The account settings live with whoever is using the app: a signed-in account, or this phone's own account
  const accountUid = fbUser?.uid ?? deviceUid ?? null

  /** Saves settings on this device and to the person's private settings in the database */
  function updateSettings(next: UserSettings) {
    const stamped = { ...next, updatedAt: Date.now() }
    setSettings(stamped)
    storeLocalSettings(stamped)
    storeReminderPrefs(stamped.reminders)
    if (accountUid) saveSettings(accountUid, stamped).catch(err => console.error('[settings] save failed:', err))
  }

  /** Name, birthday and star-sign changes from onboarding or Settings */
  function updateProfile(patch: { username?: string; dob?: string }, nextSettings: UserSettings = settings) {
    if (!user) return
    const dob = patch.dob !== undefined ? patch.dob : user.dob
    const zodiacSign = dob ? getZodiacSign(dob).sign : user.zodiacSign
    const updated: User = { ...user, ...(patch.username ? { username: patch.username } : {}), dob, zodiacSign }
    localStorage.setItem(KEY_USER, JSON.stringify(updated))
    setUser(updated)
    if (fbUser) {
      saveUserProfile(fbUser.uid, {
        ...(patch.username ? { username: patch.username } : {}),
        zodiacSign: nextSettings.showSign ? zodiacSign : null,
      }).catch(() => {})
    }
  }

  function handleOnboardingDone(data: OnboardingResult) {
    localStorage.setItem(KEY_ONBOARDED, '1') // legacy key
    if (fbUser) localStorage.setItem(onboardedKey(fbUser.uid), '1')
    const next: UserSettings = {
      ...settings,
      reminders: data.reminders ?? settings.reminders,
      dob: data.dob ?? settings.dob,
      recall: data.recall ?? settings.recall,
      goals: data.goals?.length ? data.goals : settings.goals,
      ...(data.imageStyle && { imageStyle: data.imageStyle }),
      onboardedAt: Date.now(),
    }
    updateSettings(next)
    updateProfile({ username: data.username, dob: data.dob }, next)
    void applyReminders(next.reminders)
    setAppState('app')
    setActiveView('me') // the button said "Open my journal"
    // Chose WhatsApp in onboarding: go straight to connecting it (one-time code).
    if (data.platform === 'whatsapp') setOverlay('whatsapp')
  }

  /** Share a link that brings friends in (to your profile when you have one) */
  const inviteLink = () => fbUser && user?.username ? profileLink(user.username) : (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://speakwithdreams.com'
  async function handleInvite() {
    const link = inviteLink()
    const text = 'Keep a dream journal with me '
    if (navigator.share) {
      try { await navigator.share({ title: 'Speak with Dreams', text, url: link }) } catch { /* closed the share sheet */ }
      return
    }
    try {
      await navigator.clipboard.writeText(link)
      setSaveToast('Invite link copied')
    } catch {
      setSaveToast(link)
    }
    setTimeout(() => setSaveToast(''), 3000)
  }

  // ── Recording ─────────────────────────────────────────
  const paid = isPaid(tier)
  const patternDreams = useMemo(() => dreamsForPatterns(dreams, paid), [dreams, paid])

  // ── Dream twin ────────────────────────────────────────
  const twinUid = fbUser?.uid ?? (TWIN_PREVIEW ? 'preview' : null)
  const adult = oldEnough(user)
  const pictures = useMemo(() => twinPictures(patternDreams), [patternDreams])
  const hadDreams = useRef(false)
  if (dreams.length) hadDreams.current = true

  // The one place that decides what others see: follows the setting, and the dreams as they are shared or made private
  const shown = settings.twin && adult ? pictures.join(' ') : ''
  useEffect(() => {
    if (!twinUid || settings.twin === undefined) return // never asked for a twin
    if (settings.twin && !hadDreams.current) return // the journal is still loading
    setFindable(twinUid, shown ? shown.split(' ') : null).catch(err => console.error('[twin] could not update what others see:', err))
  }, [twinUid, settings.twin, shown, dreams.length > 0])

  useEffect(() => {
    setTwin(twinUid ? keptTwin(twinUid).twin : null)
    if (!twinUid) return
    let live = true
    stillTwin(twinUid).then(t => { if (live) setTwin(t) }).catch(() => { /* offline: keep showing the one we have */ })
    return () => { live = false }
  }, [twinUid])

  async function handleFindTwin(): Promise<Twin | null> {
    if (!twinUid) return null
    if (!settings.twin) updateSettings({ ...settings, twin: true })
    const next = await findTwin(twinUid, pictures)
    setTwin(next)
    return next
  }

  function handleStopTwin() {
    if (twinUid) forgetTwin(twinUid)
    setTwin(null)
    updateSettings({ ...settings, twin: false })
  }


  // A dream told on the website's free reading comes along through sign-up, and opens on its readings
  useEffect(() => {
    if (appState !== 'app' || !(fbUser || guest)) return
    const asked = takeFromSite()
    if (asked.course && !settings.courseNews) {
      updateSettings({ ...settings, courseNews: new Date().toISOString() })
      setSaveToast('You’re on the list for the course')
      setTimeout(() => setSaveToast(''), 4000)
    }
    if (asked.dream) {
      const dream = newDream(asked.dream)
      saveNewDream(dream)
      handleOpenDream(dream, 'interpretations')
    }
  }, [appState, fbUser, guest])

  function openRecording() {
    setOverlay('recording')
  }

  /** The voice note is enough: the dream is saved, and adding more is up to them. */
  function handleRecordingDone(transcript: string) {
    const dream = newDream(transcript)
    saveNewDream(dream)
    // Straight to the dream, where its picture and reading arrive
    handleOpenDream(dream)
  }

  /** Gets a reading for a dream and saves it onto the dream. Returns an error message, or null. */
  async function runReading(dream: Dream, opts: { toast?: boolean } = {}): Promise<string | null> {
    setReadingIds(s => new Set(s).add(dream.id))
    setReadingErrors(({ [dream.id]: _, ...rest }) => rest)
    try {
      const reading = await requestReading(dream, user?.dob)
      updateDream(dream.id, readingToDreamPatch(dream, reading))
      if (opts.toast) {
        setSaveToast('Your dream has been read')
        setTimeout(() => setSaveToast(''), 3000)
      }
      return null
    } catch (err) {
      const code = err instanceof ReadingError ? err.code : 'server_error'
      if (!(err instanceof ReadingError)) console.error('[reading] failed:', err)
      // Say so, never fail quietly: the toast now, and the reason on the dream's Readings tab with "Try again".
      const message = err instanceof ReadingError ? err.message : readingMessage(code)
      setReadingErrors(e => ({ ...e, [dream.id]: message }))
      if (opts.toast) {
        setSaveToast(message)
        setTimeout(() => setSaveToast(''), 5000)
      }
      return message
    } finally {
      setReadingIds(s => { const n = new Set(s); n.delete(dream.id); return n })
    }
  }

  /** Has a picture made from the dream (Higgsfield, on our server) and puts it on the dream. Returns an error message, or null. */
  async function runImage(dream: Dream): Promise<string | null> {
    setImageIds(s => new Set(s).add(dream.id))
    setImageErrors(({ [dream.id]: _, ...rest }) => rest)
    try {
      const imageUrl = await requestDreamImage(dream, settings.imageStyle)
      updateDream(dream.id, { imageUrl })
      setFocusDream(f => (f?.id === dream.id ? { ...f, imageUrl } : f))
      return null
    } catch (err) {
      const message = err instanceof ReadingError ? err.message : readingMessage('image_error')
      if (!(err instanceof ReadingError)) console.error('[dream-image] failed:', err)
      setImageErrors(e => ({ ...e, [dream.id]: message }))
      return message
    } finally {
      setImageIds(s => { const n = new Set(s); n.delete(dream.id); return n })
    }
  }

  /** Whoever was invited has saved a dream: a moment later, once it has arrived, both get their reward */
  function thankInviter() {
    if (!HAS_SERVER || !fbUser) return
    setTimeout(async () => {
      const friend = await firstDreamDone()
      if (!friend) return
      setSaveToast(`You and ${friend} each got ${REWARD} readings and ${REWARD} pictures`)
      setTimeout(() => setSaveToast(''), 5000)
    }, 4000)
  }

  function saveNewDream(dream: Dream) {
    addDream(dream)
    thankInviter()
    // No reminder on a day a dream was recorded; reschedule the next ones from today
    markDreamLogged()
    void applyReminders(settings.reminders)
    // The reading runs in the background and lands on the dream (unless turned off in Settings)
    if (settings.autoRead) {
      void runReading(dream, { toast: true })
      // The picture is made at the same time; the stock photo stays until it arrives
      if (HAS_SERVER) void runImage(dream)
    }
    setOverlay(null)
    setActiveView('me')
    setNotifications(prev => [{
      id: Date.now().toString(),
      kind: 'saved',
      text: `“${dream.title}” was saved.`,
      at: new Date().toISOString(),
      read: false,
      dreamId: dream.id,
    }, ...prev])
  }

  /** A dream as a post on the wall, with its picture so other people see it too. */
  function feedPostFor(dream: Dream, visibility: 'circle' | 'public', author: NonNullable<typeof fbUser>): FeedPost {
    // The dream passed in can be older than the picture that just arrived
    const imageUrl = feedPicture(dream) ?? feedPicture(dreams.find(d => d.id === dream.id))
    return {
      id: dream.id,
      authorId: author.uid,
      authorName: author.displayName ?? user?.name ?? 'Dreamer',
      authorPhoto: author.photoURL ?? undefined,
      dreamId: dream.id,
      title: dream.title,
      transcript: dream.transcript,
      mood: dream.mood,
      tags: dream.tags,
      imageUrl,
      visibility,
      circleId: dream.circleId,
      inStory: !!dream.inStory,
      createdAt: dream.createdAt,
    }
  }

  /** What was added or changed on the "Add more" page */
  function handleMoreDone(dream: Dream) {
    const before = dreams.find(d => d.id === dream.id)
    setOverlay('dreamdetail')
    if (JSON.stringify(before) === JSON.stringify(dream)) return
    updateDream(dream.id, { ...dream, isPrivate: dream.visibility === 'private' })
    setFocusDream(dream)
    if (dream.visibility === 'private' && before && before.visibility !== 'private' && fbUser) removeFeedPost(dream.id).catch(() => {})

    // Add to story only if flagged. Private dreams never become stories.
    if (dream.inStory && dream.visibility !== 'private') {
      setMyStories(prev => [dream, ...prev.filter(d => d.id !== dream.id)])
    } else setMyStories(prev => prev.filter(d => d.id !== dream.id))

    // Mirror to the Firestore feed, keeping the visibility the dreamer chose:
    // a circle story stays in the circle. Private dreams are never posted.
    const shouldPost = dream.visibility !== 'private' && (dream.inStory || dream.inFeed)
    if (shouldPost && fbUser) {
      const postVisibility = dream.visibility as 'circle' | 'public'
      saveFeedPost(feedPostFor(dream, postVisibility, fbUser)).catch(err => console.error('[saveFeedPost] failed:', err?.code, err?.message))
    }

    setSaveToast(shouldPost ? 'Saved and shared' : 'Saved')
    setTimeout(() => setSaveToast(''), 3000)
  }

  // ── Dream detail ──────────────────────────────────────
  function handleOpenDream(dream: Dream, tab: DreamTab = 'dream') {
    setDreamTab(tab)
    setFocusDream(dream)
    setOverlay('dreamdetail')
  }

  function handleSetVisibility(id: string, visibility: DreamVisibility) {
    updateDream(id, { visibility, isPrivate: visibility === 'private' })
    if (focusDream?.id === id) setFocusDream({ ...focusDream, visibility, isPrivate: visibility === 'private' })
    // Sync with feed collection
    if (!fbUser) return
    const dream = dreams.find(d => d.id === id)
    if (!dream) return
    if (visibility === 'private') {
      removeFeedPost(id).catch(() => {})
    } else {
      saveFeedPost(feedPostFor(dream, visibility as 'circle' | 'public', fbUser)).catch(() => {})
    }
  }

  function handleDeleteDream(id: string) {
    deleteDream(id)
    setOverlay(null)
    setFocusDream(null)
  }

  function handleShareToStory(dream: Dream) {
    if (dream.visibility === 'private') return // sharing a private dream must change its visibility first
    const story: Dream = { ...dream, inStory: true }
    updateDream(dream.id, { inStory: true })
    setMyStories(prev => [story, ...prev.filter(d => d.id !== dream.id)])
    // Put the story where other people's story strips read it. Before, it only lived on this
    // device, so followers never saw it and it was gone after a reload.
    if (fbUser) {
      saveFeedPost(feedPostFor(story, dream.visibility as 'circle' | 'public', fbUser))
        .catch(err => console.error('[shareToStory] failed:', err?.code, err?.message))
    }
  }

  function handleShareToCircle(dream: Dream) {
    updateDream(dream.id, { visibility: 'circle', isPrivate: false })
    if (focusDream?.id === dream.id) setFocusDream({ ...focusDream, visibility: 'circle' })
    if (fbUser) {
      saveFeedPost(feedPostFor(dream, 'circle', fbUser)).catch(() => {})
    }
  }

  function handleBookmarkDream(id: string) {
    const dream = dreams.find(d => d.id === id)
    if (!dream) return
    updateDream(id, { bookmarked: !dream.bookmarked })
    if (focusDream?.id === id) setFocusDream({ ...focusDream, bookmarked: !focusDream.bookmarked })
  }

  // ── Avatar upload ─────────────────────────────────────
  function handleAvatarUpload(dataUrl: string) {
    setAvatarUrl(dataUrl)
    if (fbUser) localStorage.setItem(`dj_avatar_${fbUser.uid}`, dataUrl)
  }

  // ── Sign out ──────────────────────────────────────────
  function clearUserState() {
    setAvatarUrl(undefined)
    setMyStories([])
    restoredStoriesFor.current = null
    setCircle({ name: 'Inner Circle', color: '#f1e3cc', memberIds: [] })
    setBadgeFlags({ viewedConstellation: false, createdCircle: false })
    setStoryIndex(null)
    setFocusDream(null)
    setOverlay(null)
    setProfiles([])
    setNotifOpen(false)
    forgetPatterns()
    setPeopleTab(null)
    setTwinOpen(false)
    setFollowingSet(new Set())
    setFollowers([])
    seenBadgeIds.current = new Set()
    seenConnectionIds.current = new Set()
  }

  function handleStartWithoutAccount() {
    const now = new Date().toISOString()
    const local: User = {
      id: 'guest', name: 'Dreamer', username: 'dreamer', email: '', dob: '',
      zodiacSign: 'pisces', createdAt: now,
    }
    localStorage.setItem(KEY_GUEST, '1')
    localStorage.setItem(KEY_USER, JSON.stringify(local))
    setGuest(true)
    setUser(local)
    setAppState(localStorage.getItem(KEY_ONBOARDED) ? 'app' : 'onboarding')
  }

  function handleSignOut() {
    fbSignOut().catch(() => {})
    clearLocalSettings()
    setSettings(loadLocalSettings())
    localStorage.removeItem(KEY_GUEST)
    setGuest(false)
    localStorage.removeItem(KEY_USER)
    // Do NOT remove onboarding key — it's per-user and survives sign-out intentionally
    setUser(null)
    setActiveView('social')
    setAppState('login')
    clearUserState()
  }

  const subParent = SUB_PARENT[activeView]

  // ── Render ────────────────────────────────────────────
  if (appState === 'blocked') {
    return (
      <div className="app-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh', padding: '32px', textAlign: 'center', flexDirection: 'column', gap: '16px' }}>
        <DoorMark size={64} lit={false} />
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '24px', color: 'var(--text-primary)', margin: 0 }}>This account can’t get in yet</h2>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: '15px', color: 'var(--text-secondary)', maxWidth: '280px', lineHeight: 1.6, margin: 0 }}>
          It isn’t on the early access list. Ask the person who invited you to add it.
        </p>
        <button
          onClick={() => { fbSignOut().catch(() => {}); setAppState('login') }}
          style={{ marginTop: '8px', padding: '12px 24px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)', fontFamily: 'var(--font-ui)', fontSize: '14px', cursor: 'pointer' }}
        >
          Sign out
        </button>
      </div>
    )
  }

  if (appState === 'login') {
    return (
      <div className="app-shell">
        {inviteFrom && (
          <div className="invite-banner glass" role="status">
            <span className="eyebrow">Invitation</span>
            <span>@{inviteFrom} keeps a dream journal here. Sign in to follow along.</span>
          </div>
        )}
        {!inviteFrom && waitingFromSite() && (
          <div className="invite-banner glass" role="status">
            <span>{waitingFromSite() === 'dream' ? 'Your dream is waiting. Sign in and it’s saved, with all eight readings.' : 'Sign in and you’re on the list for the course. One email when it opens.'}</span>
          </div>
        )}
        <LoginScreen
          onGoogleSignIn={fbSignIn}
          googleConfigured={configured}
          deferredPrompt={deferredInstall}
          onInstallSkipped={() => setInstallSkipped(true)}
          authError={authError}
          nativeApp={IS_NATIVE}
          onStartWithoutAccount={handleStartWithoutAccount}
        />
      </div>
    )
  }

  if (appState === 'onboarding') {
    return (
      <div className="app-shell">
        <OnboardingScreen
          onDone={handleOnboardingDone}
          hasAccount={Boolean(fbUser)}
          suggestedUsername={user?.username && /^[a-z0-9_]{2,20}$/.test(user.username) ? user.username : undefined}
          claimUsername={fbUser ? name => claimUsername(fbUser.uid, name, user?.username) : undefined}
          deferredPrompt={installSkipped ? deferredInstall : null}
          installSkipped={installSkipped}
        />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Suspense fallback={<div className="app-lazy-fallback" />}>
      <div className={`tab-content ${subParent ? 'is-sub' : ''}`}>
        <div className="tab-view" key={activeView}>
        {activeView === 'patterns'    && <PatternsScreen dreams={patternDreams} older={dreams.length - patternDreams.length} onPlan={() => setPaywallOpen(true)} twin={adult ? { found: settings.twin ? twin : null, on: Boolean(settings.twin), pictures } : null} onTwin={() => setTwinOpen(true)} onOpenDream={handleOpenDream} onOpen={v => setActiveView(v)} onSearch={() => setSearchOpen(true)} onRecord={openRecording} />}
        {activeView === 'gallery'     && <GalleryScreen dreams={dreams} onOpenDream={handleOpenDream} />}
        {activeView === 'symbols'     && <MySymbolsScreen dreams={patternDreams} />}
        {activeView === 'characters'  && <MyCharactersScreen dreams={patternDreams} />}
        {activeView === 'places'      && <MyPlacesScreen dreams={patternDreams} />}
        {activeView === 'collections' && <CollectionsScreen dreams={dreams} />}
        {activeView === 'dashboard'   && <DashboardScreen dreams={dreams} />}
        {activeView === 'digest'      && <DreamerDigestScreen dreams={dreams} />}
        {activeView === 'drafts'      && <DraftsScreen onResumeDraft={handleRecordingDone} />}
        {activeView === 'bookmarks'   && <BookmarksScreen dreams={dreams} onOpenDream={handleOpenDream} />}
        {activeView === 'insights'    && <InsightsScreen dreams={patternDreams} user={user} onConstellation={() => { setActiveView('constellation'); setBadgeFlags(f => ({ ...f, viewedConstellation: true })) }} />}
        {activeView === 'ask'           && <AskDreamsScreen dreams={dreams} />}
        {activeView === 'constellation' && (
          <DreamConstellationScreen
            dreams={patternDreams}
            onOpenDream={id => { const d = dreams.find(x => x.id === id); if (d) handleOpenDream(d) }}
            onBack={() => setActiveView('insights')}
          />
        )}
        {activeView === 'library'     && <LibraryScreen />}
        {activeView === 'social'      && <SocialScreen
          onOpenStory={idx => setStoryIndex(myStories.length + idx)}
          onOpenMyStory={() => setStoryIndex(0)}
          onAddStory={openRecording}
          myName={user?.name}
          myAvatar={avatarUrl ?? user?.photoURL}
          myStories={myStories}
          dreams={dreams}
          circle={circle}
          onManageCircle={() => setActiveView('circle')}
          currentUserId={fbUser?.uid}
          currentUserName={user?.name}
          followingSet={followingSet}
          onFollow={handleFollow}
          followers={followers}
          onViewProfile={openProfile}
          onOpenStoryDeck={setStoryDeck}
        />}
        {activeView === 'circle'      && <DreamCircleScreen circle={circle} dreams={dreams} myName={user?.name} currentUid={fbUser?.uid} currentName={user?.name} onFollowUser={(uid, name) => handleFollow(uid, name, '')} onOpenProfile={openProfile} onUpdate={c => { setCircle(c); if (fbUser) saveDefaultCircle(fbUser.uid, c).catch(() => {}); if (c.memberIds.length > 0) setBadgeFlags(f => ({ ...f, createdCircle: true })) }} onBack={() => setActiveView('social')} />}
        {activeView === 'me'          && (
          <MeScreen
            user={user && { ...user, photoURL: avatarUrl ?? user.photoURL }}
            hasAccount={Boolean(fbUser)}
            dreams={dreams}
            readingIds={readingIds}
            imagingIds={imageIds}
            imageErrors={imageErrors}
            followingCount={followingSet.size}
            followerCount={followers.length}
            onPeople={setPeopleTab}
            onWrapped={() => setWrappedOpen(true)}
            onOpenDream={handleOpenDream}
            onRecord={openRecording}
            onSearch={() => setSearchOpen(true)}
            onWhatsApp={() => setOverlay('whatsapp')}
            onSignIn={() => setAppState('login')}
            onSettings={() => setOverlay('settings')}
            onInvite={() => setOverlay('invite')}
            onPaywall={() => setPaywallOpen(true)}
            badgeFlags={badgeFlags}
            onAvatarUpload={handleAvatarUpload}
          />
        )}
        </div>
      </div>

      {subParent && (
        <button key={`back-${activeView}`} className="sub-back glass glass-circle" onClick={() => setActiveView(subParent)} aria-label="Back to Patterns">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      )}

      <BottomBar
        active={activeView}
        onSelect={tab => setActiveView(tab)}
        onRecord={openRecording}
      />

      {/* Before the other overlays, so a dream or a profile opened from here lies on top and Back returns to it */}
      {notifOpen && (
        <div className="overlay-screen screen-enter">
          <NotificationsScreen
            notices={notifications}
            fresh={freshNotices}
            dreams={dreams}
            followingSet={followingSet}
            onFollow={handleFollow}
            onOpenProfile={openProfile}
            onOpenDream={d => handleOpenDream(d)}
            onClear={() => {
              rememberPatterns(notifications, { cleared: true })
              setNotifications([])
              if (fbUser) clearNotificationsCollection(fbUser.uid).catch(() => {})
            }}
            onBack={() => setNotifOpen(false)}
          />
        </div>
      )}

      {overlay === 'invite' && (
        <div className="overlay-screen screen-enter">
          <InviteScreen hasAccount={Boolean(fbUser)} rewards={HAS_SERVER} link={inviteLink()} onShare={handleInvite}
            onSignIn={() => { setOverlay(null); setAppState('login') }} onBack={() => setOverlay(null)} />
        </div>
      )}

      {overlay === 'recording' && (
        <div className="overlay-screen screen-enter">
          <RecordingScreen onDone={handleRecordingDone} onCancel={() => setOverlay(null)}
            cloudVoice={settings.cloudVoice} onCloudVoice={v => updateSettings({ ...settings, cloudVoice: v })} />
        </div>
      )}
      {overlay === 'log' && focusDream && (
        <div className="overlay-screen screen-enter">
          <LogScreen dream={dreams.find(d => d.id === focusDream.id) ?? focusDream} onDone={handleMoreDone} />
        </div>
      )}
      {overlay === 'dreamdetail' && focusDream && (
        <div className="overlay-screen screen-enter">
          <DreamDetailScreen
            dream={dreams.find(d => d.id === focusDream.id) ?? focusDream}
            reading={readingIds.has(focusDream.id)}
            readingError={readingErrors[focusDream.id] ?? null}
            onRequestReading={d => runReading(d)}
            imaging={imageIds.has(focusDream.id)}
            imageError={imageErrors[focusDream.id] ?? null}
            onRequestImage={HAS_SERVER ? ((d: Dream) => runImage(d)) : undefined}
            openOn={dreamTab}
            onAddMore={() => { setDreamTab('dream'); setOverlay('log') }}
            onBack={() => { setOverlay(null); setFocusDream(null) }}
            onSetVisibility={handleSetVisibility}
            onDelete={handleDeleteDream}
            onBookmark={handleBookmarkDream}
            onUpdate={updateDream}
            onShareToStory={handleShareToStory}
            onShareToCircle={handleShareToCircle}
            hasCircle={circle.memberIds.length > 0}
          />
        </div>
      )}
      {overlay === 'settings' && (
        <div className="overlay-screen screen-enter">
          <SettingsScreen
            user={user}
            settings={settings}
            hasAccount={Boolean(fbUser)}
            paid={paid}
            tester={isTester(tier)}
            onChangeSettings={next => {
              const signChanged = next.showSign !== settings.showSign
              updateSettings(next)
              if (signChanged) updateProfile({}, next)
              if (next.reminders !== settings.reminders) void applyReminders(next.reminders)
            }}
            onChangeProfile={async patch => {
              if (patch.username && fbUser) {
                const r = await claimUsername(fbUser.uid, patch.username, user?.username)
                if (r !== 'ok' && r !== 'offline') return r
              }
              if (patch.dob !== undefined) updateSettings({ ...settings, dob: patch.dob || undefined })
              updateProfile(patch)
              return 'ok'
            }}
            onInvite={() => setOverlay('invite')}
            onWhatsApp={() => setOverlay('whatsapp')}
            onWrapped={() => { setOverlay(null); setWrappedOpen(true) }}
            onSignOut={() => { setOverlay(null); handleSignOut() }}
            onBack={() => setOverlay(null)}
            onDeleteAccount={async () => {
              const uid = fbUser?.uid ?? deviceUid ?? null
              const { deleteMyAccount, forgetOnThisDevice } = await import('./lib/deleteAccount')
              const r = await deleteMyAccount()
              if (r !== 'deleted') return r
              setOverlay(null)
              handleSignOut()
              forgetOnThisDevice(uid)
              window.location.reload()
              return r
            }}
            onClearDreams={() => {
              const uid = fbUser?.uid ?? deviceUid ?? 'guest'
              localStorage.removeItem(`dream-journal-dreams-${uid}`)
              localStorage.removeItem('dream-journal-dreams') // legacy key
              window.location.reload()
            }}
          />
        </div>
      )}
      {overlay === 'whatsapp' && (
        <div className="overlay-screen screen-enter">
          <WhatsAppScreen onBack={() => setOverlay(null)} hasAccount={Boolean(fbUser || deviceUid)} />
        </div>
      )}

      {searchOpen && (
        <div className="overlay-screen screen-enter">
          <SearchScreen
            dreams={dreams}
            onClose={() => setSearchOpen(false)}
            onOpenDream={d => { setSearchOpen(false); handleOpenDream(d) }}
          />
        </div>
      )}

      {peopleTab && (
        <div className="overlay-screen screen-enter">
          <PeopleScreen
            tab={peopleTab}
            onTab={setPeopleTab}
            hasAccount={Boolean(fbUser)}
            following={[...followingSet]}
            followers={followers}
            me={fbUser?.uid}
            onFollow={handleFollow}
            onOpen={openProfile}
            onInvite={() => { setPeopleTab(null); setOverlay('invite') }}
            onSignIn={() => { setPeopleTab(null); setAppState('login') }}
            onBack={() => setPeopleTab(null)}
          />
        </div>
      )}

      {twinOpen && adult && (
        <div className="overlay-screen screen-enter">
          <TwinScreen
            hasAccount={Boolean(twinUid)}
            askAge={!user?.dob}
            on={Boolean(settings.twin)}
            pictures={pictures}
            found={settings.twin ? twin : null}
            onFind={handleFindTwin}
            onStop={handleStopTwin}
            onOpen={openProfile}
            onSignIn={() => { setTwinOpen(false); setAppState('login') }}
            onBack={() => setTwinOpen(false)}
          />
        </div>
      )}

      {wrappedOpen && (
        <WrappedScreen
          dreams={dreams}
          onRecord={() => { setWrappedOpen(false); openRecording() }}
          onBack={() => setWrappedOpen(false)}
        />
      )}

      {profiles.map((uid, i) => (
        <UserProfileScreen
          key={`${i}-${uid}`}
          targetUid={uid}
          currentUserId={fbUser?.uid}
          followingSet={followingSet}
          onFollow={handleFollow}
          onOpenProfile={openProfile}
          onBack={() => setProfiles(open => open.slice(0, i))}
        />
      ))}

      {storyIndex !== null && (() => {
        // Build a CommunityUser entry for the current user so StoryViewer can render their name/avatar
        const myUserId = fbUser?.uid ?? 'me'
        const myUserEntry = {
          id: myUserId,
          name: user?.name ?? 'You',
          initials: (user?.name ?? 'ME').slice(0, 2).toUpperCase(),
          zodiac: user?.zodiacSign ?? '',
          viewed: false,
          avatar: avatarUrl ?? user?.photoURL ?? undefined,
        }
        // Convert myStories Dreams → CommunityDream so they work in StoryViewer
        const myStoriesMapped = myStories.map(d => ({
          id: d.id,
          userId: myUserId,
          title: d.title,
          text: d.transcript.slice(0, 180) + (d.transcript.length > 180 ? '…' : ''),
          visual: storyVisual(d),
          mood: d.mood,
          tags: d.tags.slice(0, 3),
          likes: 0, comments: 0, saves: 0,
          timeAgo: 'Just now',
          liked: false, saved: false,
        }))
        const allStories = [...myStoriesMapped, ...STORY_DREAMS]
        const allUsers   = [myUserEntry, ...COMMUNITY_USERS]
        return (
          <StoryViewer
            stories={allStories}
            users={allUsers}
            startIndex={storyIndex}
            onClose={() => setStoryIndex(null)}
            onViewed={() => {}}
          />
        )
      })()}

      {storyDeck && (
        <StoryViewer
          stories={storyDeck.stories}
          users={storyDeck.users}
          startIndex={storyDeck.startIndex}
          onOpenProfile={openProfile}
          onClose={() => setStoryDeck(null)}
          onViewed={() => {}}
        />
      )}

      {/* ── Bell: opens the notifications screen ─────── */}
      <button
        className={`app-bell-btn glass glass-circle ${notifications.some(n => !n.read) ? 'has-unread' : ''}`}
        onClick={openNotifications}
        aria-label="Notifications"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 2a6 6 0 016 6v3l1.5 2.5H2.5L4 11V8a6 6 0 016-6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
          <path d="M8 16a2 2 0 004 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        </svg>
        {notifications.some(n => !n.read) && <span className="app-bell-dot" />}
      </button>


      {/* ── Just saved: that's it, unless they want to add something ── */}

      {/* ── Save toast ───────────────────────────────── */}
      {saveToast && (
        <div className="app-save-toast">{saveToast}</div>
      )}

      {/* ── Badge unlock toast ───────────────────────── */}
      {newBadge && (
        <div className="app-badge-toast">
          <span className="app-badge-toast-icon"><DoorMark size={40} /></span>
          <div className="app-badge-toast-text">
            <span className="app-badge-toast-label">A door opened</span>
            <span className="app-badge-toast-name">{newBadge.name}</span>
          </div>
        </div>
      )}

      {/* ── Morning check-in ─────────────────────────── */}
      {checkInOpen && (
        <div className="app-checkin-overlay" onClick={() => { setCheckInOpen(false); localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString()) }}>
          <div className="app-checkin-sheet" onClick={e => e.stopPropagation()}>
            <div className="app-checkin-handle" />
            <span className="app-checkin-icon"><DoorMark size={56} /></span>
            <h3 className="app-checkin-title">Did you dream last night?</h3>
            <p className="app-checkin-sub">Capture it before it fades.</p>
            <div className="app-checkin-btns">
              <button className="app-checkin-yes" onClick={() => {
                setCheckInOpen(false)
                localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString())
                openRecording()
              }}>
                Yes, record it
              </button>
              <button className="app-checkin-no" onClick={() => {
                setCheckInOpen(false)
                localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString())
              }}>
                Not today
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Paywall ───────────────────────────────────── */}
      {paywallOpen && (
        <PaywallScreen onClose={() => setPaywallOpen(false)} userId={fbUser?.uid} />
      )}
      </Suspense>
    </div>
  )
}
