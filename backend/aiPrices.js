/**
 * What the AI costs, in US dollars. The only place with prices: change them here when they change.
 * Claude: per million tokens, from Anthropic's price list on 10 Dec 2026.
 * Pictures and recordings have no exact figure per use, so those two are estimates.
 */
const CLAUDE = {
  'claude-opus-5-6': { in: 4, out: 20, cached: 0.2 },
  'claude-opus-5-5': { in: 4, out: 20, cached: 0.2 },
  'claude-opus-5': { in: 5, out: 25, cached: 0.5 },
  'claude-opus-4-8': { in: 5, out: 25, cached: 0.5 },
  'claude-sonnet-5-6': { in: 2, out: 10, cached: 0.1 },
  'claude-sonnet-5-5': { in: 2, out: 10, cached: 0.1 },
  'claude-sonnet-5': { in: 2, out: 10, cached: 0.2 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cached: 0.01 },
  'claude-fable-5-2': { in: 8, out: 40, cached: 0.2 },
  'claude-fable-5-1': { in: 10, out: 50, cached: 1 },
}
const UNKNOWN = CLAUDE['claude-opus-5'] // a model missing above is counted at a high price, never as free

/** One of each, when nothing was measured. A recording is taken as three minutes long. */
export const ESTIMATE = { reading: 0.045, picture: 0.01, recording: 0.014 }

const tokens = u => ({
  in: u.input_tokens ?? 0,
  out: u.output_tokens ?? 0,
  cached: u.cache_read_input_tokens ?? 0,
  kept: u.cache_creation_input_tokens ?? 0,
})
const price = (model, t) => {
  const p = CLAUDE[model] ?? UNKNOWN
  return (t.in * p.in + t.out * p.out + t.cached * p.cached + t.kept * p.in * 1.25) / 1e6
}

/**
 * What one answer cost: { usd, tokensIn, tokensOut }.
 * When a model declines and another one answers, `iterations` lists every try with its own model, and each
 * is billed at its own price. A try that declined before writing anything is normally free, so it's left out.
 */
export function costOf(model, usage) {
  if (!usage) return { usd: 0, tokensIn: 0, tokensOut: 0 }
  const tries = (usage.iterations ?? []).filter(i => i.type === 'message' || i.type === 'fallback_message')
  const billed = tries.length > 1 ? tries.filter((t, i) => i === tries.length - 1 || t.output_tokens > 0) : [usage]
  return billed.reduce((sum, one) => {
    const t = tokens(one)
    return {
      usd: sum.usd + price(one.model ?? model, t),
      tokensIn: sum.tokensIn + t.in + t.cached + t.kept,
      tokensOut: sum.tokensOut + t.out,
    }
  }, { usd: 0, tokensIn: 0, tokensOut: 0 })
}
