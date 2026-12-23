import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleCheck, CircleX, Info } from 'lucide-react'

// ── Toasts ──────────────────────────────────────────────────

type ToastTone = 'ok' | 'error' | 'info'
interface ToastAction { label: string; run: () => void }
interface ToastItem { id: number; text: string; tone: ToastTone; action?: ToastAction }
export type ToastFn = (text: string, options?: { tone?: ToastTone; action?: ToastAction; ms?: number }) => void

const ToastContext = createContext<ToastFn>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts(list => list.filter(t => t.id !== id))
  }, [])

  const schedule = useCallback((id: number, ms: number) => {
    clearTimeout(timers.current.get(id))
    timers.current.set(id, setTimeout(() => dismiss(id), ms))
  }, [dismiss])

  // A toast under the pointer or keyboard focus stays until it is left, so an Undo never slips away.
  const hold = useCallback((id: number) => clearTimeout(timers.current.get(id)), [])

  const toast = useCallback<ToastFn>((text, options = {}) => {
    const id = nextId.current++
    setToasts(list => [...list.slice(-2), { id, text, tone: options.tone ?? 'ok', action: options.action }])
    schedule(id, options.ms ?? (options.action ? 6500 : options.tone === 'error' ? 5200 : 3400))
  }, [schedule])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              layout
              className={`toast toast--${t.tone} glass glass--strong`}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onPointerEnter={() => hold(t.id)}
              onPointerLeave={() => schedule(t.id, 2600)}
              onFocus={() => hold(t.id)}
              onBlur={() => schedule(t.id, 2600)}
            >
              {t.tone === 'error' ? <CircleX /> : t.tone === 'info' ? <Info /> : <CircleCheck />}
              <span>{t.text}</span>
              {t.action && (
                <button type="button" className="btn btn--sm" onClick={() => { t.action?.run(); dismiss(t.id) }}>
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

// ── Confirmation ────────────────────────────────────────────

export interface ConfirmOptions {
  title: string
  body?: ReactNode
  confirmLabel: string
  tone?: 'danger' | 'accent' | 'neutral'
  icon?: ReactNode
  /** The exact text (any case) to type before the button works. */
  typed?: string
  typedPrompt?: ReactNode
  /** Asks for a short reason, with quick picks. */
  reason?: { label: string; placeholder?: string; suggestions?: string[] }
}
export type ConfirmResult = { reason: string } | null
type Ask = (options: ConfirmOptions) => Promise<ConfirmResult>

const ConfirmContext = createContext<Ask>(async () => null)
/** `const ok = await ask({...})`: resolves to null when cancelled. */
export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((r: ConfirmResult) => void) | null>(null)
  const ask = useCallback<Ask>(options => new Promise(resolve => {
    resolver.current?.(null) // one question at a time
    resolver.current = resolve
    setOpen(options)
  }), [])
  const close = useCallback((result: ConfirmResult) => {
    resolver.current?.(result)
    resolver.current = null
    setOpen(null)
  }, [])
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <AnimatePresence>{open && <ConfirmDialog key="confirm" options={open} onClose={close} />}</AnimatePresence>
    </ConfirmContext.Provider>
  )
}

const TONE_ICON = { danger: 'tone-danger', accent: 'tone-neutral', neutral: 'tone-neutral' } as const
const TONE_BUTTON = { danger: 'btn--danger-solid', accent: 'btn--primary', neutral: 'btn--primary' } as const

function ConfirmDialog({ options, onClose }: { options: ConfirmOptions; onClose: (r: ConfirmResult) => void }) {
  const { title, body, confirmLabel, tone = 'danger', icon, typed, typedPrompt, reason } = options
  const [typedValue, setTypedValue] = useState('')
  const [reasonValue, setReasonValue] = useState('')
  const panel = useRef<HTMLFormElement>(null)
  const titleId = useId()
  const bodyId = useId()
  const ok = !typed || typedValue.trim().toLowerCase() === typed.trim().toLowerCase()

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const el = panel.current
    ;(el?.querySelector<HTMLElement>('input') ?? el?.querySelector<HTMLElement>('[data-cancel]'))?.focus()
    // Runs before anything else on the page, so Escape closes only this dialog.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        onClose(null)
      } else if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('button:not([disabled]), input, textarea')]
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
        else if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      previous?.focus()
    }
  }, [onClose])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (ok) onClose({ reason: reasonValue.trim() })
  }

  return (
    <motion.div
      className="dialog-wrap"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(null) }}
    >
      <motion.form
        ref={panel}
        onSubmit={submit}
        className="dialog glass glass--strong"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.16 } }}
        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
      >
        {icon && <div className={`dialog__icon ${TONE_ICON[tone]}`}>{icon}</div>}
        <h2 id={titleId}>{title}</h2>
        {body && <div id={bodyId}>{typeof body === 'string' ? <p>{body}</p> : body}</div>}

        {reason && (
          <div className="dialog__typed">
            <label className="dialog__prompt" htmlFor={`${titleId}-reason`}>{reason.label}</label>
            {reason.suggestions && (
              <div className="chips" style={{ marginBottom: 10 }}>
                {reason.suggestions.map(s => (
                  <button key={s} type="button" className="chip" aria-pressed={reasonValue === s} onClick={() => setReasonValue(v => (v === s ? '' : s))}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <input
              id={`${titleId}-reason`}
              className="field"
              value={reasonValue}
              maxLength={300}
              placeholder={reason.placeholder}
              onChange={e => setReasonValue(e.target.value)}
            />
          </div>
        )}

        {typed && (
          <div className="dialog__typed">
            <label className="dialog__prompt" htmlFor={`${titleId}-typed`}>
              {typedPrompt ?? <>Type <code>{typed}</code> to confirm</>}
            </label>
            <input
              id={`${titleId}-typed`}
              className="field mono"
              value={typedValue}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              placeholder={typed}
              onChange={e => setTypedValue(e.target.value)}
            />
          </div>
        )}

        <div className="dialog__actions">
          <button type="button" className="btn" data-cancel onClick={() => onClose(null)}>Cancel</button>
          <button type="submit" className={`btn ${TONE_BUTTON[tone]}`} disabled={!ok}>{confirmLabel}</button>
        </div>
      </motion.form>
    </motion.div>
  )
}
