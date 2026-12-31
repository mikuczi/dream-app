// Your way so far: a corridor of your dreams, the newest in front. The more you could do in a dream, the more light is
// in its part of the corridor. Under it, how far the reader knows you, and the one thing that would help most.
import { useMemo, useState } from 'react'
import type { DreamerProfile } from '../lib/dreamerProfile'
import { told, whenTold } from '../lib/reading'
import { changeOf, HOLD_LIGHT, HOLD_SAYS, stepsOf, type Step } from '../lib/way'
import type { Dream } from '../types/dream'
import { t } from '../lib/i18n'
import './WayScreen.css'

interface WayScreenProps {
  dreams: Dream[]
  profile?: DreamerProfile
  /** The birthday is known */
  born: boolean
  onOpenDream: (dream: Dream) => void
  onRecord: () => void
  onPortrait: () => void
  onSchools: () => void
}

const MOST = 9
// The corridor, seen from its middle. Every part is a frame, and the frame behind it is a little smaller.
const W = 390, H = 400, EYE = { x: W / 2, y: 178 }, NEXT = 0.74
const corners = (i: number) => {
  const k = NEXT ** i
  const w = W * 0.98 * k, up = EYE.y * 0.98 * k, down = (H - EYE.y) * 0.98 * k
  return { l: EYE.x - w / 2, r: EYE.x + w / 2, t: EYE.y - up, b: EYE.y + down }
}
const shape = (...p: number[][]) => p.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')

export function WayScreen({ dreams, profile, born, onOpenDream, onRecord, onPortrait, onSchools }: WayScreenProps) {
  const list = useMemo(() => told(dreams).slice(0, MOST).map(x => x.dream), [dreams])
  const steps = useMemo(() => stepsOf(dreams, profile, born), [dreams, profile, born])
  const [at, setAt] = useState(0)
  const here = list[Math.min(at, list.length - 1)]
  const change = changeOf(dreams)
  const next = steps.find(s => !s.done)

  return (
    <div className="way-screen">
      <div className="way-topbar">
        <h1 className="way-title">{t('Your way so far')}</h1>
      </div>

      {here ? (
        <>
          <div className="way-hall">
            <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t('Your last dreams, the newest in front')}>
              {list.map((d, i) => {
                const a = corners(i), b = corners(i + 1)
                const light = d.hold ? HOLD_LIGHT[d.hold] : 0
                const on = i === list.indexOf(here)
                return (
                  <g key={d.id} className={`way-part ${on ? 'is-here' : ''} ${d.hold ? '' : 'is-unknown'}`} role="button" tabIndex={0} aria-pressed={on}
                    aria-label={`${d.title}. ${d.hold ? t(HOLD_SAYS[d.hold]) : t('Not talked about yet.')}`}
                    onClick={() => setAt(i)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAt(i) } }}>
                    <polygon className="way-floor" style={{ opacity: 0.05 + light * 0.75 }} points={shape([a.l, a.b], [a.r, a.b], [b.r, b.b], [b.l, b.b])} />
                    <polygon className="way-wall" style={{ opacity: 0.03 + light * 0.3 }} points={shape([a.l, a.t], [b.l, b.t], [b.l, b.b], [a.l, a.b])} />
                    <polygon className="way-wall" style={{ opacity: 0.03 + light * 0.3 }} points={shape([a.r, a.t], [b.r, b.t], [b.r, b.b], [a.r, a.b])} />
                    <polygon className="way-wall" style={{ opacity: 0.02 + light * 0.12 }} points={shape([a.l, a.t], [a.r, a.t], [b.r, b.t], [b.l, b.t])} />
                    <rect className="way-frame" x={b.l} y={b.t} width={b.r - b.l} height={b.b - b.t} />
                  </g>
                )
              })}
              {(() => { const e = corners(list.length); return <rect className="way-end" x={e.l} y={e.t} width={e.r - e.l} height={e.b - e.t} /> })()}
            </svg>
          </div>
          <button className="way-here" onClick={() => onOpenDream(here)}>
            <span className="way-here-when">{whenTold(here.createdAt)}</span>
            <span className="way-here-title">{here.title}</span>
            <span className="way-here-hold">{here.hold ? t(HOLD_SAYS[here.hold]) : t('We haven’t talked about this one.')}</span>
          </button>
          <p className="way-change">{change ?? t('The light shows how much you could do in each dream. After six dreams we talked about, I can say how it changes.')}</p>
        </>
      ) : <p className="way-empty">{t('Tell me a dream, and the first part of the corridor is yours.')}</p>}

      <section className="way-steps">
        <h2>{t('How well I know you')}</h2>
        <ol>
          {steps.map(s => <StepRow key={s.key} step={s} isNext={s === next} />)}
        </ol>
        {next && <NextStep step={next} here={list[0]} onRecord={onRecord} onPortrait={onPortrait} onOpenDream={onOpenDream} onSchools={onSchools} />}
      </section>
    </div>
  )
}

function StepRow({ step: s, isNext }: { step: Step; isNext: boolean }) {
  return (
    <li className={`${s.done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}>
      <svg className="way-door" viewBox="0 0 16 26" aria-hidden="true"><rect x="1" y="1" width="14" height="24" rx="1.5" /></svg>
      <div>
        <p className="way-step-name">{s.name}{s.count && !s.done && <span> {t('{n} of {of}', { n: s.count.n, of: s.count.of })}</span>}</p>
        <p className="way-step-gives">{s.gives}</p>
      </div>
      <span className="sr-only">{s.done ? t('Done') : t('Not yet')}</span>
    </li>
  )
}

/** The one thing that would help most now */
function NextStep({ step, here, onRecord, onPortrait, onOpenDream, onSchools }: { step: Step; here?: Dream } & Pick<WayScreenProps, 'onRecord' | 'onPortrait' | 'onOpenDream' | 'onSchools'>) {
  const [label, go] = step.key === 'met' ? ['Tell me who you are', onPortrait] as const
    : step.key === 'answered' && here ? ['Talk about your last dream', () => onOpenDream(here)] as const
    : step.key === 'read' ? ['Pick a way to read it', onSchools] as const
    : step.key === 'judged' && here ? ['Say yes or no under a reading', onSchools] as const
    : ['Tell a dream', onRecord] as const
  return <button className="way-next" onClick={go}>{t(label)}</button>
}
