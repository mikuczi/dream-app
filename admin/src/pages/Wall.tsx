import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Check, Clock, Eye, EyeOff, Flag, Globe, Heart, Images, MessageCircle, MessagesSquare, RefreshCw, Trash, UsersRound } from 'lucide-react'
import { ApiError, apiGet, apiPost, errorText } from '../lib/api'
import type { Audience, Me, ReportedPerson, Reports, WallPost } from '../lib/types'
import { ago, fullDate, plural } from '../lib/format'
import { Avatar, Empty, Segmented, Skeleton } from '../components/ui'
import { useConfirm, useToast } from '../components/feedback'

type Status = 'live' | 'reported' | 'hidden' | 'all'
type AudienceFilter = 'all' | Audience
interface WallPage { posts: WallPost[]; nextBefore: string | null; people?: ReportedPerson[] }

const REPORT_WORDS: Record<string, string> = {
  hate: 'hateful or threatening', sexual: 'sexual', harassment: 'about a real person, or harassing',
  'self-harm': 'someone may be in danger', spam: 'spam or fake', other: 'something else',
}
const reportText = (r: Reports) => `Reported ${r.count === 1 ? 'once' : `${r.count} times`}, last ${ago(r.lastAt)}${r.reasons.length ? `: ${r.reasons.map(x => REPORT_WORDS[x] ?? x).join(', ')}` : ''}`

const REASONS = ['Names a real person', 'Harassment or hate', 'Sexual content', 'Spam', 'Shared by mistake']
const PAGE = 24
const MOST_PICTURES = 3

export function Wall({ me }: { me: Me }) {
  const toast = useToast()
  const ask = useConfirm()
  const [status, setStatus] = useState<Status>('live')
  const [audience, setAudience] = useState<AudienceFilter>('all')
  const [posts, setPosts] = useState<WallPost[] | null>(null)
  const [people, setPeople] = useState<ReportedPerson[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [making, setMaking] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  const pathFor = useCallback((before?: string) => {
    const params = new URLSearchParams({ status, limit: String(PAGE) })
    if (audience !== 'all') params.set('visibility', audience)
    if (before) params.set('before', before)
    return `/wall?${params}`
  }, [status, audience])

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    apiGet<WallPage>(pathFor(), ctrl.signal).then(
      page => {
        if (ctrl.signal.aborted) return
        setPosts(page.posts)
        setPeople(page.people ?? [])
        setNext(page.nextBefore)
        setError(null)
        setLoading(false)
      },
      err => {
        if (ctrl.signal.aborted) return
        setError(err instanceof ApiError ? err : new ApiError(0, 'network'))
        setLoading(false)
      },
    )
    return () => ctrl.abort()
  }, [pathFor, nonce])

  async function loadMore() {
    if (!next) return
    setLoadingMore(true)
    try {
      const page = await apiGet<WallPage>(pathFor(next))
      setPosts(list => [...(list ?? []), ...page.posts.filter(p => !(list ?? []).some(x => x.id === p.id))])
      setNext(page.nextBefore)
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setLoadingMore(false)
    }
  }

  /** Puts a changed post in place, or takes it out when it no longer fits the view. */
  function place(post: WallPost) {
    if (status === 'reported') return setPosts(list => list && list.filter(p => p.id !== post.id)) // dealt with
    const fits = status === 'all' || (status === 'live' ? !post.hidden : post.hidden)
    setPosts(list => list && (fits ? list.map(p => (p.id === post.id ? post : p)) : list.filter(p => p.id !== post.id)))
  }

  async function hide(post: WallPost) {
    const r = await ask({
      title: 'Hide this post from the wall?',
      body: `“${post.title ?? 'Untitled dream'}” comes off the wall and stories for everyone. ${post.authorName ?? 'The author'} keeps the dream, and you can put it back.`,
      confirmLabel: 'Hide post',
      tone: 'danger',
      reason: { label: 'Reason, for the activity log', placeholder: 'Why is it coming down?', suggestions: REASONS },
    })
    if (!r) return
    setBusy(post.id)
    try {
      const res = await apiPost<{ post: WallPost | null }>(`/wall/${encodeURIComponent(post.id)}/hide`, { reason: r.reason || null })
      if (res.post) place(res.post)
      toast('Hidden from the wall', { action: { label: 'Undo', run: () => void restore(post, true) } })
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  async function restore(post: WallPost, undo = false) {
    setBusy(post.id)
    try {
      const res = await apiPost<{ post: WallPost | null }>(`/wall/${encodeURIComponent(post.id)}/restore`, {})
      if (undo) setNonce(n => n + 1)
      else if (res.post) place(res.post)
      toast(undo ? 'Put back' : 'Back on the wall')
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  async function keep(post: WallPost) {
    setBusy(post.id)
    try {
      await apiPost(`/wall/${encodeURIComponent(post.id)}/keep`, {})
      setPosts(list => list && list.filter(p => p.id !== post.id))
      toast('It stays on the wall')
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  async function addPictures(post: WallPost) {
    const count = MOST_PICTURES - Math.max(post.pictures.length, 1)
    const r = await ask({
      title: `Add ${plural(count, 'picture')} to this dream?`,
      body: `They are made from the words of “${post.title ?? 'Untitled dream'}” that ${post.authorName ?? 'the author'} shared, in the style they chose. They show on the wall and in the author's journal. It takes up to two minutes and uses picture credits.`,
      confirmLabel: `Add ${plural(count, 'picture')}`,
      tone: 'accent',
    })
    if (!r) return
    setBusy(post.id)
    setMaking(post.id)
    try {
      const res = await apiPost<{ added: number; post: WallPost | null }>(`/wall/${encodeURIComponent(post.id)}/pictures`, { count })
      if (res.post) place(res.post)
      toast(res.added ? `${plural(res.added, 'picture')} added` : 'This dream already has all its pictures')
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
      setMaking(null)
    }
  }

  async function closePerson(person: ReportedPerson) {
    setBusy(person.uid)
    try {
      await apiPost(`/reports/people/${encodeURIComponent(person.uid)}/close`, {})
      setPeople(list => list.filter(p => p.uid !== person.uid))
      toast('Reports closed')
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  async function remove(post: WallPost) {
    const ok = await ask({
      title: 'Remove this post for good?',
      body: (
        <>
          <p>“{post.title ?? 'Untitled dream'}” is deleted from the wall with its {plural(post.commentCount, 'comment')} and {plural(post.likeCount, 'like')}.</p>
          <p>The dream stays in {post.authorName ?? 'its author'}'s journal, set back to private.</p>
        </>
      ),
      confirmLabel: 'Remove post',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(post.id)
    try {
      await apiPost(`/wall/${encodeURIComponent(post.id)}/remove`, { confirm: true })
      setPosts(list => list && list.filter(p => p.id !== post.id))
      toast('Removed from the wall')
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const empty = {
    live: ['The wall is quiet', 'Dreams people share to the wall show up here.'],
    reported: ['No open reports', 'When somebody reports a dream or a person in the app, it waits here.'],
    hidden: ['Nothing hidden', 'Posts you hide wait here, in case you want to put them back.'],
    all: ['Nothing shared yet', 'Dreams people share to the wall show up here.'],
  }[status]

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="h1">The wall</h1>
          <p>
            Dreams people chose to share. Hiding takes a post off the wall and stories and can be undone. Removing deletes it,
            and the dream goes back to private in its author's journal.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setNonce(n => n + 1)} disabled={loading}>
          <RefreshCw />Refresh
        </button>
      </header>

      <div className="toolbar">
        <Segmented<Status>
          label="Show"
          value={status}
          onChange={setStatus}
          options={[{ value: 'live', label: 'On the wall' }, { value: 'reported', label: 'Reported' }, { value: 'hidden', label: 'Hidden' }, { value: 'all', label: 'All' }]}
        />
        {status !== 'reported' && <div className="toolbar__end">
          <Segmented<AudienceFilter>
            label="Audience"
            value={audience}
            onChange={setAudience}
            options={[{ value: 'all', label: 'Everyone' }, { value: 'public', label: 'Public' }, { value: 'circle', label: 'Circles' }]}
          />
        </div>}
      </div>

      {error && (
        <div className="notice notice--danger">
          <Ban /><span style={{ flex: 1 }}>{errorText(error)}</span>
          <button type="button" className="btn btn--sm" onClick={() => setNonce(n => n + 1)}>Try again</button>
        </div>
      )}

      {!posts && loading && (
        <div className="wall" aria-busy="true">
          {[150, 210, 180, 240].map((h, i) => (
            <div key={i} className="post panel" style={{ minHeight: h }}>
              <div className="post__head"><Skeleton w={30} h={30} r={15} /><Skeleton w={120} h={12} /></div>
              <Skeleton w="70%" h={20} />
              <Skeleton h={12} /><Skeleton w="85%" h={12} />
            </div>
          ))}
        </div>
      )}

      {status === 'reported' && people.map(p => (
        <div key={p.uid} className="notice">
          <Flag />
          <span style={{ flex: 1 }}>
            <b>{me.role === 'admin' ? <a className="event__link" href={`#/people/${encodeURIComponent(p.uid)}`}>{p.name ?? 'Someone'}</a> : p.name ?? 'Someone'}</b>
            {p.username ? ` @${p.username}` : ''}. {reportText(p.reports)}
          </span>
          <button type="button" className="btn btn--sm" disabled={busy === p.uid} onClick={() => void closePerson(p)}><Check />Close</button>
        </div>
      ))}

      {posts && posts.length === 0 && !(status === 'reported' && people.length > 0) && !loading && (
        <div className="panel"><Empty icon={<MessagesSquare />} title={empty[0]}>{empty[1]}</Empty></div>
      )}

      {posts && posts.length > 0 && (
        <div className="wall" style={{ opacity: loading ? 0.55 : 1, transition: 'opacity 0.2s ease' }}>
          <AnimatePresence initial={false}>
            {posts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                busy={busy === post.id}
                canOpenPeople={me.role === 'admin'}
                onKeep={() => keep(post)}
                onHide={() => hide(post)}
                onRestore={() => restore(post)}
                onRemove={() => remove(post)}
                onPictures={me.role === 'admin' && post.text && post.pictures.length < MOST_PICTURES ? () => addPictures(post) : undefined}
                making={making === post.id}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {next && (
        <div className="table__more">
          <button type="button" className="btn" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Show older posts'}</button>
        </div>
      )}
    </>
  )
}

function PostCard({ post, busy, canOpenPeople, onKeep, onHide, onRestore, onRemove, onPictures, making }: {
  post: WallPost
  busy: boolean
  canOpenPeople: boolean
  onKeep: () => void
  onHide: () => void
  onRestore: () => void
  onRemove: () => void
  /** Left out when the dream has all its pictures, and for moderators */
  onPictures?: () => void
  making: boolean
}) {
  const [open, setOpen] = useState(false)
  const long = post.text.length > 320
  const author = post.authorName ?? 'Someone'
  return (
    <motion.article
      className={`post panel${post.hidden ? ' post--hidden' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="post__head">
        <Avatar id={post.authorId ?? post.id} name={author} photo={post.authorPhoto} size={30} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="ellipsis" style={{ fontWeight: 500 }}>
            {canOpenPeople && post.authorId
              ? <a className="event__link" href={`#/people/${encodeURIComponent(post.authorId)}`}>{author}</a>
              : author}
          </div>
          <div className="faint" title={fullDate(post.createdAt)}>{ago(post.createdAt)}</div>
        </div>
        <span className={`badge badge--${post.visibility}`}>
          {post.visibility === 'public' ? <Globe /> : <UsersRound />}{post.visibility === 'public' ? 'Public' : 'Circle'}
        </span>
        {post.hidden && <span className="badge badge--hidden"><EyeOff />Hidden</span>}
      </div>

      {post.pictures.length > 0 && (
        <div className="post__pictures">{post.pictures.map(src => <img key={src} src={src.replace(/\.big\.webp$/, '.small.webp')} alt="" loading="lazy" />)}</div>
      )}

      {post.title && <h3 className="post__title">{post.title}</h3>}
      {post.text && <p className={`post__text${long && !open ? ' post__text--clamped' : ''}`}>{post.text}</p>}
      {long && (
        <button type="button" className="btn btn--ghost btn--sm" style={{ alignSelf: 'flex-start', marginTop: -6 }} onClick={() => setOpen(o => !o)}>
          {open ? 'Show less' : 'Read all'}
        </button>
      )}

      {(post.mood || post.tags.length > 0 || post.inStory) && (
        <div className="post__meta">
          {post.mood && <span style={{ textTransform: 'capitalize' }}>{post.mood}</span>}
          {post.inStory && <span><Clock />In stories</span>}
          {post.tags.slice(0, 5).map(t => <span key={t}>#{t}</span>)}
        </div>
      )}

      {post.reports && <div className="post__mod">{reportText(post.reports)}</div>}

      {post.hidden && post.moderation && (
        <div className="post__mod">
          Hidden {ago(post.moderation.hiddenAt)}{post.moderation.hiddenBy ? ` by ${post.moderation.hiddenBy}` : ''}
          {post.moderation.reason ? <>: <b>{post.moderation.reason}</b></> : null}
        </div>
      )}

      <div className="post__foot">
        <div className="post__meta">
          <span title="Likes"><Heart />{post.likeCount}</span>
          <span title="Comments"><MessageCircle />{post.commentCount}</span>
        </div>
        <div className="actions">
          {post.reports && <button type="button" className="btn btn--sm" disabled={busy} onClick={onKeep}><Check />It’s fine</button>}
          {post.hidden
            ? <button type="button" className="btn btn--sm" disabled={busy} onClick={onRestore}><Eye />Put back</button>
            : <button type="button" className="btn btn--sm" disabled={busy} onClick={onHide}><EyeOff />Hide</button>}
          {onPictures && <button type="button" className="btn btn--sm" disabled={busy} onClick={onPictures}><Images />{making ? 'Making…' : 'Add pictures'}</button>}
          <button type="button" className="btn btn--sm" disabled={busy} onClick={onRemove}><Trash />Remove</button>
        </div>
      </div>
    </motion.article>
  )
}
