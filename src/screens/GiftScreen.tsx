import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './WrappedScreen.css'
import './GiftScreen.css'
import type { Dream } from '../types/dream'
import { giftWords, type Gift } from '../lib/gift'
import { buildWrapped } from '../lib/wrapped'
import { FREE_PATTERN_DAYS } from '../lib/plan'
import { nightPicture } from '../data/pictureStyles'
import { LIGHTS } from '../lib/wrappedLights'
import { Said, Spot, WrappedLights, type WrappedLightsHandle } from '../components/WrappedLights'
import { t } from '../lib/i18n'

interface Props {
  gift: Gift
  /** The person's own journal: its pictures stand in the doors */
  dreams: Dream[]
  /** The look they chose for their dream pictures */
  pictureStyle?: string
  /** They have seen what they got */
  onSeen: () => void
  onRecord: () => void
  onPatterns: () => void
  onClose: () => void
}

type Scene = 'door' | 'nights' | 'things'
/** How long a scene stays before its lights become the next one */
const STAY_MS = { door: 3000, nights: 3800 }
const LEAVE_MS = 450

/**
 * Shown once, the next time somebody opens the app after we gave them more. One door opens, becomes the nights
 * it stays open, and those become a door for each thing they can do now. A tap goes on, and it ends on the
 * last scene, where everything is on one page.
 */
export function GiftScreen({ gift, dreams, pictureStyle, onSeen, onRecord, onPatterns, onClose }: Props) {
  const [words] = useState(() => giftWords(gift, dreams, FREE_PATTERN_DAYS))
  const scenes: Scene[] = words.time ? ['door', 'nights', 'things'] : ['door', 'things']
  const [{ at, from }, setScene] = useState<{ at: number; from: number | null }>(() =>
    ({ at: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? scenes.length - 1 : 0, from: null }))
  const lights = useRef<WrappedLightsHandle>(null)
  const section = useRef<HTMLElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const scene = scenes[at]

  // Their own newest pictures first; the ones that come with the app fill the doors that are left
  const pictures = useMemo(() => {
    const own = buildWrapped(dreams).pictures.map(p => p.url).reverse()
    return [...own, ...(['flying', 'water', 'city'] as const).map(p => nightPicture(p, pictureStyle))].slice(0, words.things.length)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => setScene(s => (s.at < scenes.length - 1 ? { at: s.at + 1, from: s.at } : s))

  useLayoutEffect(() => { if (section.current) lights.current?.goTo(section.current) }, [at])
  useEffect(() => {
    if (scene === 'things') { onSeen(); return }
    const timer = setTimeout(next, STAY_MS[scene])
    return () => clearTimeout(timer)
  }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (from === null) return
    const timer = setTimeout(() => setScene(s => ({ ...s, from: null })), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [at, from])

  useEffect(() => { page.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const show = (s: Scene) => {
    switch (s) {
      case 'door': return (
        <>
          <div className="wrapped-stage is-door"><Spot water={1} /></div>
          <p className="wrapped-label">{words.time ? t('For a limited time') : t('New for you')}</p>
          <Said>{t('We opened more doors for you.')}</Said>
        </>
      )
      case 'nights': return words.time && (
        <>
          <div className="wrapped-stage is-nights">{Array.from({ length: Math.min(words.time.nights, LIGHTS) }, (_, i) => <Spot key={i} water={0.6} />)}</div>
          <Said>{words.time.headline}</Said>
          <p className="wrapped-text">{words.time.until}</p>
        </>
      )
      case 'things': return (
        <>
          <div className="wrapped-stage gift-doors">{pictures.map((url, i) => <Spot key={i} water={1} picture={url} />)}</div>
          <Said>{t('Here’s what you can do now.')}</Said>
          <ul className="gift-list">
            {words.things.map(x => <li key={x.what}><b>{x.what}</b><span>{x.more}</span></li>)}
          </ul>
          <p className="wrapped-text is-small">{words.after}</p>
          <button className="btn-primary" onClick={onRecord}>{t('Tell a dream')}</button>
          {dreams.length > 0 && <button className="wrapped-done" onClick={onPatterns}>{t('See my patterns')}</button>}
        </>
      )
    }
  }

  // On top of everything, tab bar and bell included
  return createPortal(
    <div ref={page} className="wrapped gift" role="dialog" aria-modal="true" aria-label={t('What you can do now')} tabIndex={-1}
      onClick={e => { if (!(e.target as HTMLElement).closest('button')) next() }}>
      <WrappedLights ref={lights} pictures={pictures} />
      <button className="wrapped-close" onClick={onClose} aria-label={t('Close')}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {[from, at].map((i, n) => i !== null && (
        <section key={scenes[i]} ref={n === 1 ? section : undefined} className={`wrapped-card is-gift-${scenes[i]} ${n === 0 ? 'is-leaving' : ''}`} aria-live={n === 1 ? 'polite' : undefined} aria-hidden={n === 0 || undefined}>
          {show(scenes[i])}
        </section>
      ))}
    </div>,
    document.body,
  )
}
