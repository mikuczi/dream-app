import type { ReactNode } from 'react'
import { ArrowRight, Users } from 'lucide-react'
import { useApi } from '../lib/api'
import type { Me, Overview as OverviewData } from '../lib/types'
import { ago, percent, plural, shortDay, usd } from '../lib/format'
import { Skeleton } from '../components/ui'
import { Columns, Legend, Split, type Part } from '../components/charts'
import { ActivityRow } from '../components/events'
import { LoadError, PageHead } from '../components/Page'

function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

/** A first name only when the display name looks like a name. */
function firstName(me: Me) {
  const first = (me.name ?? '').trim().split(/\s+/)[0] ?? ''
  return /^[\p{L}'’-]{2,}$/u.test(first) && !(me.name ?? '').includes('(') ? first : null
}

export function Overview({ me }: { me: Me }) {
  const { data, error, loading, reload } = useApi<OverviewData>('/overview')
  const name = firstName(me)
  return (
    <>
      <PageHead title={`${greeting()}${name ? `, ${name}` : ''}.`} onReload={reload} loading={loading}>
        {data
          ? <>{plural(data.people.newThisWeek, 'new dreamer')} this week and {plural(data.readings.today, 'reading')} so far today. Updated {ago(data.generatedAt)}.</>
          : 'How Speak with Dreams is doing.'}
      </PageHead>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {data?.truncated && <div className="notice"><Users /><span>There are more than 10,000 accounts, so the numbers about people cover the first 10,000.</span></div>}
      {data ? <Tiles data={data} me={me} /> : !error && <TilesSkeleton />}
    </>
  )
}

function Tile({ span, label, href, link, children }: { span?: 4 | 6 | 8 | 12; label: ReactNode; href?: string; link?: ReactNode; children: ReactNode }) {
  return (
    <section className={`tile panel ${span ? `tile--${span}` : 'tile--small'}`}>
      <div className="tile__head">
        <span className="label">{label}</span>
        {href ? <a className="link" href={href}>{link}<ArrowRight /></a> : link}
      </div>
      {children}
    </section>
  )
}
const Value = ({ children, small }: { children: ReactNode; small?: ReactNode }) => <div className="value">{children}{small && <small>{small}</small>}</div>

function Tiles({ data, me }: { data: OverviewData; me: Me }) {
  const { people, plans, dreams, readings, whatsapp, wall, access, apps, aiCost } = data
  const premium = plans.premium + plans.ai
  const accounts: Part[] = [
    { label: 'Signed in', value: people.signedIn, color: 'var(--c1)' },
    { label: 'No login', value: people.anonymous, color: 'var(--c2)' },
  ]
  const planParts: Part[] = [
    { label: 'Premium', value: premium, color: 'var(--c1)' },
    ...(plans.tester ? [{ label: 'Testers', value: plans.tester, color: 'var(--c2)' }] : []),
    { label: 'Free', value: plans.free, color: 'var(--off)' },
  ]
  const days = people.signups
  const joined = (key: 'signedIn' | 'anonymous') => days.reduce((n, d) => n + d[key], 0)

  return (
    <div className="bento">
      <Tile label="People"><Value>{people.total.toLocaleString('en')}</Value><div className="tile__foot">{people.newThisWeek} new this week</div></Tile>
      <Tile label="Active this week"><Value>{people.activeThisWeek.toLocaleString('en')}</Value><div className="tile__foot">{percent(people.activeThisWeek, people.total)} of everyone</div></Tile>
      <Tile label="Dreams">
        <Value>{dreams.total?.toLocaleString('en') ?? '–'}</Value>
        <div className="tile__foot">{dreams.thisWeek === null ? 'This week needs a Firestore index' : `${dreams.thisWeek} this week`}</div>
      </Tile>
      <Tile label="Readings today"><Value>{readings.today}</Value><div className="tile__foot">{plural(readings.last7.reduce((n, d) => n + d.count, 0), 'reading')} in 7 days</div></Tile>

      <Tile span={8} label="New accounts, last 30 days" link={<Legend parts={[
        { label: 'Signed in', value: joined('signedIn'), color: 'var(--c1)' }, { label: 'No login', value: joined('anonymous'), color: 'var(--c2)' },
      ]} />}>
        <Columns
          label="New accounts in the last 30 days" height={206}
          series={accounts}
          data={days.map(d => ({ key: d.day, name: shortDay(d.day), values: [d.signedIn, d.anonymous] }))}
          axis={[shortDay(days[0].day), shortDay(days[15].day), 'Today']}
        />
      </Tile>
      <Tile span={4} label="Accounts" href="#/people" link="People">
        <Split label="Accounts" parts={accounts} />
        <Legend parts={accounts} />
        <dl className="mini-list">
          <div><dt>Used the web app</dt><dd>{apps.web || (apps.ios ? 0 : 'Not counted yet')}</dd></div>
          <div><dt>Used the iPhone app</dt><dd>{apps.ios || (apps.web ? 0 : 'Not counted yet')}</dd></div>
          <div><dt>WhatsApp linked</dt><dd>{whatsapp.linkedAccounts}</dd></div>
          <div><dt>Staff</dt><dd>{people.admins + people.moderators}</dd></div>
          <div><dt>Disabled</dt><dd>{people.disabled}</dd></div>
        </dl>
      </Tile>

      <Tile span={4} label="Plans" href="#/subscriptions" link="Subscriptions">
        <Value small="on Premium">{premium}</Value>
        <Split label="Plans" parts={planParts} />
        <Legend parts={planParts} />
      </Tile>
      <Tile span={4} label="AI this month" href="#/analytics" link="Analytics">
        <Value small="so far">{usd(aiCost.month)}</Value>
        <div className="tile__foot">{usd(aiCost.today)} today. A reading costs about {usd(aiCost.perReading)}.</div>
      </Tile>
      <Tile span={4} label="Sign-up" href="#/access" link="Access">
        <Value>{access.mode === 'invite' ? 'By invite' : 'Open'}</Value>
        <div className="tile__foot">
          {access.mode === 'invite' ? `${plural(access.listSize, 'email')} on the list` : access.listSize ? `Anyone can join. ${plural(access.listSize, 'email')} kept aside.` : 'Anyone with Google can join.'}
        </div>
      </Tile>

      <Tile span={4} label="The wall" href="#/wall" link="Wall">
        <dl className="mini-list" style={{ marginTop: 0 }}>
          <div><dt>For everyone</dt><dd>{wall.public}</dd></div>
          <div><dt>For circles</dt><dd>{wall.circle}</dd></div>
          <div><dt>Hidden by staff</dt><dd>{wall.hidden}</dd></div>
        </dl>
      </Tile>
      <Tile span={8} label="Last changes" href="#/activity" link="Activity">
        {data.recentActivity.length === 0
          ? <div className="faint">Nothing yet. Every change made here shows up in the log.</div>
          : <div>{data.recentActivity.slice(0, 5).map(e => <ActivityRow key={e.id} entry={e} meUid={me.uid} />)}</div>}
      </Tile>
    </div>
  )
}

const TilesSkeleton = () => (
  <div className="bento" aria-busy="true">
    {['tile--small', 'tile--small', 'tile--small', 'tile--small', 'tile--8', 'tile--4'].map((c, i) => (
      <div key={i} className={`tile panel ${c}`} style={{ minHeight: i > 3 ? 280 : 140 }}><Skeleton w={90} /><Skeleton w={i > 3 ? '100%' : 80} h={i > 3 ? 180 : 36} /></div>
    ))}
  </div>
)
