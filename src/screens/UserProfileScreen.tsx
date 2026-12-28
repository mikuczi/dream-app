import { useState, useEffect } from 'react'
import './UserProfileScreen.css'
import { fetchPublicProfile, fetchPublicFeed, subscribeFollowers, subscribeFollowing } from '../lib/firestore'
import { canFollow, followerLabel } from '../lib/followGraph'
import type { FeedPost } from '../types/dream'
import { MoodMark } from '../components/MoodMark'
import { SafetyMenu } from '../components/SafetyMenu'
import { behindPicture, pictureIn, wallBackground } from '../lib/feedPicture'
import { LazyPicture } from '../components/LazyPicture'
import '../components/DreamPost.css'
import { PeopleScreen, type PeopleTab } from './PeopleScreen'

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

  // Live, so a follow shows up on this profile the moment it is saved
  useEffect(() => {
    const stopFollowers = subscribeFollowers(targetUid, setFollowers)
    const stopFollowing = subscribeFollowing(targetUid, uids => setFollowing(uids.filter(u => u !== targetUid)))
    return () => { stopFollowers(); stopFollowing() }
  }, [targetUid])

  useEffect(() => {
    Promise.all([
      fetchPublicProfile(targetUid),
      fetchPublicFeed(20),
    ]).then(([prof, feed]) => {
      setProfile(prof)
      setDreams(feed.filter(p => p.authorId === targetUid))
    }).catch(() => {}).finally(() => setLoading(false))
  }, [targetUid])

  return (
    <div className="userprofile-screen overlay-screen screen-enter">

      {/* Header */}
      <div className="userprofile-header">
        <button className="userprofile-back" onClick={onBack} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <span className="userprofile-header-title">Profile</span>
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
            <p>You blocked {profile?.name ?? 'this person'}.</p>
            <button className="userprofile-follow-btn following" onClick={() => onUnblock?.(targetUid)}>Unblock</button>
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
                <button onClick={() => setList('followers')}><b>{followers.length}</b>{followerLabel(followers.length)}</button>
                <button onClick={() => setList('following')}><b>{following.length}</b>Following</button>
              </div>

              {canFollow(currentUserId, targetUid) && (
                <button
                  className={`userprofile-follow-btn ${isFollowing ? 'following' : ''}`}
                  onClick={() => onFollow?.(targetUid, profile.name, profile.username ?? '')}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            {/* Public dreams */}
            <div className="userprofile-dreams-header">
              <span className="userprofile-dreams-title">Dreams they share</span>
              <span className="userprofile-dreams-count">{dreams.length}</span>
            </div>

            {dreams.length === 0 ? (
              <div className="userprofile-empty">
                <p>No public dreams yet.</p>
              </div>
            ) : (
              <div className="userprofile-dreams">
                {dreams.map(d => {
                  const visual = wallBackground(d.imageUrl, d.mood)
                  const picture = pictureIn(visual)
                  return (
                    <article key={d.id} className={`userprofile-dream ${picture ? '' : 'is-words'}`}>
                      {picture && <div className="post-picture" style={{ background: behindPicture(visual) }}><LazyPicture src={picture} /></div>}
                      <div className="userprofile-dream-body">
                        <h3 className="post-title">{d.title}</h3>
                        <span className="userprofile-dream-mood"><MoodMark mood={d.mood} size={20} /></span>
                        <p className="post-text">{d.transcript.slice(0, 160)}{d.transcript.length > 160 ? '…' : ''}</p>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            <div style={{ height: 80 }} />
          </>
        ) : (
          <div className="userprofile-empty">
            <p>User not found.</p>
          </div>
        )}
      </div>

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
