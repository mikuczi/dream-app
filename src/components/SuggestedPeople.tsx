import { useEffect, useMemo, useState } from 'react'
import '../screens/PeopleScreen.css'
import '../screens/PeopleSearchScreen.css'
import './DreamPost.css'
import { PostAvatar } from './DreamPost'
import { suggestionLine, topThemes, type SimilarPerson } from '../lib/people'
import { suggestForMe } from '../lib/peopleSearch'
import type { Dream } from '../types/dream'
import { t } from '../lib/i18n'

interface Props {
  me: string
  dreams: Dream[]
  blocked: Set<string>
  followingSet: Set<string>
  onFollow: (uid: string, name: string, username: string) => void
  onOpen: (p: SimilarPerson) => void
  title?: string
  max?: number
}

/** "Suggested for you": people from the app, shown right away, each with a Follow button */
export function SuggestedPeople({ me, dreams, blocked, followingSet, onFollow, onOpen, title, max = 12 }: Props) {
  const [list, setList] = useState<SimilarPerson[] | null>(null)
  const myThemes = useMemo(() => topThemes(dreams, 5), [dreams])
  const blockedKey = [...blocked].sort().join(',')

  useEffect(() => {
    let live = true
    // People already followed stay out of the first list, but someone just followed stays on it with "Following"
    suggestForMe(myThemes, me, new Set([...blocked, ...followingSet]), max)
      .then(s => { if (live) setList(s) })
      .catch(() => { if (live) setList([]) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, myThemes.join(','), blockedKey])

  if (list && list.length === 0) return null

  return (
    <section className="psearch-section suggested">
      <div className="psearch-section-head"><h2>{title ?? t('Suggested for you')}</h2></div>
      <ul className="psearch-list">
        {list === null
          ? [0, 1, 2, 3].map(i => <li key={i} className="is-loading" aria-hidden="true"><span className="post-avatar" /><span className="psearch-name"><b /><small /></span></li>)
          : list.map(p => {
            const on = followingSet.has(p.uid)
            return (
              <li key={p.uid}>
                <button className="psearch-who" onClick={() => onOpen(p)}>
                  <PostAvatar name={p.name} photo={p.photoURL} />
                  <span className="psearch-name">
                    <b>{p.username || p.name}</b>
                    <small className={p.shared.length ? 'is-why' : undefined}>{p.username ? `${p.name} · ` : ''}{suggestionLine(p)}</small>
                  </span>
                </button>
                <button className={`people-follow ${on ? 'is-on' : ''}`} onClick={() => onFollow(p.uid, p.name, p.username)} aria-label={on ? t('Unfollow {name}', { name: p.name }) : t('Follow {name}', { name: p.name })}>{on ? t('Following') : t('Follow')}</button>
              </li>
            )
          })}
      </ul>
    </section>
  )
}
