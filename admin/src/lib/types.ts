// The shapes /admin/api returns (backend/adminRoutes.js).

export type Role = 'user' | 'moderator' | 'admin'
export type Tier = null | 'premium' | 'ai' | 'tester'
export type Platform = 'web' | 'ios'
export type Filter = 'all' | 'signed_in' | 'anonymous' | 'paid' | 'tester' | 'staff' | 'disabled' | 'whatsapp' | 'web' | 'iphone'
export type Sort = 'newest' | 'active' | 'oldest' | 'name'
export type Audience = 'public' | 'circle'

export interface Me {
  uid: string
  email: string | null
  name: string | null
  photoURL: string | null
  role: 'admin' | 'moderator'
}

export interface Person {
  uid: string
  name: string | null
  username: string | null
  email: string | null
  photoURL: string | null
  providers: string[]
  anonymous: boolean
  createdAt: string | null
  lastSignInAt: string | null
  lastActiveAt: string | null
  disabled: boolean
  tier: Tier
  role: Role
  whatsapp: boolean
  /** Where they open the app. Empty until they've used a version that says so. */
  apps: { platform: Platform; last: string; version: string | null }[]
  authMissing: boolean
}

/** One plan: by hand, or bought in a shop (backend/plans.js). */
export interface Plan {
  tier: Tier
  source: 'hand' | 'apple' | 'stripe'
  period: 'month' | 'year' | null
  /** Bought with a test account (TestFlight, App Review): no money. */
  test: boolean
  since: string | null
  until: string | null
  by: string | null
  /** A plan given here: when the app showed them what they got. Null: not yet. */
  greetedAt?: string | null
  status: 'running' | 'ending' | 'late' | 'ended' | 'refunded'
}

export interface DayCount { day: string; count: number }

export interface PeoplePage {
  people: Person[]
  total: number
  counts: Record<Filter, number>
  scanned: number
  truncated: boolean
}

export interface WallPost {
  id: string
  authorId: string | null
  authorName: string | null
  authorPhoto: string | null
  title: string | null
  text: string
  mood: string | null
  tags: string[]
  visibility: Audience
  hidden: boolean
  moderation: { hiddenAt: string | null; hiddenBy: string | null; reason: string | null } | null
  inStory: boolean
  pictures: string[]
  createdAt: string | null
  likeCount: number
  commentCount: number
  reports?: Reports
}

/** Open reports from the app about one post or person */
export interface Reports { count: number; reasons: string[]; lastAt: string | null }
export interface ReportedPerson { uid: string; name: string | null; username: string | null; reports: Reports }

export interface LogEntry {
  id: string
  at: string | null
  action: string
  actor: { uid: string | null; email: string | null; role: string | null }
  target: { type: string | null; id: string | null; label: string | null }
  targetUid: string | null
  details: Record<string, unknown>
}

export interface PersonDetail {
  person: Person & { emailVerified: boolean; zodiacSign: string | null; sessionsValidSince: string | null }
  plan: Plan | null
  opened: { since: string | null; last14: { day: string; web: boolean; ios: boolean }[] }
  dreams: { total: number; public: number; circle: number; private: number; fromWhatsApp: number; lastAt: string | null }
  readings: { today: number; /** null: free, 3 and then 1 a month */ limit: number | null; last7: DayCount[] }
  whatsapp: { phone: string; linkedAt: string | null }[]
  posts: WallPost[]
  history: LogEntry[]
}

export interface Overview {
  generatedAt: string
  truncated: boolean
  people: {
    total: number
    signedIn: number
    anonymous: number
    newThisWeek: number
    activeThisWeek: number
    disabled: number
    admins: number
    moderators: number
    byProvider: Record<string, number>
    signups: { day: string; signedIn: number; anonymous: number }[]
  }
  plans: { free: number; premium: number; ai: number; tester: number }
  apps: { web: number; ios: number }
  aiCost: { month: number; today: number; perReading: number }
  dreams: { total: number | null; thisWeek: number | null }
  readings: { today: number; last7: DayCount[] }
  whatsapp: { linkedAccounts: number; linkedNumbers: number }
  wall: { public: number; circle: number; hidden: number }
  access: { mode: 'open' | 'invite'; listSize: number }
  recentActivity: LogEntry[]
}

export interface AccessState {
  mode: 'open' | 'invite'
  emails: { email: string; uid: string | null }[]
  updatedAt: string | null
  updatedBy: string | null
}

export interface DeleteReport {
  account: 'deleted' | 'none'
  dreams: number
  wallPosts: number
  whatsappNumbers: number
  whatsappInbox: number
  linkCodes: number
  readingDays: number
  follows: number
  legacyDreams: number
  comments: number | 'needs_index'
  circles: number | 'needs_index'
}

export type SmallPerson = Pick<Person, 'uid' | 'name' | 'username' | 'email' | 'photoURL' | 'anonymous'>

export interface Money {
  paying: number; month: number; year: number; apple: number; stripe: number
  /** At the prices on the site, before Apple's or Stripe's part and tax */
  eurPerMonth: number
  byHand: number; testers: number; testPurchases: number; leaving: number
  prices: { month: number; year: number }
}
export type PlanRow = Plan & { person: SmallPerson }
export interface Subscriptions { totals: Money; everPaid: boolean; plans: PlanRow[]; truncated: boolean }

export interface CostDay {
  day: string; readings: number; pictures: number; recordings: number; tries: number; failed: number
  readingUsd: number; pictureUsd: number; recordingUsd: number; failedUsd: number; tryUsd: number; usd: number
}
export interface Analytics {
  range: number; from: string; truncated: boolean
  growth: {
    signups: { day: string; signedIn: number; anonymous: number }[]
    active: { day: string; web: number; ios: number; both: number }[]
    countingSince: string | null
    newPeople: number; newBefore: number; people: number; activePeople: number
    apps: { web: number; ios: number; both: number }
    cameBack: { after: number; of: number; back: number }[]
    weeks: { week: string; joined: number; stayed: (number | null)[] }[]
    versions: { platform: Platform; version: string | null; people: number }[]
  }
  money: Money & { startedPaying: number; stopped: number; aiUsd: number }
  features: { key: 'dreams' | 'readings' | 'pictures' | 'recordings' | 'wall' | 'whatsapp' | 'invites'; uses: number | null; people: number | null }[]
  costs: {
    days: CostDay[]; usd: number; measuredSince: string | null
    perReading: { usd: number; measured: number }
    /** Everybody who used the AI; `people` is only the top of the list */
    users: number
    people: { uid: string; readings: number; pictures: number; recordings: number; usd: number; person: SmallPerson | null }[]
    estimates: { reading: number; picture: number; recording: number }
  }
}

// The way from a new account to somebody the reader knows (backend/adminFunnel.js)
export type FunnelStep = 'joined' | 'met' | 'told' | 'answered' | 'read' | 'judged' | 'returned' | 'known' | 'pays'
export interface FunnelData {
  range: number; from: string; truncated: boolean
  /** Null: the index for counting dreams isn't there yet */
  steps: { key: FunnelStep; people: number | null }[]
  knownAfter: number
  schools: { id: string; name: string; yes: number; no: number; anybody: number; people: number }[]
}

// How dreams are read (backend/readingGuide.js)
export type Lens = 'jungian' | 'freudian' | 'symbolic' | 'neuroscience' | 'narrative'
export type Effort = 'low' | 'medium' | 'high'
export interface Guide { lenses: Record<Lens, string>; voice: string; title: string; question: string; model: string; effort: Effort }
export interface GuideVersion { version: number; guide: Guide; note: string | null; at: string | null; by: string | null }
export interface ReadingState {
  live: GuideVersion
  versions: (GuideVersion & { readings: number; perReading: number | null })[]
  models: { id: string; perReading: number }[]
  /** The parts nobody can switch off, in the words Claude gets */
  fixed: { voice: string[]; mood: string; tags: string; support: string; last: string }
  connected: boolean
  costs: {
    perReading: number
    /** How many readings that is worked out from; 0 means it's an estimate */
    measured: number
    today: CostDay
    month: { usd: number; readings: number; tries: number; readingUsd: number }
    days: { day: string; readings: number; usd: number }[]
  }
}
export interface TryResult {
  reading: { title: string; mood: string; tags: string[]; interpretations: { framework: Lens; text: string }[]; reflection: string; supportNote: string }
  usd: number; model: string; seconds: number
  /** In the demo nothing is sent to Claude. */
  madeUp: boolean
}

// ── Errors (backend/errors.js) ──
export type ErrorSource = 'app' | 'admin' | 'server'
export interface Named { name: string; count: number }
export interface ErrorGroup {
  fingerprint: string; message: string; source: ErrorSource; kind: string; count: number; people: number
  first: string; last: string; last24: number; status: number | null; pages: Named[]; browsers: Named[]
}
export interface ErrorEntry {
  id: string; at: string; source: ErrorSource; kind: string; message: string; stack: string | null; page: string | null
  method: string | null; status: number | null; browser: string | null; os: string | null; platform: string | null
  version: string | null; signedIn: boolean; fingerprint: string
}
export interface ErrorsData {
  range: number; keepDays: number
  counts: { last24: number; prev24: number; last7: number; prev7: number; people24: number; people7: number; groups24: number; bySource: Record<ErrorSource, number>; lastAt: string | null }
  trend: ({ day: string } & Record<ErrorSource, number>)[]
  hours: ({ hour: string } & Record<ErrorSource, number>)[]
  groups: ErrorGroup[]
  pages: Named[]; browsers: Named[]; systems: Named[]
  recent: ErrorEntry[]
}
