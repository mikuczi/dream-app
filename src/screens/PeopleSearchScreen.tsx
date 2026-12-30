import { useEffect, useRef, useState } from 'react'
import './JournalScreen.css'
import './PeopleScreen.css'
import './PeopleSearchScreen.css'
import '../components/DreamPost.css'
import { PostAvatar } from '../components/DreamPost'
import { DoorMark } from '../components/DoorMark'
import { canSignIn } from '../lib/canSignIn'
import { addRecent, personLine, removeRecent, searchKey, type FoundPerson, type RecentPerson } from '../lib/people'
import { loadRecent, searchPeople, storeRecent } from '../lib/peopleSearch'
import { SuggestedPeople } from '../components/SuggestedPeople'
import type { Dream } from '../types/dream'
import { t } from '../lib/i18n'

interface Props {
  /** My account id. Missing = not signed in, so people can't be searched. */
  me?: string
  /** My own dreams: their pictures pick "people who dream like you", on this phone only */
  dreams: Dream[]
  blocked: Set<string>
  followingSet: Set<string>
  onFollow: (uid: string, name: string, username: string) => void
  onOpen: (uid: string) => void
  onSignIn: () => void
  onBack: () => void
}

const WAIT_MS = 250

export function PeopleSearchScreen({ me, dreams, blocked, followingSet, onFollow, onOpen, onSignIn, onBack }: Props) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<FoundPerson[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [recent, setRecent] = useState<RecentPerson[]>(() => (me ? loadRecent(me) : []))
  const input = useRef<HTMLInputElement>(null)
  const asked = useRef(0)

  const key = searchKey(text)
  const blockedKey = [...blocked].sort().join(',')

  // Results as you type: waits a moment after the last key, and drops answers to older questions
  useEffect(() => {
    if (!me || !key) { setResults(null); setFailed(false); return }
    const n = ++asked.current
    setResults(null); setFailed(false)
    const t = setTimeout(() => {
      searchPeople(text, me, blocked)
        .then(found => { if (n === asked.current) setResults(found) })
        .catch(() => { if (n === asked.current) { setFailed(true); setResults([]) } })
    }, WAIT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, me, blockedKey])

  function open(p: RecentPerson) {
    if (me) {
      const next = addRecent(recent, p)
      setRecent(next); storeRecent(me, next)
    }
    onOpen(p.uid)
  }
  function forget(uid: string) {
    if (!me) return
    const next = removeRecent(recent, uid)
    setRecent(next); storeRecent(me, next)
  }
  function forgetAll() {
    if (!me) return
    setRecent([]); storeRecent(me, [])
  }

  const shownRecent = recent.filter(r => !blocked.has(r.uid))

  return (
    <div className="psearch">
      <header className="psearch-head">
        <button className="psearch-back" onClick={onBack} aria-label={t('Back')}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
        <label className="psearch-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input
            ref={input}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            maxLength={40}
            placeholder={t('Search people')}
            aria-label={t('Search people by name or username')}
            value={text}
            onChange={e => setText(e.target.value)}
            disabled={!me}
          />
          {text && <button className="psearch-clear" onClick={() => { setText(''); input.current?.focus() }} aria-label={t('Clear')}><svg viewBox="0 0 24 24"><path d="M8 8l8 8M16 8l-8 8" /></svg></button>}
        </label>
      </header>

      {!me ? (
        <div className="jn-empty">
          <DoorMark size={72} lit={false} />
          <h2>{t('Find people who dream like you.')}</h2>
          <p>{canSignIn ? t('Sign in to search for people by name and see the dreams they share.') : t('Finding people opens together with signing in. Both are coming soon.')}</p>
          {canSignIn && <button className="btn-primary" onClick={onSignIn}>{t('Sign in')}</button>}
        </div>
      ) : key ? (
        // ── Results ──
        <ul className="psearch-list" aria-live="polite">
          {results === null ? (
            [0, 1, 2, 3].map(i => <li key={i} className="is-loading" aria-hidden="true"><span className="post-avatar" /><span className="psearch-name"><b /><small /></span></li>)
          ) : results.length === 0 ? (
            <li className="psearch-none">{failed ? t('Search isn’t working right now. Try again in a moment.') : t('No one found for “{name}”.', { name: text.trim() })}</li>
          ) : results.map(p => (
            <li key={p.uid}>
              <button className="psearch-who" onClick={() => open(p)}>
                <PostAvatar name={p.name} photo={p.photoURL} />
                <span className="psearch-name">
                  <b>{p.username || p.name}</b>
                  <small>{p.username ? `${p.name} · ` : ''}{personLine(p)}</small>
                </span>
              </button>
              <button className={`people-follow ${followingSet.has(p.uid) ? 'is-on' : ''}`} onClick={() => onFollow(p.uid, p.name, p.username)}
                aria-label={followingSet.has(p.uid) ? t('Unfollow {name}', { name: p.name }) : t('Follow {name}', { name: p.name })}>{followingSet.has(p.uid) ? t('Following') : t('Follow')}</button>
            </li>
          ))}
        </ul>
      ) : (
        // ── Empty box: recent, then people with similar dreams ──
        <>
          {shownRecent.length > 0 && (
            <section className="psearch-section">
              <div className="psearch-section-head"><h2>{t('Recent')}</h2><button onClick={forgetAll}>{t('Clear all')}</button></div>
              <ul className="psearch-list">
                {shownRecent.map(p => (
                  <li key={p.uid}>
                    <button className="psearch-who" onClick={() => open(p)}>
                      <PostAvatar name={p.name} photo={p.photoURL} />
                      <span className="psearch-name"><b>{p.username || p.name}</b>{p.username && <small>{p.name}</small>}</span>
                    </button>
                    <button className="psearch-remove" onClick={() => forget(p.uid)} aria-label={t('Remove {name} from recent', { name: p.name })}><svg viewBox="0 0 24 24"><path d="M8 8l8 8M16 8l-8 8" /></svg></button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <SuggestedPeople me={me} dreams={dreams} blocked={blocked} followingSet={followingSet} onFollow={onFollow} onOpen={open} />
          <p className="psearch-note">{t('Only dreams people share with everyone count. Yours stay on your phone.')}</p>
        </>
      )}
    </div>
  )
}
