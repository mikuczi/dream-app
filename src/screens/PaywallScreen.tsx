import { useEffect, useState } from 'react'
import './PaywallScreen.css'
import { DoorMark } from '../components/DoorMark'
import { FOUNDING_PLACES, FREE_PATTERN_DAYS, FREE_READINGS, PAYMENTS_OPEN, PRICE } from '../lib/plan'
import { buyPlan, HAS_STORE, restorePlan, storePlans } from '../lib/store'
import { SITE } from '../lib/site'
import { useFounding } from '../lib/founding'

interface PaywallScreenProps {
  onClose: () => void
  userId?: string
  /** Premium is on, from before or since a moment ago */
  paid?: boolean
}

type Period = 'year' | 'month'
interface Offer { id: string; period: Period; price: string; note: string }

const NAMES: Record<Period, string> = { year: 'A year', month: 'A month' }

// On the website. In the iPhone app the prices come from the App Store, in the person's own currency.
const WEB: Offer[] = [
  { id: 'year', period: 'year', price: PRICE.year, note: `About ${PRICE.yearPerMonth} a month` },
  { id: 'month', period: 'month', price: PRICE.month, note: 'Stop any time' },
]

const COMPARE = [
  { what: 'Dreams', free: 'No limit', paid: 'No limit' },
  { what: 'AI readings', free: `${FREE_READINGS}, then 1 a month`, paid: 'For every dream' },
  { what: 'Patterns', free: `Last ${FREE_PATTERN_DAYS} days`, paid: 'All your dreams' },
]

export function PaywallScreen({ onClose, userId, paid = false }: PaywallScreenProps) {
  const [offers, setOffers] = useState<Offer[] | null>(HAS_STORE ? null : WEB)
  const [period, setPeriod] = useState<Period>('year')
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)
  const [error, setError] = useState('')
  const [asked, setAsked] = useState(0)
  const founding = useFounding()

  useEffect(() => {
    if (!HAS_STORE) return
    let live = true
    setOffers(null)
    void storePlans().then(plans => {
      if (!live) return
      setOffers(plans.map(p => ({ id: p.id, period: p.period, price: p.price, note: p.perMonth ? `About ${p.perMonth} a month` : 'Stop any time' })))
    })
    return () => { live = false }
  }, [asked])

  const chosen = offers?.find(o => o.period === period) ?? offers?.[0]

  async function buy() {
    if (!PAYMENTS_OPEN) return onClose()
    if (!chosen) return
    setError('')
    if (!HAS_STORE) return checkout()
    setBusy('buy')
    const r = await buyPlan(chosen.id)
    setBusy(null)
    if ('message' in r && r.message) setError(r.message)
  }

  async function restore() {
    setError('')
    setBusy('restore')
    const r = await restorePlan()
    setBusy(null)
    if ('message' in r && r.message) setError(r.message)
  }

  async function checkout() {
    if (!userId) return setError('Sign in first, so the plan stays with your account.')
    setBusy('buy')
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
      setBusy(null)
    }
  }

  return (
    <div className="paywall-overlay" onClick={onClose}>
      <div className="paywall-sheet" role="dialog" aria-modal="true" aria-labelledby="paywall-title" onClick={e => e.stopPropagation()}>
        <div className="paywall-handle" />

        <div className="paywall-header">
          <span className="paywall-star"><DoorMark size={56} /></span>
          <h2 className="paywall-title" id="paywall-title">{paid ? 'Premium is on' : 'Open more doors'}</h2>
          <p className="paywall-sub">{paid ? 'A reading for every dream, and patterns from all of them.' : 'Telling and keeping your dreams stays free.'}</p>
        </div>

        {paid ? (
          <div className="paywall-cta">
            <button className="paywall-subscribe-btn" onClick={onClose}>Done</button>
          </div>
        ) : <>
          {offers === null && <div className="paywall-tiers" aria-busy="true"><span className="paywall-tier is-loading" /><span className="paywall-tier is-loading" /></div>}
          {offers && offers.length > 0 && (
            <div className="paywall-tiers">
              {offers.map(o => (
                <button key={o.id} className={`paywall-tier ${chosen?.id === o.id ? 'selected' : ''}`} aria-pressed={chosen?.id === o.id} onClick={() => setPeriod(o.period)}>
                  <span className="paywall-tier-name">{NAMES[o.period]}</span>
                  <span className="paywall-tier-price">{o.price}</span>
                  <span className="paywall-tier-desc">{o.note}</span>
                </button>
              ))}
            </div>
          )}

          {/* Founding places are counted from real payments (api/founding.js); without a count they are only announced */}
          {!HAS_STORE && (founding?.left !== 0) && (
            <div className="paywall-founding">
              <p>The first {FOUNDING_PLACES} people {PAYMENTS_OPEN ? 'pay' : 'will pay'} {PRICE.founding} for their first year.</p>
              {founding && <>
                <div className="paywall-founding-meter" role="meter" aria-valuemin={0} aria-valuemax={founding.total} aria-valuenow={founding.left} aria-label="Founding places left">
                  <span style={{ width: `${(founding.taken / founding.total) * 100}%` }} />
                </div>
                <p className="paywall-founding-count">{founding.left} of {founding.total} places left</p>
              </>}
            </div>
          )}

          <table className="paywall-compare">
            <thead><tr><td /><th scope="col">Free</th><th scope="col">Premium</th></tr></thead>
            <tbody>{COMPARE.map(r => <tr key={r.what}><th scope="row">{r.what}</th><td>{r.free}</td><td>{r.paid}</td></tr>)}</tbody>
          </table>

          <div className="paywall-cta">
            {error && <p className="paywall-error" role="alert">{error}</p>}
            {offers?.length === 0 ? <>
              <p className="paywall-error" role="alert">The App Store isn’t answering right now.</p>
              <button className="paywall-subscribe-btn" onClick={() => setAsked(n => n + 1)}>Try again</button>
            </> : (
              <button className="paywall-subscribe-btn" onClick={() => void buy()} disabled={busy !== null || !chosen}>
                {busy === 'buy' ? (HAS_STORE ? 'One moment…' : 'Opening the payment page…') : PAYMENTS_OPEN ? 'Continue' : 'OK'}
              </button>
            )}
            {HAS_STORE ? <>
              {chosen && (
                <p className="paywall-legal paywall-terms">
                  Premium, {chosen.price} a {chosen.period}. It renews every {chosen.period} until you cancel, which you can do any time in your Apple account, at least a day before it renews.
                </p>
              )}
              <p className="paywall-links">
                <button onClick={() => void restore()} disabled={busy !== null}>{busy === 'restore' ? 'Looking…' : 'Restore purchases'}</button>
                <a href={`${SITE}/terms`} target="_blank" rel="noopener">Terms</a>
                <a href={`${SITE}/privacy`} target="_blank" rel="noopener">Privacy</a>
              </p>
            </> : (
              <p className="paywall-legal">
                {PAYMENTS_OPEN ? `${period === 'year' ? `${PRICE.year} a year` : `${PRICE.month} a month`}. Stop any time.` : 'Payments aren’t open yet, so nothing is charged.'}
              </p>
            )}
            {PAYMENTS_OPEN && <button className="paywall-dismiss" onClick={onClose}>Maybe later</button>}
          </div>
        </>}
      </div>
    </div>
  )
}
