import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import './OracleTalk.css'
import { Aura, type AuraTone } from './Aura'
import { Words } from './Glyphs'
import { Tick } from './Tick'
import { SayOrType } from './SayOrType'
import { haptic } from '../lib/haptics'
import { askOracle } from '../lib/talk'
import { mayUseAI } from '../lib/aiPermission'
import { t } from '../lib/i18n'
import {
  ORACLE_STEPS, BORN_READS, ORDER_READS, THEME_LABELS, LENS_LABELS, LENSES, THEMES,
  signOf, parseBirthday, parseBornWhen, parseBirthOrder, parseThemes, localFollowUp, factsFromWords, fillFacts, confirmLine, firstOpenStep, sayDate,
  portraitLights, portraitReading, remarkAfter, SIGN_GLYPH, signName,
  type DreamerProfile, type BornWhen, type BirthOrder, type WordsFacts, type DreamTheme, type OracleStepId,
} from '../lib/dreamerProfile'
import type { OracleFacts } from '../lib/talk'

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
  /** Start at the first question not answered yet (going on with a set-up left halfway) */
  resume?: boolean
}

const d = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const BORN_CHOICES: BornWhen[] = ['morning', 'afternoon', 'evening', 'night', 'unknown']
const ORDER_CHOICES: BirthOrder[] = ['eldest', 'middle', 'youngest', 'only']
const BORN_SHORT: Record<BornWhen, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', unknown: 'I don’t know' }
const today = () => new Date().toISOString().slice(0, 10)
/** How long a spoken answer stays on screen before the next question comes */
const AFTER_VOICE = 1100
/** Which question each light of the portrait opens (the lights at the top are tappable: people use them to go back) */
const LIGHT_STEP: Record<string, OracleStepId> = { sign: 'birthday', bornWhen: 'bornWhen', birthOrder: 'birthOrder', about: 'about', onMind: 'onMind', recurring: 'recurring', lens: 'lens' }
const stepAt = (id: OracleStepId) => ORACLE_STEPS.findIndex(x => x.id === id)
/** The facts in a profile, to fill another with */
const factsOf = (p: DreamerProfile): WordsFacts => ({ bornWhen: p.bornWhen, bornAt: p.bornAt, bornPlace: p.bornPlace, birthOrder: p.birthOrder, themes: p.themes, recurring: p.recurring, onMind: p.onMind })
/** A question answered before it came, said back in a few words: "12 March 1990", "the firstborn" */
function toldLine(id: OracleStepId, p: DreamerProfile, dob: string): string {
  switch (id) {
    case 'birthday':   return signOf(dob) ? sayDate(dob) : ''
    case 'bornWhen':   return p.bornWhen && p.bornWhen !== 'unknown' ? t(BORN_READS[p.bornWhen].label).toLowerCase() : ''
    case 'birthOrder': return p.birthOrder ? t(ORDER_READS[p.birthOrder].label).toLowerCase() : ''
    case 'recurring':  return p.recurring ? t('the dream that comes back') : ''
    case 'themes':     return p.themes?.length ? p.themes.map(x => t(THEME_LABELS[x]).toLowerCase()).join(', ') : ''
    case 'onMind':     return p.onMind ? t('what’s on your mind') : ''
    default:           return ''
  }
}

/**
 * The fortune teller: one question at a time, answered by voice (or typed), with a portrait of you
 * that lights up as you answer. After "tell me about yourself" the AI asks its own follow-up.
 */
export function OracleTalk({ initial = {}, dob: initialDob = '', onDone, onExit, onSkip, onBack = onExit, canAsk = Boolean(import.meta.env.VITE_BACKEND_URL), resume = false }: Props) {
  const [p, setP] = useState<DreamerProfile>(initial)
  const [dob, setDob] = useState(initialDob)
  // Going on with a set-up left halfway: the questions answered then are not asked again
  const [index, setIndexNow] = useState(() => {
    if (!resume || !initial.about) return 0
    const open = firstOpenStep(2, initial, initialDob)
    return open < 0 ? ORACLE_STEPS.length - 1 : open
  })
  /** The furthest question reached: its light, and every one before it, can be tapped to go back */
  const [furthest, setFurthest] = useState(index)
  const setIndex = (i: number) => { setIndexNow(i); setFurthest(f => Math.max(f, i)) }
  const [remark, setRemark] = useState('')
  const [followUp, setFollowUp] = useState(initial.more?.q ?? '')
  const [thinking, setThinking] = useState(false)
  const [heard, setHeard] = useState('')        // what was said for a choice question that we couldn't place
  const [draft, setDraft] = useState('')        // the open answer being given
  const [liveWords, setLiveWords] = useState('') // words still being spoken into it
  const [revealed, setRevealed] = useState(false)
  /** Already answered before this question came: the reader only checks it ("You’re the firstborn, right?") */
  const [check, setCheck] = useState<string | null>(null)
  const asked = useRef(0)
  /** Moving on after a spoken answer: the newest next(), and the question it was said to */
  const nextNow = useRef<() => Promise<void>>(async () => {})
  const at = useRef(0)
  at.current = revealed ? -1 : index

  const step = ORACLE_STEPS[index]
  /** A late transcript from a question already left must not land in the next one */
  const here = index
  const question = step.id === 'more' ? followUp : t(step.question)
  const sign = signOf(dob)
  const lights = portraitLights(p, dob)
  const reading = useMemo(() => portraitReading(p, dob), [p, dob])

  // The open answer already given, when coming back to a question
  useEffect(() => {
    setHeard('')
    setLiveWords('')
    setDraft(step.id === 'about' ? p.about ?? '' : step.id === 'more' ? p.more?.a ?? '' : step.id === 'onMind' ? p.onMind ?? '' : step.id === 'recurring' ? p.recurring ?? '' : '')
    setCheck(confirmLine(step.id, p, dob))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  const answered = (() => {
    switch (step.id) {
      case 'about': case 'more': case 'onMind': case 'recurring': return Boolean(draft.trim() || liveWords.trim())
      case 'birthday':   return Boolean(sign)
      case 'bornWhen':   return Boolean(p.bornWhen)
      case 'birthOrder': return Boolean(p.birthOrder)
      case 'themes':     return Boolean(p.themes?.length)
      case 'lens':       return Boolean(p.lens)
    }
  })()

  /** Saves the open answer for this step and returns the profile with it */
  function withDraft(): DreamerProfile {
    // Tapping Continue mid-sentence keeps what was said so far
    const a = [draft.trim(), liveWords.trim()].filter(Boolean).join(' ')
    switch (step.id) {
      case 'about':     return { ...p, about: a || undefined }
      case 'more':      return { ...p, more: a ? { q: followUp, a } : undefined }
      case 'onMind':    return { ...p, onMind: a || undefined }
      case 'recurring': return { ...p, recurring: a || undefined, themes: a && !p.themes?.length ? parseThemes(a) : p.themes }
      default:          return p
    }
  }

  /** What an open answer already said about later questions (a birthday, born at night, the firstborn, a dream that
   * comes back) fills them in, never over an answer */
  function withFacts(now: DreamerProfile, ai?: OracleFacts): { profile: DreamerProfile; born: string } {
    if (step.kind !== 'open') return { profile: now, born: dob }
    const said = factsFromWords([draft, liveWords].join(' '))
    // The AI read the whole answer: where it heard something, it knows better than the word rules
    const heard: WordsFacts = ai ? { ...said, ...ai, themes: ai.themes?.filter((x): x is DreamTheme => THEMES.includes(x as DreamTheme)) ?? said.themes } : said
    const born = heard.dob && signOf(heard.dob) && heard.dob <= today() ? heard.dob : undefined
    const newDob = born && !signOf(initialDob) && (ai || !signOf(dob)) ? born : dob
    if (newDob !== dob) setDob(newDob)
    return { profile: fillFacts(now, heard), born: newDob }
  }

  /** Moves on to the next question that still has to be asked. What was already said is not asked again:
   * the reader says what it heard instead, and its light is lit (tap it to change the answer). */
  function moveTo(from: number, now: DreamerProfile, born: string, remarkNow: string) {
    const open = firstOpenStep(from, now, born)
    const to = open < 0 ? ORACLE_STEPS.length : open
    const skipped = ORACLE_STEPS.slice(from, to).map(x => toldLine(x.id, now, born)).filter(Boolean)
    setRemark([remarkNow, skipped.length ? t('You told me already: {facts}.', { facts: skipped.join(', ') }) : ''].filter(Boolean).join(' '))
    if (to >= ORACLE_STEPS.length) { setIndex(ORACLE_STEPS.length - 1); setRevealed(true); haptic('success'); return }
    setIndex(to)
  }

  async function next() {
    haptic(answered ? 'light' : 'selection')
    const before = withDraft()
    const { profile: now, born } = withFacts(before)
    setP(now)
    if (step.id === 'about') {
      // The reader thinks for a moment and asks about what you said
      const n = ++asked.current
      let said: { remark: string; question: string; facts?: OracleFacts } = { remark: remarkAfter('about', now, dob), question: localFollowUp(now.about ?? '') }
      // On the iPhone this is the first thing that would go to an AI, so the question comes here
      if (now.about && canAsk && await mayUseAI(false)) {
        setThinking(true)
        try {
          said = await Promise.race([
            askOracle(now.about, signOf(dob)),
            new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), 9000)),
          ])
        } catch { /* the app's own question is fine */ }
        if (n !== asked.current) return
        setThinking(false)
        // The questions it heard answered are not asked again
        if (said.facts) {
          const ai = withFacts(before, said.facts)
          setP(ai.profile)
          setFollowUp(said.question)
          setRemark(said.remark)
          setIndex(1)
          aheard.current = ai
          return
        }
      }
      setFollowUp(said.question)
      // Nothing said: a follow-up has nothing to follow
      if (now.about) { setRemark(said.remark); setIndex(1); aheard.current = { profile: now, born }; return }
      moveTo(2, now, born, t('Shy. That’s all right, I’ll ask.'))
      return
    }
    // After the follow-up, the facts heard in "tell me about yourself" count too
    const known = step.id === 'more' && aheard.current ? { profile: fillFacts(now, factsOf(aheard.current.profile)), born: signOf(born) ? born : aheard.current.born } : { profile: now, born }
    if (known.profile !== now) setP(known.profile)
    if (known.born !== born) setDob(known.born)
    moveTo(index + 1, known.profile, known.born, remarkAfter(step.id, known.profile, known.born))
  }
  /** What "tell me about yourself" told, kept for after the follow-up */
  const aheard = useRef<{ profile: DreamerProfile; born: string } | null>(null)

  nextNow.current = next
  /** A spoken answer moves on by itself, once it has been seen */
  function moveOnAfterVoice() {
    const said = at.current
    setTimeout(() => { if (at.current === said) void nextNow.current() }, AFTER_VOICE)
  }

  function back() {
    if (revealed) { setRevealed(false); return }
    if (index === 0) { onBack(); return }
    setRemark('')
    setIndex(index === 2 && !p.about ? 0 : index - 1)
  }

  // Spoken answers to the questions with choices
  function heardChoice(said: string) {
    // A date said in two goes ("12 marca", then "1990") is read together
    const words = step.id === 'birthday' && heard && !parseBirthday(said) && parseBirthday(`${heard} ${said}`) ? `${heard} ${said}` : said
    setHeard(words)
    if (step.id === 'birthday') { const iso = parseBirthday(words); if (iso) { setDob(iso); haptic('success') } }
    if (step.id === 'bornWhen') { const b = parseBornWhen(words); if (b) setP(x => ({ ...x, bornWhen: b })) }
    if (step.id === 'birthOrder') { const o = parseBirthOrder(words); if (o) setP(x => ({ ...x, birthOrder: o })) }
    if (step.id === 'themes') { const found = parseThemes(words); if (found.length) setP(x => ({ ...x, themes: [...new Set([...(x.themes ?? []), ...found])] })) }
    const understood = step.id === 'birthday' ? Boolean(parseBirthday(words)) : step.id === 'bornWhen' ? Boolean(parseBornWhen(words))
      : step.id === 'birthOrder' ? Boolean(parseBirthOrder(words)) : step.id === 'themes' ? parseThemes(words).length > 0 : false
    if (understood) moveOnAfterVoice()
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

  const cta = revealed ? { label: t('That’s me'), primary: true }
    : check ? { label: t('Yes, that’s right'), primary: true }
    : thinking ? { label: t('Listening…'), primary: false }
    : answered ? { label: index + 1 >= ORACLE_STEPS.length ? t('Show me my portrait') : t('Continue'), primary: true }
    // The birthday has no Skip: people read it as "accept" (Miki, 31 Dec 2026). Continue moves on all the same.
    : { label: step.id === 'about' ? t('I’d rather not') : step.id === 'birthday' ? t('Continue') : t('Skip this one'), primary: false }
  /** Tapping a light of the portrait opens its question again (any question already reached, or answered) */
  function openLight(id: string) {
    const to = stepAt(LIGHT_STEP[id])
    if (to < 0 || thinking) return
    haptic('selection')
    setRevealed(false)
    setRemark('')
    setIndex(to)
  }
  const reachable = (id: string, lit: boolean) => lit || stepAt(LIGHT_STEP[id]) <= furthest

  return (
    <div className="or">
      <Aura tone={light.tone} strength={light.strength} variant={revealed ? 'portal' : 'blobs'} />

      <header className="or-top">
        <button className="ob-back" onClick={back} aria-label={t('Back')}>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M13.5 4L6.5 11l7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        {/* The portrait: one light per thing it knows about you */}
        <ol className="or-lights" aria-label={t('Your portrait')}>
          {lights.map(l => (
            <li key={l.id}>
              <button type="button" className={`or-light ${l.lit ? 'is-lit' : ''} ${!revealed && ORACLE_STEPS[index].id === LIGHT_STEP[l.id] ? 'is-here' : ''}`}
                title={l.lit ? `${l.label}: ${l.value}` : l.label} disabled={!reachable(l.id, l.lit)} onClick={() => openLight(l.id)}>
                <span aria-hidden="true">{`${l.glyph}︎`}</span>
                <span className="sr-only">{l.label}{l.lit ? `: ${l.value}` : t(', not yet')}</span>
              </button>
            </li>
          ))}
        </ol>
        {/* No Skip on the birthday: people tapped it to accept, and left the whole set-up (Miki, 31 Dec 2026) */}
        <button className="ob-skip" style={{ visibility: !revealed && step.id === 'birthday' ? 'hidden' : 'visible' }} aria-hidden={!revealed && step.id === 'birthday'}
          onClick={revealed ? () => onDone(p, dob || undefined) : onSkip ? () => { const kept = withFacts(withDraft()); onSkip(kept.profile, kept.born || undefined) } : onExit}>{revealed ? t('Done') : t('Skip')}</button>
      </header>

      {revealed ? (
        <section className="or-stage or-reveal" key="reveal">
          <p className="or-kicker rise" style={d(80)}>{t('Your portrait')}</p>
          <h1 className="or-q is-reveal"><Words text={reading.headline} start={200} step={90} /></h1>
          <ul className="or-portrait">
            {lights.filter(l => l.lit).map((l, i) => (
              <li key={l.id} className="rise" style={d(500 + i * 90)}>
                <span className="or-portrait-glyph" aria-hidden="true">{`${l.glyph}︎`}</span>
                <span className="or-portrait-label">{l.label}</span>
                <span className="or-portrait-value">{l.value}</span>
              </li>
            ))}
          </ul>
          <div className="or-reading">
            {reading.lines.map((line, i) => <p key={i} className="rise" style={d(1100 + i * 260)}>{line}</p>)}
          </div>
          <p className="or-why rise" style={d(1100 + reading.lines.length * 260 + 200)}>{t('Every reading of your dreams starts from this now. Change it any time in Settings.')}</p>
        </section>
      ) : (
        <section className={`or-stage is-${step.id}`} key={step.id}>
          {remark && <p className="or-remark rise" style={d(40)}>{remark}</p>}
          <h1 className="or-q" key={check ? 'check' : 'ask'}><Words text={check ?? question} start={remark ? 520 : 120} /></h1>
          {check ? (
            <div className="or-answer rise" style={d(remark ? 900 : 480)}>
              <p className="or-why">{t('You told me already, so I won’t ask again.')}</p>
              <button className="or-change" onClick={() => { haptic('selection'); setCheck(null) }}>{t('No, change it')}</button>
            </div>
          ) : <>
          <p className="or-why rise" style={d(remark ? 900 : 480)}>{t(step.why)}</p>

          <div className="or-answer rise" style={d(remark ? 1000 : 560)}>
            {(step.kind === 'open') && (
              <SayOrType key={step.id} value={draft} onChange={v => { if (at.current === here) { setDraft(v); setLiveWords('') } }} label={question} placeholder={step.hint ? t(step.hint) : t('Tap and talk')}
                onLive={setLiveWords} onSaid={words => { if (words.trim()) moveOnAfterVoice() }} />
            )}

            {step.id === 'birthday' && (
              <>
                {sign && (
                  <div className="or-sign" key={sign}>
                    <span className="or-sign-glyph" aria-hidden="true">{`${SIGN_GLYPH[sign]}︎`}</span>
                    <span className="or-sign-name">{signName(sign)}</span>
                  </div>
                )}
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label={t('Your birthday')} placeholder={step.hint ? t(step.hint) : ''} />
                <label className="or-date-row">
                  <span>{t('or pick it')}</span>
                  <input className="or-date" type="date" max={today()} min="1900-01-01" value={dob}
                    onChange={e => { setDob(e.target.value); if (e.target.value) haptic('light') }} aria-label={t('Date of birth')} />
                </label>
              </>
            )}

            {step.id === 'bornWhen' && (
              <>
                <div className="or-chips" role="radiogroup" aria-label={t('When you were born')}>
                  {BORN_CHOICES.map((b, i) => (
                    <button key={b} role="radio" aria-checked={p.bornWhen === b} className={`or-chip rise ${p.bornWhen === b ? 'is-on' : ''}`} style={d(700 + i * 50)}
                      onClick={() => { haptic('selection'); setP(x => ({ ...x, bornWhen: b })) }}>
                      {t(BORN_SHORT[b])}
                    </button>
                  ))}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label={t('When you were born')} placeholder={t('Or say a time, like 4 in the morning')} />
              </>
            )}

            {step.id === 'birthOrder' && (
              <>
                <div className="or-chips" role="radiogroup" aria-label={t('Where you come in the family')}>
                  {ORDER_CHOICES.map((o, i) => (
                    <button key={o} role="radio" aria-checked={p.birthOrder === o} className={`or-chip rise ${p.birthOrder === o ? 'is-on' : ''}`} style={d(700 + i * 50)}
                      onClick={() => { haptic('selection'); setP(x => ({ ...x, birthOrder: o })) }}>
                      {t(ORDER_READS[o].label)}
                    </button>
                  ))}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label={t('Where you come in the family')} placeholder={t('Or just say it')} />
              </>
            )}

            {step.id === 'themes' && (
              <>
                <div className="or-chips" role="group" aria-label={t('Dreams you have')}>
                  {THEMES.map((th, i) => {
                    const on = Boolean(p.themes?.includes(th))
                    return (
                      <button key={th} role="checkbox" aria-checked={on} className={`or-chip rise ${on ? 'is-on' : ''}`} style={d(700 + i * 40)}
                        onClick={() => { haptic('selection'); setP(x => ({ ...x, themes: on ? (x.themes ?? []).filter(y => y !== th) : [...(x.themes ?? []), th] })) }}>
                        {t(THEME_LABELS[th])}
                      </button>
                    )
                  })}
                </div>
                <SayOrType line value="" onChange={() => {}} onSaid={heardChoice} label={t('Dreams you have')} placeholder={t('Or say them')} />
              </>
            )}

            {step.id === 'lens' && (
              <div className="ob-options" role="radiogroup" aria-label={t('Which reader sounds like you')}>
                {LENSES.map((l, i) => (
                  <button key={l} role="radio" aria-checked={p.lens === l} className={`ob-option rise ${p.lens === l ? 'is-on' : ''}`} style={d(700 + i * 60)}
                    onClick={() => { haptic('selection'); setP(x => ({ ...x, lens: l })) }}>
                    <span className="ob-option-text"><span>{t(LENS_LABELS[l].label)}</span><small>{t(LENS_LABELS[l].pitch)}</small></span>
                    <Tick on={p.lens === l} />
                  </button>
                ))}
              </div>
            )}

            {missed && <p className="or-missed" role="status">{step.id === 'birthday'
              ? t('I heard “{heard}”. Say the day, month and year, like “12 March 1990”, or pick it below.', { heard })
              : t('I heard “{heard}”. Tap one above, or say it another way.', { heard })}</p>}
            {step.id === 'bornWhen' && p.bornWhen && <p className="or-said" key={p.bornWhen}>{t(BORN_READS[p.bornWhen].label)}</p>}
          </div>
          </>}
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
