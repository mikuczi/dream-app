import { Capacitor } from '@capacitor/core'
import { useMemo, useState, type CSSProperties, type PointerEvent } from 'react'
import './PatternsScreen.css'
import type { Dream } from '../types/dream'
import type { ActiveView } from '../components/BottomBar'
import { MoodMark } from '../components/MoodMark'
import { TwinDoors } from '../components/TwinDoors'
import { nightPicture } from '../data/pictureStyles'
import { DoorMark } from '../components/DoorMark'
import { Words } from '../components/Glyphs'
import { ownWords, readLastDreams, returning, told, whenTold, type Returning, type Told } from '../lib/reading'
import { inWords, type Twin } from '../lib/twin'
import { FREE_PATTERN_DAYS } from '../lib/plan'
import { getMoonPhase } from '../utils/astro'
import { buildConstellation } from '../utils/dreamConstellation'
import { t, plural, locale } from '../lib/i18n'

interface PatternsScreenProps {
  dreams: Dream[]
  /** The look they chose for their dream pictures */
  pictureStyle?: string
  /** Dreams from before the free 30 days, which these patterns leave out */
  older: number
  /** Left out while there is nothing to buy */
  onPlan?: () => void
  /** null: twins aren't offered (someone under 18) */
  twin: { found: Twin | null; on: boolean; pictures: string[] } | null
  onTwin: () => void
  onOpen: (view: ActiveView) => void
  onOpenDream: (dream: Dream) => void
  onSearch: () => void
  onRecord: () => void
}

// Not finished, so not offered. "Ask your dreams" answers with a few fixed sentences: hidden everywhere (Miki,
// 28 Dec 2026) until it really answers. Nothing is ever saved to Drafts: hidden in the iPhone app (App Review 2.1).
const UNFINISHED: string[] = Capacitor.isNativePlatform() ? ['ask', 'drafts'] : ['ask']
const MORE = ([
  { view: 'ask', label: 'Ask your dreams' }, { view: 'search', label: 'Search' },
  { view: 'symbols', label: 'Symbols' }, { view: 'characters', label: 'People' },
  { view: 'places', label: 'Places' }, { view: 'insights', label: 'Dictionary' },
  { view: 'digest', label: 'Digest' }, { view: 'gallery', label: 'Gallery' },
  { view: 'collections', label: 'Collections' }, { view: 'bookmarks', label: 'Bookmarks' },
  { view: 'drafts', label: 'Drafts' }, { view: 'library', label: 'Library' },
] as { view: ActiveView | 'search'; label: string }[]).filter(l => !UNFINISHED.includes(l.view))

const MOOD_WORD: Record<string, string> = { peaceful: 'Peaceful', joyful: 'Joyful', anxious: 'Uneasy', scary: 'Frightening', strange: 'Strange' }
const wait = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const pictureOf = (told: Told, lead?: string, style?: string) => nightPicture((told.found.find(f => f.theme.id === lead) ?? told.found[0])?.theme.picture ?? 'bed', style)
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** The last seven dreams as doors. The ones with the returning picture in them are lit. */
function Doors({ last, lead, open, style, onPick }: { last: Told[]; lead?: string; open: number; style?: string; onPick: (i: number) => void }) {
  // The doors are narrow, so a finger anywhere on the row opens the nearest one
  function pick(e: PointerEvent<HTMLDivElement>) {
    let best = open, gap = Infinity
    ;[...e.currentTarget.children].forEach((el, i) => {
      const r = el.getBoundingClientRect(), d = Math.max(r.left - e.clientX, e.clientX - r.right, 0)
      if (d < gap) { gap = d; best = i }
    })
    if (best !== open) onPick(best)
  }
  return (
    <div className="pt-doors" onPointerDown={pick}>
      {last.map((one, i) => (
        <button key={one.dream.id} aria-pressed={i === open} aria-label={`${whenTold(one.dream.createdAt)}: ${one.dream.title}`}
          className={`${i === open ? 'is-open' : ''} ${!lead || one.found.some(f => f.theme.id === lead) ? 'is-lit' : ''}`}
          style={{ backgroundImage: `url(${pictureOf(one, lead, style)})` }} onClick={e => { if (e.detail === 0) onPick(i) }} />
      ))}
    </div>
  )
}

function Moon({ now }: { now: Date }) {
  const { phase, illumination: k } = getMoonPhase(now)
  const soon = getMoonPhase(new Date(now.getTime() + 36e5)).illumination
  const waxing = soon > k, r = 30
  // Walk forward to the next time it stops growing
  let full = now.getTime(), last = -1
  for (let at = now.getTime() - 12 * 36e5; ; at += 6 * 36e5) {
    const lit = getMoonPhase(new Date(at)).illumination
    if (lit < last && last > 0.9) { full = at - 6 * 36e5; break }
    last = lit
  }
  const night = new Date(full)
  return (
    <div className="pt-tile">
      <svg className="pt-moon" viewBox="-32 -32 64 64" aria-hidden="true">
        <circle r={r} />
        <path d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r * Math.abs(1 - 2 * k)} ${r} 0 0 ${k < 0.5 ? 0 : 1} 0 ${-r}`} transform={waxing ? undefined : 'scale(-1 1)'} />
      </svg>
      <p className="pt-tile-name">{t('Moon tonight')}</p>
      <p className="pt-tile-say">{t(phase)}</p>
      <p className="pt-tile-sub">{sameDay(night, now) ? t('Full tonight') : t('Full around {date}', { date: night.toLocaleDateString(locale() === 'pl-PL' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' }) })}</p>
    </div>
  )
}

function DreamMap({ dreams, onOpen }: { dreams: Dream[]; onOpen: () => void }) {
  const map = useMemo(() => {
    const { nodes, edges } = buildConstellation(dreams)
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y)
    const x0 = Math.min(...xs), y0 = Math.min(...ys), s = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1)
    const at = new Map(nodes.map(n => [n.id, { x: 6 + ((n.x - x0) / s) * 88, y: 6 + ((n.y - y0) / s) * 88, big: n.connectionCount > 1 }]))
    return { at, edges, w: 12 + ((Math.max(...xs) - x0) / s) * 88, h: 12 + ((Math.max(...ys) - y0) / s) * 88 }
  }, [dreams])
  const links = map.edges.length
  return (
    <button className="pt-tile" onClick={onOpen}>
      <svg className="pt-map" viewBox={`0 0 ${map.w} ${map.h}`} aria-hidden="true">
        {map.edges.map(e => { const a = map.at.get(e.fromId)!, b = map.at.get(e.toId)!; return <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> })}
        {[...map.at.entries()].map(([id, n]) => <circle key={id} cx={n.x} cy={n.y} r={n.big ? 4.2 : 2.8} />)}
      </svg>
      <p className="pt-tile-name">{t('Dream map')}</p>
      <p className="pt-tile-say">{links === 0 ? t('No links yet') : plural(links, '{n} link', '{n} links')}</p>
      <p className="pt-tile-sub">{t('Dreams that share a picture')}</p>
    </button>
  )
}

function Nights({ dreams, now, onOpen }: { dreams: Dream[]; now: Date; onOpen: () => void }) {
  const nights = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13 + i)
    return dreams.some(d => sameDay(new Date(d.createdAt), day))
  })
  const n = nights.filter(Boolean).length
  return (
    <button className="pt-tile" onClick={onOpen}>
      <span className="pt-nights" aria-hidden="true">{nights.map((lit, i) => <i key={i} className={lit ? 'is-lit' : ''} style={wait(500 + i * 35)} />)}</span>
      <p className="pt-tile-name">{t('Last 14 nights')}</p>
      <p className="pt-tile-say">{t('{n} remembered', { n })}</p>
      <p className="pt-tile-sub">{nights[13] ? t('Last night too') : t('Not last night')}</p>
    </button>
  )
}

function Felt({ last, onOpen }: { last: Told[]; onOpen: () => void }) {
  const moods = last.map(t => t.dream.mood).filter(Boolean) as string[]
  const count = (m: string) => moods.filter(x => x === m).length
  const most = [...new Set(moods)].sort((a, b) => count(b) - count(a))[0]
  const clear = most && count(most) > 1
  return (
    <button className="pt-tile" onClick={onOpen}>
      <span className="pt-felt" aria-hidden="true">{moods.length ? moods.map((m, i) => <span key={i} className={m === most && clear ? 'is-most' : ''}><MoodMark mood={m} size={22} /></span>) : <MoodMark size={22} />}</span>
      <p className="pt-tile-name">{t('How they felt')}</p>
      <p className="pt-tile-say">{!moods.length ? t('You didn’t say') : clear ? t('Mostly {mood}', { mood: t(MOOD_WORD[most]).toLowerCase() }) : moods.length === 1 ? t(MOOD_WORD[moods[0]]) : t('All over the place')}</p>
      <p className="pt-tile-sub">{moods.length ? t('Last time: {mood}', { mood: t(MOOD_WORD[moods[moods.length - 1]]).toLowerCase() }) : t('Name the feeling out loud')}</p>
    </button>
  )
}

function Came({ r, open, style, onToggle, onOpenDream }: { r: Returning; open: boolean; style?: string; onToggle: () => void; onOpenDream: (d: Dream) => void }) {
  const n = r.in.length
  return (
    <li className={open ? 'is-open' : ''}>
      <button className="pt-came-head" aria-expanded={open} onClick={onToggle}>
        <i style={{ backgroundImage: `url(${nightPicture(r.theme.picture, style)})` }} />
        <span>{r.theme.label}<small>{n === 1 ? t('Once') : plural(n, 'In {n} dream', 'In {n} dreams')}</small></span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="pt-came-body">
          <p className="pt-came-line">{n > 1 ? r.theme.again : r.theme.once}</p>
          <p>{r.theme.means}</p>
          <p className="pt-came-ask">{r.theme.ask}</p>
          {r.in.slice(0, 3).map(one => (
            <button key={one.dream.id} className="pt-quote" onClick={() => onOpenDream(one.dream)}>
              “{ownWords(one, r.theme)}”<small>{one.dream.title}, {whenTold(one.dream.createdAt).replace(/^(On|Last)/, w => w.toLowerCase())}</small>
            </button>
          ))}
        </div>
      )}
    </li>
  )
}

/** Only shown when the free plan leaves something out */
function Older({ n, onPlan }: { n: number; onPlan?: () => void }) {
  if (n <= 0) return null
  return (
    <p className="pt-older">
      {t('Free patterns look at your last {days} days.', { days: FREE_PATTERN_DAYS })} {plural(n, 'One older dream is still in your journal.', '{n} older dreams are still in your journal.')}
      {onPlan && <button onClick={onPlan}>{t('See Premium')}</button>}
    </p>
  )
}

export function PatternsScreen({ dreams, pictureStyle, older, onPlan, twin, onTwin, onOpen, onOpenDream, onSearch, onRecord }: PatternsScreenProps) {
  const now = useMemo(() => new Date(), [])
  const list = useMemo(() => told(dreams), [dreams])
  const reading = useMemo(() => readLastDreams(dreams, now), [dreams, now])
  const lead = reading?.lead?.theme
  const others = useMemo(() => returning(list.slice(0, 30)).filter(r => r.theme.id !== lead?.id).slice(0, 5), [list, lead])
  const first = reading ? (lead ? reading.last.map(t => t.found.some(f => f.theme.id === lead.id)).lastIndexOf(true) : reading.last.length - 1) : 0
  const [picked, setPicked] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  if (!reading) {
    return (
      <div className="patterns-screen">
        <div className="pt-scroll pt-none">
          <DoorMark size={84} lit={false} />
          <h1>{t('Nothing to read yet.')}</h1>
          <p>{t('Tell a dream in the morning and this page tells you what it might mean. After a few nights it starts to notice what comes back.')}</p>
          <button className="btn-primary" onClick={onRecord}>{t('Tell a dream')}</button>
          <Older n={older} onPlan={onPlan} />
        </div>
      </div>
    )
  }

  const at = reading.last.findIndex(t => t.dream.id === picked)
  const open = at >= 0 ? at : first
  const now7 = reading.last[open]
  const n = reading.last.length
  const ready = list.map(t => t.dream)

  return (
    <div className="patterns-screen">
      <div className="pt-scroll">
        <section className="pt-reading">
          <p className="pt-since rise">{n === 1 ? t('Your last dream') : t('Your last {n} dreams, since {since}', { n, since: reading.since })}</p>
          <h1><Words text={reading.headline} start={80} /></h1>

          <div className="rise" style={wait(320)}>
            <Doors last={reading.last} lead={lead?.id} open={open} style={pictureStyle} onPick={i => setPicked(reading.last[i].dream.id)} />
            <button className="pt-quote pt-quote-main" key={now7.dream.id} onClick={() => onOpenDream(now7.dream)}>
              “{ownWords(now7, now7.found.some(f => f.theme.id === lead?.id) ? lead : now7.found[0]?.theme)}”
              <small>{now7.dream.title}, {whenTold(now7.dream.createdAt).replace(/^(On|Last)/, w => w.toLowerCase())}</small>
            </button>
          </div>

          <div className="rise" style={wait(460)}>
            {reading.facts && <p className="pt-facts">{reading.facts}</p>}
            <p className="pt-means">{reading.means}</p>
            {reading.ask && <p className="pt-ask">{reading.ask}</p>}
          </div>

          {reading.take.length > 0 && (
            <div className="pt-carry rise" style={wait(560)}>
              <div><h2>{t('Take with you')}</h2><ul>{reading.take.map(x => <li key={x}>{x}</li>)}</ul></div>
              <div><h2>{t('Leave there')}</h2><ul>{reading.leave.map(x => <li key={x}>{x}</li>)}</ul></div>
            </div>
          )}
        </section>

        <div className="pt-grid rise" style={wait(640)}>
          {twin && (
            <button className="pt-tile pt-tile-twin" onClick={onTwin}>
              <span>
                <span className="pt-tile-name">{t('Dream twin')}</span>
                <span className="pt-twin-say">{twin.found ? t('{name} also dreams of {what}.', { name: twin.found.name, what: inWords(twin.found.shared.slice(0, 2)) }) : t('Somebody out there dreams like you.')}</span>
                <span className="pt-twin-go">{twin.found ? t('Meet them') : twin.on ? t('Look again') : t('Find my twin')}</span>
              </span>
              <TwinDoors height={132} pictureStyle={pictureStyle} state={twin.found ? 'met' : 'alone'} shows={twin.found?.shared[0] ?? twin.pictures[0]} />
            </button>
          )}
          <Felt last={reading.last} onOpen={() => onOpen('dashboard')} />
          <Nights dreams={ready} now={now} onOpen={() => onOpen('me')} />
          <Moon now={now} />
          <DreamMap dreams={ready} onOpen={() => onOpen('constellation')} />
        </div>

        {others.length > 0 && (
          <section className="pt-came">
            <h2>{t('What else was there')}</h2>
            <ul>{others.map(r => <Came key={r.theme.id} r={r} open={openId === r.theme.id} style={pictureStyle} onToggle={() => setOpenId(o => (o === r.theme.id ? null : r.theme.id))} onOpenDream={onOpenDream} />)}</ul>
          </section>
        )}

        <Older n={older} onPlan={onPlan} />

        <nav className="pt-more" aria-label={t('More')}>
          <h2>{t('Look closer')}</h2>
          <div>{MORE.map(l => <button key={l.view} onClick={() => (l.view === 'search' ? onSearch() : onOpen(l.view))}>{t(l.label)}</button>)}</div>
        </nav>
      </div>
    </div>
  )
}
