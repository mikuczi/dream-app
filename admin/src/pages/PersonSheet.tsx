import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  ArrowRight, Ban, BadgeCheck, Crown, EyeOff, Heart, Info, Lock, LogOut, MessageCircle, Phone, Shield, ShieldOff,
  Star, Trash, UserCheck, UserX, X,
} from 'lucide-react'
import { apiPost, errorText, useApi } from '../lib/api'
import type { DeleteReport, Me, Person, PersonDetail, Role, WallPost } from '../lib/types'
import { ago, displayName, fullDate, maskPhone, plural, PROVIDER_LABEL, ROLE_LABEL, shortDay, TIER_LABEL } from '../lib/format'
import { Avatar, Copyable, Counter, PlanBadge, ProviderIcon, RoleBadge, Segmented, Skeleton } from '../components/ui'
import { Bars } from '../components/charts'
import { ActivityRow } from '../components/events'
import { useConfirm, useToast, type ConfirmOptions } from '../components/feedback'

type PlanChoice = 'free' | 'premium' | 'tester'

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

  async function changePlan(next: PlanChoice) {
    if (!p) return
    const tier = next === 'free' ? null : next
    if (tier === null && !(await ask({
      title: `Move ${name} to Free?`,
      body: 'They go back to 3 readings and then 1 a month, and to patterns from the last 30 days. Their dreams stay.',
      confirmLabel: 'Move to Free',
      tone: 'neutral',
      icon: <Star />,
    }))) return
    await act('tier', 'tier', { tier }, `${name} is on ${TIER_LABEL[next]} now`)
  }

  async function changeRole(role: Role) {
    if (!p) return
    const copy: Record<Role, ConfirmOptions> = {
      admin: {
        title: `Make ${name} an admin?`,
        body: 'Admins see everyone, change plans and roles, decide who can sign up, moderate the wall and can delete accounts.',
        confirmLabel: 'Make admin', tone: 'accent', icon: <Crown />,
      },
      moderator: {
        title: `Make ${name} a moderator?`,
        body: "Moderators can hide and remove posts on the wall. They can't see people, plans or settings.",
        confirmLabel: 'Make moderator', tone: 'accent', icon: <Shield />,
      },
      user: {
        title: `Take ${name}'s ${ROLE_LABEL[p.role].toLowerCase()} role away?`,
        body: 'They lose access to this site straight away. Their account and dreams stay as they are.',
        confirmLabel: 'Remove role', tone: 'danger', icon: <ShieldOff />,
      },
    }
    if (!(await ask(copy[role]))) return
    await act('role', 'role', { role }, role === 'user' ? `${name} is a member again` : `${name} is ${role === 'admin' ? 'an admin' : 'a moderator'} now`)
  }

  async function revoke() {
    if (!p || !(await ask({
      title: `Sign ${name} out everywhere?`,
      body: p.anonymous ? NO_LOGIN_WARNING : 'Every device has to sign in again. Sessions open right now end within the hour.',
      confirmLabel: 'Sign out everywhere', tone: 'danger', icon: <LogOut />,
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
      confirmLabel: 'Disable account', tone: 'danger', icon: <UserX />,
    }))) return
    await act(disable ? 'disable' : 'enable', disable ? 'disable' : 'enable', {}, disable ? `${name} is disabled` : `${name} can sign in again`)
  }

  async function unlink(phone: string) {
    if (!(await ask({
      title: `Unlink ${maskPhone(phone)}?`,
      body: `Dreams sent from this number won't reach ${name}'s journal any more. Dreams already saved stay.`,
      confirmLabel: 'Unlink number', tone: 'danger', icon: <Phone />,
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
          <p><b style={{ color: 'var(--text)' }}>It can't be undone.</b></p>
        </>
      ),
      confirmLabel: 'Delete account',
      tone: 'danger',
      icon: <Trash />,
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
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
      <motion.aside
        className="sheet glass glass--strong"
        role="dialog"
        aria-modal="true"
        aria-label={name || 'Person'}
        initial={{ x: '104%', opacity: 0.4 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '104%', opacity: 0.4, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 340, damping: 36 }}
      >
        <div className="sheet__scroll">
          <div className="sheet__bar">
            <span className="label">Person</span>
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
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
              <div className="sheet__hero">
                <Avatar id={p.uid} name={name} photo={p.photoURL} anonymous={p.anonymous} size={64} />
                <div style={{ minWidth: 0 }}>
                  <h2 className="sheet__name ellipsis">{name}</h2>
                  <div className="muted ellipsis" style={{ marginTop: 4 }}>
                    {[p.username && `@${p.username}`, p.email].filter(Boolean).join(' · ') || (p.anonymous ? 'Uses the iOS app without a login' : '—')}
                  </div>
                  <div className="sheet__meta">
                    {p.providers.map(pr => <span key={pr} className="badge"><ProviderIcon provider={pr} />{PROVIDER_LABEL[pr] ?? pr}</span>)}
                    <PlanBadge tier={p.tier} />
                    <RoleBadge role={p.role} />
                    {p.whatsapp && <span className="badge badge--ok"><Phone />WhatsApp</span>}
                    {p.disabled && <span className="badge badge--danger"><Ban />Disabled</span>}
                    {isMe && <span className="badge badge--quiet">You</span>}
                  </div>
                </div>
              </div>

              {p.authMissing && (
                <div className="notice" style={{ marginBottom: 18 }}>
                  <Info /><span>There's no sign-in account behind this profile: it's data left behind. You can delete it.</span>
                </div>
              )}

              <div className="stats">
                <div className="stat">
                  <div className="label">Dreams</div>
                  <div className="stat__value"><Counter value={data.dreams.total} /></div>
                  <div className="stat__sub">{data.dreams.lastAt ? `Latest ${ago(data.dreams.lastAt)}` : 'None yet'}</div>
                </div>
                <div className="stat">
                  <div className="label">Shared</div>
                  <div className="stat__value"><Counter value={data.dreams.public + data.dreams.circle} /></div>
                  <div className="stat__sub">{data.dreams.public} public · {data.dreams.circle} circle</div>
                </div>
                <div className="stat">
                  <div className="label">Readings today</div>
                  <div className="stat__value"><Counter value={data.readings.today} />{data.readings.limit !== null && <small> / {data.readings.limit}</small>}</div>
                  <div className="stat__spark">
                    <Bars
                      label="Readings over the last 7 days"
                      colors={['var(--text-2)']}
                      data={data.readings.last7.map(d => ({ key: d.day, values: [d.count], tip: <>{shortDay(d.day)} · {plural(d.count, 'reading')}</> }))}
                    />
                  </div>
                </div>
              </div>
              <p className="privacy-note">
                <Lock />
                <span>
                  {plural(data.dreams.private, 'private dream')}: what they say never shows up here.
                  {data.dreams.fromWhatsApp > 0 && ` ${data.dreams.fromWhatsApp} of all ${data.dreams.total} came in by WhatsApp.`}
                </span>
              </p>

              <Section title="Plan" aside={p.tier === 'tester' ? 'No limits, for testing' : data.readings.limit === null ? '3 readings, then 1 a month' : `${data.readings.limit} readings a day`}>
                <Segmented<PlanChoice>
                  block
                  label="Plan"
                  value={p.tier === 'tester' ? 'tester' : p.tier ? 'premium' : 'free'}
                  onChange={changePlan}
                  disabled={busy !== null || p.authMissing}
                  options={[{ value: 'free', label: 'Free' }, { value: 'premium', label: 'Premium' }, { value: 'tester', label: 'Tester' }]}
                />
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
                <dl className="kv card">
                  <dt>User ID</dt>
                  <dd><Copyable text={p.uid} title="Copy user ID"><span className="mono">{p.uid}</span></Copyable></dd>
                  <dt>Email</dt>
                  <dd style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {p.email ? <Copyable text={p.email} title="Copy email" /> : '—'}
                    {p.email && (p.emailVerified
                      ? <span className="badge badge--ok"><BadgeCheck />Verified</span>
                      : <span className="badge">Not verified</span>)}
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
                  ? <div className="card faint">No number linked.</div>
                  : data.whatsapp.map(w => (
                    <div className="card wa-row" key={w.phone}>
                      <span className="event-icon"><Phone /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="mono" style={{ fontSize: 13.5 }}>{maskPhone(w.phone)}</div>
                        <div className="faint" style={{ fontSize: 12 }}>{w.linkedAt ? `Linked ${ago(w.linkedAt)}` : 'Linked'}</div>
                      </div>
                      <button type="button" className="btn btn--sm" disabled={busy !== null} onClick={() => unlink(w.phone)}>Unlink</button>
                    </div>
                  ))}
              </Section>

              <Section title="On the wall" aside={data.posts.length ? <a className="tile__link" href="#/wall">Moderate<ArrowRight /></a> : undefined}>
                {data.posts.length === 0
                  ? <div className="card faint">Nothing shared to the wall.</div>
                  : data.posts.map(post => <MiniPost key={post.id} post={post} />)}
              </Section>

              <Section title="Admin history">
                {data.history.length === 0
                  ? <div className="card faint">No admin changes yet.</div>
                  : <div className="card activity-list">{data.history.map(e => <ActivityRow key={e.id} entry={e} meUid={me.uid} linkPeople={false} />)}</div>}
              </Section>

              <Section title="Account actions">
                <div className="danger-zone">
                  {isMe && <p className="faint" style={{ margin: '0 0 12px', fontSize: 13 }}>These don't work on your own account.</p>}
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
            </motion.div>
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
        <span className="label">{title}</span>
        {aside && <span className="faint" style={{ fontSize: 12.5 }}>{aside}</span>}
      </div>
      {children}
    </section>
  )
}

function MiniPost({ post }: { post: WallPost }) {
  return (
    <div className="mini-post">
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className={`badge badge--${post.visibility}`}>{post.visibility === 'public' ? 'Public' : 'Circle'}</span>
        {post.hidden && <span className="badge badge--hidden"><EyeOff />Hidden</span>}
        <span className="faint" style={{ fontSize: 12, marginLeft: 'auto' }}>{ago(post.createdAt)}</span>
      </div>
      {post.title && <div className="mini-post__title">{post.title}</div>}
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
        {[0, 1, 2].map(i => <div className="stat" key={i}><Skeleton w={60} h={10} /><div style={{ height: 12 }} /><Skeleton w={50} h={28} /></div>)}
      </div>
      <div style={{ display: 'grid', gap: 12, marginTop: 26 }}>
        <Skeleton w={80} h={10} /><Skeleton h={36} r={18} />
        <Skeleton w={80} h={10} /><Skeleton h={36} r={18} />
        <Skeleton w={80} h={10} /><Skeleton h={140} r={18} />
      </div>
    </div>
  )
}
