import type { ReactNode } from 'react'
import {
  Activity, BookOpen, CalendarX, Crown, Eye, EyeOff, Images, KeyRound, Lock, LockOpen, LogOut, Phone, Shield, ShieldOff, Trash, WalletCards,
  UserCheck, UserX, type LucideIcon,
} from 'lucide-react'
import type { LogEntry } from '../lib/types'
import { ago, clock, day, fullDate, plural, TIER_LABEL } from '../lib/format'

export type Category = 'all' | 'accounts' | 'roles' | 'access' | 'wall' | 'readings'

export function categoryOf(action: string): Category {
  if (action === 'user.role' || action === 'user.tier' || action === 'user.plan_ended') return 'roles'
  if (action.startsWith('readings.')) return 'readings'
  if (action.startsWith('user.')) return 'accounts'
  if (action.startsWith('access.')) return 'access'
  if (action.startsWith('wall.') || action.startsWith('report.')) return 'wall'
  return 'all'
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null)
const num = (v: unknown) => (typeof v === 'number' ? v : 0)
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const tier = (v: unknown) => TIER_LABEL[v === 'premium' || v === 'ai' || v === 'tester' ? v : 'free']
const PART: Record<string, string> = { jungian: 'Jungian', freudian: 'Freudian', symbolic: 'Symbolic', neuroscience: 'Neuroscience', narrative: 'Narrative', voice: 'Voice', title: 'Title', question: 'Question', model: 'Model', effort: 'Thinking' }
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

interface Described { Icon: LucideIcon; tone: string; text: ReactNode; chips: string[] }

/** Turns a log entry into a sentence: who did what to whom. */
export function describe(e: LogEntry, meUid: string | null, linkPeople: boolean): Described {
  const d = e.details
  const actorName = e.actor.role === 'script'
    ? 'The make-admin script'
    : e.actor.uid && e.actor.uid === meUid ? 'You' : (e.actor.email ?? 'Someone')
  const who = <b>{actorName}</b>
  const label = e.target.label ?? e.target.id ?? 'someone'
  const person = linkPeople && e.target.type === 'user' && e.target.id && e.action !== 'user.delete'
    ? <a className="event__link" href={`#/people/${encodeURIComponent(e.target.id)}`}>{label}</a>
    : <b>{label}</b>
  const post = <span className="post-ref">“{label}”</span>
  const author = str(d.author)

  switch (e.action) {
    case 'user.tier':
      return {
        Icon: WalletCards, tone: 'tone-neutral',
        text: tier(d.from) === tier(d.to) ? <>{who} changed how long {person} has {tier(d.to)}</> : <>{who} moved {person} from {tier(d.from)} to {tier(d.to)}</>,
        chips: str(d.until) ? [`until ${day(str(d.until))}`] : [],
      }
    case 'user.plan_ended':
      return { Icon: CalendarX, tone: 'tone-neutral', text: <>{tier(d.from)} ended on its date for {person}</>, chips: [] }
    case 'readings.publish':
      return {
        Icon: BookOpen, tone: 'tone-neutral', text: <>{who} changed how dreams are read</>,
        chips: [label, ...strings(d.changed).map(c => PART[c] ?? c), ...(str(d.note) ? [`“${str(d.note)}”`] : [])],
      }
    case 'user.role': {
      const to = str(d.to)
      const from = str(d.from)
      const via = str(d.via)
      if (to === 'admin') return { Icon: Crown, tone: 'tone-neutral', text: <>{who} made {person} an admin</>, chips: via ? [via] : [] }
      if (to === 'moderator') return { Icon: Shield, tone: 'tone-neutral', text: <>{who} made {person} a moderator</>, chips: via ? [via] : [] }
      return { Icon: ShieldOff, tone: 'tone-neutral', text: <>{who} took the {from ?? 'staff'} role from {person}</>, chips: via ? [via] : [] }
    }
    case 'user.disable':
      return { Icon: UserX, tone: 'tone-danger', text: <>{who} disabled {person}</>, chips: [] }
    case 'user.enable':
      return { Icon: UserCheck, tone: 'tone-neutral', text: <>{who} enabled {person} again</>, chips: [] }
    case 'user.revoke_sessions':
      return { Icon: LogOut, tone: 'tone-neutral', text: <>{who} signed {person} out everywhere</>, chips: [] }
    case 'user.whatsapp_unlink':
      return { Icon: Phone, tone: 'tone-neutral', text: <>{who} unlinked WhatsApp from {person}</>, chips: str(d.phone) ? [str(d.phone)!] : [] }
    case 'user.delete': {
      const r = obj(d.deleted)
      const chips = [
        num(r.dreams) ? plural(num(r.dreams), 'dream') : null,
        num(r.wallPosts) ? plural(num(r.wallPosts), 'wall post') : null,
        num(r.whatsappNumbers) ? plural(num(r.whatsappNumbers), 'WhatsApp number') : null,
        num(r.comments) ? plural(num(r.comments), 'comment') : null,
        r.comments === 'needs_index' ? 'comments need an index' : null,
      ].filter((c): c is string => Boolean(c))
      return { Icon: Trash, tone: 'tone-danger', text: <>{who} deleted {person} and their data</>, chips }
    }
    case 'access.update': {
      const mode = obj(d.mode)
      const added = strings(d.added)
      const removed = strings(d.removed)
      const chips = [
        ...added.slice(0, 3).map(a => `+ ${a}`),
        ...(added.length > 3 ? [`+ ${added.length - 3} more`] : []),
        ...removed.slice(0, 3).map(r => `− ${r}`),
        ...(removed.length > 3 ? [`− ${removed.length - 3} more`] : []),
      ]
      if (mode.to === 'invite') return { Icon: Lock, tone: 'tone-neutral', text: <>{who} made sign-up invite-only</>, chips }
      if (mode.to === 'open') return { Icon: LockOpen, tone: 'tone-neutral', text: <>{who} opened sign-up to everyone</>, chips }
      const what = added.length && removed.length
        ? 'updated the early-access list'
        : added.length ? `added ${plural(added.length, 'email')} to the early-access list`
        : removed.length ? `removed ${plural(removed.length, 'email')} from the early-access list`
        : 'changed the early-access list'
      return { Icon: KeyRound, tone: 'tone-neutral', text: <>{who} {what}</>, chips }
    }
    case 'wall.hide':
      return {
        Icon: EyeOff, tone: 'tone-neutral',
        text: <>{who} hid {post}{author ? <> by {author}</> : null} from the wall</>,
        chips: str(d.reason) ? [str(d.reason)!] : [],
      }
    case 'wall.pictures':
      return { Icon: Images, tone: 'tone-neutral', text: <>{who} added {plural(num(d.added), 'picture')} to {post}{author ? <> by {author}</> : null}</>, chips: [] }
    case 'wall.keep':
      return {
        Icon: Eye, tone: 'tone-neutral',
        text: <>{who} looked at reports about {post}{author ? <> by {author}</> : null} and left it on the wall</>,
        chips: [plural(num(d.reports), 'report')],
      }
    case 'report.close':
      return { Icon: Eye, tone: 'tone-neutral', text: <>{who} looked at reports about {str(e.target.label) ?? 'a person'}</>, chips: [plural(num(d.reports), 'report')] }
    case 'wall.restore':
      return { Icon: Eye, tone: 'tone-neutral', text: <>{who} put {post} back on the wall</>, chips: [] }
    case 'wall.remove':
      return {
        Icon: Trash, tone: 'tone-danger',
        text: <>{who} removed {post}{author ? <> by {author}</> : null} from the wall</>,
        chips: [
          num(d.comments) ? plural(num(d.comments), 'comment') : null,
          d.dreamMadePrivate ? 'dream set back to private' : null,
        ].filter((c): c is string => Boolean(c)),
      }
    default:
      return { Icon: Activity, tone: 'tone-neutral', text: <>{who} · {e.action}</>, chips: [] }
  }
}

/** One line, for the overview and a person's history. */
export function ActivityRow({ entry, meUid, linkPeople = true }: { entry: LogEntry; meUid: string | null; linkPeople?: boolean }) {
  const { Icon, tone, text } = describe(entry, meUid, linkPeople)
  return (
    <div className="activity-row">
      <span className={`event-icon ${tone}`}><Icon /></span>
      <div className="ellipsis">{text}</div>
      <time className="faint" style={{ whiteSpace: 'nowrap' }} dateTime={entry.at ?? undefined} title={fullDate(entry.at)}>{ago(entry.at)}</time>
    </div>
  )
}

/** One event on the activity timeline, with its details. */
export function EventItem({ entry, meUid, linkPeople = true }: { entry: LogEntry; meUid: string | null; linkPeople?: boolean }) {
  const { Icon, tone, text, chips } = describe(entry, meUid, linkPeople)
  return (
    <div className="event">
      <span className={`event-icon ${tone}`}><Icon /></span>
      <div style={{ minWidth: 0 }}>
        <div className="event__text">{text}</div>
        {chips.length > 0 && (
          <div className="event__details">
            {chips.map((c, i) => <span key={i} className="badge">{c}</span>)}
          </div>
        )}
      </div>
      <time className="event__time" dateTime={entry.at ?? undefined} title={fullDate(entry.at)}>{clock(entry.at)}</time>
    </div>
  )
}
