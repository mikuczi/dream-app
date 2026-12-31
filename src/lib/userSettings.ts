import { doc, getDoc, setDoc, runTransaction, deleteDoc, deleteField } from 'firebase/firestore'
import { db } from './firebase'
import { DEFAULT_REMINDERS, type ReminderPrefs } from '../utils/reminderSchedule'
import { cleanProfile, type DreamerProfile } from './dreamerProfile'

/**
 * Each person's own settings. Kept in users/{uid}/private/settings, which only that
 * person can read or write (database rules). Never shown to anyone else.
 */
export interface UserSettings {
  reminders: ReminderPrefs
  /** The answer from when the app still asked before the first reading. 'off' = nothing is read by itself. */
  aiReading?: 'on' | 'off'
  /** iPhone app: the answer to "May an AI read your dreams?" (lib/aiPermission). Missing = not asked yet. */
  aiSharing?: 'yes' | 'no'
  /** Get a reading automatically after recording. Off = dreams are only read when asked. */
  autoRead: boolean
  /** Show my star sign on my public profile */
  showSign: boolean
  /** Birthday, ISO date. Private: used only for readings. */
  dob?: string
  /** Time of birth, "HH:MM" local time. Private: only for the moon and rising sign, worked out on the phone. */
  birthTime?: string
  /** Place of birth, a name from data/birthPlaces. Private, like the time. */
  birthPlace?: string
  /** Dream matches: see shared dreams close to mine, and let my shared dreams be matched. On unless turned off. */
  matches?: boolean
  /** How often they remember dreams, 0 (almost never) to 4 (every night) */
  recall?: number
  goals?: string[]
  /** The portrait from the fortune-teller onboarding (lib/dreamerProfile). Private: readings and the dream chat use it. */
  profile?: DreamerProfile
  /** How dream pictures look (data/pictureStyles). Missing = Grain. */
  imageStyle?: string
  /** When they asked to hear about the dream course (ISO). Missing = don't write to them. */
  courseNews?: string | null
  /** They asked for a dream twin, so others can be matched with them too. Off unless they say so. */
  twin?: boolean
  /** Others can find me in people search and in "people who dream like you". Missing = yes, like Instagram. */
  findable?: boolean
  updatedAt?: number
  /** Dreams told in the onboarding intro that are already in the journal (lib/introSplit introDreamKey) */
  introDreams?: string[]
  /** Set once onboarding is finished, so a second device skips it */
  onboardedAt?: number
  /** Onboarding was left with "Skip" on this step: Settings offers to go on from there. Null once it is finished. */
  onboardingLeft?: string | null
}

export const DEFAULT_SETTINGS: UserSettings = {
  reminders: DEFAULT_REMINDERS,
  autoRead: true,
  showSign: true,
}

const KEY = 'dj_settings'

/** What was stored, with the gaps filled. A word in the portrait that this version doesn't know is left out: it took down the settings screen. */
const whole = (raw: Partial<UserSettings>): UserSettings => ({
  ...DEFAULT_SETTINGS, ...raw,
  reminders: { ...DEFAULT_REMINDERS, ...(raw.reminders ?? {}) },
  ...(raw.profile ? { profile: cleanProfile(raw.profile) } : {}),
})

export function loadLocalSettings(): UserSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (raw && typeof raw === 'object') return whole(raw)
  } catch { /* fall through */ }
  return DEFAULT_SETTINGS
}

export function storeLocalSettings(s: UserSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

export function clearLocalSettings() {
  localStorage.removeItem(KEY)
}

export async function fetchSettings(uid: string): Promise<UserSettings | null> {
  if (!db) return null
  const snap = await getDoc(doc(db, 'users', uid, 'private', 'settings'))
  if (!snap.exists()) return null
  const raw = snap.data() as Partial<UserSettings>
  return whole(raw)
}

export async function saveSettings(uid: string, s: UserSettings): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'private', 'settings'), s, { merge: true })
}

/** Admin "Replay onboarding": the account forgets onboarding was done. Everything else in the settings stays. */
export async function forgetOnboarded(uid: string): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, 'private', 'settings'), { onboardedAt: deleteField(), updatedAt: Date.now() }, { merge: true })
}

export type ClaimResult = 'ok' | 'taken' | 'invalid' | 'offline'

/** Reserves a username so profile links (/u/name) point to one person only. */
export async function claimUsername(uid: string, name: string, previous?: string): Promise<ClaimResult> {
  if (!/^[a-z0-9_]{2,20}$/.test(name)) return 'invalid'
  if (!db) return 'offline'
  const database = db
  try {
    const result = await runTransaction(database, async tx => {
      const ref = doc(database, 'usernames', name)
      const snap = await tx.get(ref)
      if (snap.exists() && snap.data().uid !== uid) return 'taken' as const
      if (!snap.exists()) tx.set(ref, { uid, createdAt: new Date().toISOString() })
      return 'ok' as const
    })
    if (result === 'ok' && previous && previous !== name) {
      // Free the old name; it only goes if it was ours (rules check that)
      deleteDoc(doc(database, 'usernames', previous)).catch(() => {})
    }
    return result
  } catch (err) {
    console.error('[username] claim failed:', err)
    return 'offline'
  }
}

/** Who a username belongs to. Readable without signing in, so invite links can resolve. */
export async function resolveUsername(name: string): Promise<string | null> {
  if (!db) return null
  try {
    const snap = await getDoc(doc(db, 'usernames', name))
    return snap.exists() ? (snap.data().uid as string) : null
  } catch { return null }
}

/** Public link to a profile, for sharing */
export function profileLink(username: string): string {
  const base = (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://speakwithdreams.com'
  return `${base.replace(/\/$/, '')}/u/${username}`
}
