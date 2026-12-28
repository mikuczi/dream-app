import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { Check, Copy, Crown, KeyRound, Mail, Moon, Phone, Shield, Smartphone, Star } from 'lucide-react'
import { copyText, initials, PROVIDER_LABEL } from '../lib/format'
import type { Role, Tier } from '../lib/types'

export function Avatar({ name, photo, size = 36, anonymous = false }: {
  /** Kept so callers still say whose avatar it is; it no longer picks a colour. */
  id: string; name: string; photo?: string | null; size?: number; anonymous?: boolean
}) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {photo && !broken
        ? <img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : anonymous ? <Moon /> : initials(name)}
    </span>
  )
}

/** Apple-style segmented control; the pill slides to the chosen option. */
export function Segmented<T extends string>({ value, options, onChange, label, disabled = false, block = false }: {
  value: T
  options: { value: T; label: ReactNode; disabled?: boolean }[]
  onChange: (value: T) => void
  label: string
  disabled?: boolean
  block?: boolean
}) {
  const id = useId()
  const enabled = options.filter(o => !o.disabled)
  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
    const i = enabled.findIndex(o => o.value === value)
    const next = enabled[(i + step + enabled.length) % enabled.length]
    if (next && next.value !== value) onChange(next.value)
  }
  return (
    <div className={`segmented${block ? ' segmented--block' : ''}`} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map(o => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            className="segmented__option"
            disabled={disabled || o.disabled}
            onClick={() => { if (!on) onChange(o.value) }}
          >
            {on && <motion.span layoutId={`seg${id}`} className="segmented__pill" transition={{ type: 'spring', stiffness: 520, damping: 42 }} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

const wholeNumber = (n: number) => Math.round(n).toLocaleString('en')

/** A number that counts up to its value. */
export function Counter({ value, format = wholeNumber }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const reduce = useReducedMotion()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce) {
      shown.current = value
      el.textContent = format(value)
      return
    }
    el.textContent = format(shown.current)
    const controls = animate(shown.current, value, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: v => { shown.current = v; el.textContent = format(v) },
    })
    return () => controls.stop()
  }, [value, reduce, format])
  return <span ref={ref} className="num" aria-label={format(value)} />
}

export const Skeleton = ({ w = '100%', h = 14, r }: { w?: number | string; h?: number | string; r?: number }) => (
  <span className="skeleton" style={{ display: 'block', width: w, height: h, borderRadius: r }} />
)

export const Spinner = ({ size = 16 }: { size?: number }) => (
  <span className="spinner" role="status" aria-label="Loading" style={{ width: size, height: size }} />
)

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <div className="h3">{title}</div>
      {children && <div style={{ maxWidth: '44ch' }}>{children}</div>}
    </div>
  )
}

export function PlanBadge({ tier, quietFree = false }: { tier: Tier; quietFree?: boolean }) {
  if (tier === 'tester') return <span className="badge">Tester</span>
  if (tier) return <span className="badge badge--premium"><Star />Premium</span>
  return quietFree ? <span className="faint" style={{ fontSize: 12.5 }}>Free</span> : <span className="badge">Free</span>
}

export function RoleBadge({ role }: { role: Role }) {
  if (role === 'admin') return <span className="badge badge--admin"><Crown />Admin</span>
  if (role === 'moderator') return <span className="badge badge--moderator"><Shield />Moderator</span>
  return null
}

export function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
    </svg>
  )
}

export function ProviderIcon({ provider }: { provider: string }) {
  if (provider === 'google') return <GoogleGlyph />
  if (provider === 'anonymous') return <Smartphone />
  if (provider === 'email') return <Mail />
  if (provider === 'phone') return <Phone />
  return <KeyRound />
}

export function Provider({ providers }: { providers: string[] }) {
  const first = providers[0] ?? 'anonymous'
  return (
    <span className="provider">
      <ProviderIcon provider={first} />
      {PROVIDER_LABEL[first] ?? first}
      {providers.length > 1 && <span className="faint">+{providers.length - 1}</span>}
    </span>
  )
}

/** Text you can click to copy. */
export function Copyable({ text, children, title = 'Copy' }: { text: string; children?: ReactNode; title?: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1400)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <button type="button" className="copy" title={copied ? 'Copied' : title} onClick={async () => setCopied(await copyText(text))}>
      <span className="ellipsis">{children ?? text}</span>
      {copied ? <Check style={{ opacity: 1, color: 'var(--text)' }} /> : <Copy />}
    </button>
  )
}

export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/** Page enter: a short rise and fade. MotionConfig turns the movement off for reduced motion. */
export const rise = (i = 0) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const, delay: Math.min(i, 14) * 0.035 },
})
