import { useState, useEffect, useMemo, useRef } from 'react'
import './SocialScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import type { CommunityDream, CommunityUser } from '../data/mockCommunity'
import { COMMUNITY_USERS, DEMO, STORY_DREAMS } from '../data/mockCommunity'
import type { Dream, Comment, AppNotification, FeedPost } from '../types/dream'
import { getSharedPatterns } from '../utils/dreamConnections'
import type { DreamCircle } from './DreamCircleScreen'
import { setLike, fetchLikeStates, addComment, createNotification, subscribePublicFeed, fetchPublicFeed, fetchActiveStories, fetchFollowedStories, fetchFollowingFeed, fetchPublicProfile, fetchCircleFeed, fetchFeedPost } from '../lib/firestore'
import type { SavedPost, SaveablePost } from '../lib/savedPosts'
import { buildStoryStrip } from '../lib/storyStrip'
import { DreamPost, PostActions, PostAvatar, moodWord } from '../components/DreamPost'
import { DoorMark } from '../components/DoorMark'
import { MoodMark } from '../components/MoodMark'
import { PostPicture } from '../components/PostPicture'
import { PullToRefresh } from '../components/PullToRefresh'
import { SafetyMenu } from '../components/SafetyMenu'
import { CommentList, LikedBy, LikersSheet, usePostResponses } from '../components/PostResponses'
import { okToShare } from '../lib/safety'
import { dreamBackground, hasPicture, morePictures, wallBackground } from '../lib/feedPicture'
import { t, locale } from '../lib/i18n'

interface SocialScreenProps {
  onOpenStory: (index: number) => void
  onOpenMyStory?: () => void
  onAddStory?: () => void
  myName?: string
  myAvatar?: string
  myStories?: Dream[]
  dreams?: Dream[]
  circle?: DreamCircle
  onManageCircle?: () => void
  currentUserId?: string
  currentUserName?: string
  followingSet?: Set<string>
  /** People who follow me */
  followers?: string[]
  onFollow?: (targetUid: string, targetName: string, targetUsername: string) => void
  onViewProfile?: (uid: string) => void
  /** Opens other people's live stories in the story viewer */
  onOpenStoryDeck?: (deck: { stories: CommunityDream[]; users: CommunityUser[]; startIndex: number; onLike?: (story: CommunityDream, on: boolean) => void }) => void
  /** People this person doesn't want to see */
  blocked?: Set<string>
  onBlock?: (uid: string, name: string) => void
  /** People search, like on Instagram */
  onFindPeople?: () => void
  /** Dreams I saved from the wall (kept in the database by App) */
  savedIds?: Set<string>
  onToggleSave?: (post: SaveablePost, on: boolean) => void
  /** A saved dream to open, from Bookmarks */
  openSaved?: SavedPost | null
  onOpenedSaved?: () => void
  /** Someone's dream to open, from a story */
  openPost?: CommunityDream | null
  onOpenedPost?: () => void
}

const NOBODY = new Set<string>()

/** "Shared 3h ago", or the day it was shared */
function sharedWhen(d: CommunityDream) {
  if (d.createdAt && Date.now() - new Date(d.createdAt).getTime() > 7 * 86400_000) {
    return t('Shared {when}', { when: new Date(d.createdAt).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) })
  }
  return /ago$|now$|temu$|teraz$/i.test(d.timeAgo) ? t('Shared {when}', { when: d.timeAgo.toLowerCase() }) : t('Shared {when} ago', { when: d.timeAgo })
}

type SocialTab = 'community' | 'circle'

function feedPostToCommunityDream(p: FeedPost): CommunityDream {
  const mins = Math.floor((Date.now() - new Date(p.createdAt).getTime()) / 60000)
  const timeAgo = mins < 1 ? t('Just now') : mins < 60 ? t('{n}m ago', { n: mins }) : mins < 1440 ? t('{n}h ago', { n: Math.floor(mins/60) }) : t('{n}d ago', { n: Math.floor(mins/1440) })
  return {
    id: p.id,
    userId: p.authorId,
    title: p.title,
    text: p.transcript.slice(0, 180) + (p.transcript.length > 180 ? '…' : ''),
    visual: wallBackground(p.imageUrl, p.mood),
    morePictures: morePictures(p.moreImages),
    mood: p.mood,
    tags: p.tags.slice(0, 3),
    likes: p.likeCount ?? 0, comments: p.commentCount ?? 0, saves: 0,
    timeAgo,
    liked: false, saved: false,
    authorName: p.authorName,
    authorPhoto: p.authorPhoto,
    fullText: p.transcript,
    createdAt: p.createdAt,
  }
}

export function SocialScreen({ onOpenStory, onOpenMyStory, onAddStory, myName, myAvatar, myStories = [], dreams = [], circle, onManageCircle, currentUserId, currentUserName, followingSet, followers = [], onFollow, onViewProfile, onOpenStoryDeck, blocked = NOBODY, onBlock, onFindPeople, savedIds, onToggleSave, openSaved, onOpenedSaved, openPost, onOpenedPost }: SocialScreenProps) {
  const [viewedSet,       setViewedSet]       = useState<Set<string>>(new Set())
  const [socialTab,       setSocialTab]       = useState<SocialTab>('community')
  // My taps on hearts, with the number they left. The saved number goes up a moment later, so adding to it would count twice.
  const [liked,           setLiked]           = useState<Record<string, { on: boolean; count: number }>>({})
  const [saved,           setSaved]           = useState<Record<string, boolean>>({})
  const [focusDream,      setFocusDream]      = useState<CommunityDream | null>(null)
  // A shared dream that is in the database: its likes and comments come from there, live
  const focusInDb = !!focusDream && !!currentUserId && focusDream.userId !== 'me'
  const responses = usePostResponses(focusDream?.id ?? null, focusInDb || DEMO)
  // The opened dream's picture has scrolled away: its top bar turns solid, so the words don't run under the name
  const [pastPicture, setPastPicture] = useState(false)
  useEffect(() => setPastPicture(false), [focusDream?.id])
  const [commentInput,    setCommentInput]    = useState('')
  const [commentProblem,  setCommentProblem]  = useState('')
  const [localComments,   setLocalComments]   = useState<{ text: string; time: string }[]>([])
  const [showLikers,      setShowLikers]      = useState(false)
  const [allFeed,         setLiveFeed]        = useState<CommunityDream[]>([])
  const [feedLoading,     setFeedLoading]     = useState(true)
  // The same posts as they are saved: people on the wall without a story show up in the strip with these
  const [wallPosts,       setWallPosts]       = useState<FeedPost[]>([])
  const [storyPosts,      setStoryPosts]      = useState<FeedPost[]>([])
  // Latest shared dreams of people I follow and people who follow me, also when they are no longer on the wall
  const [theirPosts,      setTheirPosts]      = useState<FeedPost[]>([])
  const [circlePeople,    setCirclePeople]    = useState<Record<string, { name: string; photoURL?: string }>>({})
  const [allCircleFeed,   setCircleLiveFeed]  = useState<CommunityDream[]>([])

  // Blocked people come from App (lib/safety), so blocking from a post or a story hides them everywhere at once
  const blockedSet = blocked
  const liveFeed = allFeed.filter(d => !blocked.has(d.userId))
  const circleLiveFeed = allCircleFeed.filter(d => !blocked.has(d.userId))

  // Real posts only; an empty feed shows the "No dreams shared yet" message
  function showWall(posts: FeedPost[]) {
    setLiveFeed(posts.map(feedPostToCommunityDream))
    setWallPosts(posts)
    setFeedLoading(false)
  }
  useEffect(() => subscribePublicFeed(30, showWall), [])

  // Real story strip from Firestore only (mock users shown separately). Everybody you follow
  // is asked for on their own, so their stories show however many other stories are out.
  const followingKey = [...(followingSet ?? [])].sort().join(',')
  const followersKey = [...followers].sort().join(',')
  const circleKey    = (circle?.memberIds ?? []).join(',')
  function loadStories(wanted = () => true) {
    const known = [...new Set([...(followingSet ?? []), ...followers])]
    return Promise.all([
      fetchActiveStories(currentUserId, 40).catch(() => [] as FeedPost[]),
      fetchFollowedStories(known.slice(0, 90)).catch(() => [] as FeedPost[]),
      fetchFollowingFeed(known, 60).catch(() => [] as FeedPost[]),
    ]).then(([everyone, stories, shared]) => {
      if (!wanted()) return
      setStoryPosts([...stories, ...everyone])
      setTheirPosts(shared)
    })
  }
  useEffect(() => {
    let cancelled = false
    void loadStories(() => !cancelled)
    return () => { cancelled = true }
  }, [currentUserId, followingKey, followersKey, circleKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Who is in the strip and in what order: lib/storyStrip.ts
  const liveStoryUsers = useMemo(() => buildStoryStrip(storyPosts, {
    me: currentUserId,
    following: new Set(followingSet ?? []),
    followers: new Set(followers),
    blocked: blockedSet,
    skip: new Set(COMMUNITY_USERS.map(u => u.id)),
  }, [...wallPosts, ...theirPosts]), [storyPosts, wallPosts, theirPosts, currentUserId, followingKey, followersKey, circleKey, blockedSet]) // eslint-disable-line react-hooks/exhaustive-deps

  // Names and photos of the circle, also of members who haven't shared anything yet
  useEffect(() => {
    let live = true
    ;(circle?.memberIds ?? []).forEach(uid => {
      fetchPublicProfile(uid).then(p => { if (live && p) setCirclePeople(all => ({ ...all, [uid]: p })) }).catch(() => {})
    })
    return () => { live = false }
  }, [circleKey]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Plays this person's stories, then the next people's in the strip */
  function openLiveStories(uid: string) {
    const from = liveStoryUsers.findIndex(a => a.uid === uid)
    if (from === -1) return
    const queue = liveStoryUsers.slice(from)
    const stories = queue.flatMap(a => a.posts.map(feedPostToCommunityDream)).map(d => { const l = likeOf(d); return { ...d, liked: l.on, likes: l.count } })
    const users: CommunityUser[] = queue.map(a => ({
      id: a.uid, name: a.name, initials: a.name.slice(0, 2).toUpperCase(), zodiac: '', viewed: false, avatar: a.photo,
    }))
    // A heart in a story is the same like as on the wall: same count, and tapping again takes it off
    if (onOpenStoryDeck) onOpenStoryDeck({ stories, users, startIndex: 0, onLike: (story, on) => likeFromStory.current(story, on) })
    else if (stories[0]) setFocusDream(stories[0])
  }

  // Circle feed from Firestore
  async function loadCircle() {
    if (!currentUserId) return
    await fetchCircleFeed(currentUserId).then(posts => setCircleLiveFeed(posts.map(feedPostToCommunityDream))).catch(() => {})
  }
  useEffect(() => { void loadCircle() }, [currentUserId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pulled down from the top: everything on this screen is asked for again
  const screen = useRef<HTMLDivElement>(null)
  const loadNew = () => Promise.all([fetchPublicFeed(30).then(showWall).catch(() => {}), loadStories(), loadCircle()])

  function submitComment() {
    const text = commentInput.trim()
    if (!text || !focusDream) return
    if (!okToShare(text)) return setCommentProblem(t('That comment can’t be posted here.'))
    setCommentProblem('')
    const comment: Comment = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: currentUserId ?? 'me',
      userName: currentUserName ?? myName ?? 'You',
      ...(myAvatar && !myAvatar.startsWith('data:') ? { userPhoto: myAvatar } : {}),
      text,
      createdAt: new Date().toISOString(),
    }
    // A dream in the database shows the new comment from there at once; one only on this phone keeps it here
    if (!focusInDb) setLocalComments(prev => [...prev, { text, time: t('Just now') }])
    setCommentInput('')
    if (focusInDb && currentUserId) {
      // A comment that didn't save comes back into the box with a word, instead of vanishing
      addComment(focusDream.id, comment).catch(err => {
        console.warn('[comment] not saved:', (err as { code?: string })?.code ?? err)
        setCommentInput(prev => prev || text)
        setCommentProblem(t('That comment didn’t go through. Try again.'))
      })
      const notif: AppNotification = {
        id: `comment_${comment.id}`,
        type: 'comment',
        fromUserId: currentUserId,
        fromUserName: currentUserName ?? myName ?? 'Someone',
        dreamId: focusDream.id,
        dreamTitle: focusDream.title,
        read: false,
        createdAt: comment.createdAt,
      }
      if (focusDream.userId !== currentUserId) createNotification(focusDream.userId, notif).catch(() => {})
    }
  }

  const myFeedItems: CommunityDream[] = myStories.map(d => ({
    id: d.id,
    userId: 'me',
    title: d.title,
    text: d.transcript.slice(0, 120) + (d.transcript.length > 120 ? '…' : ''),
    visual: dreamBackground(d),
    morePictures: morePictures(d.moreImages),
    mood: d.mood,
    tags: d.tags.slice(0, 3),
    likes: 0, comments: 0, saves: 0,
    timeAgo: t('Just now'),
    liked: false, saved: false,
  }))

  const sharedPatterns = DEMO ? getSharedPatterns(dreams) : [] // counted against the invented dreams

  // My own post, once it's on the wall, replaces the local copy
  const liveIds = new Set(liveFeed.map(d => d.id))
  const feed: CommunityDream[] = [...myFeedItems.filter(d => !liveIds.has(d.id)), ...liveFeed]

  // Circle feed — merge Firestore live posts with local circle dreams as fallback
  const localCircleDreams: CommunityDream[] = dreams
    .filter(d => d.visibility === 'circle')
    .map(d => ({
      id: d.id, userId: 'me', title: d.title,
      text: d.transcript.slice(0, 120) + (d.transcript.length > 120 ? '…' : ''),
      visual: dreamBackground(d),
      morePictures: morePictures(d.moreImages),
      mood: d.mood, tags: d.tags.slice(0, 3),
      likes: 0, comments: 0, saves: 0,
      timeAgo: t('Just now'), liked: false, saved: false,
    }))
  const liveCircleIds = new Set(circleLiveFeed.map(d => d.id))
  const mergedCircleFeed = [...circleLiveFeed, ...localCircleDreams.filter(d => !liveCircleIds.has(d.id))]
  const circleMembers = circle
    ? circle.memberIds.map(uid => {
        const post = circleLiveFeed.find(d => d.userId === uid)
        const name = circlePeople[uid]?.name ?? post?.authorName ?? t('Dreamer')
        return { id: uid, name, initials: name.slice(0, 2).toUpperCase(), avatar: circlePeople[uid]?.photoURL ?? post?.authorPhoto }
      })
    : []

  // My own likes and the real number of likes, read from the database for every shared dream shown,
  // so a heart I gave is still lit after closing the app and the number is the people who liked it
  const [dbLikes, setDbLikes] = useState<Record<string, { on: boolean; count?: number }>>({})
  const shownIds = [...new Set([...allFeed, ...allCircleFeed].map(d => d.id).concat(theirPosts.map(p => p.id), storyPosts.map(p => p.id)))].sort().join(',')
  useEffect(() => {
    if (!currentUserId || !shownIds) return
    let live = true
    fetchLikeStates(shownIds.split(','), currentUserId).then(states => {
      if (live) setDbLikes(d => ({ ...d, ...states }))
    }).catch(() => {})
    return () => { live = false }
  }, [shownIds, currentUserId])

  const likeOf = (dream: CommunityDream) => liked[dream.id]
    ?? { on: dbLikes[dream.id]?.on ?? dream.liked, count: dbLikes[dream.id]?.count ?? dream.likes }
  // The story viewer stays open while the wall redraws: it likes through the wall as it is now
  const likeFromStory = useRef((_story: CommunityDream, _on: boolean) => {})
  likeFromStory.current = (story, on) => {
    const now = likeOf(story)
    if (now.on !== on) toggleLike(story, now)
  }
  function toggleLike(dream: CommunityDream, now = likeOf(dream)): boolean {
    const { on, count } = now
    setLiked(l => ({ ...l, [dream.id]: { on: !on, count: Math.max(0, count + (on ? -1 : 1)) } }))
    if (currentUserId) {
      setLike(dream.id, currentUserId, !on, { name: currentUserName ?? myName, photo: myAvatar })
        .catch(() => {
          // Not saved: show what the database says again
          setLiked(l => { const { [dream.id]: _gone, ...rest } = l; return rest })
          fetchLikeStates([dream.id], currentUserId).then(s => setDbLikes(d => ({ ...d, ...s }))).catch(() => {})
        })
    }
    return !on
  }

  // Saved dreams live in the database (users/{uid}/saved) when App keeps them; otherwise only here
  const isSavedNow = (dream: CommunityDream) => savedIds ? savedIds.has(dream.id) : (saved[dream.id] ?? dream.saved)
  function toggleSave(dream: CommunityDream) {
    const on = !isSavedNow(dream)
    if (onToggleSave) onToggleSave({ ...dream, authorName: dream.authorName ?? (dream.userId === currentUserId ? myName : undefined) }, on)
    else setSaved(s => ({ ...s, [dream.id]: on }))
  }

  // Opened from Bookmarks: the dream as it is now on the wall, else the copy that was saved
  useEffect(() => {
    if (!openSaved) return
    let cancelled = false
    const fromSave = (p: SavedPost): CommunityDream => ({
      id: p.id, userId: p.authorId, title: p.title, text: p.text, tags: [],
      mood: p.mood, visual: wallBackground(p.imageUrl, p.mood as FeedPost['mood']),
      likes: 0, comments: 0, saves: 0, timeAgo: '', liked: false, saved: true,
      authorName: p.authorName, authorPhoto: p.authorPhoto,
    })
    const onWall = [...allFeed, ...allCircleFeed].find(d => d.id === openSaved.id)
    if (onWall) { setFocusDream(onWall); onOpenedSaved?.(); return }
    fetchFeedPost(openSaved.id).catch(() => null).then(post => {
      if (cancelled) return
      setFocusDream(post ? feedPostToCommunityDream(post) : fromSave(openSaved))
      onOpenedSaved?.()
    })
    return () => { cancelled = true }
  }, [openSaved]) // eslint-disable-line react-hooks/exhaustive-deps

  // Opened from a story: show it at once, then the post as it is now (the whole dream, the counts)
  useEffect(() => {
    if (!openPost) return
    let cancelled = false
    const onWall = [...allFeed, ...allCircleFeed].find(d => d.id === openPost.id)
    setFocusDream(onWall ?? openPost)
    onOpenedPost?.()
    if (!onWall) fetchFeedPost(openPost.id).catch(() => null).then(post => {
      if (!cancelled && post) setFocusDream(now => now?.id === post.id ? feedPostToCommunityDream(post) : now)
    })
    return () => { cancelled = true }
  }, [openPost]) // eslint-disable-line react-hooks/exhaustive-deps

  const renderPost = (dream: CommunityDream) => {
    const isMe = dream.userId === 'me' || dream.userId === currentUserId
    const like = likeOf(dream)
    const isSaved = isSavedNow(dream)
    return (
      <DreamPost
        key={dream.id}
        dream={dream}
        name={isMe ? (myName ?? t('You')) : (dream.authorName ?? t('Member'))}
        photo={isMe ? myAvatar : dream.authorPhoto}
        liked={like.on}
        likes={like.count}
        saved={isSaved}
        onOpen={() => setFocusDream(dream)}
        onProfile={!isMe && onViewProfile ? () => onViewProfile(dream.userId) : undefined}
        onLike={() => toggleLike(dream)}
        onSave={() => toggleSave(dream)}
      />
    )
  }

  return (
    <div className="social-screen" ref={screen}>

      {/* ── Main tab switch: Community / Circle ─────────── */}
      <div className="social-main-tabs">
        <button
          className={`social-main-tab ${socialTab === 'community' ? 'active' : ''}`}
          onClick={() => setSocialTab('community')}
        >
          {t('Everyone')}
        </button>
        <button
          className={`social-main-tab ${socialTab === 'circle' ? 'active' : ''}`}
          onClick={() => setSocialTab('circle')}
        >
          {t('Circle')}
          {circle && circle.memberIds.length > 0 && (
            <span className="social-main-tab-dot" />
          )}
        </button>
        {onFindPeople && (
          <button className="social-find" onClick={onFindPeople} aria-label={t('Search people')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          </button>
        )}
      </div>

      <PullToRefresh scroller={screen} onRefresh={loadNew} />

      {/* ══ COMMUNITY TAB ══════════════════════════════════ */}
      {socialTab === 'community' && (
        <>
          {/* Stories strip */}
          <div className="social-stories-wrap">
            <div className="social-stories-row">
              {/* My Story */}
              <button
                className="story-avatar-btn"
                onClick={myStories.length > 0 ? onOpenMyStory : onAddStory}
              >
                <div className={`story-ring ${myStories.length > 0 ? 'unviewed' : 'story-ring-mine'}`}>
                  <div className={`story-avatar-circle ${myStories.length === 0 ? 'story-avatar-mine' : ''}`}
                    style={myStories[0]?.artwork ? { background: myStories[0].artwork } : undefined}
                  >
                    {myAvatar
                      ? <img src={myAvatar} alt={t('Me')} className="story-avatar-img" />
                      : <span className="story-avatar-initials">{myName ? myName.slice(0, 2).toUpperCase() : t('ME')}</span>
                    }
                    {myStories.length === 0 && <div className="story-add-badge">+</div>}
                  </div>
                </div>
                <span className="story-avatar-name">{t('You')}</span>
              </button>

              {/* Example people: only in a demo build (VITE_DEMO=1), empty for real users */}
              {COMMUNITY_USERS.map(u => {
                const storyIdx = STORY_DREAMS.findIndex(s => s.userId === u.id)
                if (storyIdx === -1) return null
                const viewed = viewedSet.has(u.id)
                return (
                  <button
                    key={u.id}
                    className="story-avatar-btn"
                    onClick={() => {
                      setViewedSet(s => new Set([...s, u.id]))
                      onOpenStory(storyIdx)
                    }}
                  >
                    <div className={`story-ring ${viewed ? 'viewed' : 'unviewed'}`}>
                      <div className="story-avatar-circle">
                        {u.avatar
                          ? <img src={u.avatar} alt={u.name} className="story-avatar-img" />
                          : <span className="story-avatar-initials">{u.initials}</span>
                        }
                      </div>
                    </div>
                    <span className="story-avatar-name">{u.name}</span>
                  </button>
                )
              })}

              {/* Real Firestore story authors */}
              {liveStoryUsers.map(info => {
                const uid = info.uid
                const viewed = viewedSet.has(uid)
                const initials = info.name.slice(0, 2).toUpperCase()
                return (
                  <button
                    key={uid}
                    className="story-avatar-btn"
                    onClick={() => {
                      setViewedSet(s => new Set([...s, uid]))
                      openLiveStories(uid)
                    }}
                  >
                    <div className={`story-ring ${viewed ? 'viewed' : 'unviewed'}`}>
                      <div className="story-avatar-circle">
                        {info.photo
                          ? <img src={info.photo} alt={info.name} className="story-avatar-img" />
                          : <span className="story-avatar-initials">{initials}</span>
                        }
                      </div>
                    </div>
                    <span className="story-avatar-name">{info.name.split(' ')[0]}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Shared Dreams */}
          {sharedPatterns.length > 0 && (
            <div className="shared-dreams-section">
              <div className="shared-dreams-header">
                <span className="shared-dreams-title">{t('Shared dreams')}</span>
              </div>
              <div className="shared-dreams-row">
                {sharedPatterns.map(p => (
                  <div key={p.symbol} className="shared-dream-card">
                    <p className="shared-dream-count">{p.totalCount}</p>
                    <p className="shared-dream-text">
                      {p.userCount > 1
                        ? t('You and {n} others dreamed about', { n: p.totalCount - p.userCount })
                        : t('You share a dream about')}
                    </p>
                    <p className="shared-dream-symbol">{p.symbol}</p>
                    <p className="shared-dream-sub">{t('this month')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Feed cards */}
          <div className="social-feed">
            {feedLoading && liveFeed.length === 0 && (
              <div className="feed-loading">
                {[0,1,2].map(i => <div key={i} className="feed-skeleton" />)}
              </div>
            )}
            {!feedLoading && feed.length === 0 && (
              <div className="circle-feed-empty">
                <div className="circle-feed-empty-icon"><DoorMark size={64} lit={false} /></div>
                <p className="circle-feed-empty-title">{t('No dreams shared yet')}</p>
                <p className="circle-feed-empty-sub">{t('Dreams are private until someone opens the door. When they do, you’ll see them here.')}</p>
              </div>
            )}
            {feed.filter(d => !blockedSet.has(d.userId)).filter(d => d.userId === 'me' || d.userId === currentUserId || d.authorName).map(renderPost)}
          </div>
        </>
      )}

      {/* ══ CIRCLE TAB ═════════════════════════════════════ */}
      {socialTab === 'circle' && (
        <div className="circle-feed">

          {/* Circle header card */}
          <div className="circle-feed-header">
            <div className="circle-feed-info">
              <div
                className="circle-feed-icon"
                style={{ background: circle ? `${circle.color}22` : undefined, borderColor: circle ? `${circle.color}44` : undefined }}
              >
                <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                  <path d="M20 6C14 6 9 11 9 17s5 11 11 11c2 0 4-.5 5.6-1.4C21.2 30.2 18.8 32 16 32 8.3 32 2 25.7 2 18S8.3 4 16 4c1.7 0 3.3.3 4.8.9L20 6z"
                    fill={circle?.color ?? '#f1e3cc'} opacity="0.8"/>
                </svg>
              </div>
              <div>
                <p className="circle-feed-name">{circle?.name ?? t('Inner Circle')}</p>
                <p className="circle-feed-sub">
                  {circleMembers.length === 0
                    ? t('No members yet')
                    : circleMembers.slice(0, 3).map(m => m.name).join(', ')
                      + (circleMembers.length > 3 ? ` +${circleMembers.length - 3}` : '')
                  }
                </p>
              </div>
            </div>
            <button className="circle-feed-manage" onClick={onManageCircle}>
              {t('Manage')}
            </button>
          </div>

          {/* Members strip */}
          {circleMembers.length > 0 && (
            <div className="circle-members-strip">
              {circleMembers.map(m => (
                <button key={m.id} className="circle-strip-img" aria-label={t('Open {name}’s profile', { name: m.name })} onClick={() => onViewProfile?.(m.id)}>
                  {m.avatar
                    ? <img src={m.avatar} alt={m.name} />
                    : <span>{m.initials}</span>
                  }
                </button>
              ))}
            </div>
          )}

          {/* Circle dreams */}
          {mergedCircleFeed.length === 0 ? (
            <div className="circle-feed-empty">
              <div className="circle-feed-empty-icon"><DoorMark size={64} lit={false} /></div>
              <p className="circle-feed-empty-title">{t('Nothing shared yet')}</p>
              <p className="circle-feed-empty-sub">
                {t('Open one of your dreams, then choose Circle to share it with these people.')}
              </p>
            </div>
          ) : (
            <div className="social-feed">
              {mergedCircleFeed.map(renderPost)}
            </div>
          )}
        </div>
      )}

      {/* ── Full-screen dream overlay ─────────────────────── */}
      {focusDream && !blocked.has(focusDream.userId) && (() => {
        const isMe  = focusDream.userId === 'me' || focusDream.userId === currentUserId
        const fUser = isMe ? null : (focusDream.authorName ? { name: focusDream.authorName, avatar: focusDream.authorPhoto } : null)
        // Once the likes are in, they say whether I liked it and how many did
        const like = liked[focusDream.id] ?? (focusInDb && responses.loaded
          ? { on: responses.likers.some(p => p.uid === currentUserId), count: responses.likers.length }
          : likeOf(focusDream))
        const picture = hasPicture(focusDream.visual)
        const isSaved = isSavedNow(focusDream)
        const actions = (
          <PostActions
            liked={like.on}
            likes={like.count}
            saved={isSaved}
            onLike={() => {
              if (!toggleLike(focusDream, like) || !currentUserId || isMe) return
              const notif: AppNotification = {
                id: `like_${currentUserId}_${focusDream.id}`,
                type: 'like',
                fromUserId: currentUserId,
                fromUserName: currentUserName ?? myName ?? 'Someone',
                dreamId: focusDream.id,
                dreamTitle: focusDream.title,
                read: false,
                createdAt: new Date().toISOString(),
              }
              createNotification(focusDream.userId, notif).catch(() => {})
            }}
            onSave={() => toggleSave(focusDream)}
            onLikes={responses.likers.length > 0 ? () => setShowLikers(true) : undefined}
          />
        )
        const likedBy = <LikedBy likers={responses.likers} me={currentUserId} onOpen={() => setShowLikers(true)} />
        return (
          <div className="feed-detail-overlay">
            <div className={`feed-detail-header ${pastPicture ? 'is-solid' : ''}`}>
              <button className="feed-detail-back" onClick={() => { setFocusDream(null); setCommentInput(''); setLocalComments([]); setShowLikers(false) }}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <div
                className="feed-detail-user"
                style={!isMe && onViewProfile ? { cursor: 'pointer' } : undefined}
                onClick={!isMe && onViewProfile ? () => onViewProfile(focusDream.userId) : undefined}
              >
                <PostAvatar name={isMe ? (myName ?? t('Me')) : (fUser?.name ?? '')} photo={isMe ? myAvatar : fUser?.avatar} />
                <span className="post-name">{isMe ? (myName ?? t('You')) : fUser?.name}</span>
              </div>
              {!isMe && (
                <button
                  className={`feed-detail-follow-btn ${followingSet?.has(focusDream.userId) ? 'following' : ''}`}
                  onClick={() => onFollow?.(focusDream.userId, fUser?.name ?? '', '')}
                >
                  {followingSet?.has(focusDream.userId) ? t('Following') : t('Follow')}
                </button>
              )}
              {!isMe && currentUserId && onBlock && (
                <SafetyMenu me={currentUserId} author={{ uid: focusDream.userId, name: fUser?.name ?? t('this person') }} postId={focusDream.id}
                  onBlock={(uid, name) => { setFocusDream(null); onBlock(uid, name) }} />
              )}
            </div>

            <div className="feed-detail-scroll" onScroll={({ currentTarget: el }) => {
              const picture = el.firstElementChild!, bar = el.previousElementSibling!
              setPastPicture(picture.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom)
            }}>
              <div className={`feed-detail-image ${picture ? 'has-picture' : ''}`}><PostPicture key={focusDream.id} visual={focusDream.visual} more={focusDream.morePictures} /></div>
              {picture && actions}
              {picture && likedBy}
              <h2 className="feed-detail-title">{focusDream.title}</h2>
              {(focusDream.mood || focusDream.timeAgo) && (
                <p className="feed-detail-meta">
                  {focusDream.mood && <><MoodMark mood={focusDream.mood} size={18} /><span>{moodWord(focusDream.mood)}</span></>}
                  {focusDream.mood && focusDream.timeAgo && <span aria-hidden="true">·</span>}
                  {focusDream.timeAgo && <span>{sharedWhen(focusDream)}</span>}
                </p>
              )}
              <p className="feed-detail-text">{focusDream.fullText ?? focusDream.text}</p>
              {focusDream.tags.length > 0 && (
                <ul className="feed-detail-tags" aria-label={t('Themes')}>
                  {focusDream.tags.map(t => <li key={t}>{t}</li>)}
                </ul>
              )}
              {!isMe && fUser && onViewProfile && (
                <button className="feed-detail-more" onClick={() => { const uid = focusDream.userId; setFocusDream(null); setShowLikers(false); onViewProfile(uid) }}>
                  <PostAvatar name={fUser.name} photo={fUser.avatar} />
                  <span className="feed-detail-more-label">{t('More dreams from {name}', { name: fUser.name.split(' ')[0] })}</span>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              )}
              {!picture && actions}
              {!picture && likedBy}

              <div className="feed-detail-comments">
                <p className="feed-detail-comments-label">{t('Comments')} · {focusInDb || DEMO ? responses.comments.length : focusDream.comments + localComments.length}</p>
                <CommentList comments={responses.comments} me={currentUserId} myName={myName}
                  onPerson={onViewProfile ? uid => { setFocusDream(null); setShowLikers(false); onViewProfile(uid) } : undefined} />
                {localComments.map((c, i) => (
                  <div key={i} className="feed-detail-comment-row">
                    <span className="feed-detail-comment-name">{t('You')}</span>
                    <span className="feed-detail-comment-text">{c.text}</span>
                    <span className="feed-detail-comment-time">{c.time}</span>
                  </div>
                ))}
                <div className="feed-detail-comment-input-row">
                  <VoiceInput typeable value={commentInput} onChange={setCommentInput} onEnter={submitComment} label={t('Comment')} placeholder={t('Write or say something about it')} maxLength={500}>
                    {commentInput && <button className="voice-input-side" onClick={submitComment}>{t('Send')}</button>}
                  </VoiceInput>
                </div>
                {commentProblem && <p className="feed-detail-comment-time" role="alert">{commentProblem}</p>}
              </div>

              <div style={{ height: 80 }} />
            </div>
            {showLikers && (
              <LikersSheet likers={responses.likers} me={currentUserId} onClose={() => setShowLikers(false)}
                onPerson={onViewProfile ? uid => { setFocusDream(null); onViewProfile(uid) } : undefined} />
            )}
          </div>
        )
      })()}

    </div>
  )
}
