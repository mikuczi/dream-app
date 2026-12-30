import './BookmarksScreen.css'
import type { Dream } from '../types/dream'
import type { SavedPost } from '../lib/savedPosts'
import { savedCount } from '../lib/savedPosts'
import { timeAgo } from '../lib/postResponses'
import { DoorMark } from '../components/DoorMark'
import { MOOD_ARTWORK } from '../lib/feedPicture'
import { locale, t } from '../lib/i18n'

interface Props {
  dreams: Dream[]
  /** Dreams saved from the wall, newest first */
  saved?: SavedPost[]
  onOpenDream: (d: Dream) => void
  onOpenSaved?: (p: SavedPost) => void
  onUnsave?: (p: SavedPost) => void
}

const BOOKMARK = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.2-6 4.2z" /></svg>

function initials(name: string) {
  const p = name.trim().split(/\s+/)
  return (p.length > 1 ? p[0][0] + p[1][0] : name.slice(0, 2)).toUpperCase()
}

function thumb(p: SavedPost): string {
  if (p.imageUrl) return `center / cover no-repeat url("${p.imageUrl.replace(/"/g, '%22')}")`
  return MOOD_ARTWORK[p.mood as keyof typeof MOOD_ARTWORK] ?? MOOD_ARTWORK.strange
}

export function BookmarksScreen(props: Props) {
  const total = (props.saved?.length ?? 0) + props.dreams.filter(d => d.bookmarked).length
  return (
    <div className="bm-screen">
      <div className="bm-topbar">
        <h1 className="bm-title">{t('Bookmarks')}</h1>
        <p className="bm-sub">{savedCount(total)}</p>
      </div>
      <div className="bm-scroll">
        <SavedList {...props} />
        <div style={{ height: 96 }} />
      </div>
    </div>
  )
}

/** Saved dreams from the wall, then my own bookmarked dreams. Also the Saved tab on You. */
export function SavedList({ dreams, saved = [], onOpenDream, onOpenSaved, onUnsave }: Props) {
  const mine = dreams.filter(d => d.bookmarked)
  const total = saved.length + mine.length

  return (
      <div className="bm-list">
        {total === 0 ? (
          <div className="bm-empty">
            <div className="bm-empty-icon"><DoorMark size={64} lit={false} /></div>
            <p className="bm-empty-text">
              {t('Tap the bookmark under a dream on the wall to keep it here. Your own dreams can be bookmarked from their page.')}
            </p>
          </div>
        ) : (
          <>
            {saved.length > 0 && (
              <section className="bm-section">
                <h2 className="bm-section-title">{t('From the wall')}</h2>
                <ul className="bm-cards">
                  {saved.map(p => (
                    <li key={p.id} className="bm-card">
                      <button className="bm-card-open" onClick={() => onOpenSaved?.(p)}>
                        <span className="bm-thumb" style={{ background: thumb(p) }} aria-hidden="true" />
                        <span className="bm-card-body">
                          <span className="bm-card-who">
                            {p.authorPhoto
                              ? <img className="bm-avatar" src={p.authorPhoto} alt="" loading="lazy" />
                              : <span className="bm-avatar bm-avatar-letters">{initials(p.authorName)}</span>}
                            <span className="bm-card-name">{p.authorName}</span>
                            {p.savedAt && <span className="bm-card-time">{t('· saved {when}', { when: timeAgo(p.savedAt).toLowerCase() })}</span>}
                          </span>
                          <span className="bm-card-title">{p.title}</span>
                          {p.text && <span className="bm-card-text">{p.text}</span>}
                        </span>
                      </button>
                      {onUnsave && (
                        <button className="bm-unsave" onClick={() => onUnsave(p)} aria-label={t('Remove {title} from bookmarks', { title: p.title })} title={t('Remove bookmark')}>
                          {BOOKMARK}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {mine.length > 0 && (
              <section className="bm-section">
                <h2 className="bm-section-title">{t('Your dreams')}</h2>
                {mine.map(d => (
                  <button key={d.id} className="bm-row" onClick={() => onOpenDream(d)}>
                    <div className="bm-row-left">
                      <span className="bm-row-title">{d.title}</span>
                      <span className="bm-row-meta">
                        {new Date(d.createdAt).toLocaleDateString(locale(), { month: 'long', day: 'numeric', year: 'numeric' })}
                        {d.mood && <> · {t(d.mood)}</>}
                      </span>
                    </div>
                  </button>
                ))}
              </section>
            )}
          </>
        )}
      </div>
  )
}
