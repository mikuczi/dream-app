import { useState } from 'react'
import { dreamStage, STAGE_LABEL } from '../utils/dreamStatus'
import './DreamDetailScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { DoorMark } from '../components/DoorMark'
import type { Dream, DreamMood, DreamInterpretation, DreamVisibility } from '../types/dream'
import { DREAM_SYMBOLS } from '../data/symbols'
import { ShareDreamSheet } from './ShareDreamSheet'
import { EightWays } from '../components/EightWays'

interface DreamDetailScreenProps {
  dream: Dream
  onBack: () => void
  onSetVisibility: (id: string, v: DreamVisibility) => void
  onDelete: (id: string) => void
  onBookmark?: (id: string) => void
  onShareToStory?: (dream: Dream) => void
  onShareToCircle?: (dream: Dream) => void
  hasCircle?: boolean
  /** A reading for this dream is in progress */
  reading?: boolean
  /** Ask Claude for a reading; resolves to an error message or null */
  onUpdate: (id: string, patch: Partial<Dream>) => void
  onRequestReading?: (dream: Dream) => Promise<string | null>
  /** Why the last automatic reading didn't come, from App (shown with "Try again") */
  readingError?: string | null
  /** A picture for this dream is being made */
  imaging?: boolean
  /** Why the last picture didn't come */
  imageError?: string | null
  /** Ask the server for a picture made from the dream */
  onRequestImage?: (dream: Dream) => Promise<string | null>
  /** Opens the page where more can be added */
  onAddMore: () => void
  openOn?: DreamTab
}

/** The written readings come from our server. Until it is online only the eight questions are shown. */
const CAN_READ = Boolean(import.meta.env.VITE_BACKEND_URL)

export type DreamTab = 'dream' | 'interpretations' | 'tags' | 'map'
const TAB_LABELS: Record<DreamTab, string> = { dream: 'Dream', interpretations: 'Meanings', tags: 'Symbols', map: 'Map' }


const FRAMEWORKS: DreamInterpretation['framework'][] = [
  'jungian', 'freudian', 'symbolic', 'neuroscience', 'narrative',
]

const FRAMEWORK_LABELS: Record<DreamInterpretation['framework'], string> = {
  jungian:      'Jungian',
  freudian:     'Freudian',
  symbolic:     'Symbolic',
  narrative:    'Narrative',
  neuroscience: 'Neuroscience',
}

// Gradient artworks per mood — high contrast dark backgrounds
const MOOD_ARTWORK: Record<DreamMood, string> = {
  peaceful:  'radial-gradient(ellipse at 40% 30%, #0d1a0e 0%, #050d06 50%, #020502 100%)',
  joyful:    'radial-gradient(ellipse at 60% 40%, #1a1020 0%, #0d0810 50%, #030205 100%)',
  anxious:   'radial-gradient(ellipse at 50% 50%, #1a1010 0%, #100808 50%, #050202 100%)',
  scary:     'radial-gradient(ellipse at 50% 20%, #120808 0%, #090404 50%, #020101 100%)',
  strange:   'radial-gradient(ellipse at 30% 60%, #0a0a1a 0%, #060610 50%, #020204 100%)',
}

function formatDateShort(isoString: string): string {
  const date = new Date(isoString)
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`
}

const VIS_LABELS: Record<DreamVisibility, string> = { private: 'Only me', circle: 'Circle', public: 'Everyone' }

export function DreamDetailScreen({ dream, onBack, onSetVisibility, onDelete, onBookmark, onShareToStory, onUpdate, reading = false, onRequestReading, readingError: autoReadingError = null, imaging = false, imageError = null, onRequestImage, onAddMore, openOn = 'dream' }: DreamDetailScreenProps) {
  const [tab,           setTab]           = useState<DreamTab>(openOn)
  const interpretations = dream.interpretations ?? []
  const [requesting,    setRequesting]    = useState(false)
  const [ownReadingError, setReadingError] = useState<string | null>(null)
  const readingError = ownReadingError ?? autoReadingError
  const stage = dreamStage(dream)
  const interpreting = reading || requesting || stage === 'reading' || stage === 'transcribing'
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [localComments, setLocalComments] = useState(dream.comments ?? [])
  const [notes,         setNotes]         = useState(dream.notes ?? '')
  const [showMenu,      setShowMenu]      = useState(false)
  const [showShare,     setShowShare]     = useState(false)
  const [storyShared,   setStoryShared]   = useState(false)
  const currentVisibility: DreamVisibility = dream.visibility ?? (dream.isPrivate ? 'private' : 'public')

  const transcriptLower = dream.transcript.toLowerCase()
  const matchedSymbols  = DREAM_SYMBOLS.filter(sym => {
    const tagMatch      = dream.tags.some(t => sym.relatedTags.some(rt => rt === t || t.includes(rt) || rt.includes(t)))
    const transcriptMatch = sym.relatedTags.some(rt => transcriptLower.includes(rt))
    return tagMatch || transcriptMatch
  }).slice(0, 6)

  // People/character entities from tags
  const characterTags = dream.tags.filter(t =>
    ['family', 'people', 'mother', 'father', 'sister', 'brother', 'friend', 'stranger', 'child', 'baby'].some(k => t.toLowerCase().includes(k))
  )

  async function handleInterpret() {
    if (interpretations.length > 0 || interpreting || !onRequestReading) return
    setReadingError(null)
    setRequesting(true)
    const error = await onRequestReading(dream)
    setRequesting(false)
    setReadingError(error)
  }

  // Show the lenses in the app's usual order
  const orderedInterpretations = [...interpretations].sort(
    (a, b) => FRAMEWORKS.indexOf(a.framework) - FRAMEWORKS.indexOf(b.framework),
  )

  function saveNotes(text: string) {
    setNotes(text)
    onUpdate(dream.id, { notes: text })
  }

  function addReflection(text: string) {
    const all = [...localComments, { id: Date.now().toString(), userId: 'me', userName: 'You', text, createdAt: new Date().toISOString() }]
    setLocalComments(all)
    onUpdate(dream.id, { comments: all })
  }

  const artwork = dream.artwork ?? MOOD_ARTWORK[dream.mood ?? 'strange']

  return (
    <div className="dd-screen">

      {/* ── Header ──────────────────────────────────────── */}
      <div className="dd-header">
        <button className="dd-back" onClick={onBack} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        <div className="dd-header-center">
          <div className="dd-header-avatar"><MoodMark mood={dream.mood} size={18} /></div>
          <span className="dd-header-label">Dream</span>
        </div>

        <button className="dd-options" onClick={() => setShowMenu(v => !v)}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <circle cx="4"  cy="10" r="1.5"/>
            <circle cx="10" cy="10" r="1.5"/>
            <circle cx="16" cy="10" r="1.5"/>
          </svg>
        </button>
      </div>

      {/* Options menu */}
      {showMenu && (
        <>
          <div className="dd-menu-scrim" onClick={() => setShowMenu(false)} />
          <div className="dd-menu">
            <button className="dd-menu-item" onClick={onAddMore}>
              Add or change something
            </button>
            <button className="dd-menu-item" onClick={() => { setShowMenu(false); setShowShare(true) }}>
              Share dream
            </button>
            <button className="dd-menu-item" onClick={() => { onBookmark?.(dream.id); setShowMenu(false) }}>
              {dream.bookmarked ? 'Remove bookmark' : 'Bookmark dream'}
            </button>
            {/* Visibility picker */}
            <div className="dd-vis-section">
              <span className="dd-vis-label">Visibility</span>
              <div className="dd-vis-row">
                {(['private', 'circle', 'public'] as DreamVisibility[]).map(v => (
                  <button
                    key={v}
                    className={`dd-vis-btn ${currentVisibility === v ? 'active' : ''}`}
                    onClick={() => { onSetVisibility(dream.id, v); setShowMenu(false) }}
                  >
                    <VisibilityMark who={v} />
                    <span>{VIS_LABELS[v]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Artwork ─────────────────────────────────────── */}
      <div
        className={`dd-artwork ${dream.imageUrl ? 'has-image' : ''}`}
        style={{ background: dream.imageUrl ? `center / cover no-repeat url("${dream.imageUrl}"), ${artwork}` : artwork }}
      >
        <div className="dd-artwork-overlay" />
      </div>

      {/* ── Scrollable body ─────────────────────────────── */}
      <div className="dd-scroll">
      <div className="dd-scroll-card">

        {/* Title + date */}
        <div className="dd-title-section">
          <h1 className="dd-title">{dream.title}</h1>
          <p className="dd-date">
            {formatDateShort(dream.createdAt)}
            {currentVisibility !== 'public' && <span className="dd-who"><VisibilityMark who={currentVisibility === 'circle' ? 'circle' : 'private'} size={14} /> {currentVisibility === 'circle' ? 'Circle' : 'Only me'}</span>}
          </p>
          {!dream.imageUrl && onRequestImage && (
            <div className="dd-image-status" role="status">
              {imaging
                ? <span className="dd-image-making"><DoorMark size={96} /><span>Making your picture. It lands here when it’s ready.</span></span>
                : (
                  <>
                    {imageError && <span className="dd-image-error">{imageError}</span>}
                    <button className="dd-image-btn" onClick={() => void onRequestImage(dream)}>
                      {imageError ? 'Try again' : 'Picture this dream'}
                    </button>
                  </>
                )}
            </div>
          )}
        </div>

        {/* ── Tab bar ─────────────────────────────────── */}
        <div className="dd-tabs">
          {(['dream', 'interpretations', 'tags', 'map'] as DreamTab[]).map(t => (
            <button
              key={t}
              className={`dd-tab ${tab === t ? 'active' : ''}`}
              onClick={() => setTab(t)}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="dd-tab-line" />

        {/* ── DREAM tab ───────────────────────────────── */}
        {tab === 'dream' && (
          <div className="dd-tab-content">
            {stage === 'transcribing' || stage === 'failed' ? (
              <p className={`dd-transcript dd-transcript-pending ${stage === 'failed' ? 'is-failed' : ''}`} role="status">
                {STAGE_LABEL[stage]}
              </p>
            ) : (
              <p className="dd-transcript">{dream.transcript}</p>
            )}

            {/* Notes */}
            <div className="dd-notes-section">
              <p className="dd-notes-label">Notes</p>
              <VoiceInput kind="note" label="Notes" value={notes} onChange={saveNotes} placeholder="Say a note to yourself">
                {notes && <button className="voice-input-side is-quiet" onClick={() => saveNotes('')}>Clear</button>}
              </VoiceInput>
            </div>

            {/* Meta strip */}
            <div className="dd-meta-strip">
              <button className="dd-meta-item" onClick={onAddMore}>
                <span className="dd-meta-val"><MoodMark mood={dream.mood} size={20} /></span>
                <span className="dd-meta-key">{dream.mood ?? 'add a feeling'}</span>
              </button>
              <div className="dd-meta-item">
                <span className="dd-meta-val">{dream.lucid ? 'Lucid' : 'Non-lucid'}</span>
                <span className="dd-meta-key">state</span>
              </div>
              <div className="dd-meta-item">
                <span className="dd-meta-val">{dream.clarity ? `${dream.clarity}/5` : '–'}</span>
                <span className="dd-meta-key">clarity</span>
              </div>
            </div>

            {/* Reflections */}
            <div className="dd-section">
              <p className="dd-section-title">Reflections</p>
              {localComments.length === 0 && (
                <p className="dd-empty-note">Nothing here yet.</p>
              )}
              {localComments.map(c => (
                <div key={c.id} className="dd-comment">
                  <p className="dd-comment-text">{c.text}</p>
                </div>
              ))}
              <div className="dd-comment-row">
                <VoiceInput value="" onChange={() => {}} onSaid={addReflection} label="Reflection" placeholder="Say what it makes you think of" />
              </div>
            </div>

            {/* Delete */}
            <div className="dd-delete-section">
              {confirmDelete ? (
                <div className="dd-delete-confirm">
                  <p className="dd-delete-text">Delete this dream? This cannot be undone.</p>
                  <div className="dd-delete-row">
                    <button className="dd-delete-cancel" onClick={() => setConfirmDelete(false)}>Cancel</button>
                    <button className="dd-delete-ok" onClick={() => onDelete(dream.id)}>Delete</button>
                  </div>
                </div>
              ) : (
                <button className="dd-delete-btn" onClick={() => setConfirmDelete(true)}>Delete dream</button>
              )}
            </div>
          </div>
        )}

        {/* ── INTERPRETATIONS tab ─────────────────────── */}
        {tab === 'interpretations' && (
          <div className="dd-tab-content">
            {interpretations.length === 0 ? (CAN_READ &&
              <div className="dd-interpret-idle">
                <p className="dd-interpret-hint">
                  Read this dream through five lenses: Jungian, Freudian, symbolic, neuroscience and narrative. Written by AI, for reflection, not advice.
                </p>
                {readingError && <p className="dd-interpret-error" role="alert">{readingError}</p>}
                <button
                  className={`dd-interpret-btn ${interpreting ? 'loading' : ''}`}
                  onClick={handleInterpret}
                  disabled={interpreting}
                >
                  {interpreting
                    ? 'Reading your dream…'
                    : readingError ? 'Try again' : 'Explore meanings'
                  }
                </button>
              </div>
            ) : (
              <div className="dd-interpretations">
                {dream.supportNote && <p className="dd-support-note">{dream.supportNote}</p>}
                {dream.reflection && (
                  <div className="dd-reflection">
                    <p className="dd-interp-framework">TO CARRY WITH YOU TODAY</p>
                    <p className="dd-reflection-text">{dream.reflection}</p>
                  </div>
                )}
                {orderedInterpretations.map(interp => (
                  <div key={interp.id} className="dd-interp-card">
                    <p className="dd-interp-framework">{FRAMEWORK_LABELS[interp.framework].toUpperCase()}</p>
                    <p className="dd-interp-text">{interp.text}</p>
                  </div>
                ))}
              </div>
            )}
            {dream.transcript && <EightWays said={dream.transcript} />}
          </div>
        )}

        {/* ── TAGS tab ────────────────────────────────── */}
        {tab === 'tags' && (
          <div className="dd-tab-content">

            {/* Characters */}
            {(characterTags.length > 0 || dream.tags.length > 0) && (
              <div className="dd-tags-group">
                {dream.tags.map(tag => (
                  <div key={tag} className="dd-entity-pill">
                    <svg className="dd-entity-icon" width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <circle cx="7" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.2"/>
                      <path d="M2 13c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                    </svg>
                    <span>{tag}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Symbols */}
            {matchedSymbols.length > 0 && (
              <>
                <div className="dd-tags-divider" />
                <p className="dd-tags-section-label">SYMBOLS</p>
                <div className="dd-symbol-grid">
                  {matchedSymbols.map(sym => (
                    <div key={sym.id} className="dd-symbol-card">
                      <div className="dd-symbol-icon-area">
                        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" opacity="0.7">
                          <circle cx="16" cy="13" r="5.5" stroke="currentColor" strokeWidth="1.5"/>
                          <path d="M5 28c0-6.075 4.925-11 11-11s11 4.925 11 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                      </div>
                      <p className="dd-symbol-name">{sym.name}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {matchedSymbols.length === 0 && dream.tags.length === 0 && (
              <p className="dd-empty-note">No tags or symbols detected.</p>
            )}
          </div>
        )}

        {/* ── MAP tab ─────────────────────────────────── */}
        {tab === 'map' && (
          <div className="dd-tab-content">
            <div className="dd-map-placeholder">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" opacity="0.3">
                <circle cx="24" cy="20" r="8" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M24 44C24 44 8 30 8 20a16 16 0 0132 0c0 10-16 24-16 24z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
              <p className="dd-map-label">Show it to everyone</p>
              <button
                className="dd-map-btn"
                onClick={() => onSetVisibility(dream.id, currentVisibility === 'public' ? 'private' : 'public')}
              >
                {currentVisibility === 'public' ? 'Shared' : 'Share with everyone'}
              </button>
            </div>
          </div>
        )}

      </div>{/* dd-scroll-card */}
      </div>{/* dd-scroll */}

      {storyShared && (
        <div className="dd-toast">Added to your story</div>
      )}


      {showShare && (
        <ShareDreamSheet
          dream={dream}
          onClose={() => setShowShare(false)}
          onShareToStory={d => {
            // Sharing a private dream to the story is a clear choice to share it, so open it
            // to the circle only (the least public option), never straight to everyone.
            let shared = d
            if (currentVisibility === 'private') {
              onSetVisibility(d.id, 'circle')
              shared = { ...d, visibility: 'circle', isPrivate: false }
            }
            onShareToStory?.(shared); setStoryShared(true); setTimeout(() => setStoryShared(false), 2500)
          }}
        />
      )}
    </div>
  )
}
