import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Check, Info, Lock, LockOpen, Mail, Plus, Search, UserX, X } from 'lucide-react'
import { apiPost, errorText, useApi } from '../lib/api'
import type { AccessState, Me } from '../lib/types'
import { ago, plural } from '../lib/format'
import { Avatar, Empty, rise, Skeleton } from '../components/ui'
import { useConfirm, useToast } from '../components/feedback'

type Mode = AccessState['mode']

export function Access({ me }: { me: Me }) {
  const { data, error, reload, setData } = useApi<AccessState>('/access')
  const toast = useToast()
  const ask = useConfirm()
  const [draft, setDraft] = useState('')
  const [find, setFind] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(body: { mode?: Mode; add?: string[]; remove?: string[] }, done: string) {
    setBusy(true)
    try {
      setData(await apiPost<AccessState>('/access', body))
      toast(done)
      return true
    } catch (err) {
      toast(errorText(err), { tone: 'error' })
      return false
    } finally {
      setBusy(false)
    }
  }

  async function switchMode(mode: Mode) {
    if (!data || mode === data.mode) return
    const ok = await ask(mode === 'invite'
      ? {
        title: 'Make sign-up invite-only?',
        body: `Only the ${plural(data.emails.length, 'email')} on the list can use the app with Google. Anyone else, including people signed in now, sees the early-access screen the next time they open it. People using the iOS app without a login aren't affected.`,
        confirmLabel: 'Make invite-only', tone: 'accent', icon: <Lock />,
      }
      : {
        title: 'Open sign-up to everyone?',
        body: 'Anyone with a Google account can sign in. The list is kept, so you can switch back later.',
        confirmLabel: 'Open to everyone', tone: 'accent', icon: <LockOpen />,
      })
    if (ok) await save({ mode }, mode === 'invite' ? 'Sign-up is invite-only' : 'Sign-up is open to everyone')
  }

  async function add(emails: string[]) {
    if (!emails.length) return
    if (await save({ add: emails }, emails.length === 1 ? `Added ${emails[0]}` : `Added ${plural(emails.length, 'email')}`)) setDraft('')
  }

  async function remove(email: string) {
    if (!data) return
    const ok = await ask({
      title: `Remove ${email}?`,
      body: data.mode === 'invite'
        ? "They won't be able to use the app with Google any more. If they're signed in now, they're stopped the next time they open it."
        : 'Sign-up is open right now, so this only matters if you make it invite-only again.',
      confirmLabel: 'Remove', tone: 'danger', icon: <UserX />,
    })
    if (ok) await save({ remove: [email] }, `Removed ${email}`)
  }

  const emails = data?.emails ?? []
  const joined = emails.filter(e => e.uid).length
  const myEmail = me.email?.toLowerCase() ?? null
  const meMissing = data?.mode === 'invite' && myEmail && !emails.some(e => e.email === myEmail)
  const needle = find.trim().toLowerCase()
  const shown = needle ? emails.filter(e => e.email.includes(needle)) : emails
  const parsed = draft.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean)

  return (
    <>
      <header className="page-head">
        <div className="page-head__text">
          <div className="label">Access</div>
          <h1 className="h1">Who can sign up</h1>
          <p>The early-access list the app checks when someone signs in with Google. Changes apply the next time someone opens the app.</p>
        </div>
      </header>

      {error && !data && (
        <div className="notice notice--danger" style={{ marginBottom: 16 }}>
          <Ban /><span style={{ flex: 1 }}>{errorText(error)}</span>
          <button type="button" className="btn btn--sm" onClick={reload}>Try again</button>
        </div>
      )}

      {!data && !error && (
        <div className="modes">{[0, 1].map(i => <div key={i} className="mode glass"><Skeleton w={40} h={40} r={13} /><Skeleton w={120} h={22} /><Skeleton w="80%" h={12} /></div>)}</div>
      )}

      {data && (
        <>
          <div className="modes" role="radiogroup" aria-label="Sign-up">
            {(['open', 'invite'] as const).map((mode, i) => {
              const on = data.mode === mode
              const blocked = mode === 'invite' && emails.length === 0
              return (
                <motion.button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className="mode glass"
                  disabled={busy || blocked}
                  onClick={() => switchMode(mode)}
                  {...rise(i)}
                >
                  {on && <motion.span layoutId="mode-ring" className="mode__ring" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
                  <span className="mode__icon">{mode === 'open' ? <LockOpen /> : <Lock />}</span>
                  <span className="mode__title">{mode === 'open' ? 'Open' : 'Invite-only'}</span>
                  <span className="mode__body">
                    {mode === 'open'
                      ? 'Anyone with a Google account can sign in to the app.'
                      : blocked ? 'Add at least one email below first.' : 'Only emails on the list can sign in with Google. Everyone else sees the early-access screen.'}
                  </span>
                  <AnimatePresence>
                    {on && (
                      <motion.span className="mode__check" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }}>
                        <Check />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )
            })}
          </div>

          <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
            {meMissing && (
              <div className="notice">
                <Info />
                <span style={{ flex: 1 }}>Your own email isn't on the list, so the app will keep you out. This admin site still works.</span>
                <button type="button" className="btn btn--sm" disabled={busy} onClick={() => myEmail && add([myEmail])}>Add me</button>
              </div>
            )}
            <div className="notice notice--info">
              <Info />
              <span>People using the iOS app without a login are never asked. The list only applies to Google sign-in.</span>
            </div>
          </div>

          <motion.section className="glass list-panel" {...rise(2)}>
            <div className="section__title list-panel__head">
              <div>
                <h2 className="h2">{data.mode === 'invite' ? 'The list' : 'The list, kept aside'}</h2>
                <div className="faint" style={{ fontSize: 13, marginTop: 4 }}>
                  {plural(emails.length, 'email')} · {joined} joined
                  {data.mode === 'open' && emails.length > 0 && ' · used again if you switch back to invite-only'}
                </div>
              </div>
              {emails.length > 8 && (
                <label className="search list-panel__find">
                  <Search /><span className="sr-only">Find an email</span>
                  <input className="field" type="search" placeholder="Find" value={find} onChange={e => setFind(e.target.value)} />
                </label>
              )}
            </div>

            <form className="add-row" onSubmit={e => { e.preventDefault(); void add(parsed) }}>
              <label style={{ flex: 1, position: 'relative' }}>
                <span className="sr-only">Emails to add</span>
                <input
                  className="field"
                  type="text"
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="name@example.com — paste several at once"
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                />
              </label>
              <button type="submit" className="btn btn--primary" style={{ height: 40 }} disabled={busy || parsed.length === 0}>
                <Plus />{parsed.length > 1 ? `Add ${parsed.length}` : 'Add'}
              </button>
            </form>

            {emails.length === 0 ? (
              <Empty icon={<Mail />} title="No one on the list">Add emails here to get an invite-only launch ready.</Empty>
            ) : (
              <div>
                <AnimatePresence initial={false}>
                  {shown.map(e => (
                    <motion.div
                      key={e.email}
                      layout="position"
                      className="list-row"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Avatar id={e.email} name={e.email} size={30} />
                      <span className="ellipsis">{e.email}{e.email === myEmail && <span className="faint"> · you</span>}</span>
                      {e.uid
                        ? <a className="badge badge--ok" href={`#/people/${encodeURIComponent(e.uid)}`} style={{ textDecoration: 'none' }}>Joined</a>
                        : <span className="badge badge--quiet">Not joined yet</span>}
                      <button
                        type="button"
                        className="btn btn--ghost btn--icon btn--sm"
                        aria-label={`Remove ${e.email}`}
                        title={data.mode === 'invite' && emails.length === 1 ? 'Switch to open first: an empty list lets everyone in' : 'Remove'}
                        disabled={busy || (data.mode === 'invite' && emails.length === 1)}
                        onClick={() => remove(e.email)}
                      >
                        <X />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {shown.length === 0 && <div className="faint" style={{ padding: '14px 6px', fontSize: 13 }}>No email matches “{find}”.</div>}
              </div>
            )}

            {data.updatedAt && (
              <div className="faint" style={{ marginTop: 14, fontSize: 12.5 }}>
                Last changed {ago(data.updatedAt)}{data.updatedBy ? ` by ${data.updatedBy}` : ''}
              </div>
            )}
          </motion.section>
        </>
      )}
    </>
  )
}
