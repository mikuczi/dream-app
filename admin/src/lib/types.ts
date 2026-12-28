// The shapes /admin/api returns (backend/adminRoutes.js).

export type Role = 'user' | 'moderator' | 'admin'
export type Tier = null | 'premium' | 'ai' | 'tester'
export type Filter = 'all' | 'signed_in' | 'anonymous' | 'paid' | 'staff' | 'disabled' | 'whatsapp'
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
  authMissing: boolean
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
  plans: { free: number; premium: number; ai: number }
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
