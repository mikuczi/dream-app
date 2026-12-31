export type DreamMood = 'peaceful' | 'joyful' | 'anxious' | 'scary' | 'strange'
export type DreamVisibility = 'private' | 'circle' | 'public'

export interface Dream {
  id: string
  createdAt: string       // ISO date string
  title: string
  quickTitle?: boolean    // the title is only the app's first guess; the reading's title replaces it
  transcript: string
  notes?: string          // additional user notes
  artwork?: string        // URL or gradient CSS string
  mood?: DreamMood        // only when the dreamer named a feeling
  lucid: boolean
  clarity: number         // 1–5
  recurring: boolean
  tags: string[]
  sleepQuality: number    // 1–5
  isPrivate?: boolean     // legacy — use visibility instead
  visibility: DreamVisibility   // 'private' | 'circle' | 'public'
  circleId?: string             // which circle, when visibility === 'circle'
  inStory: boolean              // added to dream story (24h visible)
  inFeed: boolean               // mirrored to social feed
  thumbnailUrl?: string         // older dreams: a stock photo, never shown any more (lib/stockPhoto.ts). WhatsApp dreams: their own picture
  imageUrl?: string             // the picture made from this dream (Higgsfield), shown instead of the stock photo
  moreImages?: string[]         // a dream told for over three minutes: pictures of its later parts, in order (lib/scenes.ts)
  spokenSeconds?: number        // how long it was told, when it was spoken
  voiceNote?: boolean           // its recording is kept, on the device it was told on (lib/dreamVoice.ts)
  source?: 'app' | 'whatsapp'   // where the dream was recorded
  /** Where a dream sent from WhatsApp is in processing. Missing means it is ready. */
  status?: 'transcribing' | 'reading' | 'imaging' | 'ready' | 'failed'
  interpretations?: DreamInterpretation[]
  reflection?: string           // a question to carry through the day, from the reading
  supportNote?: string          // gentle pointer to support, only when the dream mentions a crisis
  comments?: Comment[]
  bookmarked?: boolean
  /** The second reading: this dream against the dreamer's sky (Co-Star style). Private, like the dream. */
  astro?: AstroDreamReading
  /** "Talk to your dream": the conversation with it. Private, like the dream. */
  chat?: DreamChatMessage[]
  /** How much they could do in it, from the reader's opening line. Private, like the dream. */
  hold?: Hold
}

/** The dream page is a conversation with the reader. 'dream' is the reader's side (kept for older saved chats). */
/** The plain analysis of a dream, before any school (backend/talk.js) */
export interface DreamAnalysis {
  gist: string
  moments: { detail: string; means: string }[]
  together: string
  today: string
}

export interface DreamChatMessage {
  role: 'user' | 'dream'
  text: string
  at: string
  /** A reading through one school, asked for in the chat: shown as a card at this point of the conversation */
  school?: Framework | 'stars'
  /** The analysis of the dream, shown as a card */
  analysis?: DreamAnalysis
  /** Short answers to the reader's question, to tap instead of writing */
  answers?: string[]
  /** Which question this was (backend/schools/questions.js), so nobody is asked the same thing about themselves twice */
  question?: string
  /** The question comes before a reading through this school: the next answer starts it */
  waitsFor?: Framework
}

export interface AstroDreamReading {
  headline: string
  lines: string[]
  why: { about: string; text: string }[]
  do: string[]
  dont: string[]
  /** "sun in capricorn, moon in aries, capricorn rising": what it was read against */
  chart: string
  /** When the sky was read (the night of the dream) */
  skyAt: string
  createdAt: string
}

/** How much the dreamer could do in a dream, from least to most (backend/talk.js HOLDS) */
export type Hold = 'watching' | 'swept' | 'running' | 'stuck' | 'trying' | 'managing'

/** The schools a dream can be read through. How each one works: backend/schools/<name>/SKILL.md */
export type Framework =
  | 'jungian' | 'freudian' | 'symbolic' | 'narrative' | 'neuroscience'
  | 'gestalt' | 'adlerian' | 'continuity' | 'existential' | 'group' | 'nightmare'

/** true of them, not true, or so general that it fits anybody. The last one keeps the reader from flattering. */
export type ClaimAnswer = 'yes' | 'no' | 'anybody'

/** Something a reading takes to be true about the dreamer, for them to say yes or no to (backend/claims.js) */
export interface ReadingClaim {
  text: string
  /** They said it themselves, a detail of the dream points at it, or it is the reader's own bet */
  from: 'told' | 'dream' | 'guess'
  /** Missing: not answered */
  answer?: ClaimAnswer
}

export interface DreamInterpretation {
  id: string
  framework: Framework
  /** The reading as plain prose. Older readings have only this. */
  text: string
  /** The lens's own parts (each lens has its own shape, made in backend/lenses.js). */
  parts?: LensParts
  claims?: ReadingClaim[]
  createdAt: string
}

export interface JungianParts {
  gist: string
  figures: { in_dream: string; archetype: string; why: string }[]
  shadow: string
  compensation: { waking: string; dream_adds: string }
  question: string
}
export interface FreudianParts {
  gist: string
  wish: string
  disguises: { dreamt: string; stands_for: string; mechanism: 'condensation' | 'displacement' | 'symbolisation' | 'reversal' }[]
  day_residue: string
  censored: string
}
export interface SymbolicParts {
  gist: string
  symbols: { symbol: string; lore: { source: string; meaning: string }[]; for_you: string }[]
  thread: string
}
export interface NeuroscienceParts {
  gist: string
  processes: { kind: 'memory' | 'emotion' | 'threat' | 'association' | 'problem'; from_dream: string; text: string }[]
  stage: { stage: 'rem' | 'nrem' | 'unclear'; why: string }
  charge: 'low' | 'medium' | 'high'
  fact: string
}
export interface NarrativeParts {
  gist: string
  /** The analysis itself. Readings from before 31 December 2026 only retold the plot and don't have it. */
  reading?: string
  beats: { act: 'opening' | 'turn' | 'rising' | 'climax' | 'ending' | 'cut off'; text: string; means?: string }[]
  left_open?: string
  turning_point: string
  other_ending: string
  your_story: string
}
export interface GestaltParts {
  gist: string
  voices: { part: string; says: string }[]
  avoided: string
  finish: string
}
export interface AdlerianParts {
  gist: string
  mood_left: string
  task: string
  move: { usual: string; instead: string }
  step: string
}
export interface ContinuityParts {
  gist: string
  links: { in_dream: string; in_life: string; known: 'told' | 'guess' }[]
  usual: string
  unusual: string
  watch: string
}
export interface ExistentialParts {
  gist: string
  places: { what: string; stance: 'open' | 'narrow' | 'shut'; how: string }[]
  closed: string
  same_awake: string
}
export interface GroupParts {
  gist: string
  voices: { who: string; says: string }[]
  missed: string
  yours: string
}
export interface NightmareParts {
  gist: string
  turn_at: string
  endings: { change: string; scene: string }[]
  practice: string[]
  care: string
}
export type LensParts =
  | JungianParts | FreudianParts | SymbolicParts | NeuroscienceParts | NarrativeParts
  | GestaltParts | AdlerianParts | ContinuityParts | ExistentialParts | GroupParts | NightmareParts

export interface Comment {
  id: string
  userId: string
  userName: string
  /** The writer's photo at the time, on comments on shared dreams */
  userPhoto?: string
  text: string
  createdAt: string
}

export interface Friend {
  id: string
  name: string
  zodiacSign: ZodiacSign
  avatarInitials: string  // e.g. "JD"
  dreamCount: number
  recentDreams: Dream[]   // public dreams only
  sharedTags: string[]    // tags that overlap with user's dreams
  compatibility: number   // 0-100 mock score
}

export type ZodiacSign =
  'aries' | 'taurus' | 'gemini' | 'cancer' | 'leo' | 'virgo' |
  'libra' | 'scorpio' | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces'

export interface User {
  id: string
  name: string
  username: string      // @handle, unique
  email: string
  dob: string           // ISO date string "1990-05-21"
  zodiacSign: ZodiacSign
  createdAt: string
  photoURL?: string
  whatsAppNumber?: string  // E.164 format e.g. "+447911123456"
}

// ── Social ────────────────────────────────────────────────

export interface DreamCircle {
  id: string
  name: string
  color: string         // CSS color
  memberIds: string[]   // Firebase UIDs
  createdAt: string
}

// Top-level feed doc (denormalised for social queries)
export interface FeedPost {
  id: string            // same as dreamId
  authorId: string
  authorName: string
  authorPhoto?: string
  dreamId: string
  title: string
  transcript: string
  mood?: DreamMood
  tags: string[]
  /** The dream's picture (made from the dream, else its stock photo), so others see it on the wall. A URL, never a data: URL. */
  imageUrl?: string
  /** The pictures of its later parts, in order. The wall shows them all, one swipe apart. */
  moreImages?: string[]
  visibility: 'circle' | 'public'
  circleId?: string
  /** Who may see a circle dream: the people in the author's circle. Checked by firestore.rules. */
  audience?: string[]
  inStory: boolean
  storyExpiresAt?: string   // ISO — set to createdAt + 24h when inStory
  createdAt: string
  likeCount?: number
  commentCount?: number
  /** The author turned dream matches off: this post is never offered as "close to yours" */
  noMatch?: boolean
}

// ── AI & Analysis ─────────────────────────────────────────

export interface AIChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export interface DreamPattern {
  id: string
  name: string           // e.g. "Water", "Being chased"
  count: number
  dreamIds: string[]
  lastSeen: string       // ISO date
}

export interface DreamSymbol {
  id: string
  name: string
  occurrences: number
  dreamIds: string[]
  firstSeen: string
  lastSeen: string
}

// ── Social graph ──────────────────────────────────────────

export interface Follow {
  targetUid: string
  targetName: string
  targetUsername: string
  targetPhoto?: string
  createdAt: string
}

export interface AppNotification {
  id: string
  type: 'comment' | 'like' | 'follow' | 'circle_invite' | 'invite_done'
  fromUserId: string
  fromUserName: string
  fromUserPhoto?: string
  dreamId?: string
  dreamTitle?: string
  circleId?: string
  circleName?: string
  read: boolean
  createdAt: string
}

export interface CircleInvitation {
  id: string
  fromUid: string
  fromName: string
  circleId: string
  circleName: string
  status: 'pending' | 'accepted' | 'rejected'
  createdAt: string
}

export interface CircleMembership {
  circleId: string
  circleName: string
  ownerUid: string
  ownerName: string
  color: string
  joinedAt: string
}

export interface MoonPhaseInfo {
  phase: string        // "New Moon", "Waxing Crescent", etc.
  symbol: string       // Unicode symbol: 🌑🌒🌓🌔🌕🌖🌗🌘
  illumination: number // 0–1
  index: number        // 0–7
}
