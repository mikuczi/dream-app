import { useState } from 'react'
import './PaywallScreen.css'
import { DoorMark } from '../components/DoorMark'
import { FOUNDING_PLACES, FREE_PATTERN_DAYS, FREE_READINGS, PAYMENTS_OPEN, PRICE } from '../lib/plan'

interface PaywallScreenProps {
  onClose: () => void
  userId?: string
}

type Period = 'year' | 'month'

const PERIODS: { id: Period; name: string; price: string; note: string }[] = [
  { id: 'year', name: 'A year', price: PRICE.year, note: `About ${PRICE.yearPerMonth} a month` },
  { id: 'month', name: 'A month', price: PRICE.month, note: 'Stop any time' },
]

const COMPARE = [
  { what: 'Dreams', free: 'No limit', paid: 'No limit' },
  { what: 'AI readings', free: `${FREE_READINGS}, then 1 a month`, paid: 'For every dream' },
  { what: 'Patterns', free: `Last ${FREE_PATTERN_DAYS} days`, paid: 'All your dreams' },
]

export function PaywallScreen({ onClose, userId }: PaywallScreenProps) {
  const [period, setPeriod] = useState<Period>('year')
  const [checkingOut, setCheckingOut] = useState(false)
  const [error, setError] = useState('')

  async function handleCheckout() {
    if (!PAYMENTS_OPEN) return onClose()
    if (!userId) return setError('Sign in first, so the plan stays with your account.')
    setError('')
    setCheckingOut(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/create-checkout-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, userId }),
      })
      const { url } = await res.json()
      if (!url) throw new Error(`checkout answered ${res.status}`)
      window.location.href = url
    } catch (err) {
      console.error('[paywall] checkout failed:', err)
      setError('The payment page didn’t open. Nothing was charged. Try again in a moment.')
      setCheckingOut(false)
    }
  }

  return (
    <div className="paywall-overlay" onClick={onClose}>
      <div className="paywall-sheet" role="dialog" aria-modal="true" aria-labelledby="paywall-title" onClick={e => e.stopPropagation()}>
        <div className="paywall-handle" />

        <div className="paywall-header">
          <span className="paywall-star"><DoorMark size={56} /></span>
          <h2 className="paywall-title" id="paywall-title">Open more doors</h2>
          <p className="paywall-sub">Telling and keeping your dreams stays free.</p>
        </div>

        <div className="paywall-tiers">
          {PERIODS.map(p => (
            <button key={p.id} className={`paywall-tier ${period === p.id ? 'selected' : ''}`} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
              <span className="paywall-tier-name">{p.name}</span>
              <span className="paywall-tier-price">{p.price}</span>
              <span className="paywall-tier-desc">{p.note}</span>
            </button>
          ))}
        </div>

        {/* Nothing counts the founding places yet, so they are only announced, not sold */}
        {!PAYMENTS_OPEN && <p className="paywall-founding">The first {FOUNDING_PLACES} people will pay {PRICE.founding} for their first year.</p>}

        <table className="paywall-compare">
          <thead><tr><td /><th scope="col">Free</th><th scope="col">Premium</th></tr></thead>
          <tbody>{COMPARE.map(r => <tr key={r.what}><th scope="row">{r.what}</th><td>{r.free}</td><td>{r.paid}</td></tr>)}</tbody>
        </table>

        <div className="paywall-cta">
          {error && <p className="paywall-error" role="alert">{error}</p>}
          <button className="paywall-subscribe-btn" onClick={handleCheckout} disabled={checkingOut}>
            {checkingOut ? 'Opening the payment page…' : PAYMENTS_OPEN ? 'Continue' : 'OK'}
          </button>
          <p className="paywall-legal">
            {PAYMENTS_OPEN ? `${period === 'year' ? `${PRICE.year} a year` : `${PRICE.month} a month`}. Stop any time.` : 'Payments aren’t open yet, so nothing is charged.'}
          </p>
          {PAYMENTS_OPEN && <button className="paywall-dismiss" onClick={onClose}>Maybe later</button>}
        </div>
      </div>
    </div>
  )
}
