import { useEffect, useMemo, useRef, useState } from 'react'
import { dreamStage, STAGE_LABEL } from '../utils/dreamStatus'
import './DreamDetailScreen.css'
import { DreamPictures } from '../components/DreamPictures'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { DoorLogo } from '../components/DoorLogo'
import { VoiceInput } from '../components/VoiceInput'
import { Words } from '../components/Glyphs'
import { WORD_STEP } from '../lib/conversation'
import type { ClaimAnswer, Dream, DreamChatMessage, DreamMood, DreamInterpretation, DreamVisibility } from '../types/dream'
import { ShareDreamSheet } from './ShareDreamSheet'
import { LensReading } from '../components/LensReading'
import { AnalysisText, ReadingCard } from '../components/ReadingCard'
import { ReadingClaims } from '../components/ReadingClaims'
import { useLiveReading } from '../lib/liveReading'
import { DreamSky } from '../components/DreamSky'
import { haptic } from '../lib/haptics'
import { talkAboutDream, type ReaderTurn } from '../lib/talk'
import { answersIn } from '../lib/chatLines'
import { askFirst, isStop, leftAlone, rankSchools, skillOf, SCHOOLS, type School } from '../lib/schools'
import type { DreamSeries } from '../lib/series'
import { ReadingError, readingMessage } from '../lib/analyze'
import type { DreamerForReading, DreamerProfile } from '../lib/dreamerProfile'
import type { Birth } from '../lib/sky'
import { quickAnswers } from '../lib/quickAnswers'
import type { DreamMatch } from '../lib/matches'
import { DreamPatterns } from '../components/DreamPatterns'
import { VoiceNote } from '../components/VoiceNote'
import { CommentList, LikedBy, LikersSheet, usePostResponses } from '../components/PostResponses'
import { DEMO } from '../data/mockCommunity'
import { locale, t } from '../lib/i18n'

type Lens = DreamInterpretation['framework']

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
  onUpdate: (id: string, patch: Partial<Dream>) => void
  /** The portrait, as the reader gets it */
  dreamer?: DreamerForReading
  /** The reader can be reached (our server is set for this build) */
  canTalk?: boolean
  /** Open the conversation by itself when the dream has none yet (off for people who turned AI off) */
  autoStart?: boolean
  /** Its title is being written: the first guess (the dream's opening words) isn't shown meanwhile */
  naming?: boolean
  /** Whatever a reader's turn brought besides its words: a title, a feeling, symbols, facts about them */
  onTalked?: (dream: Dream, turn: ReaderTurn) => void
  /** A reading through one school is in progress for this dream, and why the last one didn't come */
  reading?: boolean
  readingError?: string | null
  /** Ask for a reading through one school; resolves to an error message or null */
  onRequestLens?: (dream: Dream, lens: Lens, said: string[]) => Promise<string | null>
  /** A picture for this dream is being made */
  imaging?: boolean
  /** Why the last picture didn't come */
  imageError?: string | null
  /** Ask the server for a picture made from the dream */
  onRequestImage?: (dream: Dream) => Promise<string | null>
  /** Opens the page where more can be added */
  onAddMore: () => void
  /** Just told: offer to tell another one */
  onAnother?: () => void
  /** For the reading against the sky: null until a birthday is given */
  birth?: Birth | null
  skyReading?: boolean
  skyError?: string | null
  onRequestSky?: (dream: Dream) => void
  onBirthday?: (dob: string) => void
  onOpenSettings?: () => void
  /** People who shared a dream close to this one. Null while looking or when matches are off. */
  matches?: DreamMatch[] | null
  onOpenMatches?: () => void
  /** Your own dreams, for what comes back (the Patterns tab), and opening one of them */
  dreams?: Dream[]
  onOpenDream?: (dream: Dream) => void
  /** The whole portrait: which schools suit this person (it stays on the phone) */
  profile?: DreamerProfile
  /** Their earlier dreams, counted */
  series?: DreamSeries
  /** Questions about themselves they were asked in other chats */
  asked?: string[]
  /** They said yes or no to something a reading took to be true. `before`: what they had answered. */
  onClaim?: (school: Lens, claim: string, answer: ClaimAnswer, before?: ClaimAnswer) => void
  /** Opened to be read one way (from the list of schools): asked for by itself, once */
  askFor?: School
  onAskedFor?: () => void
}

/** Reading right away instead of answering a question first */
const JUST_READ = 'Just read it'
/** Lines of theirs that ask for something: they aren't answers about the dream */
const ASKS = [...SCHOOLS.map(s => skillOf(s).ask), JUST_READ]
/** Such a line, in English or in the language it was tapped in */
const isAsked = (text: string) => ASKS.some(a => a === text || t(a) === text)
/** How many schools are offered for this dream before "All the ways" */
const OFFERED = 3

// Gradient artworks per mood — high contrast dark backgrounds
const MOOD_ARTWORK: Record<DreamMood, string> = {
  peaceful:  'radial-gradient(ellipse at 40% 30%, #0d1a0e 0%, #050d06 50%, #020502 100%)',
  joyful:    'radial-gradient(ellipse at 60% 40%, #1a1020 0%, #0d0810 50%, #030205 100%)',
  anxious:   'radial-gradient(ellipse at 50% 50%, #1a1010 0%, #100808 50%, #050202 100%)',
  scary:     'radial-gradient(ellipse at 50% 20%, #120808 0%, #090404 50%, #020101 100%)',
  strange:   'radial-gradient(ellipse at 30% 60%, #0a0a1a 0%, #060610 50%, #020204 100%)',
}

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' })

const VIS_LABELS: Record<DreamVisibility, string> = { private: 'Only me', circle: 'Circle', public: 'Everyone' }

/** Conversations being opened right now, so a page opened twice doesn't ask twice */
const opening = new Set<string>()

/**
 * A dream is a conversation. The reader opens it with one thing about the dream and a question, the way a
 * fortune teller gets to know you; whatever you answer goes into your portrait. A reading through one school
 * is only made when you ask for it: tap a school, or just ask.
 */
export function DreamDetailScreen({ dream, onBack, onSetVisibility, onDelete, onBookmark, onShareToStory, onUpdate, dreamer, canTalk = false, autoStart = true, naming = false, onTalked, reading = false, readingError = null, onRequestLens, imaging = false, imageError = null, onRequestImage, onAddMore, onAnother, birth = null, skyReading = false, skyError = null, onRequestSky, onBirthday, onOpenSettings, matches = null, onOpenMatches, dreams = [], onOpenDream, profile, series, asked, onClaim, askFor, onAskedFor, me, myName, onOpenProfile }: DreamDetailScreenProps) {
  // The conversation is the analysis; what comes back, and who dreamt something close, has its own tab (Miki, 31 Dec 2026)
  const [tab, setTab] = useState<'conversation' | 'patterns'>('conversation')
  const [chat, setChatState] = useState<DreamChatMessage[]>(dream.chat ?? [])
  const chatNow = useRef(chat)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [dreamOpen, setDreamOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [storyShared, setStoryShared] = useState(false)
  const [allWays, setAllWays] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // The reader's line that arrived while the page is open writes itself on; the answer is typed, the mic is one tap away
  const [fresh, setFresh] = useState<number | null>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const live = useLiveReading(dream.id)
  const stage = dreamStage(dream)
  const told = stage !== 'transcribing' && stage !== 'failed' && dream.transcript.trim().length > 2
  const currentVisibility: DreamVisibility = dream.visibility ?? (dream.isPrivate ? 'private' : 'public')
  const interpretations = dream.interpretations ?? []
  const shared = dream.visibility === 'public' || dream.visibility === 'circle'
  const responses = usePostResponses(dream.id, shared && (!!me || DEMO))
  const [showLikers, setShowLikers] = useState(false)

  function setChat(next: DreamChatMessage[]) {
    chatNow.current = next
    setChatState(next)
    onUpdate(dream.id, { chat: next })
  }

  // New lines scroll into view; opening the page keeps it at the top, on the picture
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chat.length, waiting, error])

  /** The reader's next line, after what is in the chat now */
  async function ask(before: DreamChatMessage[]) {
    if (!canTalk) return
    setError('')
    setWaiting(true)
    try {
      const turn = await talkAboutDream(dream, dreamer, before, { series, asked })
      const line: DreamChatMessage = { role: 'dream', text: turn.reply, at: new Date().toISOString() }
      // They asked for a school in their own words: it may have to ask something first, like on its button
      const first = turn.reading && turn.reading !== 'stars' ? askFirst(turn.reading, toldIn(before)) : null
      if (turn.reading && turn.reading !== 'stars' && first) Object.assign(line, { text: `${turn.reply}\n\n${t(first.ask)}`, waitsFor: turn.reading, answers: first.quick.map(q => t(q)) })
      else if (turn.reading) line.school = turn.reading
      else Object.assign(line, turn.answers.length ? { answers: turn.answers } : {}, turn.question ? { question: turn.question } : {}, turn.analysis ? { analysis: turn.analysis } : {})
      setChat([...chatNow.current, line])
      setFresh(chatNow.current.length - 1)
      onTalked?.(dream, turn)
      haptic('selection')
      if (line.school) startSchool(line.school)
    } catch (err) {
      // A no before the conversation started needs no message: "Talk it through" is there
      if (err instanceof ReadingError && err.code === 'no_permission' && !before.length) return
      setError(err instanceof ReadingError ? err.message : readingMessage('server_error'))
    } finally {
      setWaiting(false)
    }
  }

  /** The reader's first line. Only once at a time: saying yes to the AI question also switches autoStart on. */
  function start() {
    if (chatNow.current.length || opening.has(dream.id)) return
    opening.add(dream.id)
    void ask([]).finally(() => opening.delete(dream.id))
  }

  // Opened from the list of schools. Before the opening line, which stays away once something is in the chat.
  const askedFor = useRef(false)
  useEffect(() => {
    if (!askFor || !canTalk || !told || askedFor.current) return
    askedFor.current = true
    if (!chatNow.current.some(m => m.school === askFor)) askSchool(askFor)
    onAskedFor?.()
  }, [askFor, told, canTalk])

  // The reader opens the conversation by itself once the dream is written down
  useEffect(() => {
    if (canTalk && autoStart && told) start()
  }, [told, canTalk, autoStart])

  function say(words: string) {
    const text = words.trim()
    if (!text || waiting) return
    haptic('light')
    const at = new Date().toISOString()
    const before = chatNow.current[chatNow.current.length - 1]
    const next: DreamChatMessage[] = [...chatNow.current, { role: 'user', text, at }]
    setDraft('')
    if (before?.waitsFor) {
      // That was the one thing this school had to know
      const stop = skillOf(before.waitsFor).first?.stop
      if (stop && isStop(before.waitsFor, text)) { setChat([...next, { role: 'dream', text: t(stop.say), at }]); return }
      setChat([...next, { role: 'dream', text: '', at, school: before.waitsFor }])
      startSchool(before.waitsFor)
      return
    }
    setChat(next)
    void ask(next)
  }

  /** How much they told about this dream. Whoever said "Just read it" doesn't want a question first. */
  const toldIn = (lines: DreamChatMessage[]) =>
    Math.max(answersIn(lines, isAsked).length, lines.some(m => m.role === 'user' && (m.text === JUST_READ || m.text === t(JUST_READ))) ? 1 : 0)

  function startSchool(school: School) {
    if (school === 'stars') {
      if (birth && !dream.astro && !skyReading) onRequestSky?.(dream)
      return
    }
    // Their own answers in this chat go with it
    if (!interpretations.some(i => i.framework === school) && !reading) void onRequestLens?.(dream, school, answersIn(chatNow.current, isAsked))
  }

  /** Tapping a school: it's asked for in the chat, and its reading lands right there. Some ask one thing first. */
  function askSchool(school: School) {
    if (waiting) return
    haptic('light')
    setAllWays(false)
    const at = new Date().toISOString()
    const line: DreamChatMessage = { role: 'user', text: t(skillOf(school).ask), at }
    const first = school === 'stars' ? null : askFirst(school, toldIn(chatNow.current))
    if (first && school !== 'stars') {
      setChat([...chatNow.current, line, { role: 'dream', text: t(first.ask), at, waitsFor: school, answers: first.quick.map(q => t(q)) }])
      return
    }
    setChat([...chatNow.current, line, { role: 'dream', text: '', at, school }])
    startSchool(school)
  }

  function answerClaim(school: Lens, index: number, answer: ClaimAnswer) {
    const interp = interpretations.find(i => i.framework === school)
    const claim = interp?.claims?.[index]
    if (!claim || claim.answer === answer) return
    haptic('light')
    onUpdate(dream.id, {
      interpretations: interpretations.map(i => (i === interp ? { ...i, claims: i.claims!.map((c, n) => (n === index ? { ...c, answer } : c)) } : i)),
    })
    onClaim?.(school, claim.text, answer, claim.answer)
  }

  const toldSoFar = toldIn(chat)
  const shown = new Set(chat.map(m => m.school).filter(Boolean))
  const ranked = useMemo(() => rankSchools({ dream, profile, series, born: Boolean(birth), answers: toldSoFar }), [dream, profile, series, birth, toldSoFar])
  const offered = leftAlone(chat) ? [] : ranked.filter(s => !shown.has(s.school))
  const last = chat[chat.length - 1]
  const analysed = chat.some(m => m.analysis)
  // Only the newest analysis is open, so the conversation stays short; what they open or close themselves stays that way
  const [folded, setFolded] = useState<Record<number, boolean>>({})
  const newestCard = chat.reduce((at, m, i) => (m.analysis || m.school ? i : at), -1)
  const card = (i: number) => ({ open: folded[i] ?? i === newestCard, onToggle: () => { haptic('selection'); setFolded(f => ({ ...f, [i]: !(f[i] ?? i === newestCard) })) } })
  // First the plain analysis, only then the other ways to read it (Miki, 31 Dec 2026)
  const othersOffered = analysed || interpretations.length > 0 || chat.some(m => m.school) || Boolean(error)
  const answers = canTalk && told && !waiting && !error && last?.role === 'dream' && !last.school ? quickAnswers(last) : []
  // The safety question of a nightmare can't be skipped
  const canSkip = Boolean(last && !last.school && (last.waitsFor ? last.waitsFor !== 'nightmare' : !analysed && !leftAlone(chat)))
  const artwork = dream.artwork ?? MOOD_ARTWORK[dream.mood ?? 'strange']
  const longDream = dream.transcript.length > 320

  /** A reading through one school, at its place in the conversation (a plain function: DreamSky keeps its own state) */
  function schoolCard(school: School, at: number) {
    const { label, looksAt, wait } = skillOf(school)
    const about = t(looksAt)
    if (school === 'stars') {
      return (
        <ReadingCard {...card(at)} name={t(label)} about={about} short={dream.astro?.headline}>
          <DreamSky
            dream={dream}
            birth={birth}
            canRead={canTalk && Boolean(onRequestSky)}
            reading={skyReading}
            error={skyError}
            onRequest={() => onRequestSky?.(dream)}
            onBirthday={dob => onBirthday?.(dob)}
            onOpenSettings={() => onOpenSettings?.()}
          />
        </ReadingCard>
      )
    }
    const interp = interpretations.find(i => i.framework === school)
    const words = live?.lenses[school]
    return (
      <ReadingCard {...card(at)} name={t(label)} about={about} short={(interp?.parts as { gist?: string } | undefined)?.gist}>
        {interp ? <LensReading interp={interp} />
          : words ? <p className="dd-school-writing" aria-busy="true">{words}</p>
          : reading ? <p className="dd-school-wait" role="status"><span /><span /><span /> {t(wait)}</p>
          : (
            <div className="dd-school-again">
              {readingError && <p role="alert">{readingError}</p>}
              <button onClick={() => startSchool(school)}>{readingError ? t('Try again') : t('Read it')}</button>
            </div>
          )}
        {interp?.claims && interp.claims.length > 0 && <ReadingClaims claims={interp.claims} onAnswer={(i, answer) => answerClaim(interp.framework, i, answer)} />}
      </ReadingCard>
    )
  }

  return (
    <div className={`dd-screen dd-chat ${scrolled ? 'is-scrolled' : ''}`}>

      {/* ── Header ──────────────────────────────────────── */}
      <div className="dd-header">
        <button className="glass glass-circle" onClick={onBack} aria-label={t('Back')}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        <button className="glass glass-circle" aria-label={t('More')} onClick={() => setShowMenu(v => !v)}>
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
          <div className="dd-menu-scrim" onClick={() => { setShowMenu(false); setConfirmDelete(false) }} />
          <div className="dd-menu">
            <button className="dd-menu-item" onClick={onAddMore}>
              {t('Add or change something')}
            </button>
            <button className="dd-menu-item" onClick={() => { setShowMenu(false); setShowShare(true) }}>
              {t('Share dream')}
            </button>
            <button className="dd-menu-item" onClick={() => { onBookmark?.(dream.id); setShowMenu(false) }}>
              {dream.bookmarked ? t('Remove bookmark') : t('Bookmark dream')}
            </button>
            {/* Visibility picker */}
            <div className="dd-vis-section">
              <span className="dd-vis-label">{t('Visibility')}</span>
              <div className="dd-vis-row">
                {(['private', 'circle', 'public'] as DreamVisibility[]).map(v => (
                  <button
                    key={v}
                    className={`dd-vis-btn ${currentVisibility === v ? 'active' : ''}`}
                    onClick={() => { onSetVisibility(dream.id, v); setShowMenu(false) }}
                  >
                    <VisibilityMark who={v} />
                    <span>{t(VIS_LABELS[v])}</span>
                  </button>
                ))}
              </div>
            </div>
            {confirmDelete ? (
              <div className="dd-menu-delete">
                <p>{t('Delete this dream? This cannot be undone.')}</p>
                <div className="dd-delete-row">
                  <button className="dd-delete-cancel" onClick={() => setConfirmDelete(false)}>{t('Cancel')}</button>
                  <button className="dd-delete-ok" onClick={() => onDelete(dream.id)}>{t('Delete')}</button>
                </div>
              </div>
            ) : (
              <button className="dd-menu-item is-quiet" onClick={() => setConfirmDelete(true)}>{t('Delete dream')}</button>
            )}
          </div>
        </>
      )}

      <div className="dd-scroll" onScroll={e => setScrolled(e.currentTarget.scrollTop > 160)}>

        {/* ── Picture, or the door it will come through ───── */}
        <div className={`dd-hero ${dream.imageUrl ? 'has-image' : imaging ? 'is-making' : ''}`} style={dream.imageUrl ? undefined : { background: artwork }}>
          {dream.imageUrl
            ? <DreamPictures key={dream.imageUrl} pictures={[dream.imageUrl, ...(dream.moreImages ?? [])]} making={imaging} />
            : (
              <div className="dd-hero-status" role="status">
                {imaging ? (
                  <>
                    <DoorLogo size={120} />
                    <p>{t('Making your picture')}</p>
                  </>
                ) : (
                  <>
                    <DoorLogo size={120} />
                    {imageError && <p>{imageError}</p>}
                    {onRequestImage && (
                      <button className="dd-image-btn" onClick={() => void onRequestImage(dream)}>
                        {imageError ? t('Try again') : t('Picture this dream')}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
        </div>

        {/* ── Title ───────────────────────────────────── */}
        <div className="dd-title-section">
          <h1 className={`dd-title ${naming ? 'is-naming' : ''}`} aria-busy={naming}>{naming ? t('Finding a title…') : dream.title}</h1>
          <div className="dd-facts">
            <span className="dd-fact">{longDate(dream.createdAt)}</span>
            <button className="dd-fact" onClick={() => setShowMenu(true)} aria-label={t('Who can see it: {who}', { who: t(VIS_LABELS[currentVisibility]) })}>
              <VisibilityMark who={currentVisibility} size={16} /> {t(VIS_LABELS[currentVisibility])}
            </button>
            {dream.mood && <span className="dd-fact"><MoodMark mood={dream.mood} size={16} /> <span className="dd-fact-mood">{t(dream.mood)}</span></span>}
          </div>
          {onAnother && <button className="dd-another" onClick={onAnother}>{t('Tell another dream')}</button>}
        </div>

        <div className="dd-tabs" role="tablist">
          {(['conversation', 'patterns'] as const).map(id => (
            <button key={id} role="tab" aria-selected={tab === id} className={`dd-tab ${tab === id ? 'active' : ''}`} onClick={() => { if (tab !== id) { haptic('selection'); setFresh(null); setTab(id) } }}>
              {id === 'conversation' ? t('Conversation') : t('Patterns')}
              {id === 'patterns' && tab !== id && matches && matches.length > 0 && <span className="dd-tab-dot"><span className="sr-only">, {t('Somebody dreamt something close')}</span></span>}
            </button>
          ))}
        </div>
        <div className="dd-tab-line" />

        {tab === 'patterns' && <DreamPatterns dream={dream} dreams={dreams} matches={matches} onOpenMatches={onOpenMatches} onOpenDream={onOpenDream} />}

        {tab === 'conversation' && <>
        {/* ── The conversation ────────────────────────── */}
        <div className="dd-talk-flow" aria-live="polite">
          {/* The dream, as they told it */}
          <div className="dc-msg is-user is-the-dream">
            <span className="dd-said-label">{t('Your dream')}</span>
            {/* As they told it: their own voice, kept with the dream */}
            <VoiceNote dreamId={dream.id} kept={dream.voiceNote} />
            {told ? (
              <>
                <p className={longDream && !dreamOpen ? 'is-cut' : ''}>{dream.transcript}</p>
                {longDream && <button className="dd-said-more" onClick={() => setDreamOpen(v => !v)}>{dreamOpen ? t('Less') : t('All of it')}</button>}
                {dream.notes && <p className="dd-said-note">{t('Note: {text}', { text: dream.notes })}</p>}
                {/* Reflections from before the conversation, kept with the dream */}
                {(dream.comments ?? []).filter(c => c.userId === 'me' && c.text.trim()).map(c => (
                  <p key={c.id} className="dd-said-note">{t('Note: {text}', { text: c.text })}</p>
                ))}
              </>
            ) : (
              <p className={`dd-transcript-pending ${stage === 'failed' ? 'is-failed' : ''}`} role="status">{t(STAGE_LABEL[stage as 'transcribing' | 'failed'])}</p>
            )}
          </div>

          {dream.supportNote && <p className="dd-support-note">{dream.supportNote}</p>}

          {chat.map((m, i) => (
            m.role === 'user'
              ? <div key={i} className="dc-msg is-user"><p>{m.text}</p></div>
              : (
                <div key={i} className="dd-reader-turn">
                  {m.text && (
                    <div className="dc-msg is-dream">
                      {i === fresh ? <p aria-label={m.text}><span aria-hidden="true"><Words text={m.text} step={WORD_STEP} /></span></p> : <p>{m.text}</p>}
                    </div>
                  )}
                  {m.analysis && (
                    <ReadingCard {...card(i)} name={t('Dream analysis')} short={m.analysis.gist}>
                      <AnalysisText analysis={m.analysis} />
                    </ReadingCard>
                  )}
                  {m.school && schoolCard(m.school, i)}
                </div>
              )
          ))}

          {/* A question with a short answer: tap it instead of writing */}
          {canTalk && told && chat.length > 0 && !waiting && !error && (answers.length > 0 || canSkip) && (
            <div className="dd-answers" role="group" aria-label={t('Answer the reader')}>
              {answers.map(a => <button key={a} className="dd-answer" onClick={() => say(a)}>{a}</button>)}
              {canSkip && <button className="dd-answer is-skip" onClick={() => say(t(JUST_READ))}>{t(JUST_READ)}</button>}
            </div>
          )}

          {waiting && <div className="dc-msg is-dream is-waiting" role="status" aria-label={t('The reader is writing')}><p><span /><span /><span /></p></div>}
          {error && (
            <div className="dc-error" role="alert">
              <p>{error}</p>
              <button onClick={() => void ask(chatNow.current)}>{t('Try again')}</button>
            </div>
          )}

          {canTalk && told && !chat.length && !waiting && !error && !autoStart && (
            <button className="dd-start" onClick={start}>{t('Talk it through')}</button>
          )}
        </div>

        {/* Readings through one school, only when asked for: the ones that suit this dream and this person first */}
        {canTalk && told && othersOffered && offered.length > 0 && !last?.waitsFor && !waiting && !reading && !skyReading && (
          <div className="dd-schools" role="group" aria-label={t('Other possible interpretations')}>
            <p className="dd-schools-label">{t('Other possible interpretations')}</p>
            {allWays
              ? <div className="dd-schools-all">{offered.map(({ school }) => <button key={school} className={`dd-school-chip is-${school}`} onClick={() => askSchool(school)}>{t(skillOf(school).chip)}</button>)}</div>
              : (
                <div className="dd-schools-row">
                  {offered.slice(0, OFFERED).map(({ school, why }) => (
                    <button key={school} className={`dd-way is-${school}`} onClick={() => askSchool(school)}>
                      <span className="dd-way-name">{t(skillOf(school).chip)}</span>
                      <span className="dd-way-why">{why ?? t(skillOf(school).question)}</span>
                    </button>
                  ))}
                  {offered.length > OFFERED && <button className="dd-school-chip" onClick={() => setAllWays(true)}>{t('All {n} ways', { n: offered.length })}</button>}
                </div>
              )}
          </div>
        )}

        {/* What others said: who liked it and the comments, once it's shared */}
        {shared && (responses.likers.length > 0 || responses.comments.length > 0) && (
          <div className="dd-section dd-responses">
            <h2 className="dd-section-title">{responses.comments.length > 0 ? t('Likes and comments · {n}', { n: responses.comments.length }) : t('Likes')}</h2>
            <LikedBy likers={responses.likers} me={me} onOpen={() => setShowLikers(true)} />
            <CommentList comments={responses.comments} me={me} myName={myName} onPerson={onOpenProfile} />
          </div>
        )}
        {showLikers && <LikersSheet likers={responses.likers} me={me} onClose={() => setShowLikers(false)} onPerson={onOpenProfile} />}

        </>}
        <div ref={bottom} className="dd-bottom" />
      </div>{/* dd-scroll */}

      {canTalk && told && tab === 'conversation' && (
        <footer className="dc-bar">
          {/* Typing first; the mic beside the box sends what was said once you stop */}
          <VoiceInput typeable careful value={draft} onChange={setDraft} onSaid={say} onEnter={() => say(draft)} maxLength={1500}
            label={t('Answer the reader')} placeholder={chat.length ? t('Write your answer, or ask for a reading') : t('Write something about it')}>
            {draft.trim() && <button className="voice-input-side" onClick={() => say(draft)} disabled={waiting}>{t('Send')}</button>}
          </VoiceInput>
        </footer>
      )}

      {storyShared && (
        <div className="dd-toast">{t('Added to your story')}</div>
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
