import { useState } from 'react'
import { dreamStage, STAGE_LABEL } from '../utils/dreamStatus'
import './DreamDetailScreen.css'
import { VoiceInput } from '../components/VoiceInput'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { DoorLogo } from '../components/DoorLogo'
import type { Dream, DreamMood, DreamInterpretation, DreamVisibility } from '../types/dream'
import { DREAM_SYMBOLS } from '../data/symbols'
import { ShareDreamSheet } from './ShareDreamSheet'
import { LensReading } from '../components/LensReading'
import { EightWays } from '../components/EightWays'
import { useLiveReading } from '../lib/liveReading'
import { DreamSky } from '../components/DreamSky'
import type { Birth } from '../lib/sky'
import { matchLine, type DreamMatch } from '../lib/matches'
import './DreamMatchesScreen.css'
import { CommentList, LikedBy, LikersSheet, usePostResponses } from '../components/PostResponses'
import { DEMO } from '../data/mockCommunity'

interface DreamDetailScreenProps {
  dream: Dream
  /** Signed in: the likes and comments on this dream, once it's shared, come from the database */
  me?: string
  myName?: string
  onOpenProfile?: (uid: string) => void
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
  /** Just told: offer to tell another one */
  onAnother?: () => void
  /** For the reading against the sky: null until a birthday is given */
  birth?: Birth | null
  /** A sky reading for this dream is in progress, and why the last one didn't come */
  skyReading?: boolean
  skyError?: string | null
  onRequestSky?: (dream: Dream) => void
  onBirthday?: (dob: string) => void
  onOpenSettings?: () => void
  /** People who shared a dream close to this one. Null while looking or when matches are off. */
  matches?: DreamMatch[] | null
  onOpenMatches?: () => void
  /** The meaning style picked in the portrait: its tab opens first */
  preferredLens?: DreamInterpretation['framework']
  /** Opens "Talk to your dream" (only once it has been read) */
  onTalk?: () => void
}

/** The written readings come from our server. Until it is online only the eight questions are shown. */
const CAN_READ = Boolean(import.meta.env.VITE_BACKEND_URL)

export type DreamTab = 'dream' | 'interpretations' | 'sky' | 'tags'
const TAB_LABELS: Record<DreamTab, string> = { dream: 'Dream', interpretations: 'Meanings', sky: 'Stars', tags: 'Symbols' }


const FRAMEWORKS: DreamInterpretation['framework'][] = [
  'jungian', 'freudian', 'symbolic', 'neuroscience', 'narrative',
]

const FRAMEWORK_LABELS: Record<DreamInterpretation['framework'], string> = {
  jungian:      'Jungian',
  freudian:     'Freudian',
  symbolic:     'Symbolic',
  neuroscience: 'Science',
  narrative:    'Story',
}

/** What each lens looks at, under its name */
const FRAMEWORK_LOOKS_AT: Record<DreamInterpretation['framework'], string> = {
  jungian:      'Archetypes, the shadow and what your days leave out',
  freudian:     'Wishes, disguises and what was left over from the day',
  symbolic:     'What these pictures have meant across cultures',
  neuroscience: 'What sleep research suggests',
  narrative:    'The dream as a story: where it starts, turns and ends',
}

// Gradient artworks per mood — high contrast dark backgrounds
const MOOD_ARTWORK: Record<DreamMood, string> = {
  peaceful:  'radial-gradient(ellipse at 40% 30%, #0d1a0e 0%, #050d06 50%, #020502 100%)',
  joyful:    'radial-gradient(ellipse at 60% 40%, #1a1020 0%, #0d0810 50%, #030205 100%)',
  anxious:   'radial-gradient(ellipse at 50% 50%, #1a1010 0%, #100808 50%, #050202 100%)',
  scary:     'radial-gradient(ellipse at 50% 20%, #120808 0%, #090404 50%, #020101 100%)',
  strange:   'radial-gradient(ellipse at 30% 60%, #0a0a1a 0%, #060610 50%, #020204 100%)',
}

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

const VIS_LABELS: Record<DreamVisibility, string> = { private: 'Only me', circle: 'Circle', public: 'Everyone' }

export function DreamDetailScreen({ dream, onBack, onSetVisibility, onDelete, onBookmark, onShareToStory, onUpdate, reading = false, onRequestReading, readingError: autoReadingError = null, imaging = false, imageError = null, onRequestImage, onAddMore, openOn = 'dream', onAnother, birth = null, skyReading = false, skyError = null, onRequestSky, onBirthday, onOpenSettings, matches = null, onOpenMatches, preferredLens, onTalk, me, myName, onOpenProfile }: DreamDetailScreenProps) {
  const [tab,           setTab]           = useState<DreamTab>(openOn)
  const [lens,          setLens]          = useState<DreamInterpretation['framework'] | null>(null)
  const interpretations = dream.interpretations ?? []
  const live = useLiveReading(dream.id)
  const writing = interpretations.length === 0 ? live : undefined
  const [requesting,    setRequesting]    = useState(false)
  const [ownReadingError, setReadingError] = useState<string | null>(null)
  const readingError = ownReadingError ?? autoReadingError
  const stage = dreamStage(dream)
  const interpreting = reading || requesting || stage === 'reading' || stage === 'transcribing'
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [localComments, setLocalComments] = useState(dream.comments ?? [])
  const [reflection, setReflection] = useState('')
  const shared = dream.visibility === 'public' || dream.visibility === 'circle'
  const responses = usePostResponses(dream.id, shared && (!!me || DEMO))
  const [showLikers, setShowLikers] = useState(false)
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

  // Show the lenses in the app's usual order; while the reading is being written, the words so far
  const orderedInterpretations: DreamInterpretation[] = writing
    ? FRAMEWORKS.filter(f => writing.lenses[f]).map(f => ({ id: `${dream.id}-${f}`, framework: f, text: writing.lenses[f] ?? '', createdAt: dream.createdAt }))
    : [...interpretations].sort((a, b) => FRAMEWORKS.indexOf(a.framework) - FRAMEWORKS.indexOf(b.framework))
  const supportNote = writing ? writing.supportNote : dream.supportNote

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
        <button className="glass glass-circle" onClick={onBack} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        <button className="glass glass-circle" aria-label="More" onClick={() => setShowMenu(v => !v)}>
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

      <div className="dd-scroll">

        {/* ── Picture, or the door it will come through ───── */}
        <div className={`dd-hero ${dream.imageUrl ? 'has-image' : imaging ? 'is-making' : ''}`} style={dream.imageUrl ? undefined : { background: artwork }}>
          {dream.imageUrl
            ? <img key={dream.imageUrl} className="dd-hero-img" src={dream.imageUrl} alt="" />
            : (
              <div className="dd-hero-status" role="status">
                {imaging ? (
                  <>
                    <DoorLogo size={140} />
                    <p>Making your picture</p>
                  </>
                ) : (
                  <>
                    <DoorLogo size={140} />
                    {imageError && <p>{imageError}</p>}
                    {onRequestImage && (
                      <button className="dd-image-btn" onClick={() => void onRequestImage(dream)}>
                        {imageError ? 'Try again' : 'Picture this dream'}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
        </div>

        {/* ── Title ───────────────────────────────────── */}
        <div className="dd-title-section">
          <h1 className="dd-title">{dream.title}</h1>
          <div className="dd-facts">
            <button className="dd-fact" onClick={() => setShowMenu(true)} aria-label={`Who can see it: ${VIS_LABELS[currentVisibility]}`}>
              <VisibilityMark who={currentVisibility} size={16} /> {VIS_LABELS[currentVisibility]}
            </button>
            <button className="dd-fact" onClick={onAddMore}>
              {dream.mood ? <><MoodMark mood={dream.mood} size={16} /> <span className="dd-fact-mood">{dream.mood}</span></> : 'Add a feeling'}
            </button>
            {dream.lucid && <span className="dd-fact">Lucid</span>}
            {dream.recurring && <span className="dd-fact">Recurring</span>}
          </div>
          {onAnother && <button className="dd-another" onClick={onAnother}>Tell another dream</button>}
        </div>

        {/* ── Tab bar ─────────────────────────────────── */}
        <div className="dd-tabs">
          {(['dream', 'interpretations', 'sky', 'tags'] as DreamTab[]).map(t => (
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

            {onTalk && interpretations.length > 0 && (
              <button className="dd-talk" onClick={onTalk}>
                <span className="dd-talk-text">
                  <span className="dd-talk-title">{dream.chat?.length ? 'Go on talking to your dream' : 'Talk to your dream'}</span>
                  <span className="dd-talk-sub">{dream.chat?.length ? `${dream.chat.length} messages so far` : 'Ask it why. It answers, knowing its reading and you.'}</span>
                </span>
                <span className="dd-talk-mic" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
                </span>
              </button>
            )}

            {/* Somebody dreamt something close to this */}
            {matches && matches.length > 0 && onOpenMatches && (
              <button className="dm-teaser" onClick={onOpenMatches}>
                <span className="dm-faces" aria-hidden="true">
                  {matches.slice(0, 3).map(m => (
                    <span key={m.post.id} className="dm-avatar">{m.post.authorPhoto ? <img src={m.post.authorPhoto} alt="" /> : (m.post.authorName || 'D').charAt(0)}</span>
                  ))}
                </span>
                <span className="dm-teaser-text">
                  <span className="dm-teaser-title">{matches.length === 1 ? 'Somebody dreamt something close' : `${matches.length} people dreamt something close`}</span>
                  <span className="dm-teaser-line">{matchLine(matches[0])}</span>
                </span>
                <span className="dm-chev" aria-hidden="true">›</span>
              </button>
            )}

            {/* What others said: who liked it and the comments, once it's shared */}
            {shared && (responses.likers.length > 0 || responses.comments.length > 0) && (
              <div className="dd-section dd-responses">
                <h2 className="dd-section-title">{responses.comments.length > 0 ? `Likes and comments · ${responses.comments.length}` : 'Likes'}</h2>
                <LikedBy likers={responses.likers} me={me} onOpen={() => setShowLikers(true)} />
                <CommentList comments={responses.comments} me={me} myName={myName} onPerson={onOpenProfile} />
              </div>
            )}
            {showLikers && <LikersSheet likers={responses.likers} me={me} onClose={() => setShowLikers(false)} onPerson={onOpenProfile} />}

            {/* Notes */}
            <div className="dd-notes-section">
              <h2 className="dd-section-title">Notes</h2>
              <VoiceInput kind="note" label="Notes" value={notes} onChange={saveNotes} placeholder="Say a note to yourself">
                {notes && <button className="voice-input-side is-quiet" onClick={() => saveNotes('')}>Clear</button>}
              </VoiceInput>
            </div>

            {/* Reflections */}
            <div className="dd-section">
              <h2 className="dd-section-title">Reflections</h2>
              {localComments.map(c => (
                <div key={c.id} className="dd-comment">
                  <p className="dd-comment-text">{c.text}</p>
                </div>
              ))}
              <div className="dd-comment-row">
                <VoiceInput typeable value={reflection} onChange={setReflection} label="Reflection" placeholder="Write or say what it makes you think of"
                  onSaid={words => { addReflection(words); setReflection('') }}
                  onEnter={() => { if (reflection.trim()) { addReflection(reflection.trim()); setReflection('') } }}>
                  {reflection.trim() && <button className="voice-input-side" onClick={() => { addReflection(reflection.trim()); setReflection('') }}>Add</button>}
                </VoiceInput>
              </div>
            </div>

            {/* Delete */}
            <div className="dd-delete-section">
              <p className="dd-date">{longDate(dream.createdAt)}{dream.clarity ? `. Clarity ${dream.clarity} of 5.` : "."}</p>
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
            {interpretations.length === 0 && !writing ? (CAN_READ &&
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
              <div className="dd-interpretations" aria-busy={Boolean(writing)}>
                {supportNote && <p className="dd-support-note">{supportNote}</p>}
                {(() => {
                  const open = orderedInterpretations.find(i => i.framework === (lens ?? preferredLens)) ?? orderedInterpretations[0]
                  if (!open) return null
                  return (
                    <div className="dd-lens">
                      <div className="dd-lens-tabs" role="tablist" aria-label="Ways to read this dream">
                        {orderedInterpretations.map(interp => (
                          <button
                            key={interp.id}
                            role="tab"
                            id={`dd-lens-${interp.framework}`}
                            aria-selected={interp === open}
                            aria-controls="dd-lens-panel"
                            className={`dd-lens-tab dd-lens-tab--${interp.framework} ${interp === open ? 'active' : ''}`}
                            onClick={() => setLens(interp.framework)}
                          >
                            {FRAMEWORK_LABELS[interp.framework]}
                          </button>
                        ))}
                      </div>
                      <div className={open.parts ? 'dd-lens-panel' : 'dd-interp-card'} role="tabpanel" id="dd-lens-panel" aria-labelledby={`dd-lens-${open.framework}`} key={open.framework}>
                        <p className="dd-interp-framework">{FRAMEWORK_LOOKS_AT[open.framework]}</p>
                        <LensReading interp={open} />
                      </div>
                    </div>
                  )
                })()}
                {!writing && onTalk && (
                  <button className="dd-talk" onClick={onTalk}>
                    <span className="dd-talk-text">
                      <span className="dd-talk-title">{dream.chat?.length ? 'Go on talking to your dream' : 'Talk to your dream'}</span>
                      <span className="dd-talk-sub">Ask it why. It answers, knowing its reading and you.</span>
                    </span>
                    <span className="dd-talk-mic" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
                    </span>
                  </button>
                )}
                {(writing || dream.reflection) && (
                  <div className="dd-reflection">
                    <p className="dd-interp-framework">To carry with you today</p>
                    {/* Written last. Its place is kept, so the page doesn't move under somebody who is reading */}
                    {writing
                      ? <p className="dd-reflection-text is-coming" role="status">Reading your dream…</p>
                      : <p className="dd-reflection-text">{dream.reflection}</p>}
                  </div>
                )}
              </div>
            )}
            {dream.transcript && <EightWays said={dream.transcript} />}
          </div>
        )}

        {/* ── STARS tab: the dream against the dreamer's sky ── */}
        {tab === 'sky' && (
          <div className="dd-tab-content">
            <DreamSky
              dream={dream}
              birth={birth}
              canRead={CAN_READ && Boolean(onRequestSky)}
              reading={skyReading}
              error={skyError}
              onRequest={() => onRequestSky?.(dream)}
              onBirthday={dob => onBirthday?.(dob)}
              onOpenSettings={() => onOpenSettings?.()}
            />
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
            // to the circle and your followers (the least public option), never straight to everyone.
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
