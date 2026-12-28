import { useState } from 'react'
import { Info, WalletCards } from 'lucide-react'
import { useApi } from '../lib/api'
import type { PlanRow, Subscriptions as Data } from '../lib/types'
import { day, displayName, eur, planEnd, planSource, plural } from '../lib/format'
import { Avatar, Empty, PlanBadge, Skeleton } from '../components/ui'
import { Figure, LoadError, PageHead } from '../components/Page'

const VIEWS = {
  all: { label: 'Everyone', has: (p: PlanRow) => !over(p) },
  paying: { label: 'Paying', has: (p: PlanRow) => !over(p) && p.source !== 'hand' && !p.test },
  hand: { label: 'By hand', has: (p: PlanRow) => !over(p) && p.source === 'hand' && p.tier !== 'tester' },
  testers: { label: 'Testers', has: (p: PlanRow) => !over(p) && p.tier === 'tester' },
  ending: { label: 'Ending', has: (p: PlanRow) => p.status === 'ending' || p.status === 'late' },
  over: { label: 'Ended', has: (p: PlanRow) => over(p) },
}
type View = keyof typeof VIEWS
const over = (p: PlanRow) => p.status === 'ended' || p.status === 'refunded'

export function Subscriptions() {
  const { data, error, loading, reload } = useApi<Data>('/subscriptions')
  const [view, setView] = useState<View>('all')
  const t = data?.totals
  const rows = data?.plans.filter(VIEWS[view].has) ?? []

  return (
    <>
      <PageHead title="Subscriptions" onReload={reload} loading={loading}>
        Who has a plan, where it comes from and when it ends. Open a person to give them Premium or take it away.
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {data && !data.everPaid && (
        <div className="notice">
          <Info />
          <span>
            <b>Nobody can pay yet.</b> Once Premium is on sale, App Store plans appear here by themselves. Web plans need the payment page first.
          </span>
        </div>
      )}
      {t && (
        <div className="block" style={{ marginTop: 34 }}>
          <dl className="figures">
            <Figure label="Paying" value={t.paying}>{t.paying ? `${t.month} monthly, ${t.year} yearly` : `${eur(t.prices.month)} a month or ${eur(t.prices.year)} a year`}</Figure>
            <Figure label="Income a month" value={eur(t.eurPerMonth)}>Before Apple’s part and tax</Figure>
            <Figure label="Given by hand" value={t.byHand}>Premium without paying</Figure>
            <Figure label="Testers" value={t.testers}>{t.testPurchases ? `No limits. Also ${plural(t.testPurchases, 'test purchase')}.` : 'No limits, for testing'}</Figure>
          </dl>
        </div>
      )}

      <div className="chips toolbar-gap" role="group" aria-label="Show">
        {(Object.keys(VIEWS) as View[]).map(v => (
          <button key={v} type="button" className="chip" aria-pressed={view === v} onClick={() => setView(v)}>
            {VIEWS[v].label}{data && <span className="chip__count">{data.plans.filter(VIEWS[v].has).length}</span>}
          </button>
        ))}
      </div>

      <div className="table table--plans panel" aria-busy={loading}>
        <div className="table__head">
          <span>Person</span><span className="col-plan">Plan</span><span>From</span><span className="col-price">Price</span><span className="col-until">Until</span>
        </div>
        {!data && !error && [0, 1, 2, 3, 4].map(i => (
          <div className="row" key={i}><span className="row__person"><Skeleton w={36} h={36} r={18} /><Skeleton w={140} /></span><Skeleton w={70} /><Skeleton w={110} /><Skeleton w={60} /><Skeleton w={90} /></div>
        ))}
        {data && rows.length === 0 && (
          <Empty icon={<WalletCards />} title={{ all: 'Nobody has a plan', paying: 'Nobody is paying yet', hand: 'No plans given by hand', testers: 'No testers', ending: 'Nothing is about to end', over: 'No plan has ended' }[view]}>
            {view === 'all' || view === 'hand' ? 'Open somebody under People to give them Premium.' : null}
          </Empty>
        )}
        {rows.map(p => <Row key={p.person.uid} row={p} prices={data!.totals.prices} />)}
        {data?.truncated && <div className="table__note">Only the first 10,000 accounts are shown.</div>}
      </div>
    </>
  )
}

function Row({ row: p, prices }: { row: PlanRow; prices: { month: number; year: number } }) {
  const name = displayName(p.person)
  return (
    <a className="row" href={`#/people/${encodeURIComponent(p.person.uid)}`}>
      <span className="row__person">
        <Avatar id={p.person.uid} name={name} photo={p.person.photoURL} anonymous={p.person.anonymous} />
        <span className="row__stack"><span className="row__name ellipsis">{name}</span><span className="row__sub ellipsis">{p.person.email ?? 'No email'}</span></span>
      </span>
      <span className="col-plan">{over(p) ? <span className="faint">Free now</span> : <PlanBadge tier={p.tier} />}</span>
      <span className="row__cell row__stack"><span style={{ color: 'var(--paper)' }}>{planSource(p)}</span>{p.since && <span>Since {day(p.since)}</span>}</span>
      <span className="row__cell col-price">{p.test ? 'Test, no money' : p.period ? `${eur(prices[p.period])} a ${p.period}` : 'Free'}</span>
      <span className="row__cell col-until">{planEnd(p)}</span>
    </a>
  )
}
