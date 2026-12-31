import { useEffect, useRef, useState, type RefObject } from 'react'
import { DoorLogo } from './DoorLogo'
import { t } from '../lib/i18n'
import './PullToRefresh.css'

/** How far the finger's pull opens the gap: slower the further it goes */
export const pulled = (dy: number) => (dy <= 0 ? 0 : 132 * (1 - Math.exp(-dy / 190)))
/** Let go past this and new dreams are fetched */
export const ENOUGH = 62
const REST = 64
const LEAST_MS = 900, MOST_MS = 9000

/**
 * Pull a list down from its top to load what is new. In the gap is the water of our logo, without the door: it
 * moves while the finger pulls, and faster until the new dreams are here. Put it where the gap should open.
 */
export function PullToRefresh({ scroller, onRefresh }: { scroller: RefObject<HTMLElement>; onRefresh: () => Promise<unknown> }) {
  const gap = useRef<HTMLDivElement>(null)
  const refresh = useRef(onRefresh)
  refresh.current = onRefresh
  const [state, setState] = useState<'still' | 'pulling' | 'loading'>('still')

  useEffect(() => {
    const list = scroller.current, el = gap.current
    if (!list || !el) return
    let from: { x: number; y: number } | null = null, height = 0, loading = false, gone = false
    const open = (h: number, eased: boolean) => {
      height = h
      el.classList.toggle('is-eased', eased)
      el.style.height = `${h}px`
      el.style.setProperty('--pull', String(Math.min(h / ENOUGH, 1)))
    }
    const down = (e: TouchEvent) => {
      from = !loading && e.touches.length === 1 && list.scrollTop <= 0 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    }
    const move = (e: TouchEvent) => {
      if (!from) return
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y
      if (height === 0) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        // Sideways is for the stories, up is for scrolling
        if (dy <= 0 || Math.abs(dx) > dy || list.scrollTop > 0) { from = null; return }
        setState('pulling')
      }
      if (e.cancelable) e.preventDefault()
      open(Math.max(pulled(dy), 0.01), false)
    }
    const up = () => {
      if (!from) return
      from = null
      if (height < ENOUGH) { open(0, true); return setState('still') }
      loading = true
      setState('loading')
      open(REST, true)
      const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
      const work = Promise.race([refresh.current().catch(() => {}), wait(MOST_MS)])
      void Promise.all([work, wait(LEAST_MS)]).then(() => {
        loading = false
        if (gone) return
        open(0, true)
        setState('still')
      })
    }
    list.addEventListener('touchstart', down, { passive: true })
    list.addEventListener('touchmove', move, { passive: false })
    list.addEventListener('touchend', up)
    list.addEventListener('touchcancel', up)
    return () => {
      gone = true
      list.removeEventListener('touchstart', down)
      list.removeEventListener('touchmove', move)
      list.removeEventListener('touchend', up)
      list.removeEventListener('touchcancel', up)
    }
  }, [scroller])

  return (
    <div ref={gap} className="pull" role="status" aria-label={state === 'loading' ? t('Loading new dreams') : undefined}>
      <DoorLogo part="water" size={26} speed={state === 'loading' ? 3.2 : 1.6} />
    </div>
  )
}
