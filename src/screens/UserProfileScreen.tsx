import { useState, useEffect } from 'react'
import './UserProfileScreen.css'
import { fetchPublicProfile, subscribeFollowers, subscribeFollowing } from '../lib/firestore'
import { fetchSharedDreams, previewProfile } from '../lib/peopleSearch'
import { canFollow, followerLabel } from '../lib/followGraph'
import type { FeedPost } from '../types/dream'
import { MoodMark } from '../components/MoodMark'
import { SafetyMenu } from '../components/SafetyMenu'
import { behindPicture, hasPicture, pictureIn, wallBackground } from '../lib/feedPicture'
import { LazyPicture } from '../components/LazyPicture'
import '../components/DreamPost.css'
import { PeopleScreen, type PeopleTab } from './PeopleScreen'
import { t, plural, locale } from '../lib/i18n'

interface UserProfileScreenProps {
  targetUid: string
  currentUserId?: string
  followingSet?: Set<string>
  onFollow?: (uid: string, name: string, username: string) => void
  /** Opens the profile of somebody in this person's lists */
  onOpenProfile: (uid: string) => void
  onBack: () => void
  blocked?: boolean
  onBlock?: (uid: string, name: string) => void
  onUnblock?: (uid: string) => void
}

export function UserProfileScreen({ targetUid, currentUserId, followingSet, onFollow, onOpenProfile, onBack, blocked = false, onBlock, onUnblock }: UserProfileScreenProps) {
  const [profile, setProfile] = useState<{ name: string; username: string; photoURL?: string; zodiacSign?: string } | null>(null)
  const [dreams,  setDreams]  = useState<FeedPost[]>([])
  const [loading, setLoading] = useState(true)

  const isFollowing = followingSet?.has(targetUid) ?? false
  const [followers, setFollowers] = useState<string[]>([])
  const [following, setFollowing] = useState<string[]>([])
  const [list, setList] = useState<PeopleTab | null>(null)
  /** The dream opened from the grid */
  const [openDream, setOpenDream] = useState<FeedPost | null>(null)

  // Live, so a follow shows up on this profile the moment it is saved
  useEffect(() => {
    const stopFollowers = subscribeFollowers(targetUid, setFollowers)
    const stopFollowing = subscribeFollowing(targetUid, uids => setFollowing(uids.filter(u => u !== targetUid)))
    return () => { stopFollowers(); stopFollowing() }
  }, [targetUid])

  // Only dreams this person shared with everyone: never circle posts, never their journal
  useEffect(() => {
    let live = true
    previewProfile(targetUid).then(async shown => {
      if (shown) return shown
      const [prof, shared] = await Promise.all([fetchPublicProfile(targetUid), fetchSharedDreams(targetUid).catch(() => [])])
      return { profile: prof, dreams: shared }
    }).then(({ profile: prof, dreams: shared }) => {
      if (!live) return
      setProfile(prof)
      setDreams(shared.filter(p => p.visibility === 'public'))
    }).catch(() => {}).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [targetUid])

  return (
    <div className="userprofile-screen overlay-screen screen-enter">

      {/* Header */}
      <div className="userprofile-header">
        <button className="userprofile-back" onClick={onBack} aria-label={t('Back')}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <span className="userprofile-header-title">{t('Profile')}</span>
        {currentUserId && currentUserId !== targetUid && profile && !blocked && onBlock
          ? <SafetyMenu me={currentUserId} author={{ uid: targetUid, name: profile.name }} onBlock={onBlock} />
          : <div style={{ width: 36 }} />}
      </div>

      <div className="userprofile-scroll">
        {loading ? (
          <div className="userprofile-loading">
            <div className="userprofile-avatar-skel" />
            <div className="userprofile-name-skel" />
          </div>
        ) : blocked ? (
          <div className="userprofile-empty">
            <p>{t('You blocked {name}.', { name: profile?.name ?? t('this person') })}</p>
            <button className="userprofile-follow-btn following" onClick={() => onUnblock?.(targetUid)}>{t('Unblock')}</button>
          </div>
        ) : profile ? (
          <>
            {/* Avatar + name */}
            <div className="userprofile-hero">
              <div className="userprofile-avatar">
                {profile.photoURL
                  ? <img src={profile.photoURL} alt={profile.name} className="userprofile-avatar-img" />
                  : <span className="userprofile-avatar-initials">{profile.name.slice(0,2).toUpperCase()}</span>
                }
              </div>
              <h2 className="userprofile-name">{profile.name}</h2>
              {profile.username && (
                <p className="userprofile-username">@{profile.username}</p>
              )}
              {profile.zodiacSign && (
                <p className="userprofile-zodiac">{profile.zodiacSign}</p>
              )}

              <div className="userprofile-counts">
                <span><b>{dreams.length}</b>{plural(dreams.length, 'Dream', 'Dreams')}</span>
                <button onClick={() => setList('followers')}><b>{followers.length}</b>{followerLabel(followers.length)}</button>
                <button onClick={() => setList('following')}><b>{following.length}</b>{t('Following')}</button>
              </div>

              {canFollow(currentUserId, targetUid) && (
                <button
                  className={`userprofile-follow-btn ${isFollowing ? 'following' : ''}`}
                  onClick={() => onFollow?.(targetUid, profile.name, profile.username ?? '')}
                >
                  {isFollowing ? t('Following') : t('Follow')}
                </button>
              )}
            </div>

            {/* Public dreams */}
            <div className="userprofile-dreams-header">
              <span className="userprofile-dreams-title">{t('Dreams they share')}</span>
            </div>

            {dreams.length === 0 ? (
              <div className="userprofile-empty">
                <p>{t('No shared dreams yet.')}</p>
              </div>
            ) : (
              <div className="userprofile-grid">
                {dreams.map(d => {
                  const visual = wallBackground(d.imageUrl, d.mood)
                  return (
                    <button key={d.id} className={`userprofile-tile ${hasPicture(visual) ? '' : 'is-words'}`} style={{ background: visual }} onClick={() => setOpenDream(d)} aria-label={d.title}>
                      <span>{d.title}</span>
                    </button>
                  )
                })}
              </div>
            )}

            <div style={{ height: 80 }} />
          </>
        ) : (
          <div className="userprofile-empty">
            <p>{t('User not found.')}</p>
          </div>
        )}
      </div>

      {openDream && profile && (() => {
        const d = openDream
        const visual = wallBackground(d.imageUrl, d.mood)
        const picture = pictureIn(visual)
        return (
          <div className="userprofile-screen overlay-screen screen-enter">
            <div className="userprofile-header">
              <button className="userprofile-back" onClick={() => setOpenDream(null)} aria-label={t('Back to profile')}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <span className="userprofile-header-title">{profile.username ? `@${profile.username}` : profile.name}</span>
              <div style={{ width: 36 }} />
            </div>
            <div className="userprofile-scroll">
              <article className={`userprofile-dream ${picture ? '' : 'is-words'}`}>
                {picture && <div className="post-picture" style={{ background: behindPicture(visual) }}><LazyPicture src={picture} /></div>}
                <div className="userprofile-dream-body">
                  <h3 className="post-title">{d.title}</h3>
                  <span className="userprofile-dream-mood"><MoodMark mood={d.mood} size={20} /></span>
                  <p className="post-text userprofile-dream-full">{d.transcript}</p>
                  <p className="userprofile-dream-date">{new Date(d.createdAt).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</p>
                </div>
              </article>
              <div style={{ height: 80 }} />
            </div>
          </div>
        )
      })()}

      {list && profile && (
        <div className="overlay-screen screen-enter">
          <PeopleScreen
            tab={list}
            onTab={setList}
            of={profile.name}
            me={currentUserId}
            iFollow={followingSet}
            hasAccount
            following={following}
            followers={followers}
            onFollow={(uid, name, username) => onFollow?.(uid, name, username)}
            onOpen={onOpenProfile}
            onInvite={() => {}}
            onSignIn={() => {}}
            onBack={() => setList(null)}
          />
        </div>
      )}
    </div>
  )
}
