import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  Activity, ArrowRight, Ban, Crown, Eye, EyeOff, Globe, Lock, LockOpen, MoonStar, Phone, RefreshCw, Shield,
  Sparkles, Users, UsersRound, type LucideIcon,
} from 'lucide-react'
import { errorText, useApi } from '../lib/api'
import type { Me, Overview as OverviewData } from '../lib/types'
import { ago, plural, shortDay } from '../lib/format'
import { Counter, rise, Skeleton } from '../components/ui'
import { Bars, Legend, Split, type Part } from '../components/charts'
import { ActivityRow } from '../components/events'

// Grayscale, kept below the white of the numbers: the lighter the part, the more it matters.
const COLOR = {
  signedIn: '#a3a3a3',
  anonymous: '#474747',
  free: '#3a3a3a',
  premium: '#8a8a8a',
  ai: '#cfcfcf',
}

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

const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '0%')

export function Overview({ me }: { me: Me }) {
  const { data, error, loading, reload } = useApi<OverviewData>('/overview')
  const name = firstName(me)

  return (
    <>
      <header className="page-head">
        <div className="page-head__text">
          <div className="label">Overview</div>
          <h1 className="h1">{greeting()}{name ? `, ${name}` : ''}.</h1>
          <p>
            {data
              ? <>{plural(data.people.newThisWeek, 'new dreamer')} this week and {plural(data.readings.today, 'reading')} so far today. Updated {ago(data.generatedAt)}.</>
              : 'How Speak with Dreams is doing.'}
          </p>
        </div>
        <button type="button" className="btn" onClick={reload} disabled={loading}>
          <RefreshCw className={loading && data ? 'spin' : undefined} />Refresh
        </button>
      </header>

      {error && !data && (
        <div className="notice notice--danger" style={{ marginBottom: 16 }}>
          <Ban /><span style={{ flex: 1 }}>{errorText(error)}</span>
          <button type="button" className="btn btn--sm" onClick={reload}>Try again</button>
        </div>
      )}
      {data?.truncated && (
        <div className="notice notice--info" style={{ marginBottom: 16 }}>
          <Users /><span>There are more than 10,000 accounts, so the numbers about people cover the first 10,000.</span>
        </div>
      )}

      {!data ? (error ? null : <OverviewSkeleton />) : <OverviewTiles data={data} me={me} />}
    </>
  )
}

function Tile({ i, span, children, className = '' }: { i: number; span?: 4 | 5 | 6 | 7 | 8 | 12; children: ReactNode; className?: string }) {
  return (
    <motion.section {...rise(i)} className={`tile glass${span ? ` tile--${span}` : ''} ${className}`}>
      {children}
    </motion.section>
  )
}

function TileHead({ label, Icon, href, link }: { label: string; Icon?: LucideIcon; href?: string; link?: string }) {
  return (
    <div className="tile__head">
      <span className="label">{label}</span>
      {href ? <a className="tile__link" href={href}>{link ?? 'Open'}<ArrowRight /></a> : Icon ? <Icon /> : null}
    </div>
  )
}

function Stat({ value, small }: { value: number | null; small?: ReactNode }) {
  return (
    <div className="tile__value">
      {value === null ? <span className="faint">—</span> : <Counter value={value} />}
      {small && <small>{small}</small>}
    </div>
  )
}

function OverviewTiles({ data, me }: { data: OverviewData; me: Me }) {
  const { people, plans, dreams, readings, whatsapp, wall, access } = data
  const week = readings.last7.reduce((a, d) => a + d.count, 0)
  const accounts: Part[] = [
    { label: 'Signed in', value: people.signedIn, color: COLOR.signedIn },
    { label: 'No login', value: people.anonymous, color: COLOR.anonymous },
  ]
  const planParts: Part[] = [
    { label: 'Free', value: plans.free, color: COLOR.free },
    { label: 'Premium', value: plans.premium + plans.ai, color: COLOR.premium },
  ]
  const days = people.signups
  const signupsTotal = days.reduce((a, d) => a + d.signedIn + d.anonymous, 0)

  return (
    <div className="bento">
      <Tile i={0}>
        <TileHead label="People" Icon={Users} />
        <Stat value={people.total} />
        <div className="tile__foot">
          <span className={people.newThisWeek ? 'delta' : 'delta delta--flat'}>+{people.newThisWeek}</span> new this week
        </div>
      </Tile>
      <Tile i={1}>
        <TileHead label="Active this week" Icon={Activity} />
        <Stat value={people.activeThisWeek} />
        <div className="tile__foot">{pct(people.activeThisWeek, people.total)} of everyone</div>
      </Tile>
      <Tile i={2}>
        <TileHead label="Dreams" Icon={MoonStar} />
        <Stat value={dreams.total} />
        <div className="tile__foot">
          {dreams.thisWeek === null
            ? <span title="Needs a collection-group index on dreams.createdAt. See the admin README.">This week needs a Firestore index</span>
            : <><span className={dreams.thisWeek ? 'delta' : 'delta delta--flat'}>+{dreams.thisWeek}</span> this week</>}
        </div>
      </Tile>
      <Tile i={3}>
        <TileHead label="Readings today" Icon={Sparkles} />
        <Stat value={readings.today} />
        <div className="tile__foot">{plural(week, 'reading')} in 7 days</div>
      </Tile>

      <Tile i={4} span={8}>
        <div className="tile__head">
          <span className="label">Sign-ups · 30 days</span>
          <Legend parts={[
            { label: 'Signed in', value: days.reduce((a, d) => a + d.signedIn, 0), color: COLOR.signedIn },
            { label: 'No login', value: days.reduce((a, d) => a + d.anonymous, 0), color: COLOR.anonymous },
          ]} />
        </div>
        <div className="chart">
          <Bars
            label={`${signupsTotal} sign-ups in the last 30 days`}
            colors={[COLOR.signedIn, COLOR.anonymous]}
            data={days.map(d => ({
              key: d.day,
              values: [d.signedIn, d.anonymous],
              tip: <><b>{shortDay(d.day)}</b> · {d.signedIn} signed in · {d.anonymous} no login</>,
            }))}
          />
          <div className="chart__axis">
            <span>{days[0] ? shortDay(days[0].day) : ''}</span>
            <span>{days[15] ? shortDay(days[15].day) : ''}</span>
            <span>Today</span>
          </div>
        </div>
      </Tile>

      <Tile i={5} span={4}>
        <TileHead label="Accounts" href="#/people" link="People" />
        <Split label="Accounts" parts={accounts} />
        <Legend parts={accounts} />
        <div className="mini-stats">
          <div><Phone /><span>WhatsApp linked</span><b className="num">{whatsapp.linkedAccounts}</b></div>
          <div><Crown /><span>Admins</span><b className="num">{people.admins}</b></div>
          <div><Shield /><span>Moderators</span><b className="num">{people.moderators}</b></div>
          <div><Ban /><span>Disabled</span><b className="num">{people.disabled}</b></div>
        </div>
      </Tile>

      <Tile i={6} span={4}>
        <TileHead label="Plans" />
        <Stat value={plans.premium + plans.ai} small="paying" />
        <Split label="Plans" parts={planParts} />
        <Legend parts={planParts} />
      </Tile>

      <Tile i={7} span={4}>
        <TileHead label="The wall" href="#/wall" link="Moderate" />
        <div className="trio">
          <div><Globe /><b className="num"><Counter value={wall.public} /></b><span>Public</span></div>
          <div><UsersRound /><b className="num"><Counter value={wall.circle} /></b><span>Circles</span></div>
          <div className={wall.hidden ? 'trio--warn' : undefined}>{wall.hidden ? <EyeOff /> : <Eye />}<b className="num"><Counter value={wall.hidden} /></b><span>Hidden</span></div>
        </div>
      </Tile>

      <Tile i={8} span={4}>
        <TileHead label="Sign-up" href="#/access" link="Access" />
        <div className="access-state">
          <span className="event-icon">
            {access.mode === 'invite' ? <Lock /> : <LockOpen />}
          </span>
          <div>
            <div className="h3">{access.mode === 'invite' ? 'Invite-only' : 'Open to everyone'}</div>
            <div className="faint" style={{ fontSize: 12.5, marginTop: 3 }}>
              {access.mode === 'invite'
                ? `${plural(access.listSize, 'email')} on the list`
                : access.listSize ? `${plural(access.listSize, 'email')} kept aside` : 'Anyone with Google can join'}
            </div>
          </div>
        </div>
      </Tile>

      <Tile i={9} span={12}>
        <TileHead label="Recent activity" href="#/activity" link="All activity" />
        {data.recentActivity.length === 0
          ? <div className="faint" style={{ fontSize: 13.5 }}>Nothing yet. Every change made here shows up in the log.</div>
          : <div className="activity-list">{data.recentActivity.map(e => <ActivityRow key={e.id} entry={e} meUid={me.uid} />)}</div>}
      </Tile>

    </div>
  )
}

function OverviewSkeleton() {
  const tile = (span: string, i: number, tall = false) => (
    <div key={i} className={`tile glass ${span}`} style={{ minHeight: tall ? 250 : 156 }}>
      <Skeleton w={90} h={11} />
      <Skeleton w={tall ? '100%' : 110} h={tall ? 150 : 40} r={10} />
      <Skeleton w={130} h={11} />
    </div>
  )
  return (
    <div className="bento" aria-busy="true">
      {['', '', '', ''].map((s, i) => tile(s, i))}
      {tile('tile--8', 4, true)}
      {tile('tile--4', 5, true)}
    </div>
  )
}
