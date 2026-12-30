import { useState } from 'react'
import './LogScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { ALL_SYMBOLS } from '../lib/newDream'
import type { Dream, DreamMood, DreamVisibility } from '../types/dream'
import { t } from '../lib/i18n'

interface LogScreenProps {
  dream: Dream
  /** Called on the way out with everything that was added or changed */
  onDone: (dream: Dream) => void
}

const MOODS: DreamMood[] = ['peaceful', 'joyful', 'anxious', 'scary', 'strange']

function Toggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      className={`toggle-track ${active ? 'active' : ''}`}
      onClick={onToggle}
      role="switch"
      aria-checked={active}
    >
      <div className="toggle-thumb" />
    </button>
  )
}

function localISO(d: Date) {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

const VISIBILITY_OPTIONS: { value: DreamVisibility; label: string; desc: string }[] = [
  { value: 'private', label: 'Only me', desc: 'Just your journal' },
  { value: 'circle',  label: 'Circle',  desc: 'The people you chose' },
  { value: 'public',  label: 'Everyone', desc: 'On the wall for all' },
]

/** Everything you can add to a dream that is already saved. Nothing here is needed. */
export function LogScreen({ dream, onDone }: LogScreenProps) {
  const [title,      setTitle]      = useState(dream.title)
  const [openedWith]                = useState(dream.title)
  const [transcript, setTranscript] = useState(dream.transcript)
  const [dreamDate,  setDreamDate]  = useState(() => localISO(new Date(dream.createdAt)))
  const [mood,       setMood]       = useState<DreamMood | undefined>(dream.mood)
  const [symbols,    setSymbols]    = useState<string[]>(dream.tags)
  const [showMore,   setShowMore]   = useState(false)
  const [lucid,      setLucid]      = useState(dream.lucid)
  const [recurring,  setRecurring]  = useState(dream.recurring)
  const [visibility, setVisibility] = useState<DreamVisibility>(dream.visibility)
  // Stories are only for dreams someone else may see.
  const [inStory,    setInStory]    = useState(dream.inStory)
  const [inFeed,     setInFeed]     = useState(dream.inFeed)

  function handleSetVisibility(v: DreamVisibility) {
    setVisibility(v)
    // When making public/circle, automatically add to feed and story; private dreams get neither
    if (v !== 'private') { setInFeed(true); setInStory(true) }
    else { setInFeed(false); setInStory(false) }
  }

  function toggleSymbol(s: string) {
    setSymbols(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])
  }

  function addTag(spoken: string) {
    const tag = spoken[0].toUpperCase() + spoken.slice(1)
    setSymbols(prev => (prev.some(s => s.toLowerCase() === tag.toLowerCase()) ? prev : [...prev, tag]))
  }

  function done() {
    // Left alone, it is the dream's title now: the reading may have named it while this page was open
    const named = title.trim() !== openedWith && title.trim()
    onDone({
      ...dream,
      ...(named && { title: named, quickTitle: false }),
      transcript,
      // The time of day is only kept while the day is the same
      createdAt: dreamDate === localISO(new Date(dream.createdAt)) ? dream.createdAt : new Date(dreamDate + 'T12:00:00').toISOString(),
      mood,
      lucid,
      recurring,
      tags: symbols,
      visibility,
      inStory: visibility !== 'private' && inStory,
      inFeed: visibility !== 'private' && inFeed,
    })
  }

  const unusedSymbols = ALL_SYMBOLS.filter(s => !symbols.includes(s))

  return (
    <div className="log-screen screen">
      {/* Header */}
      <div className="log-header">
        <button className="glass glass-circle" onClick={done} aria-label={t('Back to your dream')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>

      <div className="log-scroll">

        {/* Generated title — large, editable */}
        <div className="log-title-section">
          <VoiceInput kind="title" label={t('Title')} value={title} onChange={setTitle} placeholder={t('Name this dream')} maxLength={80} />
          {/* Date picker */}
          <div className="log-date-row">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="3" width="14" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
              <line x1="5" y1="1" x2="5" y2="5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
              <line x1="11" y1="1" x2="11" y2="5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
              <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.1"/>
            </svg>
            <input
              className="log-date-input"
              type="date"
              value={dreamDate}
              max={localISO(new Date())}
              onChange={e => setDreamDate(e.target.value)}
            />
          </div>
        </div>

        {/* The dream itself. Speaking adds to it. */}
        <div className="log-section">
          <VoiceInput kind="note" label={t('Say more')} value={transcript} onChange={setTranscript} placeholder={t('Tell the dream')} maxLength={8000} />
          <p className="log-hint">{t('Tap the microphone to add what you just remembered.')}</p>
        </div>

        {/* Symbols & patterns */}
        <div className="log-section">
          <div className="log-label">{t('Symbols & patterns')}</div>
          <div className="log-chips-row">
            {symbols.map(s => (
              <button key={s} className="log-chip log-chip-selected" onClick={() => toggleSymbol(s)}>
                {t(s)} ×
              </button>
            ))}
          </div>

          {/* Add more symbols */}
          <div className="log-add-symbols">
            {unusedSymbols.slice(0, 8).map(s => (
              <button key={s} className="log-chip" onClick={() => toggleSymbol(s)}>
                + {t(s)}
              </button>
            ))}
          </div>

          {/* Custom tag input */}
          <div className="log-custom-tag-row">
            <VoiceInput label={t('Symbol')} value="" onChange={() => {}} onSaid={addTag} placeholder={t('Say another symbol')} maxLength={30} />
          </div>
        </div>

        {/* Mood */}
        <div className="log-section">
          <div className="log-label">{t('How did it feel?')}</div>
          <div className="mood-pills">
            {MOODS.map(value => (
              <button key={value} className={`mood-pill ${mood === value ? 'selected' : ''}`} aria-pressed={mood === value} onClick={() => setMood(m => m === value ? undefined : value)}>
                <MoodMark mood={value} size={16} />
                {t(value)}
              </button>
            ))}
          </div>
        </div>

        {/* More details toggle */}
        <div className="log-section">
          <button className="log-more-toggle" onClick={() => setShowMore(v => !v)}>
            {showMore ? t('Fewer details') : t('More details')}
          </button>
          {showMore && (
            <div className="log-more-content">
              <div className="log-more-row">
                <span className="log-more-label">{t('Lucid dream')}</span>
                <Toggle active={lucid} onToggle={() => setLucid(v => !v)} />
              </div>
              <div className="log-more-row">
                <span className="log-more-label">{t('Recurring')}</span>
                <Toggle active={recurring} onToggle={() => setRecurring(v => !v)} />
              </div>
            </div>
          )}
        </div>

        {/* Visibility */}
        <div className="log-section">
          <div className="log-label">{t('Who can see this?')}</div>
          <div className="log-visibility-row">
            {VISIBILITY_OPTIONS.map(({ value, label, desc }) => (
              <button
                key={value}
                className={`log-vis-card ${visibility === value ? 'selected' : ''}`}
                onClick={() => handleSetVisibility(value)}
              >
                <VisibilityMark who={value} size={20} />
                <span className="log-vis-label">{t(label)}</span>
                <span className="log-vis-desc">{t(desc)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Story & Feed toggles */}
        <div className="log-section log-sharing-section">
          {visibility !== 'private' && (
            <div className="log-more-row">
              <div className="log-toggle-info">
                <span className="log-more-label">{t('Add to Dream Story')}</span>
                <span className="log-more-hint">
                  {visibility === 'circle' ? t('Your circle and followers see it for 24h') : t('Everyone sees it for 24h')}
                </span>
              </div>
              <Toggle active={inStory} onToggle={() => setInStory(v => !v)} />
            </div>
          )}
          {visibility !== 'private' && (
            <div className="log-more-row">
              <div className="log-toggle-info">
                <span className="log-more-label">{t('Share to Feed')}</span>
                <span className="log-more-hint">
                  {visibility === 'circle' ? t('Visible to your circle') : t('Visible to everyone')}
                </span>
              </div>
              <Toggle active={inFeed} onToggle={() => setInFeed(v => !v)} />
            </div>
          )}
        </div>

        {/* Save */}
        <div className="log-save-section">
          <button className="btn-primary" onClick={done}>{t('Done')}</button>
        </div>

      </div>
    </div>
  )
}
