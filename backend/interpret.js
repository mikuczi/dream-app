/**
 * Dream readings for the app and WhatsApp: five interpretation lenses (each with its own voice and
 * parts, see lenses.js), a title, symbols and a question to reflect on, returned as validated JSON.
 * What Claude is told is in readingGuide.js.
 */
import Anthropic from '@anthropic-ai/sdk'
import { instructions, LENSES, ORIGINAL } from './readingGuide.js'
import { ALL_SCHOOLS, LENS_SCHEMA, LENSES as LENS_SHAPES, cleanLens } from './lenses.js'
import { dreamerBlock, knowsLife } from './dreamer.js'
import { CLAIMS_SCHEMA, cleanClaims, NO_CLAIMS } from './claims.js'
import { seriesBlock } from './series.js'
import { spoken } from './polish.js'
import { loreBlock } from './schools/lore.js'

export const FRAMEWORKS = LENSES
const MOODS = ['peaceful', 'joyful', 'anxious', 'scary', 'strange']

// Models that accept server-side refusal fallbacks.
const FALLBACK_MODELS = new Set(['claude-opus-5-6', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1'])

const hasClaims = only => Boolean(only) && !NO_CLAIMS.includes(only)

/** The answer's shape: all five lenses, or the one asked for in the dream chat */
export const outputSchema = only => ({
  type: 'object',
  properties: {
    title: { type: 'string' },
    mood: { type: 'string', enum: ['peaceful', 'joyful', 'anxious', 'scary', 'strange'] },
    tags: { type: 'array', items: { type: 'string' } },
    // Written before the readings: the app shows them as they are written, and somebody in a crisis should see this first
    support_note: { type: 'string' },
    interpretations: only
      ? { type: 'object', properties: { [only]: LENS_SHAPES[only].schema }, required: [only], additionalProperties: false }
      : LENS_SCHEMA,
    // Only under a reading through one school: what it takes to be true about them, to say yes or no to (claims.js)
    ...(hasClaims(only) ? { claims: CLAIMS_SCHEMA } : {}),
    reflection: { type: 'string' },
  },
  required: ['title', 'mood', 'tags', 'support_note', 'interpretations', ...(hasClaims(only) ? ['claims'] : []), 'reflection'],
  additionalProperties: false,
})

export class InterpretError extends Error {
  constructor(code, message) { super(message); this.code = code }
}

export function buildUserMessage({ transcript, dreamDate, mood, lucid, dob, dreamer, said, series, lens }) {
  const context = [
    dreamDate && `Dreamt on: ${dreamDate}`,
    mood && `How it felt to the dreamer: ${mood}`,
    typeof lucid === 'boolean' && `Lucid: ${lucid ? 'yes, they knew they were dreaming' : 'no'}`,
    dob && `Dreamer's date of birth: ${dob}`,
  ].filter(Boolean).join('\n')
  const about = dreamerBlock(dreamer)
  const talked = said?.length ? `\n\n<talked>\n${said.join('\n')}\n</talked>` : ''
  const earlier = seriesBlock(series)
  // The dream books only get to quote entries we checked against the books themselves (schools/lore.js)
  const lore = !lens || lens === 'symbolic' ? loreBlock(transcript) : ''
  return `${context ? context + '\n\n' : ''}${about ? about + '\n\n' : ''}${earlier ? earlier + '\n\n' : ''}${lore ? lore + '\n\n' : ''}<dream>\n${transcript}\n</dream>${talked}`
}

/** Checks the model's JSON and returns a clean copy, or throws. With `only`, one lens is expected. */
export function validateReading(raw, only, known) {
  const ok = raw && typeof raw === 'object'
    && typeof raw.title === 'string' && raw.title.trim()
    && MOODS.includes(raw.mood)
    && Array.isArray(raw.tags) && raw.tags.every(t => typeof t === 'string')
    && raw.interpretations && typeof raw.interpretations === 'object'
    && typeof raw.reflection === 'string'
    && typeof raw.support_note === 'string'
  if (!ok) throw new InterpretError('bad_output', 'The reading came back incomplete.')
  const interpretations = (only ? [only] : FRAMEWORKS).map(f => cleanLens(f, raw.interpretations[f]))
  if (interpretations.some(i => !i)) throw new InterpretError('bad_output', 'The reading came back incomplete.')
  return {
    ...(only ? { claims: !hasClaims(only) ? [] : cleanClaims(raw.claims, raw.support_note.trim(), known) } : {}),
    title: raw.title.trim(),
    mood: raw.mood,
    tags: [...new Set(raw.tags.map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 7),
    interpretations,
    reflection: raw.reflection.trim(),
    supportNote: raw.support_note.trim(),
  }
}

/**
 * @param {object} dream  { transcript, dreamDate?, mood?, lucid?, dob?, dreamer?, lens?, said?, series? } (dreamer from dreamer.js cleanDreamer)
 *        lens: only this one (asked for in the dream chat); said: what they told the reader about this dream
 * @param {Anthropic} [client]  injectable for tests
 * @param {object} [how]
 * @param {object} [how.guide]  the instructions, model and effort (readingGuide.js)
 * @param {(spent: {model: string, usage: object, ok: boolean}) => unknown} [how.onSpent]
 *        told about every answer that came back, also a useless one: those cost money too
 * @param {(json: string) => unknown} [how.onWords]  told what Claude has written so far, again and again (liveReading.js)
 * @param {() => unknown} [how.onAgain]  the words so far don't count, it starts over
 */
export async function interpretDream(dream, client = new Anthropic(), { guide = ORIGINAL, onSpent, onWords, onAgain } = {}) {
  const only = ALL_SCHOOLS.includes(dream.lens) ? dream.lens : undefined
  const known = knowsLife(dream)
  const request = {
    model: guide.model,
    max_tokens: 16000,
    output_config: { effort: guide.effort, format: { type: 'json_schema', schema: outputSchema(only) } },
    system: spoken(instructions(guide, only), dream.transcript),
    messages: [{ role: 'user', content: buildUserMessage(dream) }],
  }
  if (FALLBACK_MODELS.has(guide.model)) {
    // If the model declines, the API retries on the model Anthropic recommends.
    request.betas = ['server-side-fallback-2026-07-01']
    request.fallbacks = 'default'
  }

  if (!onWords) return ask(() => client.beta.messages.create(request), guide, onSpent, only, known)

  let begun = false
  try {
    return await ask(() => {
      const stream = client.beta.messages.stream(request)
      stream.on('text', (_more, soFar) => { begun = true; onWords(soFar) })
      return stream.finalMessage()
    }, guide, onSpent, only, known)
  } catch (err) {
    // Once words were sent, the API no longer hands a refusal to another model, and an answer that breaks off
    // isn't tried again by itself. Asking once more, in one piece, does both.
    if (!err.brokeOff && !(begun && err.code === 'refusal')) throw err
    onAgain?.()
    return ask(() => client.beta.messages.create(request), guide, onSpent, only, known)
  }
}

async function ask(claude, guide, onSpent, only, known) {
  let response
  try {
    response = await claude()
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new InterpretError('busy', 'Too many readings right now. Try again in a minute.')
    if (err instanceof Anthropic.AuthenticationError) throw new InterpretError('config', 'Dream reading is not configured on the server.')
    if (err instanceof Anthropic.APIConnectionError || (err instanceof Anthropic.APIError && err.status)) {
      throw new InterpretError('upstream', `Claude API error ${err.status ?? err.message}`)
    }
    if (err instanceof Anthropic.AnthropicError) {
      throw Object.assign(new InterpretError('upstream', `The answer broke off: ${err.message}`), { brokeOff: true })
    }
    throw err
  }

  let reading, problem
  try { reading = readingFrom(response, only, known) } catch (err) { problem = err }
  await onSpent?.({ model: response.model ?? guide.model, usage: response.usage, ok: !problem })
  if (problem) throw problem
  return reading
}

function readingFrom(response, only, known) {
  if (response.stop_reason === 'refusal') {
    throw new InterpretError('refusal', 'This dream could not be read.')
  }
  if (response.stop_reason === 'schema_enforcement_failed') {
    throw new InterpretError('bad_output', 'The reading came back in the wrong format.')
  }
  if (response.stop_reason === 'max_tokens') {
    throw new InterpretError('bad_output', 'The reading was cut off.')
  }
  const text = response.content.find(b => b.type === 'text')?.text
  let parsed
  try {
    parsed = JSON.parse(text ?? '')
  } catch {
    throw new InterpretError('bad_output', 'The reading came back in the wrong format.')
  }
  return validateReading(parsed, only, known)
}
