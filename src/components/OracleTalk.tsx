import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import './OracleTalk.css'
import { Aura, type AuraTone } from './Aura'
import { Words } from './Glyphs'
import { Tick } from './Tick'
import { SayOrType } from './SayOrType'
import { haptic } from '../lib/haptics'
import { askOracle } from '../lib/talk'
import {
  ORACLE_STEPS, BORN_READS, ORDER_READS, THEME_LABELS, LENS_LABELS, LENSES, THEMES,
  signOf, parseBirthday, parseBornWhen, parseBirthOrder, parseThemes, localFollowUp,
  portraitLights, portraitReading, remarkAfter, SIGN_GLYPH,
  type DreamerProfile, type BornWhen, type BirthOrder,
} from '../lib/dreamerProfile'

interface Props {
  initial?: DreamerProfile
  dob?: string
  /** Finished, with the portrait and the birthday (ISO) if they gave one */
  onDone: (profile: DreamerProfile, dob?: string) => void
  /** "Skip": leave the conversation */
  onExit: () => void
  /** "Skip" with answers already given: what they said so far (default: the same as onExit) */
  onSkip?: (profile: DreamerProfile, dob?: string) => void
  /** Back from the first question (default: the same as Skip) */
  onBack?: () => void
  /** The AI follow-up after "tell me about yourself"; without a server a reader's question from the app is used */
  canAsk?: boolean
}

const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const BORN_CHOICES: BornWhen[] = ['morning', 'afternoon', 'evening', 'night', 'unknown']
const ORDER_CHOICES: BirthOrder[] = ['eldest', 'middle', 'youngest', 'only']
const BORN_SHORT: Record<BornWhen, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', unknown: 'I don’t know' }
const today = () => new Date().toISOString().slice(0, 10)

/**
 * The fortune teller: one question at a time, answered by voice (or typed), with a portrait of you
 * that lights up as you answer. After "tell me about yourself" the AI asks its own follow-up.
 */
export function OracleTalk({ initial = {}, dob: initialDob = '', onDone, onExit, onSkip, onBack = onExit, canAsk = Boolean(import.meta.env.VITE_BACKEND_URL) }: Props) {
  const [p, setP] = useState<DreamerProfile>(initial)
  const [dob, setDob] = useState(initialDob)
  const [index, setIndex] = useState(0)
  const [remark, setRemark] = useState('')
  const [followUp, setFollowUp] = useState(initial.more?.q ?? '')
  const [thinking, setThinking] = useState(false)
  const [heard, setHeard] = useState('')        // what was said for a choice question that we couldn't place
  const [draft, setDraft] = useState('')        // the open answer being given
  const [revealed, setRevealed] = useState(false)
  const asked = useRef(0)

  const step = ORACLE_STEPS[index]
  const question = step.id === 'more' ? followUp : step.question
  const sign = signOf(dob)
  const lights = portraitLights(p, dob)
  const reading = useMemo(() => portraitReading(p, dob), [p, dob])

  // The open answer already given, when coming back to a question
  useEffect(() => {
    setHeard('')
    setDraft(step.id === 'about' ? p.about ?? '' : step.id === 'more' ? p.more?.a ?? '' : step.id === 'onMind' ? p.onMind ?? '' : step.id === 'recurring' ? p.recurring ?? '' : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  const answered = (() => {
    switch (step.id) {
      case 'about': case 'more': case 'onMind': case 'recurring': return Boolean(draft.trim())
      case 'birthday':   return Boolean(sign)
      case 'bornWhen':   return Boolean(p.bornWhen)
      case 'birthOrder': return Boolean(p.birthOrder)
      case 'themes':     return Boolean(p.themes?.length)
      case 'lens':       return Boolean(p.lens)
    }
  })()

  /** Saves the open answer for this step and returns the profile with it */
  function withDraft(): DreamerProfile {
    const a = draft.trim()
    switch (step.id) {
      case 'about':     return { ...p, about: a || undefined }
      case 'more':      return { ...p, more: a ? { q: followUp, a } : undefined }
      case 'onMind':    return { ...p, onMind: a || undefined }
      case 'recurring': return { ...p, recurring: a || undefined, themes: a && !p.themes?.length ? parseThemes(a) : p.themes }
      default:          return p
    }
  }

  async function next() {
    haptic(answered ? 'light' : 'selection')
    const now = withDraft()
    setP(now)
    if (step.id === 'about') {
      // The reader thinks for a moment and asks about what you said
      const n = ++asked.current
      let said = { remark: remarkAfter('about', now, dob), question: localFollowUp(now.about ?? '') }
      if (now.about && canAsk) {
        setThinking(true)
        try {
          said = await Promise.race([
            askOracle(now.about, signOf(dob)),
            new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), 9000)),
          ])
        } catch { /* the app's own question is fine */ }
        if (n !== asked.current) return
        setThinking(false)
      }
      setFollowUp(said.question)
      setRemark(now.about ? said.remark : 'Shy. That’s all right, I’ll ask.')
      // Nothing said: a follow-up has nothing to follow
      setIndex(now.about ? 1 : 2)
      return
    }
    setRemark(remarkAfter(step.id, now, dob))
    if (index + 1 >= ORACLE_STEPS.length) { setRevealed(true); haptic('success'); return }
    setIndex(index + 1)
  }

  function back() {
    if (revealed) { setRevealed(false); return }
    if (index === 0) { onBack(); return }
    setRemark('')
    setIndex(index === 2 && !p.about ? 0 : index - 1)
  }

  // Spoken answers to the questions with choices
  function heardChoice(words: string) {
    setHeard(words)
    if (step.id === 'birthday') { const iso = parseBirthday(words); if (iso) { setDob(iso); haptic('success') } }
    if (step.id === 'bornWhen') { const b = parseBornWhen(words); if (b) setP(x => ({ ...x, bornWhen: b })) }
    if (step.id === 'birthOrder') { const o = parseBirthOrder(words); if (o) setP(x => ({ ...x, birthOrder: o })) }
    if (step.id === 'themes') { const t = parseThemes(words); if (t.length) setP(x => ({ ...x, themes: [...new Set([...(x.themes ?? []), ...t])] })) }
  }
  const missed = heard && !answered

  const light: { tone: AuraTone; strength: number } = revealed ? { tone: 'dawn', strength: 0.85 } : (() => {
    switch (step.id) {
      case 'birthday':   return { tone: 'water', strength: 0.6 }
      case 'bornWhen':   return { tone: p.bornWhen === 'morning' ? 'dawn' : p.bornWhen === 'afternoon' ? 'morning' : p.bornWhen === 'evening' ? 'dusk' : 'night', strength: 0.6 }
      case 'birthOrder': return { tone: 'dusk', strength: 0.5 }
      case 'recurring':  return { tone: 'water', strength: 0.5 }
      case 'lens':       return { tone: 'dusk', strength: 0.6 }
      default:           return { tone: 'night', strength: 0.7 }
    }
  })()

  const cta = revealed ? { label: 'That’s me', primary: true }
    : thinking ? { label: 'Listening…', primary: false }
    : answered ? { label: index + 1 >= ORACLE_STEPS.length ? 'Show me my portrait' : 'Continue', primary: true }
    : { label: step.id === 'about' ? 'I’d rather not' : 'Skip this one', primary: false }

  return (
    <div className="or">
      <Aura tone={light.tone} strength={light.strength} variant={revealed ? 'portal' : 'blobs'} />

      <header className="or-top">
        <button className="ob-back" onClick={back} aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M13.5 4L6.5 11l7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        {/* The portrait: one light per thing it knows about you */}
        <ol className="or-lights" aria-label="Your portrait">
          {lights.map(l => (
            <li key={l.id} className={`or-light ${l.lit ? 'is-lit' : ''}`} title={l.lit ? `${l.label}: ${l.value}` : l.label}>
              <span aria-hidden="true">{l.glyph}{'︎'}</span>
              <span className="sr-only">{l.label}{l.lit ? `: ${l.value}` : ', not yet'}</span>
            </li>
          ))}
        </ol>
        <button className="ob-skip" onClick={revealed ? () => onDone(p, dob || undefined) : onSkip ? () => onSkip(withDraft(), dob || undefined) : onExit}>{revealed ? 'Done' : 'Skip'}</button>
      </header>

      {revealed ? (
        <section className="or-stage or-reveal" key="reveal">
          <p className="or-kicker rise" style={d(80)}>Your portrait</p>
          <h1 className="or-q is-reveal"><Words text={reading.headline} start={200} step={90} /></h1>
          <ul className="or-portrait">
            {lights.filter(l => l.lit).map((l, i) => (
              <li key={l.id} className="rise" style={d(500 + i * 90)}>
                <span className="or-portrait-glyph" aria-hidden="true">{l.glyph}{'︎'}</span>
                <span className="or-portrait-label">{l.label}</span>
                <span className="or-portrait-value">{l.value}</span>
              </li>
            ))}
          </ul>
          <div className="or-reading">
            {reading.lines.map((line, i) => <p key={i} className="rise" style={d(1100 + i * 260)}>{line}</p>)}
          </div>
          <p className="or-why rise" style={d(1100 + reading.lines.length * 260 + 200)}>Every reading of your dreams starts from this now. Change it any time in Settings.</p>
        </section>
      ) : (
        <section className={`or-stage is-${step.id}`} key={step.id}>
          {remark && <p className="or-remark rise" style={d(40)}>{remark}</p>}
          <h1 className="or-q"><Words text={question} start={remark ? 520 : 120} /></h1>
          <p className="or-why rise" style={d(remark ? 900 : 480)}>{step.why}</p>

          <div className="or-answer rise" style={d(remark ? 1000 : 560)}>
            {(step.kind === 'open') && (
              <SayOrType key={step.id} value={draft} onChange={setDraft} label={question} placeholder={step.hint ?? 'Tap and talk'} />
            )}

            {step.id === 'birthday' && (
              <>
                {sign && (
                  <div className="or-sign" key={sign}>
                    <span className="or-sign-glyph" aria-hidden="true">{SIGN_GLYPH[sign]}{'︎'}</span>
                    <span className="or-sign-name">{sign}</span>
                  </div>
                )}
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label="Your birthday" placeholder={step.hint ?? ''} />
                <label className="or-date-row">
                  <span>or pick it</span>
                  <input className="or-date" type="date" max={today()} min="1900-01-01" value={dob}
                    onChange={e => { setDob(e.target.value); if (e.target.value) haptic('light') }} aria-label="Date of birth" />
                </label>
              </>
            )}

            {step.id === 'bornWhen' && (
              <>
                <div className="or-chips" role="radiogroup" aria-label="When you were born">
                  {BORN_CHOICES.map((b, i) => (
                    <button key={b} role="radio" aria-checked={p.bornWhen === b} className={`or-chip rise ${p.bornWhen === b ? 'is-on' : ''}`} style={d(700 + i * 50)}
                      onClick={() => { haptic('selection'); setP(x => ({ ...x, bornWhen: b })) }}>
                      {BORN_SHORT[b]}
                    </button>
                  ))}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label="When you were born" placeholder="Or say a time, like 4 in the morning" />
              </>
            )}

            {step.id === 'birthOrder' && (
              <>
                <div className="or-chips" role="radiogroup" aria-label="Where you come in the family">
                  {ORDER_CHOICES.map((o, i) => (
                    <button key={o} role="radio" aria-checked={p.birthOrder === o} className={`or-chip rise ${p.birthOrder === o ? 'is-on' : ''}`} style={d(700 + i * 50)}
                      onClick={() => { haptic('selection'); setP(x => ({ ...x, birthOrder: o })) }}>
                      {ORDER_READS[o].label}
                    </button>
                  ))}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label="Where you come in the family" placeholder="Or just say it" />
              </>
            )}

            {step.id === 'themes' && (
              <>
                <div className="or-chips" role="group" aria-label="Dreams you have">
                  {THEMES.map((t, i) => {
                    const on = Boolean(p.themes?.includes(t))
                    return (
                      <button key={t} role="checkbox" aria-checked={on} className={`or-chip rise ${on ? 'is-on' : ''}`} style={d(700 + i * 40)}
                        onClick={() => { haptic('selection'); setP(x => ({ ...x, themes: on ? (x.themes ?? []).filter(y => y !== t) : [...(x.themes ?? []), t] })) }}>
                        {THEME_LABELS[t]}
                      </button>
                    )
                  })}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label="Dreams you have" placeholder="Or say them" />
              </>
            )}

            {step.id === 'lens' && (
              <div className="ob-options" role="radiogroup" aria-label="Which reader sounds like you">
                {LENSES.map((l, i) => (
                  <button key={l} role="radio" aria-checked={p.lens === l} className={`ob-option rise ${p.lens === l ? 'is-on' : ''}`} style={d(700 + i * 60)}
                    onClick={() => { haptic('selection'); setP(x => ({ ...x, lens: l })) }}>
                    <span className="ob-option-text"><span>{LENS_LABELS[l].label}</span><small>{LENS_LABELS[l].pitch}</small></span>
                    <Tick on={p.lens === l} />
                  </button>
                ))}
              </div>
            )}

            {missed && <p className="or-missed" role="status">I heard “{heard}”. Tap one above, or say it another way.</p>}
            {step.id === 'bornWhen' && p.bornWhen && <p className="or-said" key={p.bornWhen}>{BORN_READS[p.bornWhen].label}</p>}
          </div>
        </section>
      )}

      <footer className="ob-bar">
        <button className={`ob-cta ${cta.primary ? 'is-primary' : ''} ${thinking ? 'is-thinking' : ''}`} disabled={thinking}
          onClick={() => (revealed ? onDone(p, dob || undefined) : void next())}>
          {cta.label}
        </button>
      </footer>
    </div>
  )
}
