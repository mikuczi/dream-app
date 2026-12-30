import { useEffect, useState } from 'react'
import './PaywallScreen.css'
import { DoorMark } from '../components/DoorMark'
import { FREE_PATTERN_DAYS, FREE_READINGS, PAYMENTS_OPEN, PRICE } from '../lib/plan'
import { buyPlan, HAS_STORE, restorePlan, storePlans } from '../lib/store'
import { SITE } from '../lib/site'
import { track } from '../lib/analytics'
import { t } from '../lib/i18n'

interface PaywallScreenProps {
  onClose: () => void
  userId?: string
  /** Premium is on, from before or since a moment ago */
  paid?: boolean
}

type Period = 'year' | 'month'
interface Offer { id: string; period: Period; price: string; perMonth?: string }

const NAMES: Record<Period, string> = { year: 'A year', month: 'A month' }   // English keys, shown with t()

// On the website. In the iPhone app the prices come from the App Store, in the person's own currency.
const WEB: Offer[] = [
  { id: 'year', period: 'year', price: PRICE.year, perMonth: PRICE.yearPerMonth },
  { id: 'month', period: 'month', price: PRICE.month },
]

const compare = () => [
  { what: t('Dreams'), free: t('No limit'), paid: t('No limit') },
  { what: t('AI readings'), free: t('{n}, then 1 a month', { n: FREE_READINGS }), paid: t('For every dream') },
  { what: t('Patterns'), free: t('Last {n} days', { n: FREE_PATTERN_DAYS }), paid: t('All your dreams') },
]
const noteOf = (o: Offer) => o.perMonth ? t('About {price} a month', { price: o.perMonth }) : t('Stop any time')

export function PaywallScreen({ onClose, userId, paid = false }: PaywallScreenProps) {
  const [offers, setOffers] = useState<Offer[] | null>(HAS_STORE ? null : WEB)
  const [period, setPeriod] = useState<Period>('year')
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)
  const [error, setError] = useState('')
  const [asked, setAsked] = useState(0)

  useEffect(() => {
    if (!HAS_STORE) return
    let live = true
    setOffers(null)
    void storePlans().then(plans => {
      if (!live) return
      setOffers(plans.map(p => ({ id: p.id, period: p.period, price: p.price, perMonth: p.perMonth || undefined })))
    })
    return () => { live = false }
  }, [asked])

  const chosen = offers?.find(o => o.period === period) ?? offers?.[0]

  async function buy() {
    if (!PAYMENTS_OPEN) return onClose()
    if (!chosen) return
    setError('')
    track('checkout_start', { plan: chosen.period })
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
    if (!userId) return setError(t('Sign in first, so the plan stays with your account.'))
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
      setError(t('The payment page didn’t open. Nothing was charged. Try again in a moment.'))
      setBusy(null)
    }
  }

  return (
    <div className="paywall-overlay" onClick={onClose}>
      <div className="paywall-sheet" role="dialog" aria-modal="true" aria-labelledby="paywall-title" onClick={e => e.stopPropagation()}>
        <div className="paywall-handle" />

        <div className="paywall-header">
          <span className="paywall-star"><DoorMark size={56} /></span>
          <h2 className="paywall-title" id="paywall-title">{paid ? t('Premium is on') : t('Open more doors')}</h2>
          <p className="paywall-sub">{paid ? t('A reading for every dream, and patterns from all of them.') : t('Telling and keeping your dreams stays free.')}</p>
        </div>

        {paid ? (
          <div className="paywall-cta">
            <button className="paywall-subscribe-btn" onClick={onClose}>{t('Done')}</button>
          </div>
        ) : <>
          {offers === null && <div className="paywall-tiers" aria-busy="true"><span className="paywall-tier is-loading" /><span className="paywall-tier is-loading" /></div>}
          {offers && offers.length > 0 && (
            <div className="paywall-tiers">
              {offers.map(o => (
                <button key={o.id} className={`paywall-tier ${chosen?.id === o.id ? 'selected' : ''}`} aria-pressed={chosen?.id === o.id} onClick={() => setPeriod(o.period)}>
                  <span className="paywall-tier-name">{t(NAMES[o.period])}</span>
                  <span className="paywall-tier-price">{o.price}</span>
                  <span className="paywall-tier-desc">{noteOf(o)}</span>
                </button>
              ))}
            </div>
          )}

          <table className="paywall-compare">
            <thead><tr><td /><th scope="col">{t('Free')}</th><th scope="col">Premium</th></tr></thead>
            <tbody>{compare().map(r => <tr key={r.what}><th scope="row">{r.what}</th><td>{r.free}</td><td>{r.paid}</td></tr>)}</tbody>
          </table>

          <div className="paywall-cta">
            {error && <p className="paywall-error" role="alert">{error}</p>}
            {offers?.length === 0 ? <>
              <p className="paywall-error" role="alert">{t('The App Store isn’t answering right now.')}</p>
              <button className="paywall-subscribe-btn" onClick={() => setAsked(n => n + 1)}>{t('Try again')}</button>
            </> : (
              <button className="paywall-subscribe-btn" onClick={() => void buy()} disabled={busy !== null || !chosen}>
                {busy === 'buy' ? (HAS_STORE ? t('One moment…') : t('Opening the payment page…')) : PAYMENTS_OPEN ? t('Continue') : 'OK'}
              </button>
            )}
            {HAS_STORE ? <>
              {chosen && (
                <p className="paywall-legal paywall-terms">
                  {chosen.period === 'year'
                    ? t('Premium, {price} a year. It renews every year until you cancel, which you can do any time in your Apple account, at least a day before it renews.', { price: chosen.price })
                    : t('Premium, {price} a month. It renews every month until you cancel, which you can do any time in your Apple account, at least a day before it renews.', { price: chosen.price })}
                </p>
              )}
              <p className="paywall-links">
                <button onClick={() => void restore()} disabled={busy !== null}>{busy === 'restore' ? t('Looking…') : t('Restore purchases')}</button>
                <a href={`${SITE}/terms`} target="_blank" rel="noopener">{t('Terms')}</a>
                <a href={`${SITE}/privacy`} target="_blank" rel="noopener">{t('Privacy')}</a>
              </p>
            </> : (
              <p className="paywall-legal">
                {PAYMENTS_OPEN ? (period === 'year' ? t('{price} a year. Stop any time.', { price: PRICE.year }) : t('{price} a month. Stop any time.', { price: PRICE.month })) : t('Payments aren’t open yet, so nothing is charged.')}
              </p>
            )}
            {PAYMENTS_OPEN && <button className="paywall-dismiss" onClick={onClose}>{t('Maybe later')}</button>}
          </div>
        </>}
      </div>
    </div>
  )
}
