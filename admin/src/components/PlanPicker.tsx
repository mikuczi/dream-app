import { useState } from 'react'
import { apiPost, errorText } from '../lib/api'
import type { Person, Plan, Tier } from '../lib/types'
import { day, displayName, planEnd, planSource, TIER_LABEL } from '../lib/format'
import { Segmented } from './ui'
import { useConfirm, useToast } from './feedback'

type Choice = 'free' | 'premium' | 'tester'
const choiceOf = (tier: Tier): Choice => (!tier ? 'free' : tier === 'tester' ? 'tester' : 'premium')

const LENGTHS = [
  { key: 'week', label: 'A week', end: (d: Date) => d.setDate(d.getDate() + 7) },
  { key: 'month', label: 'A month', end: (d: Date) => d.setMonth(d.getMonth() + 1) },
  { key: 'year', label: 'A year', end: (d: Date) => d.setFullYear(d.getFullYear() + 1) },
  { key: 'open', label: 'No end date', end: null },
] as const
type Length = (typeof LENGTHS)[number]
const endOf = (l: Length, from = new Date()) => (l.end ? new Date(l.end(new Date(from))).toISOString() : null)

/** The length a plan was given for, so the right one is lit. Null: none of these. */
const lengthOf = (plan: Plan) => LENGTHS.find(l => {
  const end = plan.since ? endOf(l, new Date(plan.since)) : null
  return plan.until === null ? l.end === null : end !== null && Math.abs(Date.parse(end) - Date.parse(plan.until)) < 36e5
})?.key ?? null

interface Wish { tier: Exclude<Tier, 'ai'>; until: string | null }

/**
 * Somebody's plan. What is lit is what they really have, and every tap is saved at once: there is no second
 * button to miss. Undo in the message puts back what was there.
 */
export function PlanPicker({ person, plan, disabled = false, onSaved }: {
  person: Person
  /** Where the plan is from. Null: no plan, or one from before plans were written down */
  plan: Plan | null
  disabled?: boolean
  onSaved: (person: Person, plan: Plan | null) => void
}) {
  const toast = useToast()
  const ask = useConfirm()
  const [saving, setSaving] = useState(false)
  const name = displayName(person)
  const now = choiceOf(person.tier)
  const theirs = plan !== null && plan.source !== 'hand'
  const locked = disabled || saving || theirs

  async function save(wish: Wish, back?: Wish) {
    setSaving(true)
    try {
      const res = await apiPost<{ person: Person; plan: Plan | null }>(
        `/users/${encodeURIComponent(person.uid)}/tier`, { tier: wish.tier, ...(wish.until ? { until: wish.until } : {}) })
      onSaved(res.person, res.plan ?? null)
      toast(
        `${name}: ${TIER_LABEL[wish.tier ?? 'free']}${wish.until ? ` until ${day(wish.until)}` : wish.tier ? ', no end date' : ' again'}`,
        { about: 'plan', ...(back ? { action: { label: 'Undo', run: () => void save(back) } } : {}) },
      )
    } catch (err) {
      toast(errorText(err), { tone: 'error', about: 'plan' })
    } finally {
      setSaving(false)
    }
  }

  /** What they have now, to go back to */
  const before: Wish = { tier: now === 'free' ? null : now, until: plan?.source === 'hand' ? plan.until : null }

  async function choose(next: Choice) {
    if (next !== 'free') return save({ tier: next, until: next === 'tester' ? null : endOf(LENGTHS[1]) }, before)
    if (await ask({
      title: `Move ${name} to Free?`,
      body: 'They go back to 3 readings and then 1 a month, and to patterns from the last 30 days. Their dreams stay.',
      confirmLabel: 'Move to Free',
      tone: 'neutral',
    })) await save({ tier: null, until: null }, before)
  }

  const byHand = plan?.source === 'hand' ? plan : null
  const lit = byHand ? lengthOf(byHand) : now === 'free' ? null : 'open'
  return (
    <div aria-busy={saving}>
      <Segmented<Choice>
        block
        label="Plan"
        value={now}
        onChange={next => void choose(next)}
        disabled={locked}
        options={[{ value: 'free', label: 'Free' }, { value: 'premium', label: 'Premium' }, { value: 'tester', label: 'Tester' }]}
      />
      {now !== 'free' && !theirs && (
        <div className="plan-length">
          <span className="label" id={`length-${person.uid}`}>How long, from today</span>
          <div className="chips" role="group" aria-labelledby={`length-${person.uid}`}>
            {LENGTHS.map(l => (
              <button key={l.key} type="button" className="chip" aria-pressed={lit === l.key} disabled={locked}
                onClick={() => { if (lit !== l.key) void save({ tier: now, until: endOf(l) }, before) }}>{l.label}</button>
            ))}
          </div>
        </div>
      )}
      <p className="hint" aria-live="polite">
        {saving ? 'Saving…' : describe(now, plan, byHand)}
      </p>
    </div>
  )
}

function describe(now: Choice, plan: Plan | null, byHand: Plan | null): string {
  if (now === 'free') return 'Tap Premium or Tester to give it to them. It’s saved right away, and the app shows them what they got the next time they open it.'
  if (plan && !byHand) {
    return `${planSource(plan)}${plan.since ? ` since ${day(plan.since)}` : ''}. ${planEnd(plan)}.${plan.test ? ' Bought with a test account, so no money came in.' : ''} They pay for it themselves, so only they can end it.`
  }
  if (!byHand) return 'It stays until you change it.'
  const until = byHand.until ? `Until ${day(byHand.until)}, then Free again by itself.` : 'It stays until you change it.'
  const seen = byHand.greetedAt === undefined ? '' : byHand.greetedAt ? ` They saw their welcome on ${day(byHand.greetedAt)}.` : ' They’ll see their welcome the next time they open the app.'
  return `${until}${seen}${byHand.by ? ` Given by ${byHand.by}${byHand.since ? ` on ${day(byHand.since)}` : ''}.` : ''}`
}
