import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './WrappedScreen.css'
import type { Dream, DreamMood } from '../types/dream'
import { buildWrapped, cardsFor, num, MONTHS, type CardId, type Wrapped } from '../lib/wrapped'
import { renderWrappedImage, wrappedTitle } from '../lib/wrappedImage'
import { DoorMark } from '../components/DoorMark'
import { MoodMark } from '../components/MoodMark'

interface Props {
  /** The person's own journal. Nothing else is counted. */
  dreams: Dream[]
  onRecord: () => void
  onBack: () => void
}

const MOOD_WORD: Record<DreamMood, string> = { peaceful: 'Peaceful', joyful: 'Joyful', anxious: 'Uneasy', scary: 'Frightening', strange: 'Strange' }

const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`

export function WrappedScreen({ dreams, onRecord, onBack }: Props) {
  const w = useMemo(() => buildWrapped(dreams), [dreams])
  const cards = useMemo(() => cardsFor(w), [w])
  const [at, setAt] = useState(0)
  const [shared, setShared] = useState<{ url: string; file: File } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const touch = useRef<{ x: number; y: number } | null>(null)
  const card = cards[Math.min(at, cards.length - 1)]

  const go = (step: number) => setAt(i => Math.max(0, Math.min(cards.length - 1, i + step)))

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
    if ((e.target as HTMLElement).closest('button, a')) return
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
      const blob = await renderWrappedImage(w)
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
    <div className="wrapped" onClick={tap} onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
      <div className="wrapped-bars" aria-hidden="true">
        {cards.map((c, i) => <span key={c} className={i <= at ? 'is-done' : ''} />)}
      </div>
      <button className="wrapped-close" onClick={onBack} aria-label="Close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>

      <section key={card} className={`wrapped-card is-${card}`} aria-live="polite">
        <Card id={card} w={w} onRecord={onRecord} onShare={share} busy={busy} problem={problem} onDone={onBack} />
      </section>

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

function Card({ id, w, onRecord, onShare, busy, problem, onDone }: {
  id: CardId; w: Wrapped; onRecord: () => void; onShare: () => void; busy: boolean; problem: string; onDone: () => void
}) {
  const when = w.year ? `in ${w.year}` : 'so far'
  switch (id) {
    case 'intro':
      if (w.dreams === 0) return (
        <>
          <div className="wrapped-door"><DoorMark size={120} lit={false} /></div>
          <p className="wrapped-label">Dreams wrapped</p>
          <h1>Nothing to wrap yet.</h1>
          <p className="wrapped-text">Tell one dream and this starts counting. It only ever uses what you say.</p>
          <button className="btn-primary" onClick={onRecord}>Record a dream</button>
        </>
      )
      return (
        <>
          <div className="wrapped-door"><DoorMark size={120} /></div>
          <p className="wrapped-label">Dreams wrapped</p>
          <h1>{w.year ? `Your ${w.year}, told in dreams.` : 'Your dreams, so far.'}</h1>
          <p className="wrapped-text">Everything here comes from your own journal. Tap to walk through it.</p>
        </>
      )

    case 'count': {
      const most = Math.max(...w.months, 1)
      return (
        <>
          <p className="wrapped-label">You came back and told it</p>
          <p className="wrapped-big">{num(w.dreams)}</p>
          <h2>{w.dreams === 1 ? 'dream' : 'dreams'} {when}</h2>
          <p className="wrapped-text">On {plural(w.nights, 'night', 'different nights')}.{w.busiestMonth && ` ${w.busiestMonth.month} was the busiest, with ${plural(w.busiestMonth.dreams, 'dream', 'dreams')}.`}</p>
          {w.year && (
            <div className="wrapped-months" aria-label="Dreams by month">
              {w.months.map((n, i) => (
                <span key={i} className={n ? 'is-lit' : ''} title={`${MONTHS[i]}: ${n}`}>
                  <i style={{ height: `${n ? 22 + 58 * (n / most) : 22}px` }} />
                  <small>{MONTHS[i][0]}</small>
                </span>
              ))}
            </div>
          )}
        </>
      )
    }

    case 'words':
      return (
        <>
          <p className="wrapped-label">Out loud</p>
          <p className="wrapped-big">{num(w.words)}</p>
          <h2>words</h2>
          <p className="wrapped-text">About {plural(w.minutes, 'minute', 'minutes')} if you said them all again, at an easy pace.</p>
          {w.longest && w.dreams > 1 && (
            <div className="wrapped-quote">
              <small>The longest</small>
              <b>“{w.longest.title}”</b>
              <span>{plural(w.longest.words, 'word', 'words')}</span>
            </div>
          )}
          {w.clearest && (
            <div className="wrapped-quote">
              <small>The clearest</small>
              <b>“{w.clearest.title}”</b>
              <span>clarity {w.clearest.clarity} of 5</span>
            </div>
          )}
        </>
      )

    case 'themes': {
      const lead = w.themes[0]
      return (
        <>
          <div className="wrapped-picture" style={{ backgroundImage: `url(/photos/night/${lead.item.picture}.jpg)` }} />
          <p className="wrapped-label">What came back most</p>
          <h1>{lead.item.label}</h1>
          <ol className="wrapped-list">
            {w.themes.map(t => <li key={t.item.id}><span>{t.item.label}</span><b>{plural(t.count, 'dream', 'dreams')}</b></li>)}
          </ol>
        </>
      )
    }

    case 'cast':
      return (
        <>
          <p className="wrapped-label">Who was there, and where</p>
          <h1>{w.people[0] ? w.people[0].item : w.places[0].item}</h1>
          {w.people.length > 0 && (
            <>
              <h3>People and creatures</h3>
              <ol className="wrapped-list">{w.people.map(p => <li key={p.item}><span>{p.item}</span><b>{plural(p.count, 'dream', 'dreams')}</b></li>)}</ol>
            </>
          )}
          {w.places.length > 0 && (
            <>
              <h3>Places</h3>
              <ol className="wrapped-list">{w.places.map(p => <li key={p.item}><span>{p.item}</span><b>{plural(p.count, 'dream', 'dreams')}</b></li>)}</ol>
            </>
          )}
        </>
      )

    case 'moods': {
      const most = w.moods[0].count
      return (
        <>
          <p className="wrapped-label">How it felt</p>
          <h1>Mostly {MOOD_WORD[w.moods[0].item].toLowerCase()}.</h1>
          <ul className="wrapped-moods">
            {w.moods.map(m => (
              <li key={m.item}>
                <MoodMark mood={m.item} size={22} />
                <span>{MOOD_WORD[m.item]}</span>
                <i><em style={{ width: `${(m.count / most) * 100}%` }} /></i>
                <b>{num(m.count)}</b>
              </li>
            ))}
          </ul>
          {w.withMood < w.dreams && <p className="wrapped-text is-small">From the {plural(w.withMood, 'dream', 'dreams')} you gave a feeling.</p>}
        </>
      )
    }

    case 'again': {
      const r = w.recurring!
      return (
        <>
          {r.theme && <div className="wrapped-picture" style={{ backgroundImage: `url(/photos/night/${r.theme.picture}.jpg)` }} />}
          <p className="wrapped-label">It came back</p>
          <h1>{r.theme ? r.theme.again : 'One dream kept returning.'}</h1>
          <p className="wrapped-text">{r.theme ? `${r.theme.label} was in ${plural(r.dreams, 'dream', 'dreams')} ${when}.` : `You marked ${plural(r.dreams, 'dream', 'dreams')} as coming back.`}</p>
          {r.theme && <p className="wrapped-text is-small">{r.theme.ask}</p>}
        </>
      )
    }

    case 'streak':
      return (
        <>
          <p className="wrapped-label">Your best run</p>
          <p className="wrapped-big">{num(Math.max(w.bestStreak, 1))}</p>
          <h2>{w.bestStreak > 1 ? 'nights in a row' : 'night at a time'}</h2>
          <div className="wrapped-doors" aria-hidden="true">
            {Array.from({ length: Math.min(Math.max(w.bestStreak, 1), 14) }, (_, i) => <DoorMark key={i} size={40} />)}
          </div>
          {w.lucid > 0 && <p className="wrapped-text">{plural(w.lucid, 'lucid dream', 'lucid dreams')}: you knew you were dreaming.</p>}
        </>
      )

    case 'type':
      return (
        <>
          <div className="wrapped-door"><DoorMark size={120} /></div>
          <p className="wrapped-label">Your dream type</p>
          <h1>{w.personality.name}</h1>
          <p className="wrapped-text">{w.personality.line}</p>
        </>
      )

    case 'summary':
      return (
        <>
          <p className="wrapped-label">{wrappedTitle(w)}</p>
          <div className="wrapped-summary">
            <div className="wrapped-summary-pic" style={{ backgroundImage: `url(/photos/night/${w.themes[0]?.item.picture ?? 'bed'}.jpg)` }} />
            <dl>
              <div><dt>{num(w.dreams)}</dt><dd>{w.dreams === 1 ? 'dream told' : 'dreams told'}</dd></div>
              <div><dt>{num(w.words)}</dt><dd>words</dd></div>
              <div><dt>{num(Math.max(w.bestStreak, 1))}</dt><dd>{w.bestStreak > 1 ? 'nights in a row' : 'night, best run'}</dd></div>
              <div><dt>{w.themes[0]?.item.label ?? num(w.nights)}</dt><dd>{w.themes[0] ? 'came back most' : (w.nights === 1 ? 'night' : 'nights')}</dd></div>
            </dl>
            {w.dreams >= 3 && <p className="wrapped-summary-type"><small>Dream type</small>{w.personality.name}</p>}
          </div>
          <div className="wrapped-actions">
            <button className="btn-primary" onClick={onShare} disabled={busy}>{busy ? 'Making the picture…' : 'Share to your story'}</button>
            <button className="btn-quiet" onClick={onDone}>Done</button>
          </div>
          {problem && <p className="wrapped-text is-small" role="alert">{problem}</p>}
        </>
      )
  }
}
