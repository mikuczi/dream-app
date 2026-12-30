// One reading of a dream, drawn the way its lens thinks: Jungian as a cast of figures and a
// balance, Freudian as disguises taken off, Symbolic as a dream dictionary, Science as lab
// notes with a night of sleep, Story as a timeline. Then the schools asked for one at a time:
// Gestalt as voices, Adler as a rehearsal, Counters as links, Existential as doors, Group as a
// table of people, Nightmare as another ending. Older readings are plain text.
import type { ReactNode } from 'react'
import './LensReading.css'
import type {
  AdlerianParts, ContinuityParts, DreamInterpretation, ExistentialParts, FreudianParts, GestaltParts, GroupParts,
  JungianParts, NarrativeParts, NeuroscienceParts, NightmareParts, SymbolicParts,
} from '../types/dream'
import { t } from '../lib/i18n'
import { sourcesFor } from '../data/readingSources'

export function LensReading({ interp }: { interp: DreamInterpretation }) {
  return <>{lensBody(interp)}<ReadingSources interp={interp} /></>
}

function lensBody(interp: DreamInterpretation) {
  const p = interp.parts
  if (!p) return <p className="dd-interp-text">{interp.text}</p>
  switch (interp.framework) {
    case 'jungian':      return <Jungian p={p as JungianParts} />
    case 'freudian':     return <Freudian p={p as FreudianParts} />
    case 'symbolic':     return <Symbolic p={p as SymbolicParts} />
    case 'neuroscience': return <Science p={p as NeuroscienceParts} />
    case 'narrative':    return <Story p={p as NarrativeParts} />
    case 'gestalt':      return <Voices p={p as GestaltParts} />
    case 'adlerian':     return <Rehearsal p={p as AdlerianParts} />
    case 'continuity':   return <Links p={p as ContinuityParts} />
    case 'existential':  return <Room p={p as ExistentialParts} />
    case 'group':        return <Table p={p as GroupParts} />
    case 'nightmare':    return <NewEnding p={p as NightmareParts} />
    default:             return <p className="dd-interp-text">{interp.text}</p>
  }
}

/* ── Where the reading's ideas come from: picked from a fixed list of real works, closed until tapped ── */
function ReadingSources({ interp }: { interp: DreamInterpretation }) {
  const cited = sourcesFor(interp)
  if (!cited.length) return null
  return (
    <details className="lens-sources">
      <summary>
        <svg className="lens-icon" viewBox="0 0 24 24" aria-hidden><path d="M5 4h10l4 4v12H5zM15 4v4h4M8 12h8M8 16h6" /></svg>
        <span>{t('Sources')}</span>
        <span className="lens-sources-count">{cited.length}</span>
        <svg className="lens-sources-chev" viewBox="0 0 24 24" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <ul>
        {cited.map(({ source, why }) => (
          <li key={source.id}>
            <p className="lens-sources-title">
              {source.url
                ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                : source.title}
            </p>
            <p className="lens-sources-by">{source.author}, {source.year}</p>
            <p className="lens-sources-why">{t(why)}</p>
          </li>
        ))}
      </ul>
      <p className="lens-sources-note">{t('Dream interpretation is a way to reflect, not scientific fact.')}</p>
    </details>
  )
}

/* ── Jungian: who appears, the shadow, the balance, a question ── */
function Jungian({ p }: { p: JungianParts }) {
  return (
    <div className="lens lens--jung">
      <p className="lens-lead">{p.gist}</p>

      <section>
        <h3 className="lens-label">{t('Who appears')}</h3>
        <div className="jung-cast">
          {p.figures.map((f, i) => (
            <div className="jung-figure" key={i}>
              <p className="jung-in-dream">{f.in_dream}</p>
              <p className="jung-archetype"><span className="lens-mark" aria-hidden />{f.archetype}</p>
              <p className="jung-why">{f.why}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="jung-shadow">
        <svg className="lens-icon" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16" className="fill" /></svg>
        <div>
          <h3 className="lens-label">{t('Your shadow')}</h3>
          <p className="lens-body">{p.shadow}</p>
        </div>
      </section>

      <section>
        <h3 className="lens-label">{t('What the dream balances')}</h3>
        <div className="jung-balance">
          <div>
            <p className="jung-side">{t('Awake you lean toward')}</p>
            <p className="jung-weight">{p.compensation.waking}</p>
          </div>
          <svg className="jung-fulcrum" viewBox="0 0 24 40" aria-hidden><path d="M12 2v26M5 36l7-8 7 8z" /></svg>
          <div>
            <p className="jung-side">{t('The dream adds')}</p>
            <p className="jung-weight">{p.compensation.dream_adds}</p>
          </div>
        </div>
      </section>

      <section className="jung-question">
        <h3 className="lens-label">{t('Sit with this')}</h3>
        <p>{p.question}</p>
      </section>
    </div>
  )
}

/* ── Freudian: the wish underneath, the disguises, yesterday, what was hidden ── */
const MECHANISM: Record<FreudianParts['disguises'][number]['mechanism'], string> = {
  condensation: 'Several things in one',
  displacement: 'Feeling moved elsewhere',
  symbolisation: 'An idea made a picture',
  reversal: 'Turned into its opposite',
}
function Freudian({ p }: { p: FreudianParts }) {
  return (
    <div className="lens lens--freud">
      <p className="lens-small">{p.gist}</p>

      <section className="freud-wish">
        <h3 className="lens-label">{t('Underneath it all')}</h3>
        <p>{p.wish}</p>
      </section>

      <section>
        <h3 className="lens-label">{t('What the dream dressed up')}</h3>
        <ul className="freud-pairs">
          {p.disguises.map((d, i) => (
            <li key={i}>
              <div className="freud-pair">
                <span className="freud-dreamt">{d.dreamt}</span>
                <svg className="lens-icon freud-arrow" viewBox="0 0 24 24" aria-label={t('stands for')}><path d="M4 12h15M14 7l5 5-5 5" /></svg>
                <span className="freud-means">{d.stands_for}</span>
              </div>
              <span className="lens-chip"><span className="lens-mark" aria-hidden />{t(MECHANISM[d.mechanism])}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="freud-notes">
        <section className="freud-note">
          <svg className="lens-icon" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
          <div>
            <h3 className="lens-label">{t('Left over from yesterday')}</h3>
            <p className="lens-body">{p.day_residue}</p>
          </div>
        </section>
        <section className="freud-note">
          <span className="freud-redacted" aria-hidden><i /><i /><i /></span>
          <div>
            <h3 className="lens-label">{t('Kept out of the picture')}</h3>
            <p className="lens-body">{p.censored}</p>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ── Symbolic: a dream dictionary, one entry per symbol ── */
function Symbolic({ p }: { p: SymbolicParts }) {
  return (
    <div className="lens lens--sym">
      <p className="lens-body sym-gist">{p.gist}</p>
      <ol className="sym-entries">
        {p.symbols.map((s, i) => (
          <li className="sym-entry" key={i}>
            <p className="sym-head"><span className="sym-num">{i + 1}</span>{s.symbol}</p>
            <dl className="sym-lore">
              {s.lore.map((l, j) => (
                <div key={j}><dt>{l.source}</dt><dd>{l.meaning}</dd></div>
              ))}
            </dl>
            <p className="sym-you"><span className="lens-mark" aria-hidden /><span><b>{t('For you')}</b> {s.for_you}</span></p>
          </li>
        ))}
      </ol>
      <section className="sym-thread">
        <svg className="lens-icon" viewBox="0 0 48 12" aria-hidden><circle cx="6" cy="6" r="3" /><circle cx="24" cy="6" r="3" /><circle cx="42" cy="6" r="3" /><path d="M9 6h12M27 6h12" /></svg>
        <h3 className="lens-label">{t('Read together')}</h3>
        <p>{p.thread}</p>
      </section>
    </div>
  )
}

/* ── Science: a night of sleep, emotional load, processes, one finding ── */
const STAGE = { rem: 'REM sleep', nrem: 'Deep, non-REM sleep', unclear: 'Hard to say' } as const
const CHARGE = { low: 'Low', medium: 'Medium', high: 'High' } as const
const PROCESS: Record<NeuroscienceParts['processes'][number]['kind'], { name: string; icon: ReactNode }> = {
  memory:      { name: 'Filing memories',          icon: <path d="M5 6h14v12H5zM5 10h14M10 14h4" /> },
  emotion:     { name: 'Processing feelings',      icon: <path d="M3 12h4l2-5 4 10 2-5h6" /> },
  threat:      { name: 'Rehearsing a danger',      icon: <path d="M12 4l9 16H3zM12 10v4M12 17v.5" /> },
  association: { name: 'Linking old and new',      icon: <><circle cx="7" cy="12" r="3" /><circle cx="17" cy="12" r="3" /><path d="M10 12h4" /></> },
  problem:     { name: 'Working on a problem',     icon: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" /> },
}
// A typical night: wake 6, REM 14, light 24, deep 40. REM spans and deep spans are drawn on top.
const NIGHT = '0,6 10,24 20,32 30,40 48,40 56,32 62,14 70,14 76,32 86,40 100,40 108,32 116,14 128,14 134,32 146,40 152,32 166,32 172,14 190,14 196,32 216,32 222,14 246,14 252,24 262,32 270,14 292,14 300,6'
const REM_SPANS = [[62, 70], [116, 128], [172, 190], [222, 246], [270, 292]]
const DEEP_SPANS = [[30, 48], [86, 100]]
function Science({ p }: { p: NeuroscienceParts }) {
  const lit = { low: 1, medium: 2, high: 3 }[p.charge]
  const spans = p.stage.stage === 'rem' ? REM_SPANS : p.stage.stage === 'nrem' ? DEEP_SPANS : []
  const y = p.stage.stage === 'rem' ? 14 : 40
  return (
    <div className="lens lens--sci">
      <div className="sci-stats">
        <div className="sci-tile sci-night">
          <p className="lens-label">{t('Likely dreamt in')}</p>
          <p className="sci-value">{t(STAGE[p.stage.stage])}</p>
          <svg className="sci-hypno" viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden>
            <polyline points={NIGHT} />
            {spans.map(([a, b]) => <line key={a} x1={a} x2={b} y1={y} y2={y} className="lit" />)}
          </svg>
          <p className="sci-axis"><span>{t('Fall asleep')}</span><span>{t('Wake')}</span></p>
        </div>
        <div className="sci-tile">
          <p className="lens-label">{t('Emotional load')}</p>
          <p className="sci-value">{t(CHARGE[p.charge])}</p>
          <div className="sci-meter" aria-hidden>{[1, 2, 3].map(n => <i key={n} className={n <= lit ? 'on' : ''} />)}</div>
        </div>
      </div>

      <p className="sci-gist">{p.gist}</p>

      <ul className="sci-processes">
        {p.processes.map((x, i) => (
          <li key={i}>
            <svg className="lens-icon sci-icon" viewBox="0 0 24 24" aria-hidden>{PROCESS[x.kind].icon}</svg>
            <div>
              <p className="sci-process">{t(PROCESS[x.kind].name)}</p>
              {x.from_dream && <p className="sci-seen">{t('Seen in: {where}', { where: x.from_dream })}</p>}
              <p className="sci-text">{x.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="sci-why">{p.stage.why}</p>

      <section className="sci-fact">
        <p className="lens-label"><span className="lens-mark" aria-hidden />{t('One finding')}</p>
        <p>{p.fact}</p>
      </section>
    </div>
  )
}

/* ── Story: logline, the beats on a line, where it turns, another ending ── */
const ACT: Record<NarrativeParts['beats'][number]['act'], string> = {
  opening: 'Opening', rising: 'Rising', turn: 'The turn', climax: 'Climax', ending: 'Ending', 'cut off': 'Cut off',
}
function Story({ p }: { p: NarrativeParts }) {
  return (
    <div className="lens lens--story">
      <section>
        <h3 className="lens-label">{p.reading ? t('What it’s about, without the props') : t('In one line')}</h3>
        <p className="lens-lead">{p.gist}</p>
      </section>

      {p.reading && <p className="lens-body story-reading">{p.reading}</p>}

      <section>
        {p.reading && <h3 className="lens-label">{t('The moments that give it away')}</h3>}
        <ol className="story-line">
          {p.beats.map((b, i) => (
            <li key={i} className={`story-beat story-beat--${b.act.replace(' ', '-')}`}>
              <span className="story-dot" aria-hidden />
              <p className="story-act">{t(ACT[b.act])}</p>
              <p className="story-text">{b.text}</p>
              {b.means && <p className="story-means">{b.means}</p>}
            </li>
          ))}
        </ol>
      </section>

      {!p.reading && (
        <section className="story-turn">
          <h3 className="lens-label">{t('Where it turns')}</h3>
          <p>“{p.turning_point.replace(/^[“"]|[”"]$/g, '')}”</p>
        </section>
      )}

      {p.left_open && (
        <section>
          <h3 className="lens-label">{t('What stays open')}</h3>
          <p className="lens-body">{p.left_open}</p>
        </section>
      )}

      <section>
        <h3 className="lens-label">{p.reading ? t('Where you may know it from') : t('The story you might be telling yourself')}</h3>
        <p className="lens-body">{p.your_story}</p>
      </section>

      {p.other_ending && (
        <section className="story-other">
          <h3 className="lens-label">{p.reading ? t('One more minute of it') : t('Another ending')}</h3>
          <p className="lens-body">{p.other_ending}</p>
        </section>
      )}
    </div>
  )
}

/* ── Gestalt: the parts of the dream speak for themselves ── */
function Voices({ p }: { p: GestaltParts }) {
  return (
    <div className="lens lens--gestalt">
      <p className="lens-lead">{p.gist}</p>
      <ul className="ges-voices">
        {p.voices.map((v, i) => (
          <li key={i} className="ges-voice">
            <p className="ges-who"><span className="lens-mark" aria-hidden />{v.part}</p>
            <p className="ges-says">{v.says}</p>
          </li>
        ))}
      </ul>
      <section>
        <h3 className="lens-label">{t('Where you turned away')}</h3>
        <p className="lens-body">{p.avoided}</p>
      </section>
      <section className="ges-finish">
        <h3 className="lens-label">{t('Say it out loud, and finish it')}</h3>
        <p>{p.finish}</p>
      </section>
    </div>
  )
}

/* ── Adler: what the dream rehearses, the old move and another one, one step ── */
function Rehearsal({ p }: { p: AdlerianParts }) {
  return (
    <div className="lens lens--adler">
      <p className="lens-lead">{p.gist}</p>
      <section>
        <h3 className="lens-label">{t('What it may be practice for')}</h3>
        <p className="lens-body">{p.task}</p>
      </section>
      <div className="adl-moves">
        <div><p className="adl-side">{t('Your usual move')}</p><p className="adl-move">{p.move.usual}</p></div>
        <div className="is-new"><p className="adl-side">{t('Another one')}</p><p className="adl-move">{p.move.instead}</p></div>
      </div>
      <section>
        <h3 className="lens-label">{t('The feeling it leaves you with')}</h3>
        <p className="lens-body">{p.mood_left}</p>
      </section>
      <section className="adl-step">
        <h3 className="lens-label">{t('Try this week')}</h3>
        <p>{p.step}</p>
      </section>
    </div>
  )
}

/* ── The counters: a detail of the dream next to what it may come from, and what is usual ── */
function Links({ p }: { p: ContinuityParts }) {
  return (
    <div className="lens lens--links">
      <p className="lens-lead">{p.gist}</p>
      <section>
        <h3 className="lens-label">{t('The dream, and the day')}</h3>
        <ul className="lin-pairs">
          {p.links.map((l, i) => (
            <li key={i} className={l.known === 'guess' ? 'is-guess' : ''}>
              <span className="lin-dream">{l.in_dream}</span>
              <svg className="lin-line" viewBox="0 0 28 8" aria-hidden><circle cx="3" cy="4" r="3" /><path d="M6 4h16" /><circle cx="25" cy="4" r="3" /></svg>
              <span className="lin-life">{l.in_life}<small>{l.known === 'told' ? t('You told me') : t('My guess')}</small></span>
            </li>
          ))}
        </ul>
      </section>
      <div className="lin-two">
        <section><h3 className="lens-label">{t('Like your others')}</h3><p className="lens-body">{p.usual}</p></section>
        <section><h3 className="lens-label">{t('New in this one')}</h3><p className="lens-body">{p.unusual}</p></section>
      </div>
      <section className="lin-watch">
        <h3 className="lens-label">{t('Watch for this next')}</h3>
        <p className="lens-body">{p.watch}</p>
      </section>
    </div>
  )
}

/* ── Existential: how far each thing in the dream was open, drawn as doors ── */
const STANCE: Record<ExistentialParts['places'][number]['stance'], string> = { open: 'Open to you', narrow: 'A little way in', shut: 'No way in' }
function Room({ p }: { p: ExistentialParts }) {
  return (
    <div className="lens lens--room">
      <p className="lens-lead">{p.gist}</p>
      <ul className="roo-places">
        {p.places.map((x, i) => (
          <li key={i}>
            <svg className={`roo-door is-${x.stance}`} viewBox="0 0 28 44" aria-hidden>
              <rect x="1" y="1" width="26" height="42" rx="2" />
              {x.stance !== 'shut' && <path className="lit" d={x.stance === 'open' ? 'M4 4h20v36H4z' : 'M19 4h5v36h-5z'} />}
            </svg>
            <div>
              <p className="roo-what">{x.what}</p>
              <p className="roo-stance">{t(STANCE[x.stance])}</p>
              <p className="roo-how">{x.how}</p>
            </div>
          </li>
        ))}
      </ul>
      <section>
        <h3 className="lens-label">{t('There, and not taken')}</h3>
        <p className="lens-body">{p.closed}</p>
      </section>
      <section className="roo-awake"><p>{p.same_awake}</p></section>
    </div>
  )
}

/* ── The group: three people, each saying what it would mean if it were theirs ── */
function Table({ p }: { p: GroupParts }) {
  return (
    <div className="lens lens--group">
      <p className="lens-body">{p.gist}</p>
      <ul className="gro-people">
        {p.voices.map((v, i) => (
          <li key={i}>
            <p className="gro-who"><span className="lens-mark" aria-hidden />{v.who}</p>
            <p className="gro-says">{v.says}</p>
          </li>
        ))}
      </ul>
      <section>
        <h3 className="lens-label">{t('Nobody mentioned')}</h3>
        <p className="lens-body">{p.missed}</p>
      </section>
      <section className="gro-yours">
        <h3 className="lens-label">{t('It’s your dream again')}</h3>
        <p>{p.yours}</p>
      </section>
      <p className="lens-small">{t('These three are made up. The dream is yours, and so is the last word.')}</p>
    </div>
  )
}

/* ── Nightmare: the moment to change, other endings, what to do in the day ── */
function NewEnding({ p }: { p: NightmareParts }) {
  return (
    <div className="lens lens--night">
      <p className="lens-lead">{p.gist}</p>
      <section className="nig-turn">
        <h3 className="lens-label">{t('Change it here')}</h3>
        <p>{p.turn_at}</p>
      </section>
      <ul className="nig-endings">
        {p.endings.map((e, i) => (
          <li key={i}>
            <p className="nig-change">{e.change}</p>
            <p className="nig-scene">{e.scene}</p>
          </li>
        ))}
      </ul>
      <section>
        <h3 className="lens-label">{t('In the daytime')}</h3>
        <ol className="nig-steps">{p.practice.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </section>
      <p className="nig-care">{p.care}</p>
    </div>
  )
}
