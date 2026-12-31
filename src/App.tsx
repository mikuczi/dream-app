import { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react'
import { Capacitor } from '@capacitor/core'
import { useDreams } from './hooks/useDreams'
import { pictureCount, scenes } from './lib/scenes'
import { useWaitingRecording } from './hooks/useWaitingRecording'
import { GUEST, type KeptRecording } from './lib/keptRecording'
import { forgetAllDreamVoices, forgetDreamVoice, keepDreamVoice } from './lib/dreamVoice'
import { getZodiacSign } from './utils/astro'
import { useFirebaseAuth } from './hooks/useFirebaseAuth'
import { askWelcomeEmail } from './lib/welcomeEmail'
import {
  saveUserProfile, saveFindableEmail, saveFeedPost, removeFeedPost, checkWhitelisted, syncAudience,
  subscribeNotifications, markAllNotificationsRead, clearNotificationsCollection,
  subscribeFollowing, subscribeFollowers, followUser, unfollowUser, repairFollowGraph, createNotification, saveFcmToken,
  saveDefaultCircle, subscribeDefaultCircle, fetchPublicProfile, lookupUserByUsername, findableKeys, setFeedPostPicture, setFeedPostTitle,
  fetchMyStories, addComment, setLike, setSavedPost, subscribeSavedPosts,
} from './lib/firestore'
import { newestFirst, toSaved, type SavedPost, type SaveablePost } from './lib/savedPosts'
import { dreamBackground, feedPicture, morePictures } from './lib/feedPicture'
import { getFcmToken } from './lib/firebase'
import { forgetPatterns, noticeFrom, patternNotices, rememberPatterns, type Notice } from './lib/notices'
import { newDream, titleFromReading, betterQuickTitle, needsTitle, tidyTitle } from './lib/newDream'
import { splitIntro, introDreamKey } from './lib/introSplit'
import { takeFromSite, waitingFromSite } from './lib/fromSite'
import { dreamsForPatterns, isPaid, isTester, PAYMENTS_OPEN } from './lib/plan'
import { twinPictures } from './lib/reading'
import { PEOPLE_PREVIEW, removePublicCard, savePublicCard } from './lib/peopleSearch'
import { setCalm } from './lib/liveUpdate'
import { formIn } from './lib/polishForm'
import { setPolishForm } from './lib/i18n'
import { findTwin, forgetTwin, keptTwin, oldEnough, setFindable, stillTwin, TWIN_PREVIEW, type Twin } from './lib/twin'
import { useDeviceAccount } from './hooks/useDeviceAccount'
import { dreamStage } from './utils/dreamStatus'
import { block, NOT_SHARED, okToShare, subscribeBlocked, unblock } from './lib/safety'
import { useSeen } from './lib/seen'
import { useGift } from './hooks/useGift'
import type { Gift } from './lib/gift'
import { useStorePlan } from './lib/store'
import { requestReading, requestDreamImage, forgetDreamImage, readingToDreamPatch, readingMessage, ReadingError } from './lib/analyze'
import { requestAstroReading } from './lib/astroReading'
import { loadMatches, setMatchable, MATCH_PREVIEW } from './lib/matchFeed'
import type { DreamMatch } from './lib/matches'
import { findPlace } from './data/birthPlaces'
import { analyzeConnections } from './utils/dreamConnections'
import { applyReminders, markDreamLogged, lastLoggedAt, onReminderOpened, storeReminderPrefs } from './lib/reminders'
import {
  loadLocalSettings, storeLocalSettings, clearLocalSettings, fetchSettings, saveSettings, claimUsername,
  resolveUsername, profileLink, forgetOnboarded, type UserSettings,
} from './lib/userSettings'
import { isAdminAccount } from './lib/staff'
import { startAnalytics, track, trackScreen, trackSignIn } from './lib/analytics'
import type { AnalyticsReport } from './screens/AnalyticsScreen'
import type { OnboardingResult, OnboardingResume, StepId as OnboardingStep } from './screens/OnboardingScreen'
import { OracleTalk } from './components/OracleTalk'
import { AskAI } from './components/AskAI'
import { ASKS_ABOUT_AI, onAskAboutAI } from './lib/aiPermission'
import { answerClaim, forReading, addNotes, type DreamerProfile } from './lib/dreamerProfile'
import { askTitle, type ReaderTurn } from './lib/talk'

// Eagerly loaded (needed for auth flow)
import { LoginScreen }          from './screens/LoginScreen'
import { OnboardingScreen }     from './screens/OnboardingScreen'
import { FirstDreamScreen }     from './screens/FirstDreamScreen'
import { FirstQuestionsScreen } from './screens/FirstQuestionsScreen'
import { forgetFirstDream, loadFirstDream, toJournalDream } from './lib/firstDream'
import type { DreamCircle }     from './screens/DreamCircleScreen'

// Screens loaded when first opened (split off from the main bundle): screens/lazyScreens.ts
import {
  TwinScreen, PaywallScreen, RecordingScreen, LogScreen, InviteScreen,
  NotificationsScreen, PeopleScreen, GalleryScreen, MySymbolsScreen, MyCharactersScreen,
  MyPlacesScreen, CollectionsScreen, DreamerDigestScreen, DraftsScreen,
  BookmarksScreen, InsightsScreen, AskDreamsScreen, LibraryScreen, MeScreen,
  SocialScreen, DreamConstellationScreen, DreamDetailScreen, WhatsAppScreen, SettingsScreen,
  AddDreamsScreen, AnalyticsScreen, StoryViewer, SearchScreen, WrappedScreen, GiftScreen, UserProfileScreen,
  DreamCircleScreen, PatternsScreen, DreamMatchesScreen, PeopleSearchScreen, SchoolsScreen, WayScreen,
} from './screens/lazyScreens'
import { BottomBar }            from './components/BottomBar'
import { DoorMark } from './components/DoorMark'
import { canFollow } from './lib/followGraph'
import { whatsappReady } from './lib/whatsappLink'
import { firstDreamDone, sayInvitedBy, REWARD } from './lib/invites'
import type { PeopleTab } from './screens/PeopleScreen'
import type { ActiveView }      from './components/BottomBar'
import type { ClaimAnswer, Dream, User, DreamVisibility, FeedPost, Framework, Comment } from './types/dream'
import { askedLately, type School } from './lib/schools'
import { seriesOf } from './lib/series'
import { getEarnedBadgeIds, BADGES, type BadgeFlags } from './data/badges'
import { STORY_DREAMS, COMMUNITY_USERS } from './data/mockCommunity'
import type { CommunityDream, CommunityUser } from './data/mockCommunity'
import { t, plural } from './lib/i18n'

const KEY_USER              = 'dj_user'
const KEY_GUEST             = 'dj_guest'     // '1' = using the app without an account (iOS, device-only)
const IS_NATIVE             = Capacitor.isNativePlatform()
/** The server for readings and pictures is set for this build */
const HAS_SERVER            = Boolean(import.meta.env.VITE_BACKEND_URL)
// Local check of the Analytics screen with invented numbers: npm run dev, then /?analytics-demo
// (with backend/scripts/analytics-demo.js running). Never in a build.
const ANALYTICS_DEMO        = import.meta.env.DEV && new URLSearchParams(location.search).has('analytics-demo')
startAnalytics()
// The iPhone app doesn't show what can't be used yet; the website says that it's coming.
const SHOW_PLAN             = !IS_NATIVE || PAYMENTS_OPEN
const SHOW_WHATSAPP         = !IS_NATIVE || whatsappReady
const KEY_ONBOARDED         = 'dj_onboarded' // legacy key — new code uses per-user key below
function onboardedKey(uid: string) { return `dj_onboarded_${uid}` }
const KEY_SEEN_BADGES       = 'dj_seen_badges'
const KEY_CHECKIN_DATE      = 'dj_checkin_date'
const KEY_FEED_PICS         = 'dj_feed_pics' // feed posts already given their dream's picture: "uid:dreamId:url"

function loadUser(): User | null {
  try { return JSON.parse(localStorage.getItem(KEY_USER) ?? 'null') }
  catch { return null }
}


// Screens opened from Patterns get a back button that returns there
const SUB_PARENT: Partial<Record<ActiveView, ActiveView>> = {
  gallery: 'patterns', symbols: 'patterns', characters: 'patterns', places: 'patterns',
  collections: 'patterns', digest: 'patterns', drafts: 'patterns',
  bookmarks: 'patterns', insights: 'patterns', ask: 'patterns', library: 'patterns', schools: 'patterns', way: 'patterns',
}

// Someone opened an invite link like /u/miki: remember whose, through sign-in
function readInviteFrom(): string | null {
  const m = /^\/u\/([a-z0-9_]{2,20})\/?$/.exec(window.location.pathname)
  if (m) { sessionStorage.setItem('dj_open_profile', m[1]); return m[1] }
  return sessionStorage.getItem('dj_open_profile')
}

const savedText = (title: string) => `“${title}” was saved.`

type AppState = 'login' | 'onboarding' | 'firstq' | 'app' | 'blocked'
type Overlay  = 'recording' | 'several' | 'invite' | 'log' | 'settings' | 'whatsapp' | 'dreamdetail' | null


export function App() {
  const { fbUser, status: fbStatus, signIn: fbSignIn, signInWithApple, signOut: fbSignOut, configured, authError } = useFirebaseAuth()
  const [guest, setGuest] = useState(() => localStorage.getItem(KEY_GUEST) === '1')
  // Without an account, this phone gets its own anonymous account so WhatsApp dreams have
  // somewhere to land. Until it exists (or if it's off), dreams stay on the device.
  const deviceUid = useDeviceAccount(guest && !fbUser)
  useSeen(fbUser?.uid ?? deviceUid ?? null)
  const { dreams, addDream, updateDream, deleteDream } = useDreams(
    fbUser?.uid ?? (guest ? (deviceUid ?? 'guest') : null),
    guest && !fbUser && !deviceUid,
  )
  // For work that ends long after it began: a reading takes a while, and the dream can change meanwhile
  const dreamsNow = useRef(dreams)
  dreamsNow.current = dreams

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
      const more = morePictures(d.moreImages)
      const key = [fbUser.uid, d.id, pic, ...more].join(':')
      if (done.has(key) || feedPicsTried.current.has(key)) continue
      feedPicsTried.current.add(key)
      // Fails quietly when the dream has no post (shared but never posted): nothing to show then
      setFeedPostPicture(d.id, pic, more).then(() => {
        done.add(key)
        localStorage.setItem(KEY_FEED_PICS, JSON.stringify([...done].slice(-500)))
      }).catch(() => {})
    }
  }, [fbUser, dreams])

  // Dreams still named by the old first guess ("Śniło Grałem Zamiast Samochodu") get the new one, on the
  // dream and on its post. Only first guesses: a title somebody typed, or a reader wrote, stays.
  const retitled = useRef(new Set<string>())
  useEffect(() => {
    if (!fbUser) return
    for (const d of dreams) {
      if (retitled.current.has(d.id)) continue
      retitled.current.add(d.id)
      const title = betterQuickTitle(d)
      if (!title) continue
      updateDream(d.id, { title })
      if (fbUser && d.visibility !== 'private' && okToShare(title)) setFeedPostTitle(d.id, title).catch(() => {})
    }
  }, [fbUser, dreams]) // eslint-disable-line react-hooks/exhaustive-deps

  const [appState, setAppState] = useState<AppState>(() => {
    const user = loadUser()
    if (!user) return 'login'
    if (!localStorage.getItem(KEY_ONBOARDED)) return 'onboarding'
    return 'app'
  })
  const [deferredInstall, setDeferredInstall]   = useState<any>(null)
  const [installSkipped,  setInstallSkipped]    = useState(false)
  /** "I have an account" on the first-dream screen: the usual sign-in */
  const [haveAccount, setHaveAccount] = useState(false)

  const [user,              setUser]              = useState<User | null>(loadUser)
  const userNameRef = useRef<string | undefined>(undefined)
  userNameRef.current = user?.name
  const [activeView,        setActiveView]        = useState<ActiveView>('social')
  const [overlay,           setOverlay]           = useState<Overlay>(null)
  // A dream that was recorded but not written down, kept on this device until it is
  const voiceOwner = fbUser?.uid ?? GUEST
  const waitingRecording = useWaitingRecording(voiceOwner)
  const [storedRecording, setStoredRecording] = useState<KeptRecording | null>(null)
  // The dream that was just spoken: its page offers to tell another one, because most mornings there was more than one
  const [justTold, setJustTold] = useState<string | null>(null)
  /** A dream opened to be read one way, from the list of schools */
  const [askFor, setAskFor] = useState<School>()
  // Dreams whose reading (Claude) is in progress
  const [readingIds, setReadingIds] = useState<Set<string>>(() => new Set())
  // Why the last reading or picture for a dream didn't come (shown on the dream, with "Try again")
  const [readingErrors, setReadingErrors] = useState<Record<string, string>>({})
  // Dreams whose picture (Higgsfield) is being made, and why one didn't come
  const [imageIds, setImageIds] = useState<Set<string>>(() => new Set())
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({})
  // The reading against the sky (Co-Star style): in progress, and why the last one didn't come
  const [skyIds, setSkyIds] = useState<Set<string>>(() => new Set())
  const [skyErrors, setSkyErrors] = useState<Record<string, string>>({})
  // Dream matches for the open dream: null while looking
  const [matches, setMatches] = useState<{ dreamId: string; list: DreamMatch[] | null; problem?: string } | null>(null)
  const [matchesOpen, setMatchesOpen] = useState(false)
  const [portraitOpen, setPortraitOpen] = useState(false)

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
      if (!prev && stage !== 'ready' && stage !== 'failed') message = t('A dream from WhatsApp is arriving')
      else if (prev && prev !== 'ready' && stage === 'ready') message = t('Your WhatsApp dream is ready')
    }
    if (!message) return
    setSaveToast(message)
    // Not cleared on the next change: status updates come quickly and would leave the toast up.
    setTimeout(() => setSaveToast(''), 3500)
  }, [dreams])
  const [focusDream,        setFocusDream]        = useState<Dream | null>(null)
  const [storyIndex,        setStoryIndex]        = useState<number | null>(null)
  // Other people's live stories (from the wall's story strip)
  const [storyDeck,         setStoryDeck]         = useState<{ stories: CommunityDream[]; users: CommunityUser[]; startIndex: number; onLike?: (story: CommunityDream, on: boolean) => void } | null>(null)
  const [myStories,         setMyStories]         = useState<Dream[]>([])
  const [circle,            setCircle]            = useState<DreamCircle>({ name: 'Inner Circle', color: '#f1e3cc', memberIds: [] })
  const [badgeFlags,        setBadgeFlags]        = useState<BadgeFlags>({ viewedConstellation: false, createdCircle: false })
  const [paywallOpen,       setPaywallOpen]       = useState(false)
  const [tier,              setTier]              = useState<string | null>(null)
  // Staff role from the account's claims (set in Admin → People): admins get "Replay onboarding" in Settings
  const [isAdmin,           setIsAdmin]           = useState(false)
  const [avatarUrl,         setAvatarUrl]         = useState<string | undefined>(undefined)
  const [checkInOpen,       setCheckInOpen]       = useState(false)
  const [newBadge,          setNewBadge]          = useState<{ name: string } | null>(null)
  const seenBadgeIds = useRef<Set<string>>(new Set(JSON.parse(localStorage.getItem(KEY_SEEN_BADGES) ?? '[]')))
  const [settings,          setSettings]          = useState<UserSettings>(loadLocalSettings)
  // Read after a wait (the intro dream is saved once its split comes back)
  const settingsNow = useRef(settings)
  settingsNow.current = settings
  const overlayNow = useRef(overlay)
  overlayNow.current = overlay
  const [inviteFrom,        setInviteFrom]        = useState<string | null>(readInviteFrom)
  const [searchOpen,        setSearchOpen]        = useState(false)
  const [notifOpen,         setNotifOpen]         = useState(false)
  const [notifications,     setNotifications]     = useState<Notice[]>([])
  const [freshNotices,      setFreshNotices]      = useState<Set<string>>(new Set())
  const [saveToast,         setSaveToast]         = useState('')
  const [followingSet,      setFollowingSet]      = useState<Set<string>>(new Set())
  const [followers,         setFollowers]         = useState<string[]>([])
  // Dreams saved from the wall (users/{uid}/saved), and one to open on the wall from Bookmarks
  const [savedPosts,        setSavedPosts]        = useState<SavedPost[]>([])
  const [openSaved,         setOpenSaved]         = useState<SavedPost | null>(null)
  // Someone else's dream to open on the wall, from a story
  const [openPost,          setOpenPost]          = useState<CommunityDream | null>(null)
  const [peopleTab,         setPeopleTab]         = useState<PeopleTab | null>(null)
  // Opened profiles, the last one on top: from a profile you can go on to the people in its lists, and back
  const [profiles,          setProfiles]          = useState<string[]>([])
  const [peopleSearchOpen,  setPeopleSearchOpen]  = useState(false)
  const [wrappedOpen,       setWrappedOpen]       = useState(false)
  const [twinOpen,          setTwinOpen]          = useState(false)
  const [analyticsOpen,     setAnalyticsOpen]     = useState(() => ANALYTICS_DEMO)
  const [giftOpen,          setGiftOpen]          = useState<Gift | null>(null)
  const [blocked,           setBlocked]           = useState<Set<string>>(new Set())
  const [foundTwin,         setTwin]              = useState<Twin | null>(null)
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
  useEffect(() => onReminderOpened(() => { setStoredRecording(null); setOverlay('recording') }), [])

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
    const stopBlocked = subscribeBlocked(fbUser.uid, setBlocked)
    return () => { stopFollowing(); stopFollowers(); stopBlocked() }
  }, [fbUser])

  // ── Saved dreams from the wall ─────────────────────────
  // Signed in: users/{uid}/saved in the database. Without an account: kept on this device.
  useEffect(() => {
    if (!fbUser) {
      try { setSavedPosts(newestFirst(JSON.parse(localStorage.getItem('dj_saved_posts') ?? '[]') as SavedPost[])) } catch { setSavedPosts([]) }
      return
    }
    return subscribeSavedPosts(fbUser.uid, setSavedPosts)
  }, [fbUser])
  const savedIds = useMemo(() => new Set(savedPosts.map(p => p.id)), [savedPosts])
  function handleToggleSave(post: SaveablePost, on: boolean) {
    const copy = toSaved(post)
    // Shows at once; the database answers a moment later with the same list
    setSavedPosts(prev => {
      const next = on ? newestFirst([copy, ...prev.filter(p => p.id !== post.id)]) : prev.filter(p => p.id !== post.id)
      if (!fbUser) try { localStorage.setItem('dj_saved_posts', JSON.stringify(next.slice(0, 200))) } catch { /* full */ }
      return next
    })
    if (fbUser) setSavedPost(fbUser.uid, post.id, on ? copy : null).catch(err => console.warn('[saved] could not save:', err))
  }

  // ── Your own live stories ──────────────────────────────
  // After a reload or on another device, your bubble still shows the stories you have out (24 h)
  const restoredStoriesFor = useRef<string | null>(null)
  useEffect(() => {
    if (!fbUser || dreams.length === 0 || restoredStoriesFor.current === fbUser.uid) return
    restoredStoriesFor.current = fbUser.uid
    fetchMyStories(fbUser.uid).then(posts => {
      const live = new Set(posts.map(p => p.id))
      const mine = dreams.filter(d => live.has(d.id) && d.visibility !== 'private')
      if (mine.length) setMyStories(prev => [...prev, ...mine.filter(d => !prev.some(p => p.id === d.id))])
    }).catch(() => {})
  }, [fbUser, dreams])

  const circleShown = useRef<string | null>(null)
  // ── Circle real-time sync ──────────────────────────────
  useEffect(() => {
    if (!fbUser) return
    return subscribeDefaultCircle(fbUser.uid, c => {
      setCircle(c)
      if (c.memberIds.length > 0) setBadgeFlags(f => ({ ...f, createdCircle: true }))
      const now = [...c.memberIds].sort().join()
      if (now !== circleShown.current) {
        circleShown.current = now
        syncAudience(fbUser.uid, c.memberIds).catch(err => console.warn('[circle] could not update who sees my dreams:', err?.code))
      }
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
      // The stand-in profile from using the app without an account keeps only its birthday
      const stored = loadUser()
      const existing = stored?.id === 'guest' ? { ...stored, name: undefined, username: undefined } : stored
      if (guest) { localStorage.removeItem(KEY_GUEST); setGuest(false) }
      const fromEmail = fbUser.email?.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20)
      const merged: User = {
        id:           fbUser.uid,
        name:         fbUser.displayName ?? existing?.name ?? 'Dreamer',
        username:     existing?.username ?? (fromEmail && fromEmail.length >= 2 ? fromEmail : fbUser.uid.slice(0, 8).toLowerCase()),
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
          username: signedIn.username,
          zodiacSign: mergedSettings.showSign ? signedIn.zodiacSign : null,
          photoURL: signedIn.photoURL ?? null,
          findable: findableKeys(signedIn.name, signedIn.username),
        }).catch(err => console.error('[profile] saveUserProfile failed:', err))
        if (fbUser.emailVerified) saveFindableEmail(fbUser.uid, signedIn.email).catch(() => {})
        void askWelcomeEmail(fbUser)
        // Register FCM token for push notifications (non-blocking)
        getFcmToken().then(token => {
          if (token) saveFcmToken(fbUser.uid, token).catch(() => {})
        }).catch(() => {})
        // Onboarded on this device, on an older build (legacy key), or on another device
        const hasOnboarded = localStorage.getItem(onboardedKey(fbUser.uid)) || localStorage.getItem(KEY_ONBOARDED) || mergedSettings.onboardedAt
        if (!hasOnboarded) {
          // Kept their first dream before signing up: two quick questions instead of the whole onboarding
          setAppState(loadFirstDream() ? 'firstq' : 'onboarding')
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
      setProfiles([]); setPeopleTab(null); setTwinOpen(false); setNotifOpen(false); setPeopleSearchOpen(false)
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
    if (PEOPLE_PREVIEW && !fbUser) { // the preview build has no database: following only shows on the screen
      setFollowingSet(prev => { const s = new Set(prev); if (!s.delete(targetUid)) s.add(targetUid); return s })
      return
    }
    if (!fbUser || !user) return
    if (!canFollow(fbUser.uid, targetUid)) return
    if (followingSet.has(targetUid)) {
      setFollowingSet(prev => { const s = new Set(prev); s.delete(targetUid); return s })
      unfollowUser(fbUser.uid, targetUid).catch(err => {
        console.warn('[follow] unfollow failed:', err?.code ?? err)
        setFollowingSet(prev => new Set([...prev, targetUid]))
        flashToast(t('Couldn’t unfollow. Try again.'))
      })
    } else {
      setFollowingSet(prev => new Set([...prev, targetUid]))
      followUser(fbUser.uid, user.name, { uid: targetUid, name: targetName, username: targetUsername, photoURL: avatarUrl ?? fbUser.photoURL ?? undefined })
        .then(() => sendFollowNotification(targetUid))
        .catch(err => {
          console.warn('[follow] follow failed:', err?.code ?? err)
          setFollowingSet(prev => { const s = new Set(prev); s.delete(targetUid); return s })
          flashToast(t('Couldn’t follow. Try again.'))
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
        ...(patch.username ? { username: patch.username, findable: findableKeys(updated.name, patch.username) } : {}),
        zodiacSign: nextSettings.showSign ? zodiacSign : null,
      }).catch(() => {})
    }
  }

  useEffect(() => {
    let live = true
    setIsAdmin(false)
    void isAdminAccount(fbUser).then(admin => { if (live) setIsAdmin(admin) })
    return () => { live = false }
  }, [fbUser])

  /** Admins only: forget onboarding was done (on this phone and in the account) and open it again.
   *  The portrait, birthday and the rest stay until new answers replace them. */
  function handleReplayOnboarding() {
    localStorage.removeItem(KEY_ONBOARDED)
    if (fbUser) {
      localStorage.removeItem(onboardedKey(fbUser.uid))
      forgetOnboarded(fbUser.uid).catch(err => console.error('[onboarding] could not reset in the account:', err))
    }
    const { onboardedAt: _done, ...rest } = settings
    setSettings(rest)
    storeLocalSettings(rest)
    setOverlay(null)
    setAppState('onboarding')
  }

  /** Going on with the set-up from Settings (it was skipped by mistake): it starts where it was left, with every
   *  answer given before, and the app counts as set up the whole time, so leaving halfway loses nothing (Miki, 31 Dec 2026). */
  const [onboardingResume, setOnboardingResume] = useState<OnboardingResume | undefined>()
  function handleContinueOnboarding() {
    setOnboardingResume({
      username: user?.username && /^[a-z0-9_]{2,20}$/.test(user.username) ? user.username : undefined,
      dob: user?.dob || settings.dob || undefined,
      profile: settings.profile,
      recall: settings.recall,
      imageStyle: settings.imageStyle,
      at: (settings.onboardingLeft as OnboardingStep | null | undefined) ?? null,
    })
    setOverlay(null)
    setAppState('onboarding')
  }

  function handleOnboardingDone(data: OnboardingResult) {
    setOnboardingResume(undefined)
    localStorage.setItem(KEY_ONBOARDED, '1') // legacy key
    if (fbUser) localStorage.setItem(onboardedKey(fbUser.uid), '1')
    const next: UserSettings = {
      ...settings,
      reminders: data.reminders ?? settings.reminders,
      dob: data.dob ?? settings.dob,
      recall: data.recall ?? settings.recall,
      goals: data.goals?.length ? data.goals : settings.goals,
      ...(data.imageStyle && { imageStyle: data.imageStyle }),
      // New answers replace old ones; a question skipped this time keeps the earlier answer (replay)
      ...(data.profile && { profile: { ...settings.profile, ...data.profile, updatedAt: Date.now() } }),
      onboardedAt: Date.now(),
      onboardingLeft: data.left ?? null,
    }
    updateSettings(next)
    updateProfile({ username: data.username, dob: data.dob }, next)
    void applyReminders(next.reminders)
    setAppState('app')
    setActiveView('me') // the button said "Open my journal"
    // Chose WhatsApp in onboarding: go straight to connecting it (one-time code).
    if (data.platform === 'whatsapp') setOverlay('whatsapp')
    // A dream told in "Tell me about yourself" is waiting in the journal
    void saveIntroDreams(data.profile?.about)
  }

  /**
   * The dreams told in the onboarding intro become dreams in the journal, like a recorded one (title, picture,
   * then the reader names and reads it when it opens). Only the dream goes in, not what they said about themselves,
   * and nothing when no dream was told. Each one is saved once: a reload or onboarding again doesn't add it twice.
   */
  async function saveIntroDreams(about?: string) {
    if (!about?.trim()) return
    const { dreams: told } = await splitIntro(about)
    const done = new Set(settingsNow.current.introDreams ?? [])
    const fresh = told.filter((text, i) => {
      const key = introDreamKey(text)
      return !done.has(key) && told.findIndex(x => introDreamKey(x) === key) === i
        && !dreamsNow.current.some(d => d.transcript && introDreamKey(d.transcript) === key)
    })
    if (!fresh.length) return
    updateSettings({ ...settingsNow.current, introDreams: [...done, ...fresh.map(introDreamKey)].slice(-20) })
    const start = Date.now() - fresh.length * 1000
    const saved = fresh.map((text, i) => newDream(text, new Date(start + i * 1000)))
    saved.forEach(dream => saveNewDream(dream, { stay: true }))
    // Nothing else open (WhatsApp, a new recording): the dream opens, where its picture and reading arrive
    if (overlayNow.current === null) {
      handleOpenDream(saved[saved.length - 1])
      setSaveToast(saved.length === 1 ? t('The dream you told me is in your journal') : t('The dreams you told me are in your journal'))
      setTimeout(() => setSaveToast(''), 4000)
    }
  }

  /** Share a link that brings friends in (to your profile when you have one) */
  const inviteLink = () => (fbUser && user?.username
    ? profileLink(user.username)
    : (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://speakwithdreams.com')
  async function handleInvite() {
    const link = inviteLink()
    const text = t('Keep a dream journal with me') + ' '
    if (navigator.share) {
      try { await navigator.share({ title: 'Speak with Dreams', text, url: link }) } catch { /* closed the share sheet */ }
      return
    }
    try {
      await navigator.clipboard.writeText(link)
      setSaveToast(t('Invite link copied'))
    } catch {
      setSaveToast(link)
    }
    setTimeout(() => setSaveToast(''), 3000)
  }

  // ── Blocking people ───────────────────────────────────
  async function handleBlock(uid: string, name: string) {
    if (!fbUser) return
    setBlocked(prev => new Set(prev).add(uid))
    setFollowingSet(prev => { const s = new Set(prev); s.delete(uid); return s })
    if (circle.memberIds.includes(uid)) {
      const without = { ...circle, memberIds: circle.memberIds.filter(id => id !== uid) }
      setCircle(without)
      saveDefaultCircle(fbUser.uid, without).catch(() => {})
    }
    setProfiles(open => open.filter(id => id !== uid))
    try {
      await block(fbUser.uid, uid)
      setSaveToast(t('{name} is blocked', { name }))
    } catch (err) {
      console.error('[block] failed:', err)
      setBlocked(prev => { const s = new Set(prev); s.delete(uid); return s })
      setSaveToast(t('That didn’t work. Check your connection and try again.'))
    }
    setTimeout(() => setSaveToast(''), 3500)
  }

  function handleUnblock(uid: string) {
    if (!fbUser) return
    setBlocked(prev => { const s = new Set(prev); s.delete(uid); return s })
    unblock(fbUser.uid, uid).catch(err => console.error('[unblock] failed:', err))
  }

  /** The worst words stay out of the shared part. The dream itself is kept as it is. */
  function mayShare(dream: Dream): boolean {
    if (okToShare(dream.title, dream.transcript, ...dream.tags)) return true
    setSaveToast(t(NOT_SHARED))
    setTimeout(() => setSaveToast(''), 4000)
    return false
  }

  // ── Recording ─────────────────────────────────────────
  // Premium comes with the account, or was bought on this iPhone (which also tells the server)
  const storePlan = useStorePlan(accountUid)
  const paid = isPaid(tier) || storePlan.active
  const patternDreams = useMemo(() => dreamsForPatterns(dreams, paid), [dreams, paid])

  // ── Something new for them: shown once, when nothing else is on screen ──
  const { gift, greeted } = useGift(accountUid, setTier)
  // ── Product analytics (src/lib/analytics.ts): which screen is on show, and the steps people take ──
  const shownScreen = appState !== 'app' ? appState
    : analyticsOpen ? 'analytics'
    : paywallOpen ? 'paywall'
    : overlay === 'dreamdetail' ? 'dream'
    : overlay ? overlay
    : twinOpen ? 'twin' : wrappedOpen ? 'wrapped' : searchOpen ? 'search' : notifOpen ? 'notifications'
    : peopleSearchOpen ? 'people_search' : profiles.length ? 'profile' : peopleTab ? 'people'
    : portraitOpen ? 'portrait' : checkInOpen ? 'checkin' : giftOpen ? 'gift'
    : activeView
  useEffect(() => { trackScreen(shownScreen) }, [shownScreen])
  useEffect(() => { if (paywallOpen) track('paywall_view') }, [paywallOpen])
  useEffect(() => {
    if (fbUser && !fbUser.isAnonymous) trackSignIn(fbUser.uid, fbUser.metadata.creationTime, fbUser.metadata.lastSignInTime)
  }, [fbUser])
  // Paid: the plan turned on while the app was open, or the return from Stripe's checkout page.
  const wasPaid = useRef<boolean | null>(null)
  useEffect(() => {
    const back = new URLSearchParams(location.search).get('checkout') === 'success'
    if ((wasPaid.current === false && paid) || (back && wasPaid.current === null)) {
      const key = `dj_paid_${fbUser?.uid ?? 'device'}`
      if (localStorage.getItem(key) !== '1') { localStorage.setItem(key, '1'); track('paid') }
    }
    if (fbUser || paid) wasPaid.current = paid
  }, [paid, fbUser])
  const loadAnalytics = useCallback(async (from: string, to: string): Promise<AnalyticsReport> => {
    const base = ANALYTICS_DEMO ? 'http://localhost:3987' : import.meta.env.VITE_BACKEND_URL
    const token = ANALYTICS_DEMO ? 'demo-admin' : await fbUser?.getIdToken()
    if (!token) throw new Error(t('Sign in with an admin account'))
    const res = await fetch(`${base}/analytics/report?from=${from}&to=${to}`, { headers: { Authorization: `Bearer ${token}` } })
    if (res.status === 403) throw new Error(t('Admins only'))
    if (!res.ok) throw new Error(t('The server answered {status}. Try again in a moment.', { status: res.status }))
    return res.json()
  }, [fbUser])

  const quiet = appState === 'app' && !overlay && !checkInOpen && !paywallOpen && !wrappedOpen && !twinOpen
    && !searchOpen && !notifOpen && !peopleTab && !profiles.length
  useEffect(() => { if (gift && quiet) setGiftOpen(gift) }, [gift, quiet])
  useEffect(() => { setCalm(quiet) }, [quiet]) // a waiting iPhone update may only start when nothing is open

  // ── Dream twin ────────────────────────────────────────
  const twinUid = fbUser?.uid ?? (TWIN_PREVIEW ? 'preview' : null)
  const adult = oldEnough(user)
  const twin = foundTwin && !blocked.has(foundTwin.uid) ? foundTwin : null

  // ── The reading against the sky ───────────────────────
  const dob = user?.dob || settings.dob
  const birth = useMemo(() => dob ? { date: dob, time: settings.birthTime, place: findPlace(settings.birthPlace) } : null,
    [dob, settings.birthTime, settings.birthPlace])

  // The portrait from onboarding, as readings and the dream chat get it (the sign, never the birthday)
  // "Opowiedziałaś" or "opowiedziałeś": what they chose, or else how they speak about themselves
  const polishForm = useMemo(() => {
    const p = settings.profile
    return p?.form ?? formIn([p?.about, p?.more?.a, p?.onMind, p?.recurring,
      ...dreams.flatMap(d => [d.transcript, d.notes, ...(d.chat ?? []).filter(m => m.role === 'user').map(m => m.text)])])
  }, [settings.profile, dreams])
  // Set while drawing, so this very screen is right. Not forgotten while the dreams are still loading.
  if (polishForm) setPolishForm(polishForm)
  const dreamer = useMemo(() => forReading(settings.profile, dob, polishForm), [settings.profile, dob, polishForm])
  const asked = useMemo(() => askedLately(dreams), [dreams])
  const openDream = overlay === 'dreamdetail' && focusDream ? dreams.find(d => d.id === focusDream.id) ?? focusDream : null
  const series = useMemo(() => (openDream ? seriesOf(openDream, patternDreams) : undefined), [openDream, patternDreams])
  /** Yes or no to something a reading took to be true: it goes into the portrait, or is never said again */
  function handleClaim(school: Framework, claim: string, answer: ClaimAnswer, before?: ClaimAnswer) {
    updateSettings({ ...settings, profile: { ...answerClaim(settings.profile, school, claim, answer, before), updatedAt: Date.now() } })
  }
  function savePortrait(profile: DreamerProfile, born?: string) {
    const next = { ...settings, profile: { ...profile, updatedAt: Date.now() }, ...(born ? { dob: born } : {}) }
    updateSettings(next)
    if (born && born !== dob) updateProfile({ dob: born }, next)
  }

  async function runSky(dream: Dream) {
    if (!birth) return
    setSkyIds(s => new Set(s).add(dream.id))
    setSkyErrors(({ [dream.id]: _, ...rest }) => rest)
    try {
      const astro = await requestAstroReading(dream, birth)
      updateDream(dream.id, { astro })
      setFocusDream(f => (f?.id === dream.id ? { ...f, astro } : f))
    } catch (err) {
      if (!(err instanceof ReadingError)) console.error('[astro] failed:', err)
      setSkyErrors(e => ({ ...e, [dream.id]: err instanceof ReadingError ? err.message : readingMessage('server_error') }))
    } finally {
      setSkyIds(s => { const n = new Set(s); n.delete(dream.id); return n })
    }
  }

  // ── Dream matches ─────────────────────────────────────
  // Only for adults with an account who left matching on, and only against dreams shared with everyone.
  const matchUid = fbUser?.uid ?? (MATCH_PREVIEW ? 'preview' : null)
  const matchesOn = settings.matches !== false && adult && Boolean(matchUid)
  const openDreamId = overlay === 'dreamdetail' ? focusDream?.id : undefined
  const openDreamText = openDreamId ? dreams.find(d => d.id === openDreamId)?.transcript ?? focusDream?.transcript : undefined
  const blockedKey = [...blocked].sort().join(',')
  useEffect(() => { setMatchesOpen(false) }, [openDreamId])
  useEffect(() => {
    if (!openDreamId || !matchesOn || !matchUid) { setMatches(null); return }
    const dream = dreams.find(d => d.id === openDreamId) ?? focusDream
    if (!dream || dreamStage(dream) === 'transcribing') { setMatches(null); return }
    let live = true
    setMatches({ dreamId: dream.id, list: null })
    loadMatches(dream, matchUid, blocked)
      .then(list => { if (live) setMatches({ dreamId: dream.id, list }) })
      .catch(err => {
        console.warn('[matches] could not look:', err?.code ?? err)
        if (live) setMatches({ dreamId: dream.id, list: [], problem: t('We couldn’t look through the wall just now. Try again in a moment.') })
      })
    return () => { live = false }
  }, [openDreamId, openDreamText, matchesOn, matchUid, blockedKey]) // eslint-disable-line react-hooks/exhaustive-deps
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

  // ── People search: my public card ─────────────────────
  // What people search can find about me: name, username, photo, and the count and pictures of the dreams
  // I shared with everyone (lib/people.ts). Rewritten only when one of those changes; gone when I turn it off.
  const findable = settings.findable !== false
  const cardDreams = useMemo(() => dreams.filter(d => d.visibility === 'public'), [dreams])
  const cardKey = `${user?.name}|${user?.username}|${avatarUrl ?? user?.photoURL ?? ''}|${cardDreams.map(d => d.id).join(',')}`
  useEffect(() => {
    if (!fbUser || !user || appState !== 'app') return
    if (!findable) { removePublicCard(fbUser.uid).catch(err => console.warn('[people] could not remove card:', err?.code ?? err)); return }
    savePublicCard(fbUser.uid, { name: user.name, username: user.username, photoURL: avatarUrl ?? user.photoURL }, cardDreams)
      .catch(err => console.warn('[people] could not save card:', err?.code ?? err))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fbUser?.uid, appState, findable, cardKey])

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
    const next = await findTwin(twinUid, pictures, blocked)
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
      setSaveToast(t('You’re on the list for the course'))
      setTimeout(() => setSaveToast(''), 4000)
    }
    if (asked.dream) {
      const dream = newDream(asked.dream)
      saveNewDream(dream)
      handleOpenDream(dream)
    }
  }, [appState, fbUser, guest])

  // The dream told before signing up (FirstDreamScreen) goes into the journal with its picture and conversation
  useEffect(() => {
    if (appState !== 'app' || !fbUser) return
    const first = loadFirstDream()
    if (!first) return
    forgetFirstDream()
    if (dreamsNow.current.some(d => d.id === first.id)) return
    const dream = toJournalDream(first, newDream(first.transcript, new Date(first.createdAt)))
    addDream(dream)
    markDreamLogged()
    track('dream_saved')
    if (!dream.imageUrl && aiByItself && HAS_SERVER) void runImage(dream)
    setActiveView('me')
    flashToast(t('Your dream is in your journal.'))
  }, [appState, fbUser]) // eslint-disable-line react-hooks/exhaustive-deps

  function openRecording() {
    setStoredRecording(null)
    setOverlay('recording')
  }

  /** The voice note is enough: the dream is saved, and adding more is up to them. */
  function handleRecordingDone(transcript: string, told?: { seconds: number; at?: Date }, voice?: Blob[]) {
    const dream: Dream = { ...newDream(transcript, told?.at), ...(told?.seconds && { spokenSeconds: told.seconds }), ...(voice?.length && { voiceNote: true }) }
    saveNewDream(dream)
    // The recording stays with the dream, to listen to like a voice note. If the device can't keep it, the dream says nothing about it.
    if (voice?.length) void keepDreamVoice(dream.id, voice, told?.seconds ?? 0).then(kept => { if (!kept) updateDream(dream.id, { voiceNote: false }) })
    // Straight to the dream, where its picture and reading arrive
    handleOpenDream(dream)
    setJustTold(dream.id)
  }

  /**
   * AI is part of the terms, so nobody is asked before a dream is read or pictured (Miki, 29 and 31 Dec 2026).
   * Somebody who said no back when the app still asked is left alone until they ask for one themselves
   * or switch automatic readings on in Settings.
   */
  const aiByItself = !HAS_SERVER || (settings.autoRead && settings.aiReading !== 'off' && settings.aiSharing !== 'no')
  const [askingAI, setAskingAI] = useState<((yes: boolean) => void) | null>(null)
  useEffect(() => onAskAboutAI(answer => {
    (document.activeElement as HTMLElement | null)?.blur() // the keyboard would cover the answers
    setAskingAI(() => answer)
  }), [])
  const askAI = askingAI && (
    <AskAI onAnswer={yes => {
      updateSettings({ ...settings, aiSharing: yes ? 'yes' : 'no' })
      askingAI(yes)
      setAskingAI(null)
    }} />
  )

  /** Gets a reading for a dream and saves it onto the dream. Returns an error message, or null. */
  async function runReading(dream: Dream, opts: { toast?: boolean; lens?: NonNullable<Dream['interpretations']>[number]['framework']; said?: string[] } = {}): Promise<string | null> {
    setReadingIds(s => new Set(s).add(dream.id))
    setReadingErrors(({ [dream.id]: _, ...rest }) => rest)
    try {
      const reading = await requestReading(dream, user?.dob, dreamer, opts.lens, opts.said, seriesOf(dream, patternDreams))
      const now = dreamsNow.current.find(d => d.id === dream.id) ?? dream
      const patch = readingToDreamPatch(now, reading)
      updateDream(dream.id, patch)
      if (patch.title) showNewTitle(now, patch.title)
      if (opts.toast) {
        setSaveToast(t('Your dream has been read'))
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

  /** A turn of the reader in the dream chat: the opening names the dream, and what they told it goes into their portrait */
  function handleTalked(dream: Dream, turn: ReaderTurn) {
    const now = dreamsNow.current.find(d => d.id === dream.id) ?? dream
    const patch: Partial<Dream> = {}
    const titled = turn.title ? titleFromReading(now, turn.title) : null
    if (titled) Object.assign(patch, titled)
    if (turn.mood && !now.mood) patch.mood = turn.mood
    if (turn.tags?.length) {
      const tags = [...now.tags]
      for (const t of turn.tags) if (!tags.some(x => x.toLowerCase() === t)) tags.push(t)
      if (tags.length !== now.tags.length) patch.tags = tags.slice(0, 10)
    }
    if (turn.hold) patch.hold = turn.hold
    if (turn.supportNote) patch.supportNote = turn.supportNote
    if (Object.keys(patch).length) {
      updateDream(dream.id, patch)
      if (titled?.title) showNewTitle(now, titled.title)
    }
    if (turn.learned.length) {
      const profile = addNotes(settings.profile, turn.learned)
      if (profile !== settings.profile) updateSettings({ ...settings, profile: { ...profile, updatedAt: Date.now() } })
    }
  }

  /**
   * Every dream gets a title written from all of it: right after it is saved, and older ones that still have the
   * app's first guess (their opening words) one by one, newest first. It doesn't wait for the chat to be opened.
   * When the server can't, the guess stays and the next visit asks again.
   */
  const [namingId, setNamingId] = useState<string | null>(null)
  const namingAsked = useRef(new Set<string>())
  const mayName = HAS_SERVER && aiByItself && Boolean(fbUser || deviceUid) && !(ASKS_ABOUT_AI && settings.aiSharing !== 'yes')
  useEffect(() => {
    if (!mayName || namingId || namingAsked.current.size >= 25) return
    const next = dreams.find(d => !namingAsked.current.has(d.id) && !dreamStage(d) && needsTitle(d))
    if (!next) return
    namingAsked.current.add(next.id)
    setNamingId(next.id)
    askTitle(next.transcript).then(written => {
      const now = dreamsNow.current.find(d => d.id === next.id)
      const title = tidyTitle(written, next.transcript)
      if (!now || !title || !needsTitle(now)) return // deleted, or named by them or by the reader meanwhile
      updateDream(now.id, { title, quickTitle: false })
      showNewTitle(now, title)
    }).catch(err => console.warn('[title] not named:', err instanceof ReadingError ? err.code : err))
      .finally(() => setNamingId(null))
  }, [mayName, namingId, dreams]) // eslint-disable-line react-hooks/exhaustive-deps

  /** A dream just got its title from its reading: say it wherever the first guess already shows */
  function showNewTitle(dream: Dream, title: string) {
    setNotifications(prev => prev.map(n => (n.kind === 'saved' && n.dreamId === dream.id ? { ...n, text: savedText(title) } : n)))
    setMyStories(prev => prev.map(d => (d.id === dream.id ? { ...d, title } : d)))
    // Fails quietly when the dream has no post: nothing to change then
    if (fbUser && dream.visibility !== 'private' && okToShare(title)) setFeedPostTitle(dream.id, title).catch(() => {})
  }

  /** Has a picture made from the dream (Higgsfield, on our server) and puts it on the dream. Returns an error message, or null. */
  async function runImage(dream: Dream): Promise<string | null> {
    setImageIds(s => new Set(s).add(dream.id))
    setImageErrors(({ [dream.id]: _, ...rest }) => rest)
    const [first, ...later] = scenes(dream.transcript, pictureCount(dream.spokenSeconds))
    let more = false
    try {
      const imageUrl = await requestDreamImage({ ...dream, transcript: first }, settings.imageStyle)
      updateDream(dream.id, { imageUrl })
      track('picture_made')
      setFocusDream(f => (f?.id === dream.id ? { ...f, imageUrl } : f))
      more = later.length > 0
      if (more) void runMoreImages(dream, later)
      return null
    } catch (err) {
      // They said no to the question: the door stays, with "Picture this dream"
      if (err instanceof ReadingError && err.code === 'no_permission') return null
      const message = err instanceof ReadingError ? err.message : readingMessage('image_error')
      if (!(err instanceof ReadingError)) console.error('[dream-image] failed:', err)
      setImageErrors(e => ({ ...e, [dream.id]: message }))
      return message
    } finally {
      if (!more) setImageIds(s => { const n = new Set(s); n.delete(dream.id); return n })
    }
  }

  /** The later parts of a long dream, each with its own picture. The dream already has one, so a miss here says nothing. */
  async function runMoreImages(dream: Dream, parts: string[]) {
    const made: (string | null)[] = parts.map(() => null)
    const ask = (part: string, i: number) => requestDreamImage({ ...dream, id: `${dream.id}-${i + 2}`, transcript: part }, settings.imageStyle)
    await Promise.all(parts.map(async (part, i) => {
      try {
        made[i] = await ask(part, i).catch(err => {
          // The day's pictures are used up, or the words can't be pictured: asking again won't help
          if (err instanceof ReadingError && /limit|refusal|not_connected|sign_in|no_permission/.test(err.code)) throw err
          return ask(part, i)
        })
        const moreImages = made.filter((u): u is string => u !== null)
        updateDream(dream.id, { moreImages })
        track('picture_made')
        setFocusDream(f => (f?.id === dream.id ? { ...f, moreImages } : f))
      } catch (err) { console.warn('[dream-image] a later picture did not come:', (err as Error).message) }
    }))
    setImageIds(s => { const n = new Set(s); n.delete(dream.id); return n })
  }

  /** Whoever was invited has saved a dream: a moment later, once it has arrived, both get their reward */
  function thankInviter() {
    if (!HAS_SERVER || !fbUser) return
    setTimeout(async () => {
      const friend = await firstDreamDone()
      if (!friend) return
      setSaveToast(t('You and {friend} each got {n} readings and {n} pictures', { friend, n: REWARD }))
      setTimeout(() => setSaveToast(''), 5000)
    }, 4000)
  }

  /** Several at once. They aren't read by themselves, or the free readings would be gone in one go. */
  function handleSeveralDone(list: { text: string; date: string }[]) {
    const today = new Date()
    let lastNight = false
    list.map(({ text, date }, i) => {
      const [y, m, d] = date.split('-').map(Number)
      const isToday = new Date(y, m - 1, d).toDateString() === today.toDateString()
      if (isToday) lastNight = true
      // Kept in the order they were written, on the morning they belong to
      return newDream(text, isToday ? new Date(today.getTime() - (list.length - i) * 1000) : new Date(y, m - 1, d, 7, 0, i))
    }).forEach(addDream)
    track('dream_saved')
    if (lastNight) { markDreamLogged(); void applyReminders(settings.reminders) }
    setOverlay(null)
    setActiveView('me')
    setSaveToast(list.length === 1 ? t('Dream saved. Only you can see it') : plural(list.length, '{n} dream saved. Only you can see it', '{n} dreams saved. Only you can see them'))
    setTimeout(() => setSaveToast(''), 4000)
    thankInviter()
  }

  function saveNewDream(dream: Dream, { stay = false }: { stay?: boolean } = {}) {
    addDream(dream)
    thankInviter()
    // No reminder on a day a dream was recorded; reschedule the next ones from today
    markDreamLogged()
    void applyReminders(settings.reminders)
    // No reading up front any more (Miki, 29 Dec 2026): the dream opens as a conversation with the reader, who
    // names it and asks about it; a reading through one school is made when they ask for it there.
    // The picture is still made straight away; the door stays until it arrives.
    if (aiByItself && HAS_SERVER) void runImage(dream)
    track('dream_saved')
    if (!stay) {
      setOverlay(null)
      setActiveView('me')
    }
    setNotifications(prev => [{
      id: Date.now().toString(),
      kind: 'saved',
      text: savedText(dream.title),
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
      moreImages: morePictures(dream.moreImages ?? dreams.find(d => d.id === dream.id)?.moreImages),
      visibility,
      circleId: dream.circleId,
      audience: circle?.memberIds ?? [],
      inStory: !!dream.inStory,
      createdAt: dream.createdAt,
      // Turned dream matches off: nobody gets this dream as "close to yours"
      noMatch: settings.matches === false ? true : undefined,
    }
  }

  /** What was added or changed on the "Add more" page */
  function handleMoreDone(added: Dream) {
    const dream: Dream = added.visibility !== 'private' && !mayShare(added)
      ? { ...added, visibility: 'private', inStory: false, inFeed: false } : added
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
    // a circle story is for the circle and your followers. Private dreams are never posted.
    const shouldPost = dream.visibility !== 'private' && (dream.inStory || dream.inFeed)
    if (shouldPost && fbUser) {
      const postVisibility = dream.visibility as 'circle' | 'public'
      saveFeedPost(feedPostFor(dream, postVisibility, fbUser)).catch(err => console.error('[saveFeedPost] failed:', err?.code, err?.message))
    }

    if (dream !== added) return // the toast already says why it wasn't shared
    setSaveToast(shouldPost ? t('Saved and shared') : t('Saved'))
    setTimeout(() => setSaveToast(''), 3000)
  }

  // ── Dream detail ──────────────────────────────────────
  function handleOpenDream(dream: Dream) {
    setFocusDream(dream)
    setOverlay('dreamdetail')
  }

  function handleSetVisibility(id: string, visibility: DreamVisibility) {
    const asked = dreams.find(d => d.id === id)
    if (visibility !== 'private' && asked && !mayShare(asked)) return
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
    if (fbUser && dreams.find(d => d.id === id)?.visibility !== 'private') removeFeedPost(id).catch(() => {}) // also off the wall
    const picture = dreams.find(d => d.id === id)?.imageUrl
    if (HAS_SERVER && picture) forgetDreamImage(id).catch(err => console.warn('[dream-image] could not delete the picture:', err?.code ?? err))
    void forgetDreamVoice(id)
    deleteDream(id)
    setOverlay(null)
    setFocusDream(null)
  }

  function handleShareToStory(dream: Dream) {
    if (dream.visibility === 'private') return // sharing a private dream must change its visibility first
    if (!mayShare(dream)) return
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

  /** A reply to somebody's story is a comment on that dream. Null when it couldn't be sent. */
  async function handleStoryReply(story: CommunityDream, text: string): Promise<Comment | null> {
    if (!fbUser || !user || !okToShare(text)) return null
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const createdAt = new Date().toISOString()
    const comment: Comment = { id, userId: fbUser.uid, userName: user.name, text, createdAt }
    try {
      await addComment(story.id, comment)
    } catch (err) {
      console.warn('[story] reply not sent:', (err as { code?: string })?.code ?? err)
      return null
    }
    createNotification(story.userId, {
      id: `comment_${id}`, type: 'comment', fromUserId: fbUser.uid, fromUserName: user.name,
      dreamId: story.id, dreamTitle: story.title, read: false, createdAt,
    }).catch(() => {})
    return comment
  }

  function handleShareToCircle(dream: Dream) {
    if (!mayShare(dream)) return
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
    setPeopleSearchOpen(false)
    setTwinOpen(false)
    setFollowingSet(new Set())
    setFollowers([])
    setBlocked(new Set())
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
  const heard = notifications.filter(n => !n.uid || !blocked.has(n.uid))

  // ── Render ────────────────────────────────────────────
  if (ANALYTICS_DEMO && analyticsOpen) {
    return (
      <div className="app-shell">
        <Suspense fallback={null}>
          <div className="overlay-screen"><AnalyticsScreen load={loadAnalytics} sample onBack={() => setAnalyticsOpen(false)} /></div>
        </Suspense>
      </div>
    )
  }

  if (appState === 'blocked') {
    return (
      <div className="app-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh', padding: '32px', textAlign: 'center', flexDirection: 'column', gap: '16px' }}>
        <DoorMark size={64} lit={false} />
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '24px', color: 'var(--text-primary)', margin: 0 }}>{t('This account can’t get in yet')}</h2>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: '15px', color: 'var(--text-secondary)', maxWidth: '280px', lineHeight: 1.6, margin: 0 }}>
          {t('It isn’t on the early access list. Ask the person who invited you to add it.')}
        </p>
        <button
          onClick={() => { fbSignOut().catch(() => {}); setAppState('login') }}
          style={{ marginTop: '8px', padding: '12px 24px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)', fontFamily: 'var(--font-ui)', fontSize: '14px', cursor: 'pointer' }}
        >
          {t('Sign out')}
        </button>
      </div>
    )
  }

  // A new visitor on the web starts with their dream, not a sign-in (the wow first, Dec 2026).
  // Invitations, a dream from the website and the phone apps keep the sign-in screen.
  if (appState === 'login' && !IS_NATIVE && !haveAccount && !inviteFrom && !waitingFromSite()) {
    return (
      <div className="app-shell">
        <FirstDreamScreen onSignIn={fbSignIn} signInReady={configured} authError={authError} onHaveAccount={() => setHaveAccount(true)} />
      </div>
    )
  }

  if (appState === 'firstq') {
    return (
      <div className="app-shell">
        <FirstQuestionsScreen onDone={handleOnboardingDone} />
      </div>
    )
  }

  if (appState === 'login') {
    return (
      <div className="app-shell">
        {inviteFrom && (
          <div className="invite-banner glass" role="status">
            <span className="eyebrow">{t('Invitation')}</span>
            <span>{t('@{name} keeps a dream journal here. Sign in to follow along.', { name: inviteFrom })}</span>
          </div>
        )}
        {!inviteFrom && waitingFromSite() && (
          <div className="invite-banner glass" role="status">
            <span>{waitingFromSite() === 'dream' ? t('Your dream is waiting. Sign in and it’s saved, with all eight readings.') : t('Sign in and you’re on the list for the course. One email when it opens.')}</span>
          </div>
        )}
        <LoginScreen
          onGoogleSignIn={fbSignIn}
          onAppleSignIn={signInWithApple}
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
          offerWhatsApp={whatsappReady}
          suggestedUsername={user?.username && /^[a-z0-9_]{2,20}$/.test(user.username) ? user.username : undefined}
          claimUsername={fbUser ? name => claimUsername(fbUser.uid, name, user?.username) : undefined}
          deferredPrompt={installSkipped ? deferredInstall : null}
          installSkipped={installSkipped}
          resume={onboardingResume}
        />
        {askAI}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Suspense fallback={<div className="app-lazy-fallback" />}>
      <div className={`tab-content ${subParent ? 'is-sub' : ''}`}>
        <div className="tab-view" key={activeView}>
        {activeView === 'patterns'    && <PatternsScreen dreams={patternDreams} all={dreams} pictureStyle={settings.imageStyle} older={dreams.length - patternDreams.length} onPlan={SHOW_PLAN ? () => setPaywallOpen(true) : undefined} twin={adult ? { found: settings.twin ? twin : null, on: Boolean(settings.twin), pictures } : null} onTwin={() => setTwinOpen(true)} onOpenDream={handleOpenDream} onOpen={v => setActiveView(v)} onSearch={() => setSearchOpen(true)} onRecord={openRecording} />}
        {activeView === 'gallery'     && <GalleryScreen dreams={dreams} onOpenDream={handleOpenDream} />}
        {activeView === 'symbols'     && <MySymbolsScreen dreams={patternDreams} />}
        {activeView === 'characters'  && <MyCharactersScreen dreams={patternDreams} />}
        {activeView === 'places'      && <MyPlacesScreen dreams={patternDreams} />}
        {activeView === 'collections' && <CollectionsScreen dreams={dreams} />}
        {activeView === 'digest'      && <DreamerDigestScreen dreams={dreams} />}
        {activeView === 'drafts'      && <DraftsScreen onResumeDraft={handleRecordingDone} />}
        {activeView === 'bookmarks'   && <BookmarksScreen dreams={dreams} saved={savedPosts} onOpenDream={handleOpenDream} onOpenSaved={p => { setOpenSaved(p); setActiveView('social') }} onUnsave={p => handleToggleSave({ id: p.id, userId: p.authorId, title: p.title, text: p.text }, false)} />}
        {activeView === 'insights'    && <InsightsScreen dreams={patternDreams} user={user} onConstellation={() => { setActiveView('constellation'); setBadgeFlags(f => ({ ...f, viewedConstellation: true })) }} />}
        {activeView === 'ask'           && <AskDreamsScreen dreams={dreams} />}
        {activeView === 'constellation' && (
          <DreamConstellationScreen
            dreams={patternDreams}
            pictureStyle={settings.imageStyle}
            onOpenDream={id => { const d = dreams.find(x => x.id === id); if (d) handleOpenDream(d) }}
            onBack={() => setActiveView('patterns')}
          />
        )}
        {activeView === 'library'     && <LibraryScreen />}
        {activeView === 'way'         && <WayScreen dreams={patternDreams} profile={settings.profile} born={Boolean(dob)} onOpenDream={handleOpenDream} onRecord={openRecording} onPortrait={() => setPortraitOpen(true)} onSchools={() => setActiveView('schools')} />}
        {activeView === 'schools'     && <SchoolsScreen profile={settings.profile} dream={patternDreams.find(d => dreamStage(d) !== 'transcribing' && dreamStage(d) !== 'failed')}
          onRead={HAS_SERVER ? (dream, school) => { setAskFor(school); handleOpenDream(dream) } : undefined} />}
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
          blocked={blocked}
          onBlock={(uid, name) => void handleBlock(uid, name)}
          onFindPeople={() => setPeopleSearchOpen(true)}
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
          openSaved={openSaved}
          onOpenedSaved={() => setOpenSaved(null)}
          openPost={openPost}
          onOpenedPost={() => setOpenPost(null)}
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
            pictureStyle={settings.imageStyle}
            onOpenDream={handleOpenDream}
            onRecord={openRecording}
            onSearch={() => setSearchOpen(true)}
            onWhatsApp={SHOW_WHATSAPP ? () => setOverlay('whatsapp') : undefined}
            onSignIn={() => setAppState('login')}
            onSettings={() => setOverlay('settings')}
            onAddSeveral={() => setOverlay('several')}
            waitingRecording={waitingRecording}
            onWaitingRecording={() => { setStoredRecording(waitingRecording); setOverlay('recording') }}
            onInvite={() => setOverlay('invite')}
            saved={savedPosts}
            onOpenSaved={p => { setOpenSaved(p); setActiveView('social') }}
            onUnsave={p => handleToggleSave({ id: p.id, userId: p.authorId, title: p.title, text: p.text }, false)}
            onPaywall={SHOW_PLAN ? () => setPaywallOpen(true) : undefined}
            badgeFlags={badgeFlags}
            onAvatarUpload={handleAvatarUpload}
            reminderFrequency={settings.reminders.frequency}
            onWakeTime={time => {
              const next = { ...settings, reminders: { frequency: 'daily' as const, time } }
              updateSettings(next)
              void applyReminders(next.reminders)
            }}
          />
        )}
        </div>
      </div>

      {subParent && (
        <button key={`back-${activeView}`} className="sub-back glass glass-circle" onClick={() => setActiveView(subParent)} aria-label={t('Back to Patterns')}>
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
            notices={heard}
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
            onSignIn={() => { setOverlay(null); setAppState('login') }} onBack={() => setOverlay(null)}
            me={fbUser?.uid ?? (PEOPLE_PREVIEW ? 'preview-me' : undefined)} dreams={dreams} blocked={blocked}
            followingSet={followingSet} onFollow={handleFollow} onOpenPerson={openProfile} />
        </div>
      )}

      {overlay === 'recording' && (
        <div className="overlay-screen screen-enter">
          <RecordingScreen key={storedRecording?.id ?? 'new'} owner={voiceOwner} stored={storedRecording} onDone={handleRecordingDone} onCancel={() => setOverlay(null)} />
        </div>
      )}
      {overlay === 'several' && (
        <div className="overlay-screen screen-enter">
          <AddDreamsScreen onSave={handleSeveralDone} onBack={() => setOverlay(null)} />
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
            key={focusDream.id}
            dream={dreams.find(d => d.id === focusDream.id) ?? focusDream}
            dreams={patternDreams}
            onOpenDream={handleOpenDream}
            dreamer={dreamer}
            canTalk={HAS_SERVER}
            autoStart={aiByItself}
            naming={namingId === focusDream.id}
            onTalked={handleTalked}
            reading={readingIds.has(focusDream.id)}
            readingError={readingErrors[focusDream.id] ?? null}
            onRequestLens={(d, lens, said) => runReading(d, { lens, said })}
            imaging={imageIds.has(focusDream.id)}
            imageError={imageErrors[focusDream.id] ?? null}
            onRequestImage={HAS_SERVER ? runImage : undefined}
            onAnother={focusDream.id === justTold ? openRecording : undefined}
            birth={birth}
            skyReading={skyIds.has(focusDream.id)}
            skyError={skyErrors[focusDream.id] ?? null}
            onRequestSky={HAS_SERVER ? (d => void runSky(d)) : undefined}
            onBirthday={value => { updateSettings({ ...settings, dob: value }); updateProfile({ dob: value }, { ...settings, dob: value }) }}
            onOpenSettings={() => setOverlay('settings')}
            matches={matches?.dreamId === focusDream.id ? matches.list : null}
            onOpenMatches={() => setMatchesOpen(true)}
            profile={settings.profile}
            series={series}
            asked={asked}
            onClaim={handleClaim}
            askFor={askFor}
            onAskedFor={() => setAskFor(undefined)}
            onAddMore={() => setOverlay('log')}
            onBack={() => { setOverlay(null); setFocusDream(null) }}
            onSetVisibility={handleSetVisibility}
            onDelete={handleDeleteDream}
            onBookmark={handleBookmarkDream}
            onUpdate={updateDream}
            onShareToStory={handleShareToStory}
            onShareToCircle={handleShareToCircle}
            hasCircle={circle.memberIds.length > 0}
            me={fbUser?.uid}
            myName={user?.name}
            onOpenProfile={openProfile}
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
              if ((next.matches !== false) !== (settings.matches !== false) && fbUser) {
                setMatchable(fbUser.uid, next.matches !== false).catch(err => console.warn('[matches] could not update shared dreams:', err?.code ?? err))
              }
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
            onWhatsApp={SHOW_WHATSAPP ? () => setOverlay('whatsapp') : undefined}
            onWrapped={() => { setOverlay(null); setWrappedOpen(true) }}
            storePlan={storePlan.active}
            blocked={[...blocked]}
            onUnblock={handleUnblock}
            onPortrait={() => setPortraitOpen(true)}
            onSchools={() => { setOverlay(null); setActiveView('schools') }}
            onWay={() => { setOverlay(null); setActiveView('way') }}
            onReplayOnboarding={isAdmin ? handleReplayOnboarding : undefined}
            onContinueOnboarding={handleContinueOnboarding}
            onAnalytics={isAdmin ? () => setAnalyticsOpen(true) : undefined}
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
              void forgetAllDreamVoices().then(() => window.location.reload())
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
            followers={followers.filter(uid => !blocked.has(uid))}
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
            pictureStyle={settings.imageStyle}
            found={settings.twin ? twin : null}
            onFind={handleFindTwin}
            onStop={handleStopTwin}
            onOpen={openProfile}
            onSignIn={() => { setTwinOpen(false); setAppState('login') }}
            onBack={() => setTwinOpen(false)}
          />
        </div>
      )}

      {portraitOpen && (
        <div className="overlay-screen screen-enter">
          <OracleTalk initial={settings.profile} dob={dob}
            onExit={() => setPortraitOpen(false)}
            onDone={(profile, born) => { savePortrait(profile, born); setPortraitOpen(false) }} />
        </div>
      )}

      {matchesOpen && overlay === 'dreamdetail' && focusDream && matches?.dreamId === focusDream.id && (
        <div className="overlay-screen screen-enter">
          <DreamMatchesScreen
            title={(dreams.find(d => d.id === focusDream.id) ?? focusDream).title}
            matches={matches.list}
            problem={matches.problem}
            following={followingSet}
            canFollow={Boolean(fbUser) || MATCH_PREVIEW}
            onFollow={(uid, name) => handleFollow(uid, name, '')}
            onOpenProfile={openProfile}
            onSettings={() => { setMatchesOpen(false); setOverlay('settings') }}
            onBack={() => setMatchesOpen(false)}
          />
        </div>
      )}

      {wrappedOpen && (
        <WrappedScreen
          dreams={dreams}
          pictureStyle={settings.imageStyle}
          onRecord={() => { setWrappedOpen(false); openRecording() }}
          onBack={() => setWrappedOpen(false)}
        />
      )}

      {giftOpen && (
        <GiftScreen
          key={giftOpen.id}
          gift={giftOpen}
          dreams={dreams}
          pictureStyle={settings.imageStyle}
          onSeen={() => greeted(giftOpen)}
          onRecord={() => {
            setGiftOpen(null)
            setCheckInOpen(false) // "Did you dream last night?" has just been answered
            localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString())
            openRecording()
          }}
          onPatterns={() => { setGiftOpen(null); setActiveView('patterns') }}
          onClose={() => { greeted(giftOpen); setGiftOpen(null) }}
        />
      )}

      {peopleSearchOpen && (
        <div className="overlay-screen screen-enter">
          <PeopleSearchScreen
            me={fbUser?.uid ?? (PEOPLE_PREVIEW ? 'preview-me' : undefined)}
            dreams={dreams}
            blocked={blocked}
            followingSet={followingSet}
            onFollow={handleFollow}
            onOpen={openProfile}
            onSignIn={() => { setPeopleSearchOpen(false); setAppState('login') }}
            onBack={() => setPeopleSearchOpen(false)}
          />
        </div>
      )}

      {profiles.map((uid, i) => (
        <UserProfileScreen
          key={`${i}-${uid}`}
          targetUid={uid}
          currentUserId={fbUser?.uid ?? (PEOPLE_PREVIEW ? 'preview-me' : undefined)}
          followingSet={followingSet}
          onFollow={handleFollow}
          onOpenProfile={openProfile}
          onBack={() => setProfiles(open => open.slice(0, i))}
          blocked={blocked.has(uid)}
          onBlock={(uid, name) => void handleBlock(uid, name)}
          onUnblock={handleUnblock}
        />
      ))}

      {storyIndex !== null && (() => {
        // Build a CommunityUser entry for the current user so StoryViewer can render their name/avatar
        const myUserId = fbUser?.uid ?? 'me'
        const myUserEntry = {
          id: myUserId,
          name: user?.name ?? t('You'),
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
          visual: dreamBackground(d),
          mood: d.mood,
          tags: d.tags.slice(0, 3),
          likes: 0, comments: 0, saves: 0,
          timeAgo: t('Just now'),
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
            onOpenDream={story => {
              setStoryIndex(null)
              // My own story opens in my journal, someone else's on the wall
              const mine = story.userId === myUserId ? dreams.find(d => d.id === story.id) : undefined
              if (mine) { handleOpenDream(mine); return }
              setOpenPost(story); setActiveView('social')
            }}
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
          onOpenDream={story => { setStoryDeck(null); setOpenPost(story); setActiveView('social') }}
          me={fbUser?.uid}
          onBlock={(uid, name) => { setStoryDeck(null); void handleBlock(uid, name) }}
          // The wall's own like: one like per person, and the wall shows it at once (SocialScreen)
          onLike={fbUser ? (storyDeck.onLike ?? ((story, on) => { setLike(story.id, fbUser.uid, on).catch(() => {}) })) : undefined}
          onReply={fbUser ? handleStoryReply : undefined}
        />
      )}

      {/* ── Bell: opens the notifications screen ─────── */}
      <button
        className={`app-bell-btn glass glass-circle ${heard.some(n => !n.read) ? 'has-unread' : ''}`}
        onClick={openNotifications}
        aria-label={t('Notifications')}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 2a6 6 0 016 6v3l1.5 2.5H2.5L4 11V8a6 6 0 016-6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
          <path d="M8 16a2 2 0 004 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        </svg>
        {heard.some(n => !n.read) && <span className="app-bell-dot" />}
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
            <span className="app-badge-toast-label">{t('A door opened')}</span>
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
            <h3 className="app-checkin-title">{t('Did you dream last night?')}</h3>
            <p className="app-checkin-sub">{t('Capture it before it fades.')}</p>
            <div className="app-checkin-btns">
              <button className="app-checkin-yes" onClick={() => {
                setCheckInOpen(false)
                localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString())
                openRecording()
              }}>
                {t('Yes, record it')}
              </button>
              <button className="app-checkin-no" onClick={() => {
                setCheckInOpen(false)
                localStorage.setItem(KEY_CHECKIN_DATE, new Date().toDateString())
              }}>
                {t('Not today')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Analytics, admins only ─────────────────────── */}
      {analyticsOpen && (isAdmin || ANALYTICS_DEMO) && (
        <div className="overlay-screen screen-enter">
          <AnalyticsScreen load={loadAnalytics} sample={ANALYTICS_DEMO} onBack={() => setAnalyticsOpen(false)} />
        </div>
      )}

      {/* ── Paywall ───────────────────────────────────── */}
      {paywallOpen && (
        <PaywallScreen onClose={() => setPaywallOpen(false)} userId={fbUser?.uid} paid={paid} />
      )}

      {askAI}
      </Suspense>
    </div>
  )
}
