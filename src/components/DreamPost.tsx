import type { CommunityDream } from '../data/mockCommunity'
import { behindPicture, pictureIn } from '../lib/feedPicture'
import { LazyPicture } from './LazyPicture'
import { MoodMark } from './MoodMark'
import './DreamPost.css'
import { t } from '../lib/i18n'

/** The mood in a word, as people would say it */
export function moodWord(mood: string) {
  const word = t(mood.toLowerCase())
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/** The start of a dream is cut on the wall: past this many letters it says there is more */
const CUT_AT = 120

/** The round photo of a person, or their initials */
export function PostAvatar({ name, photo }: { name: string; photo?: string }) {
  return (
    <span className="post-avatar">
      {photo ? <img src={photo} alt="" /> : name.slice(0, 2).toUpperCase()}
    </span>
  )
}

interface PostActionsProps {
  liked: boolean
  likes: number
  saved: boolean
  onLike: () => void
  onSave: () => void
  /** Left out in the opened dream, where the comments are already on the screen */
  comments?: number
  onComment?: () => void
  /** Given, the number next to the heart opens the list of who liked it */
  onLikes?: () => void
}

/** Like, comment and save under a picture. A number only shows when there is something to count. */
export function PostActions({ liked, likes, saved, comments = 0, onLike, onComment, onSave, onLikes }: PostActionsProps) {
  return (
    <div className="post-actions" onClick={e => e.stopPropagation()}>
      <button className={`post-action ${liked ? 'is-on' : ''} ${onLikes ? 'has-count-apart' : ''}`} onClick={onLike} aria-label={t('Like')} aria-pressed={liked}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S3.4 15.2 3.4 9.1A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.6 2.3c0 6.1-8.6 11.2-8.6 11.2Z" /></svg>
        {likes > 0 && !onLikes && <span>{likes}</span>}
      </button>
      {likes > 0 && onLikes && (
        <button className="post-action post-like-count" onClick={onLikes} aria-label={t('See who liked it ({n})', { n: likes })}>{likes}</button>
      )}
      {onComment && (
        <button className="post-action" onClick={onComment} aria-label={t('Comments')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.8a8.5 8.5 0 1 0-3.6 7l3.5.9-.9-3.4a8.4 8.4 0 0 0 1-4.5Z" /></svg>
          {comments > 0 && <span>{comments}</span>}
        </button>
      )}
      <button className={`post-action post-save ${saved ? 'is-on' : ''}`} onClick={onSave} aria-label={t('Save')} aria-pressed={saved}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8h12v16.4l-6-4.5-6 4.5V3.8Z" /></svg>
      </button>
    </div>
  )
}

interface DreamPostProps extends Pick<PostActionsProps, 'liked' | 'likes' | 'saved' | 'onLike' | 'onSave'> {
  dream: CommunityDream
  name: string
  photo?: string
  onOpen: () => void
  /** Opens the person's profile. Left out on your own dreams. */
  onProfile?: () => void
}

/** One shared dream on the wall: the person, the picture from edge to edge, then the words. No box around it. */
export function DreamPost({ dream, name, photo, onOpen, onProfile, ...actions }: DreamPostProps) {
  const picture = pictureIn(dream.visual)
  const whole = dream.fullText ?? dream.text
  const themes = [dream.mood && moodWord(dream.mood), ...dream.tags].filter(Boolean).slice(0, 4)
  const words = (
    <div className="post-words">
      <h3 className="post-title">{dream.title}</h3>
      <p className="post-text">{dream.text}</p>
      {whole.length > CUT_AT && <span className="post-more">{t('Read the whole dream')}</span>}
      {themes.length > 0 && <p className="post-themes">{themes.join(' · ')}</p>}
    </div>
  )
  return (
    <article className={`post ${picture ? '' : 'is-words'}`} onClick={onOpen}>
      <header className="post-head">
        <button className="post-person" disabled={!onProfile} onClick={e => { e.stopPropagation(); onProfile?.() }}>
          <PostAvatar name={name} photo={photo} />
          <span className="post-name">{name}</span>
        </button>
        <span className="post-time">{dream.timeAgo}</span>
        <span className="post-mood"><MoodMark mood={dream.mood} size={20} /></span>
      </header>
      {picture ? <div className="post-picture" style={{ background: behindPicture(dream.visual) }}><LazyPicture src={picture} /></div> : words}
      <PostActions {...actions} comments={dream.comments} onComment={onOpen} />
      {picture && words}
    </article>
  )
}
