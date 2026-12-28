import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Ban, EyeOff, Heart, Info, LogOut, MessageCircle, Phone, Trash, UserCheck, UserX, X } from 'lucide-react'
import { apiPost, errorText, useApi } from '../lib/api'
import type { DeleteReport, Me, Person, PersonDetail, Role, WallPost } from '../lib/types'
import { ago, day, displayName, fullDate, maskPhone, onDay, planEnd, planSource, plural, PROVIDER_LABEL, ROLE_LABEL, shortDay, TIER_LABEL } from '../lib/format'
import { Avatar, Copyable, PlanBadge, ProviderIcon, RoleBadge, Segmented, Skeleton } from '../components/ui'
import { Doors } from '../components/charts'
import { ActivityRow } from '../components/events'
import { useConfirm, useToast, type ConfirmOptions } from '../components/feedback'

type PlanChoice = 'free' | 'premium' | 'tester'

const LENGTHS = [
  { key: 'week', label: 'A week', end: (d: Date) => d.setDate(d.getDate() + 7) },
  { key: 'month', label: 'A month', end: (d: Date) => d.setMonth(d.getMonth() + 1) },
  { key: 'year', label: 'A year', end: (d: Date) => d.setFullYear(d.getFullYear() + 1) },
  { key: 'open', label: 'No end date', end: null },
] as const
type Length = (typeof LENGTHS)[number]['key']
const endOf = (length: Length) => {
  const end = LENGTHS.find(l => l.key === length)!.end
  return end ? new Date(end(new Date())).toISOString() : undefined
}

const NO_LOGIN_WARNING =
  'This account has no login. Once its phone is signed out it can never sign back in, so its dreams are out of reach from the app for good.'

export function PersonSheet({ uid, me, onClose, onChanged, onDeleted }: {
  uid: string
  me: Me
  onClose: () => void
  onChanged: (person: Person) => void
  onDeleted: (uid: string) => void
}) {
  const { data, error, reload, setData } = useApi<PersonDetail>(`/users/${encodeURIComponent(uid)}`)
  const toast = useToast()
  const ask = useConfirm()
  const [busy, setBusy] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Escape closes (a dialog on top handles Escape itself first); the page behind stays put.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  const p = data?.person.uid === uid ? data.person : null
  const name = p ? displayName(p) : ''
  const isMe = uid === me.uid

  async function act(key: string, path: string, body: unknown, done: string) {
    setBusy(key)
    try {
      const res = await apiPost<{ person: Person }>(`/users/${encodeURIComponent(uid)}/${path}`, body)
      setData(d => d && { ...d, person: { ...d.person, ...res.person } })
      onChanged(res.person)
      toast(done)
      reload() // the history picks up the new log entry
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const plan = p && data ? data.plan : null
  const now: PlanChoice = !p?.tier ? 'free' : p.tier === 'tester' ? 'tester' : 'premium'
  /** A plan being set up: which one and for how long. Nothing changes until the button is pressed. */
  const [giving, setGiving] = useState<Exclude<PlanChoice, 'free'> | null>(null)
  const [length, setLength] = useState<Length>('month')

  async function choosePlan(next: PlanChoice) {
    if (next !== 'free') { setGiving(next === now ? null : next); setLength(next === 'tester' ? 'open' : 'month'); return }
    setGiving(null)
    if (now === 'free' || !(await ask({
      title: `Move ${name} to Free?`,
      body: 'They go back to 3 readings and then 1 a month, and to patterns from the last 30 days. Their dreams stay.',
      confirmLabel: 'Move to Free',
      tone: 'neutral',
    }))) return
    await act('tier', 'tier', { tier: null }, `${name} is on Free now`)
  }
  async function give() {
    if (!giving) return
    const until = endOf(length)
    await act('tier', 'tier', { tier: giving, ...(until ? { until } : {}) }, `${name} has ${TIER_LABEL[giving]}${until ? ` until ${day(until)}` : ''} now`)
    setGiving(null)
  }

  async function changeRole(role: Role) {
    if (!p) return
    const copy: Record<Role, ConfirmOptions> = {
      admin: {
        title: `Make ${name} an admin?`,
        body: 'Admins see everyone, change plans and roles, decide who can sign up, moderate the wall and can delete accounts.',
        confirmLabel: 'Make admin', tone: 'accent',
      },
      moderator: {
        title: `Make ${name} a moderator?`,
        body: "Moderators can hide and remove posts on the wall. They can't see people, plans or settings.",
        confirmLabel: 'Make moderator', tone: 'accent',
      },
      user: {
        title: `Take ${name}'s ${ROLE_LABEL[p.role].toLowerCase()} role away?`,
        body: 'They lose access to this site straight away. Their account and dreams stay as they are.',
        confirmLabel: 'Remove role', tone: 'danger',
      },
    }
    if (!(await ask(copy[role]))) return
    await act('role', 'role', { role }, role === 'user' ? `${name} is a member again` : `${name} is ${role === 'admin' ? 'an admin' : 'a moderator'} now`)
  }

  async function revoke() {
    if (!p || !(await ask({
      title: `Sign ${name} out everywhere?`,
      body: p.anonymous ? NO_LOGIN_WARNING : 'Every device has to sign in again. Sessions open right now end within the hour.',
      confirmLabel: 'Sign out everywhere', tone: 'danger',
    }))) return
    await act('revoke', 'revoke-sessions', {}, `${name} is signed out everywhere`)
  }

  async function setDisabled(disable: boolean) {
    if (!p) return
    if (disable && !(await ask({
      title: `Disable ${name}?`,
      body: p.anonymous
        ? NO_LOGIN_WARNING
        : "They're signed out and can't sign in until you enable the account again. Their dreams are kept.",
      confirmLabel: 'Disable account', tone: 'danger',
    }))) return
    await act(disable ? 'disable' : 'enable', disable ? 'disable' : 'enable', {}, disable ? `${name} is disabled` : `${name} can sign in again`)
  }

  async function unlink(phone: string) {
    if (!(await ask({
      title: `Unlink ${maskPhone(phone)}?`,
      body: `Dreams sent from this number won't reach ${name}'s journal any more. Dreams already saved stay.`,
      confirmLabel: 'Unlink number', tone: 'danger',
    }))) return
    await act(`unlink:${phone}`, 'whatsapp/unlink', { phone }, 'WhatsApp unlinked')
  }

  async function remove() {
    if (!p || !data) return
    const expected = p.email ?? p.uid
    const ok = await ask({
      title: `Delete ${name} for good?`,
      body: (
        <>
          <p>
            This deletes the account and everything in it: {plural(data.dreams.total, 'dream')}, their wall posts with comments
            and likes, linked WhatsApp numbers, reading history and follows.
          </p>
          <p><b style={{ color: 'var(--paper)' }}>It can't be undone.</b></p>
        </>
      ),
      confirmLabel: 'Delete account',
      tone: 'danger',
      typed: expected,
      typedPrompt: <>Type {p.email ? 'their email' : 'the account ID'}, <code>{expected}</code>, to confirm</>,
    })
    if (!ok) return
    setBusy('delete')
    try {
      const res = await apiPost<{ deleted: DeleteReport }>(`/users/${encodeURIComponent(uid)}/delete`, { confirm: expected })
      toast(`Deleted ${name}, with ${plural(res.deleted.dreams, 'dream')} and ${plural(res.deleted.wallPosts, 'wall post')}`)
      if (res.deleted.comments === 'needs_index' || res.deleted.circles === 'needs_index') {
        toast('Comments they left on other posts need a Firestore index to be found. See the admin README.', { tone: 'info', ms: 9000 })
      }
      onDeleted(uid)
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
      setBusy(null)
    }
  }

  return (
    <>
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.aside
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={name || 'Person'}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="sheet__scroll">
          <div className="sheet__bar">
            <button ref={closeRef} type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Close"><X /></button>
          </div>

          {error && !p && (
            <div className="notice notice--danger">
              <Ban />
              <span style={{ flex: 1 }}>{error.code === 'not_found' ? "This account doesn't exist any more." : errorText(error)}</span>
              {error.code !== 'not_found' && <button type="button" className="btn btn--sm" onClick={reload}>Try again</button>}
            </div>
          )}
          {!p && !error && <SheetSkeleton />}

          {p && data && (
            <div>
              <div className="sheet__hero">
                <Avatar id={p.uid} name={name} photo={p.photoURL} anonymous={p.anonymous} size={72} />
                <div style={{ minWidth: 0 }}>
                  <h2 className="sheet__name ellipsis">{name}</h2>
                  <div className="muted ellipsis" style={{ marginTop: 4 }}>
                    {[p.username && `@${p.username}`, p.email].filter(Boolean).join(' · ') || (p.anonymous ? 'Uses the app without a login' : 'No email')}
                  </div>
                  <div className="sheet__meta">
                    {p.providers.map(pr => <span key={pr} className="badge"><ProviderIcon provider={pr} />{PROVIDER_LABEL[pr] ?? pr}</span>)}
                    <PlanBadge tier={p.tier} />
                    <RoleBadge role={p.role} />
                    {p.whatsapp && <span className="badge"><Phone />WhatsApp</span>}
                    {p.disabled && <span className="badge badge--danger"><Ban />Disabled</span>}
                    {isMe && <span className="badge badge--quiet">You</span>}
                  </div>
                </div>
              </div>

              {p.authMissing && (
                <div className="notice">
                  <Info /><span>There's no sign-in account behind this profile: it's data left behind. You can delete it.</span>
                </div>
              )}

              <div className="stats">
                <Stat label="Dreams" value={data.dreams.total}>{data.dreams.lastAt ? `Latest ${ago(data.dreams.lastAt)}` : 'None yet'}</Stat>
                <Stat label="Shared" value={data.dreams.public + data.dreams.circle}>{data.dreams.public} public, {data.dreams.circle} for circles</Stat>
                <Stat label="Readings today" value={data.readings.today} small={data.readings.limit !== null && data.readings.limit < 1000 ? `of ${data.readings.limit}` : undefined}>
                  {data.readings.last7.reduce((n, d) => n + d.count, 0)} in 7 days
                </Stat>
              </div>
              <p className="hint" style={{ marginTop: 18 }}>
                {plural(data.dreams.private, 'private dream')}: what they say never shows up here.
                {data.dreams.fromWhatsApp > 0 && ` ${data.dreams.fromWhatsApp} of all ${data.dreams.total} came in by WhatsApp.`}
              </p>

              <Section title="Opened the app" aside="Last 14 days">
                {data.opened.since === null
                  ? <div className="faint">Not counted yet. It starts once they use a version of the app that says so.</div>
                  : (
                    <>
                      <Doors
                        label={`Opened the app on ${data.opened.last14.filter(d => d.web || d.ios).length} of the last 14 days`}
                        days={data.opened.last14.map(d => ({ key: d.day, lit: d.web || d.ios, title: `${shortDay(d.day)}: ${[d.web && 'web', d.ios && 'iPhone'].filter(Boolean).join(' and ') || 'not opened'}` }))}
                      />
                      <p className="hint">
                        {p.apps.map(a => `Last on ${a.platform === 'web' ? 'the web' : 'the iPhone'} ${onDay(a.last)}${a.version ? `, version ${a.version}` : ''}.`).join(' ')}
                      </p>
                    </>
                  )}
              </Section>

              <Section title="Plan" aside={now === 'free' ? '3 readings, then 1 a month' : now === 'tester' ? 'No limits' : `${data.readings.limit} readings a day`}>
                <Segmented<PlanChoice>
                  block
                  label="Plan"
                  value={giving ?? now}
                  onChange={choosePlan}
                  disabled={busy !== null || p.authMissing || (plan !== null && plan.source !== 'hand')}
                  options={[{ value: 'free', label: 'Free' }, { value: 'premium', label: 'Premium' }, { value: 'tester', label: 'Tester' }]}
                />
                {giving ? (
                  <div style={{ marginTop: 18 }}>
                    <div className="label" style={{ marginBottom: 10 }}>For how long?</div>
                    <div className="chips" role="group" aria-label="For how long">
                      {LENGTHS.map(l => <button key={l.key} type="button" className="chip" aria-pressed={length === l.key} onClick={() => setLength(l.key)}>{l.label}</button>)}
                    </div>
                    <p className="hint">
                      {giving === 'tester' ? 'A tester has no limits and never pays. ' : 'They get Premium without paying. '}
                      {endOf(length) ? `On ${day(endOf(length))} it goes back to Free by itself.` : 'It stays until you change it.'}
                    </p>
                    <div className="actions" style={{ marginTop: 16 }}>
                      <button type="button" className="btn btn--primary" disabled={busy !== null} onClick={give}>{busy === 'tier' ? 'Saving…' : plan ? 'Save' : `Give ${TIER_LABEL[giving]}`}</button>
                      <button type="button" className="btn btn--ghost" onClick={() => setGiving(null)}>Cancel</button>
                    </div>
                  </div>
                ) : plan && (
                  <>
                    <p className="hint">
                      {planSource(plan)}{plan.since ? ` since ${day(plan.since)}` : ''}{plan.by ? `, by ${plan.by}` : ''}. {planEnd(plan)}.
                      {plan.test && ' Bought with a test account, so no money came in.'}
                      {plan.source !== 'hand' && ' They pay for it themselves, so only they can end it.'}
                    </p>
                    {plan.source === 'hand' && now !== 'free' && (
                      <button type="button" className="btn btn--sm" style={{ marginTop: 12 }} disabled={busy !== null} onClick={() => { setGiving(now); setLength(plan.until ? 'month' : 'open') }}>Change how long</button>
                    )}
                  </>
                )}
              </Section>

              <Section
                title="Role"
                aside={isMe ? "You can't change your own role" : p.anonymous ? 'No login, so no staff role' : p.authMissing ? 'No sign-in account' : undefined}
              >
                <Segmented<Role>
                  block
                  label="Role"
                  value={p.role}
                  onChange={changeRole}
                  disabled={busy !== null || isMe || p.anonymous || p.authMissing}
                  options={[{ value: 'user', label: 'Member' }, { value: 'moderator', label: 'Moderator' }, { value: 'admin', label: 'Admin' }]}
                />
              </Section>

              <Section title="Account">
                <dl className="kv">
                  <dt>User ID</dt>
                  <dd><Copyable text={p.uid} title="Copy user ID">{p.uid}</Copyable></dd>
                  <dt>Email</dt>
                  <dd style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {p.email ? <Copyable text={p.email} title="Copy email" /> : 'None'}
                    {p.email && <span className="faint small">{p.emailVerified ? 'Verified' : 'Not verified'}</span>}
                  </dd>
                  <dt>Joined</dt><dd>{fullDate(p.createdAt)}</dd>
                  <dt>Last sign-in</dt><dd>{fullDate(p.lastSignInAt)}</dd>
                  <dt>Last seen</dt><dd>{ago(p.lastActiveAt)}</dd>
                  {p.zodiacSign && <><dt>Sign</dt><dd style={{ textTransform: 'capitalize' }}>{p.zodiacSign}</dd></>}
                  {p.sessionsValidSince && <><dt>Signed out before</dt><dd>{fullDate(p.sessionsValidSince)}</dd></>}
                </dl>
              </Section>

              <Section title="WhatsApp">
                {data.whatsapp.length === 0
                  ? <div className="faint">No number linked.</div>
                  : data.whatsapp.map(w => (
                    <div className="wa-row" key={w.phone}>
                      <span className="event-icon"><Phone /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div>{maskPhone(w.phone)}</div>
                        <div className="faint">{w.linkedAt ? `Linked ${ago(w.linkedAt)}` : 'Linked'}</div>
                      </div>
                      <button type="button" className="btn btn--sm" disabled={busy !== null} onClick={() => unlink(w.phone)}>Unlink</button>
                    </div>
                  ))}
              </Section>

              <Section title="On the wall" aside={data.posts.length ? <a className="link" href="#/wall">Moderate<ArrowRight /></a> : undefined}>
                {data.posts.length === 0
                  ? <div className="faint">Nothing shared to the wall.</div>
                  : data.posts.map(post => <MiniPost key={post.id} post={post} />)}
              </Section>

              <Section title="Admin history">
                {data.history.length === 0
                  ? <div className="faint">No admin changes yet.</div>
                  : <div>{data.history.map(e => <ActivityRow key={e.id} entry={e} meUid={me.uid} linkPeople={false} />)}</div>}
              </Section>

              <Section title="Account actions">
                <div>
                  {isMe && <p className="hint" style={{ margin: '0 0 12px' }}>These don't work on your own account.</p>}
                  <div className="actions">
                    <button type="button" className="btn" onClick={revoke} disabled={isMe || p.authMissing || busy !== null}>
                      <LogOut />{busy === 'revoke' ? 'Signing out…' : 'Sign out everywhere'}
                    </button>
                    {p.disabled ? (
                      <button type="button" className="btn" onClick={() => setDisabled(false)} disabled={isMe || busy !== null}>
                        <UserCheck />{busy === 'enable' ? 'Enabling…' : 'Enable account'}
                      </button>
                    ) : (
                      <button type="button" className="btn" onClick={() => setDisabled(true)} disabled={isMe || p.authMissing || busy !== null}>
                        <UserX />{busy === 'disable' ? 'Disabling…' : 'Disable account'}
                      </button>
                    )}
                    <button type="button" className="btn btn--danger" onClick={remove} disabled={isMe || busy !== null}>
                      <Trash />{busy === 'delete' ? 'Deleting…' : 'Delete account and data'}
                    </button>
                  </div>
                </div>
              </Section>
            </div>
          )}
        </div>
      </motion.aside>
    </>
  )
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section__title">
        <h3 className="h2">{title}</h3>
        {aside && <span className="faint small">{aside}</span>}
      </div>
      {children}
    </section>
  )
}

function Stat({ label, value, small, children }: { label: string; value: number; small?: string; children: ReactNode }) {
  return <div><div className="label">{label}</div><div className="value">{value.toLocaleString('en')}{small && <small>{small}</small>}</div><div className="faint small">{children}</div></div>
}

function MiniPost({ post }: { post: WallPost }) {
  return (
    <div className="mini-post">
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className={`badge badge--${post.visibility}`}>{post.visibility === 'public' ? 'Public' : 'Circle'}</span>
        {post.hidden && <span className="badge badge--hidden"><EyeOff />Hidden</span>}
        <span className="faint" style={{ marginLeft: 'auto' }}>{ago(post.createdAt)}</span>
      </div>
      {post.title && <div className="h3">{post.title}</div>}
      {post.text && <div className="mini-post__text">{post.text}</div>}
      <div className="post__meta">
        <span><Heart />{post.likeCount}</span>
        <span><MessageCircle />{post.commentCount}</span>
      </div>
    </div>
  )
}

function SheetSkeleton() {
  return (
    <div aria-busy="true">
      <div className="sheet__hero">
        <Skeleton w={64} h={64} r={32} />
        <div style={{ flex: 1, display: 'grid', gap: 10 }}>
          <Skeleton w="60%" h={26} />
          <Skeleton w="40%" h={12} />
        </div>
      </div>
      <div className="stats">
        {[0, 1, 2].map(i => <div key={i}><Skeleton w={60} h={10} /><div style={{ height: 12 }} /><Skeleton w={50} h={28} /></div>)}
      </div>
      <div style={{ display: 'grid', gap: 12, marginTop: 26 }}>
        <Skeleton w={80} h={10} /><Skeleton h={36} r={18} />
        <Skeleton w={80} h={10} /><Skeleton h={36} r={18} />
        <Skeleton w={80} h={10} /><Skeleton h={140} r={18} />
      </div>
    </div>
  )
}
