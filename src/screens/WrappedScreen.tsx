import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './WrappedScreen.css'
import type { Dream, DreamMood } from '../types/dream'
import { buildWrapped, cardsFor, num, themePicture, MONTHS, type CardId, type Wrapped } from '../lib/wrapped'
import { renderWrappedImage, wrappedTitle } from '../lib/wrappedImage'
import { WrappedLights, type WrappedLightsHandle } from '../components/WrappedLights'

interface Props {
  /** The person's own journal. Nothing else is counted. */
  dreams: Dream[]
  /** The look they chose for their dream pictures */
  pictureStyle?: string
  onRecord: () => void
  onBack: () => void
}

const MOOD_WORD: Record<DreamMood, string> = { peaceful: 'Peaceful', joyful: 'Joyful', anxious: 'Uneasy', scary: 'Frightening', strange: 'Strange' }

const LEAVE_MS = 450
/** Longer than this is holding, not tapping */
const HOLD_MS = 350
/** The ones with more to read stay longer */
const STAY_MS: Partial<Record<CardId, number>> = { intro: 6000, cast: 9000, themes: 8500, pictures: 8500 }

const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`

export function WrappedScreen({ dreams, pictureStyle, onRecord, onBack }: Props) {
  const w = useMemo(() => buildWrapped(dreams), [dreams])
  const cards = useMemo(() => cardsFor(w), [w])
  // The card we came from stays a moment, so its words fade while its lights are already on their way
  const [{ at, from }, setScene] = useState<{ at: number; from: number | null }>({ at: 0, from: null })
  const [shared, setShared] = useState<{ url: string; file: File } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const touch = useRef<{ x: number; y: number } | null>(null)
  const lights = useRef<WrappedLightsHandle>(null)
  const section = useRef<HTMLElement>(null)
  const fill = useRef<HTMLElement>(null)
  const held = useRef(false)
  const downAt = useRef(0)
  const stopped = useRef(false)
  stopped.current = Boolean(shared) || busy
  const pictures = useMemo(() => [...new Set([...w.pictures.map(p => p.url), themePicture(w.themes[0], pictureStyle)])], [w, pictureStyle])

  const go = (step: number) => setScene(s => {
    const next = Math.max(0, Math.min(cards.length - 1, s.at + step))
    return next === s.at ? s : { at: next, from: s.at }
  })

  useLayoutEffect(() => { if (section.current) lights.current?.goTo(section.current) }, [at])

  useEffect(() => {
    if (from === null) return
    const t = setTimeout(() => setScene(s => ({ ...s, from: null })), LEAVE_MS)
    return () => clearTimeout(t)
  }, [at, from])

  // It walks on by itself, like a story. Hold to stay; with less motion it waits for a tap.
  useEffect(() => {
    if (at >= cards.length - 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const long = STAY_MS[cards[at]] ?? 7500
    let raf = 0, last = 0, spent = 0
    const tick = (t: number) => {
      if (last && !held.current && !stopped.current) spent += Math.min(t - last, 100)
      last = t
      if (fill.current) fill.current.style.transform = `scaleX(${Math.min(1, spent / long)})`
      if (spent >= long) go(1)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [at, cards]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (shared) URL.revokeObjectURL(shared.url) }, [shared])

  function tap(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, a') || performance.now() - downAt.current > HOLD_MS) return
    const r = e.currentTarget.getBoundingClientRect()
    go(e.clientX - r.left < r.width / 3 ? -1 : 1)
  }

  function swipeStart(e: React.TouchEvent) { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
  function swipeEnd(e: React.TouchEvent) {
    const s = touch.current; touch.current = null
    if (!s) return
    const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); go(dx < 0 ? 1 : -1) }
    else if (dy > 120 && Math.abs(dy) > Math.abs(dx)) onBack()
  }

  async function share() {
    setBusy(true); setProblem('')
    try {
      const blob = await renderWrappedImage(w, pictureStyle)
      const file = new File([blob], `dreams-wrapped-${w.year ?? 'so-far'}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: wrappedTitle(w) }); return }
        catch (err) { if ((err as Error).name === 'AbortError') return }
      }
      setShared({ url: URL.createObjectURL(blob), file })
    } catch {
      setProblem('The picture didn’t come out. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  // On top of everything, tab bar and bell included
  return createPortal(
    <div className="wrapped" onClick={tap} onTouchStart={swipeStart} onTouchEnd={swipeEnd}
      onPointerDown={() => { held.current = true; downAt.current = performance.now() }}
      onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }} onPointerLeave={() => { held.current = false }}>
      <WrappedLights ref={lights} pictures={pictures} />
      <div className="wrapped-bars" aria-hidden="true">
        {cards.map((c, i) => <span key={c} className={i < at || at === cards.length - 1 ? 'is-done' : ''}>{i === at && at < cards.length - 1 && <i ref={fill} />}</span>)}
      </div>
      <button className="wrapped-close" onClick={onBack} aria-label="Close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>

      {[from, at].map((i, n) => i !== null && (
        <section key={cards[i]} ref={n === 1 ? section : undefined} className={`wrapped-card is-${cards[i]} ${n === 0 ? 'is-leaving' : ''}`} aria-live={n === 1 ? 'polite' : undefined} aria-hidden={n === 0 || undefined}>
          <Card id={cards[i]} w={w} pictureStyle={pictureStyle} onRecord={onRecord} onShare={share} busy={busy} problem={problem} onDone={onBack} />
        </section>
      ))}

      {shared && (
        <div className="wrapped-saved" onClick={e => { e.stopPropagation(); setShared(null) }}>
          <img src={shared.url} alt={wrappedTitle(w)} onClick={e => e.stopPropagation()} />
          <p>Press and hold the picture to save it, then add it to your story.</p>
          <a className="btn-quiet" href={shared.url} download={shared.file.name} onClick={e => e.stopPropagation()}>Download picture</a>
        </div>
      )}
    </div>,
    document.body,
  )
}

/** A headline said word by word */
function Said({ children }: { children: string }) {
  return (
    <h1 aria-label={children}>
      {children.split(' ').map((word, i) => <span key={i} aria-hidden="true" style={{ animationDelay: `calc(var(--after) + ${(0.45 + i * 0.11).toFixed(2)}s)` }}>{word} </span>)}
    </h1>
  )
}

/** A number that counts up to itself, slower towards the end */
function Big({ n }: { n: number }) {
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [shown, setShown] = useState(still ? n : 0)
  useEffect(() => {
    if (still) return
    const start = performance.now() + 350
    let raf = 0
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / 1600))
      setShown(Math.round(n * (1 - (1 - p) ** 4)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [n, still])
  return <p className="wrapped-big" aria-label={num(n)}><span aria-hidden="true">{num(shown)}</span></p>
}

/** A place for a light. The lights themselves are drawn by WrappedLights. */
function Spot({ glow, water, round, picture, style }: { glow?: number; water?: number; round?: number; picture?: string; style?: React.CSSProperties }) {
  return <i data-light="" data-glow={glow} data-water={water} data-round={round} data-picture={picture} style={style} />
}

function Card({ id, w, pictureStyle, onRecord, onShare, busy, problem, onDone }: {
  id: CardId; w: Wrapped; pictureStyle?: string; onRecord: () => void; onShare: () => void; busy: boolean; problem: string; onDone: () => void
}) {
  const when = w.year ? `in ${w.year}` : 'so far'
  switch (id) {
    case 'intro':
      if (w.dreams === 0) return (
        <>
          <div className="wrapped-stage is-door"><Spot glow={0.3} water={1} /></div>
          <p className="wrapped-label">Dreams wrapped</p>
          <Said>Nothing to wrap yet.</Said>
          <p className="wrapped-text">Tell one dream and this starts counting. It only ever uses what you say.</p>
          <button className="btn-primary" onClick={onRecord}>Record a dream</button>
        </>
      )
      return (
        <>
          <div className="wrapped-stage is-door"><Spot water={1} /></div>
          <p className="wrapped-label">Dreams wrapped</p>
          <Said>{w.year ? `Your ${w.year}, told in dreams.` : 'Your dreams, so far.'}</Said>
          <p className="wrapped-text">Everything here comes from your own journal. Hold to stay a little longer.</p>
        </>
      )

    // The door splits into twelve, one for each month
    case 'count': {
      const most = Math.max(...w.months, 1)
      return (
        <>
          <div className="wrapped-stage is-months">
            {w.year
              ? w.months.map((n, i) => <span key={i} className={n ? 'is-lit' : ''}><Spot glow={n ? 1 : 0.14} style={{ height: n ? `${24 + 76 * (n / most)}%` : '12%' }} /><small aria-label={`${MONTHS[i]}: ${n}`}>{MONTHS[i][0]}</small></span>)
              : Array.from({ length: Math.min(w.dreams, 14) }, (_, i) => <span key={i}><Spot style={{ height: '60%' }} /></span>)}
          </div>
          <p className="wrapped-label">You came back and told it</p>
          <Big n={w.dreams} />
          <h2>{w.dreams === 1 ? 'dream' : 'dreams'} {when}</h2>
          <p className="wrapped-text">On {plural(w.nights, 'night', 'different nights')}.{w.busiestMonth && ` ${w.busiestMonth.month} was the busiest, with ${plural(w.busiestMonth.dreams, 'dream', 'dreams')}.`}</p>
        </>
      )
    }

    // The months lie down and become lines of writing, one for each dream
    case 'words': {
      const most = Math.max(...w.lines.map(l => l.words), 1)
      return (
        <>
          <div className="wrapped-stage is-lines">
            {w.lines.map((l, i) => <Spot key={i} glow={l.longest ? 1 : 0.32} round={3} style={{ width: `${14 + 86 * (l.words / most)}%` }} />)}
          </div>
          <p className="wrapped-label">Out loud</p>
          <Big n={w.words} />
          <h2>{w.words === 1 ? 'word' : 'words'}</h2>
          <p className="wrapped-text">
            About {plural(w.minutes, 'minute', 'minutes')} if you said them all again, at an easy pace.
            {w.longest && w.dreams > 1 && <> The bright line is your longest: “{w.longest.title}”, {plural(w.longest.words, 'word', 'words')}.</>}
          </p>
        </>
      )
    }

    // The lines stand up again, as the pictures made from the dreams
    case 'pictures':
      return (
        <>
          <div className={`wrapped-stage is-pictures has-${w.pictures.length <= 3 ? 'one' : w.pictures.length === 4 ? 'four' : w.pictures.length <= 6 ? 'two' : 'three'}`}>
            {w.pictures.map(p => <Spot key={p.url} picture={p.url} />)}
          </div>
          <p className="wrapped-label">What you saw</p>
          <Said>Your words, as pictures.</Said>
          <p className="wrapped-text">{w.clearest ? `The clearest was “${w.clearest.title}”.` : `The latest is “${w.pictures[w.pictures.length - 1].title}”.`}</p>
        </>
      )

    // One of them comes closer
    case 'themes': {
      const lead = w.themes[0]
      return (
        <>
          <div className="wrapped-stage is-picture"><Spot picture={themePicture(lead, pictureStyle)} water={0.8} /></div>
          <p className="wrapped-label">What came back most</p>
          <Said>{lead.item.label}</Said>
          <ol className="wrapped-list">
            {w.themes.map(t => <li key={t.item.id}><span>{t.item.label}</span><b>{plural(t.count, 'dream', 'dreams')}</b></li>)}
          </ol>
        </>
      )
    }

    // It breaks up into everyone who was there, taller the more often they came
    case 'cast': {
      const most = Math.max(...[...w.people, ...w.places].map(p => p.count))
      const row = (p: { item: string; count: number }) => (
        <li key={p.item}><em><Spot style={{ height: `${36 + 64 * (p.count / most)}%` }} /></em><span>{p.item}</span><b>{plural(p.count, 'dream', 'dreams')}</b></li>
      )
      return (
        <>
          <p className="wrapped-label">Who was there, and where</p>
          {w.people.length > 0 && <><h3>People and creatures</h3><ol className="wrapped-cast">{w.people.map(row)}</ol></>}
          {w.places.length > 0 && <><h3>Places</h3><ol className="wrapped-cast">{w.places.map(row)}</ol></>}
        </>
      )
    }

    // Everyone lies down as a feeling
    case 'moods': {
      const most = w.moods[0].count
      return (
        <>
          <p className="wrapped-label">How it felt</p>
          <Said>{`Mostly ${MOOD_WORD[w.moods[0].item].toLowerCase()}.`}</Said>
          <ul className="wrapped-moods">
            {w.moods.map((m, i) => (
              <li key={m.item}>
                <span>{MOOD_WORD[m.item]}</span><b>{num(m.count)}</b>
                <Spot glow={i ? 0.45 : 1} round={3} style={{ width: `${Math.max(4, (m.count / most) * 100)}%` }} />
              </li>
            ))}
          </ul>
          {w.withMood < w.dreams && <p className="wrapped-text is-small">From the {plural(w.withMood, 'dream', 'dreams')} you gave a feeling.</p>}
        </>
      )
    }

    // The feelings gather into one door, and the same door behind it, again and again
    case 'again': {
      const r = w.recurring!
      const lead = w.themes.find(t => t.item.id === r.theme?.id)
      return (
        <>
          <div className="wrapped-stage is-again">
            {Array.from({ length: Math.max(2, Math.min(r.dreams, 5)) }, (_, i) => <Spot key={i} glow={[1, 0.6, 0.38, 0.24, 0.14][i]} water={i ? 0 : 0.8} picture={lead && themePicture(lead, pictureStyle)} />)}
          </div>
          <p className="wrapped-label">It came back</p>
          <Said>{r.theme ? r.theme.again : 'One dream kept returning.'}</Said>
          <p className="wrapped-text">{r.theme ? `${r.theme.label} was in ${plural(r.dreams, 'dream', 'dreams')} ${when}.` : `You marked ${plural(r.dreams, 'dream', 'dreams')} as coming back.`}</p>
          {r.theme && <p className="wrapped-text is-small">{r.theme.ask}</p>}
        </>
      )
    }

    // They step out from behind each other: one for every night
    case 'streak': {
      const nights = Math.max(w.bestStreak, 1)
      return (
        <>
          <div className="wrapped-stage is-nights">{Array.from({ length: Math.min(nights, 14) }, (_, i) => <Spot key={i} water={1} />)}</div>
          <p className="wrapped-label">Your best run</p>
          <Big n={nights} />
          <h2>{w.bestStreak > 1 ? 'nights in a row' : 'night at a time'}</h2>
          {w.lucid > 0 && <p className="wrapped-text">{plural(w.lucid, 'lucid dream', 'lucid dreams')}: you knew you were dreaming.</p>}
        </>
      )
    }

    // All of them become one tall door
    case 'type':
      return (
        <>
          <div className="wrapped-stage is-tall"><Spot water={1} /></div>
          <p className="wrapped-label">Your dream type</p>
          <Said>{w.personality.name}</Said>
          <p className="wrapped-text">{w.personality.line}</p>
        </>
      )

    case 'summary':
      return (
        <>
          <div className="wrapped-stage is-summary">
            <Spot picture={themePicture(w.themes[0], pictureStyle)} water={0.8} />
            {w.dreams >= 3 && <p><small>Dream type</small>{w.personality.name}</p>}
          </div>
          <Said>{wrappedTitle(w)}</Said>
          <dl className="wrapped-sums">
            <div><dt>{num(w.dreams)}</dt><dd>{w.dreams === 1 ? 'dream told' : 'dreams told'}</dd></div>
            <div><dt>{num(w.words)}</dt><dd>words</dd></div>
            <div><dt>{num(Math.max(w.bestStreak, 1))}</dt><dd>{w.bestStreak > 1 ? 'nights in a row' : 'night, best run'}</dd></div>
            <div><dt>{w.themes[0]?.item.label ?? num(w.nights)}</dt><dd>{w.themes[0] ? 'came back most' : (w.nights === 1 ? 'night' : 'nights')}</dd></div>
          </dl>
          <button className="btn-primary" onClick={onShare} disabled={busy}>{busy ? 'Making the picture…' : 'Share to your story'}</button>
          <button className="wrapped-done" onClick={onDone}>Done</button>
          {problem && <p className="wrapped-text is-small" role="alert">{problem}</p>}
        </>
      )
  }
}
