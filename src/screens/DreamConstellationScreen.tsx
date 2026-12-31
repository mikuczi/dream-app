import { useState, useMemo, useRef, useLayoutEffect, type CSSProperties } from 'react'
import './DreamConstellationScreen.css'
import type { Dream } from '../types/dream'
import { buildDreamMap, linksOf, sharedWith, markLabel, markName, MAP_MAX, type Mark } from '../lib/dreamMap'
import { dreamFace } from '../lib/dreamFace'
import { DreamMapCanvas, type MapView } from '../components/DreamMapCanvas'
import { DreamMapSpace } from '../components/DreamMapSpace'
import { MoodMark } from '../components/MoodMark'
import { DoorMark } from '../components/DoorMark'
import { whenTold } from '../lib/reading'
import { locale, t, plural } from '../lib/i18n'

interface DreamConstellationScreenProps {
  dreams: Dream[]
  /** The look they chose for their dream pictures: a dream without its own picture gets the app's one in that look */
  pictureStyle?: string
  onOpenDream: (dreamId: string) => void
  onBack: () => void
}

type Timeframe = '7d' | '30d' | 'all'

const TIMES: { id: Timeframe; label: string }[] = [
  { id: 'all', label: 'All time' }, { id: '30d', label: '30 days' }, { id: '7d', label: '7 days' },
]
const ALL_MOODS = ['peaceful', 'joyful', 'anxious', 'scary', 'strange'] as const
// The same words Patterns uses for each feeling
const MOOD_WORD: Record<string, string> = { peaceful: 'Peaceful', joyful: 'Joyful', anxious: 'Uneasy', scary: 'Frightening', strange: 'Strange' }

const wait = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const andList = (w: string[]) => (w.length < 2 ? w[0] ?? '' : `${w.slice(0, -1).join(', ')} ${t('and')} ${w[w.length - 1]}`)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const face = (url?: string): CSSProperties | undefined => (url ? { backgroundImage: `url("${url.replace(/"/g, '%22')}")` } : undefined)

const day = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })
/** A phone that could not draw the space once gets the flat map until the app starts again */
let flatHere = false

/**
 * The dream map: a space with time in it. The newest dream stands in front, older ones float back into the night,
 * and a thread of light runs through the dreams that share a theme. Tap a dream to see what it shares,
 * tap a theme to read what it may mean. Where the space can't be drawn, the same dreams lie on a flat map.
 */
export function DreamConstellationScreen({ dreams, pictureStyle, onOpenDream, onBack }: DreamConstellationScreenProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('all')
  const [moodFilter, setMoodFilter] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [theme, setTheme] = useState<string | null>(null)
  const [moved, setMoved] = useState(false)
  const [here, setHere] = useState(0)
  const [flat, setFlat] = useState(flatHere)
  const [tries, setTries] = useState(0)
  const [inset, setInset] = useState({ top: 300, bottom: 110 })
  const view = useRef<MapView>(null)
  const screen = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    let ds = dreams
    if (timeframe !== 'all') {
      const cutoff = Date.now() - (timeframe === '7d' ? 7 : 30) * 86400_000
      ds = ds.filter(d => new Date(d.createdAt).getTime() > cutoff)
    }
    if (moodFilter) ds = ds.filter(d => d.mood === moodFilter)
    return ds
  }, [dreams, timeframe, moodFilter])

  const map = useMemo(() => buildDreamMap(filtered), [filtered])
  const pictures = useMemo(() => map.nodes.map(n => dreamFace(n.dream, pictureStyle)), [map, pictureStyle])
  const at = picked ? map.nodes.findIndex(n => n.id === picked) : -1
  const selected = at >= 0 ? at : null
  const node = selected === null ? null : map.nodes[selected]
  const thread = useMemo(() => {
    const dreamsIn = theme ? map.nodes.map((n, i) => ({ n, i, mark: n.marks.find(m => m.key === theme) })).filter(x => x.mark) : []
    if (!theme || !dreamsIn.length) return null
    const moods = dreamsIn.map(x => x.n.dream.mood).filter(Boolean) as string[]
    const times = (m: string) => moods.filter(x => x === m).length
    const most = [...new Set(moods)].sort((a, b) => times(b) - times(a))[0]
    // What else is in at least two of these dreams
    const beside = new Map<string, { mark: Mark; n: number }>()
    dreamsIn.forEach(x => x.n.marks.forEach(m => { if (m.key !== theme) beside.set(m.key, { mark: m, n: (beside.get(m.key)?.n ?? 0) + 1 }) }))
    return {
      mark: dreamsIn[0].mark!, dreams: dreamsIn.map(x => x.i),
      mood: most && times(most) > 1 && times(most) * 2 >= moods.length ? most : null,
      beside: [...beside.values()].filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 2).map(x => x.mark),
      tone: Math.max(map.groups.find(g => g.mark.key === theme)?.tone ?? 0, 0),
    }
  }, [map, theme])
  const open = node ?? thread

  const links = useMemo(() => (selected === null ? [] : linksOf(map, selected)), [map, selected])
  const shared = useMemo(() => (selected === null ? [] : sharedWith(map, selected)), [map, selected])

  // The map keeps what matters between the words above and the tab bar (or the chosen dream's tile) below
  useLayoutEffect(() => {
    const measure = () => {
      const all = screen.current?.getBoundingClientRect()
      if (!all) return
      const top = open || moved ? 96 : Math.round((head.current?.getBoundingClientRect().bottom ?? all.top + 300) - all.top) - 18
      const bottom = open && sheet.current ? Math.round(all.bottom - sheet.current.getBoundingClientRect().top) + 10 : flat || moved ? 112 : 150
      setInset(was => (was.top === top && was.bottom === bottom ? was : { top, bottom }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    if (screen.current) watch.observe(screen.current)
    if (head.current) watch.observe(head.current)
    if (sheet.current) watch.observe(sheet.current)
    return () => watch.disconnect()
  }, [open, map, moved, flat])

  const linked = map.nodes.filter(n => n.degree > 0).length
  const stars = !map.scattered && map.nodes.some(n => n.group < 0)
  const lucid = map.nodes.some(n => n.dream.lucid)
  const count = plural(map.nodes.length, '{n} dream', '{n} dreams')
  const lede = map.nodes.length === 0 ? t('Nothing on the map yet.')
    : map.nodes.length === 1 ? t('One dream so far. Tell another and see what they share.')
    : linked === 0 ? `${count}. ${t('Nothing links them yet.')}`
    : `${count}, ${flat ? t('{n} share something. Tap one.', { n: linked }) : t('{n} share something. Tap a dream or a theme.', { n: linked })}`

  const shares = (() => {
    if (!node) return ''
    const words = shared.slice(0, 3).map(s => markName(s.mark))
    if (words.length) return plural(node.degree, 'Shares {tags} with one other dream.', 'Shares {tags} with {n} other dreams.', { tags: andList(words) })
    return t('Shares nothing with the others yet.')
  })()

  const choose = (index: number | null) => setPicked(index === null ? null : map.nodes[index]?.id ?? null)
  // Tapping the night puts away what was open; tapping a dream inside a theme keeps the theme behind it
  const tap = (index: number | null) => { choose(index); if (index === null) setTheme(null) }
  const reset = () => { setPicked(null); setTheme(null); setMoved(false) }
  // Choosing a dream is not moving the map: closing it brings the words back
  const whole = () => { view.current?.fit(); setMoved(false) }

  return (
    <div className={`cs-screen ${open || moved ? 'is-away' : ''}`} ref={screen}>
      {map.nodes.length > 0 && !flat && (
        <DreamMapSpace key={tries} ref={view} map={map} pictures={pictures} selected={selected} onSelect={tap} theme={thread ? theme : null} onTheme={key => { setPicked(null); setTheme(key) }}
          inset={inset} onMoved={setMoved} onHere={setHere} onFail={lost => { if (lost && tries < 2) setTries(tries + 1); else { flatHere = true; setFlat(true) } }}
          label={t('Your dreams in a space: the newest in front, older ones further back, a thread of light through each theme')} />
      )}
      {map.nodes.length > 0 && flat && (
        <DreamMapCanvas ref={view} map={map} pictures={pictures} selected={selected} onSelect={choose} inset={inset} onMoved={setMoved}
          label={t('Your dreams as doors, joined by the pictures they share')} />
      )}

      <button className="cs-back glass glass-circle" onClick={onBack} aria-label={t('Back')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
      </button>

      <header className="cs-head" ref={head} aria-hidden={open || moved ? true : undefined}>
        <p className="cs-eyebrow rise">{t('Dream map')}</p>
        <h1 className="cs-title rise" style={wait(60)}>
          {map.lead ? t('{what} keeps coming back.', { what: markLabel(map.lead.mark) }) : t('Dreams that share a picture.')}
        </h1>
        <p className="cs-lede rise" style={wait(120)}>{lede}</p>

        <div className="cs-chips rise" style={wait(180)} role="group" aria-label={`${t('When')}, ${t('How it felt')}`}>
          {TIMES.map(time => (
            <button key={time.id} className={`cs-chip ${timeframe === time.id ? 'is-on' : ''}`} aria-pressed={timeframe === time.id} tabIndex={open || moved ? -1 : 0}
              onClick={() => { setTimeframe(time.id); reset() }}>
              {t(time.label)}
            </button>
          ))}
          <i className="cs-chips-gap" aria-hidden="true" />
          {ALL_MOODS.map(m => {
            const on = moodFilter === m
            return (
              <button key={m} className={`cs-chip ${on ? 'is-on' : ''}`} aria-pressed={on} tabIndex={open || moved ? -1 : 0}
                onClick={() => { setMoodFilter(on ? null : m); reset() }}>
                <MoodMark mood={m} size={18} />{t(MOOD_WORD[m])}
              </button>
            )
          })}
        </div>
      </header>

      {map.nodes.length === 0 && (
        <div className="cs-empty rise">
          <DoorMark size={84} lit={false} />
          <p className="cs-empty-title">{t('No dreams here.')}</p>
          <p className="cs-empty-sub">
            {dreams.length === 0
              ? t('Tell a few dreams. The ones that share a picture find each other here.')
              : t('Nothing for this time and feeling. Try a longer time or another feeling.')}
          </p>
        </div>
      )}

      {map.nodes.length > 0 && !open && (
        <div className="cs-foot rise" style={wait(240)}>
          {flat ? (
            <p className="cs-key">
              {!moved && stars && <span><i className="cs-key-star" />{t('On its own')}</span>}
              {!moved && lucid && <span><i className="cs-key-dot" />{t('Lucid')}</span>}
              {!moved && filtered.length > MAP_MAX && <span>{t('Your newest {n} dreams', { n: MAP_MAX })}</span>}
            </p>
          ) : (
            <p className="cs-key">
              {moved && map.nodes[here] ? <span className="cs-now">{day(map.nodes[here].dream.createdAt)}</span>
                : map.nodes.length > 1 && <span>{t('Newest in front. Swipe up to go back in time.')}</span>}
            </p>
          )}
          {moved && <button className="cs-whole" onClick={whole}>{t('Whole map')}</button>}
        </div>
      )}

      {/* The same dreams as a list, for a screen reader or a keyboard: the picture above can't be read */}
      {map.nodes.length > 0 && (
        <ul className="cs-list">
          {map.nodes.map((n, i) => <li key={n.id}><button onClick={() => choose(i)}>{n.dream.title}</button></li>)}
        </ul>
      )}

      {thread && !node && (
        <div className={`cs-sheet cs-theme is-tone-${thread.tone}`} key={theme} ref={sheet} role="dialog" aria-label={markLabel(thread.mark)}>
          <div className="cs-sheet-top">
            <div className="cs-sheet-what">
              <p className="cs-sheet-when"><span><i className="cs-theme-light" />{plural(thread.dreams.length, 'In {n} dream', 'In {n} dreams')}{thread.dreams.length > 1 && `, ${t('from {a} to {b}', { a: day(map.nodes[thread.dreams[thread.dreams.length - 1]].dream.createdAt), b: day(map.nodes[thread.dreams[0]].dream.createdAt) })}`}</span></p>
              <p className="cs-sheet-title">{thread.mark.theme ? (thread.dreams.length > 1 ? thread.mark.theme.again : thread.mark.theme.once) : t('{what} keeps coming back.', { what: markLabel(thread.mark) })}</p>
            </div>
            <button className="cs-sheet-close" onClick={() => setTheme(null)} aria-label={t('Close')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          {(thread.mood || thread.beside.length > 0) && (
            <p className="cs-theme-facts">
              {thread.mood && <span><MoodMark mood={thread.mood} size={16} />{t('Mostly {mood}', { mood: t(MOOD_WORD[thread.mood] ?? thread.mood).toLowerCase() })}</span>}
              {thread.beside.length > 0 && <span>{t('Often with: {what}', { what: thread.beside.map(markName).join(', ') })}</span>}
            </p>
          )}
          {thread.mark.theme && <p className="cs-theme-means">{thread.mark.theme.means}</p>}
          <p className="cs-theme-ask">{thread.mark.theme ? thread.mark.theme.ask : t('What comes to mind first when you think of it?')}</p>
          <div className="cs-sheet-links" role="list" aria-label={t('The dreams it is in')}>
            {thread.dreams.slice(0, 12).map(i => (
              <button key={map.nodes[i].id} role="listitem" onClick={() => choose(i)}>
                <i className={pictures[i] ? '' : 'is-plain'} style={face(pictures[i])} />
                <span>{map.nodes[i].dream.title}<small>{day(map.nodes[i].dream.createdAt)}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}

      {node && (
        <div className="cs-sheet" key={node.id} ref={sheet} role="dialog" aria-label={node.dream.title}>
          <div className="cs-sheet-top">
            <i className={`cs-sheet-pic ${pictures[selected!] ? '' : 'is-plain'}`} style={face(pictures[selected!])} />
            <div className="cs-sheet-what">
              <p className="cs-sheet-when">
                {whenTold(node.dream.createdAt)}
                {node.dream.mood && <span><MoodMark mood={node.dream.mood} size={16} />{MOOD_WORD[node.dream.mood] ? t(MOOD_WORD[node.dream.mood]) : capital(node.dream.mood)}</span>}
                {node.dream.lucid && <span>{t('Lucid')}</span>}
              </p>
              <p className="cs-sheet-title">{node.dream.title}</p>
            </div>
            <button className="cs-sheet-close" onClick={() => setPicked(null)} aria-label={t('Close')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <p className="cs-sheet-shares">{shares}</p>

          {links.length > 0 && (
            <div className="cs-sheet-links" role="list" aria-label={t('Linked dreams')}>
              {links.slice(0, 12).map(({ link, other }) => (
                <button key={link.id} role="listitem" onClick={() => choose(other)}>
                  <i className={pictures[other] ? '' : 'is-plain'} style={face(pictures[other])} />
                  <span>{map.nodes[other].dream.title}<small>{link.shared.slice(0, 2).map(markName).join(', ')}</small></span>
                </button>
              ))}
            </div>
          )}

          <button className="btn-quiet" onClick={() => { onOpenDream(node.id); setPicked(null) }}>{t('Open dream')}</button>
        </div>
      )}
    </div>
  )
}
