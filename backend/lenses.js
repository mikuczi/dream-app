/**
 * The five ways the app reads a dream. Each lens has its own instructions, its own
 * output shape and its own checks, so no two readings come back as the same paragraph.
 *
 * Every lens returns `gist` (one sentence) plus its own parts. `toText` turns the parts
 * back into plain prose (the model's own sentences only) for places that only show text.
 */

export const FRAMEWORKS = ['jungian', 'freudian', 'symbolic', 'neuroscience', 'narrative']

const str = { type: 'string' }
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const list = (items) => ({ type: 'array', items })

export const MECHANISMS = ['condensation', 'displacement', 'symbolisation', 'reversal']
export const PROCESSES = ['memory', 'emotion', 'threat', 'association', 'problem']
export const STAGES = ['rem', 'nrem', 'unclear']
export const CHARGE = ['low', 'medium', 'high']
export const ACTS = ['opening', 'turn', 'rising', 'climax', 'ending', 'cut off']

export const LENSES = {
  jungian: {
    prompt: `jungian: the depths. Voice: slow, image-led, a little solemn.
  - gist: one sentence on what the psyche seems to be doing in this dream.
  - figures: 1 to 3 people, animals or things from the dream and the archetype each may carry (the Self, the Shadow, the Persona, the Anima, the Animus, the Child, the Wise Old Man or Woman, the Great Mother, the Trickster, the Hero), with why in one sentence.
  - shadow: 1 to 2 sentences on the part of the dreamer the dream shows that waking life keeps out of the light.
  - compensation: what the dream may be balancing. waking: the dreamer's one-sided waking attitude, in under 12 words. dream_adds: what the dream adds to balance it, in under 12 words.
  - question: one question to sit with, not to answer quickly, and not the same as the reflection below.`,
    schema: obj({ gist: str, figures: list(obj({ in_dream: str, archetype: str, why: str })), shadow: str, compensation: obj({ waking: str, dream_adds: str }), question: str }),
    clean: p => ({
      gist: s(p.gist), shadow: s(p.shadow), question: s(p.question),
      figures: rows(p.figures, ['in_dream', 'archetype', 'why'], 1, 3),
      compensation: { waking: s(p.compensation?.waking), dream_adds: s(p.compensation?.dream_adds) },
    }),
    ok: p => p.gist && p.shadow && p.question && p.figures.length && p.compensation.waking && p.compensation.dream_adds,
    text: p => [p.gist, ...p.figures.map(f => f.why), p.shadow, p.question],
  },

  freudian: {
    prompt: `freudian: the unmasking. Voice: sharp, direct, a detective reading a disguise. Short sentences.
  - gist: one sentence that names what the dream might be disguising.
  - wish: the hidden wish, stated plainly, starting the way "A wish to" would start in their language. Under 20 words.
  - disguises: 2 to 4 pairs of something dreamt and what it may stand for, each with the dream-work that made the disguise: condensation (several things pressed into one), displacement (feeling moved onto something minor), symbolisation (an idea shown as a picture) or reversal (turned into its opposite). dreamt and stands_for under 8 words each.
  - day_residue: 1 sentence on what from the day before might have set the dream off. If the dream gives no clue, name the kind of moment it could have been.
  - censored: 1 sentence on what the dream was careful never to show.`,
    schema: obj({ gist: str, wish: str, disguises: list(obj({ dreamt: str, stands_for: str, mechanism: { type: 'string', enum: MECHANISMS } })), day_residue: str, censored: str }),
    clean: p => ({
      gist: s(p.gist), wish: s(p.wish), day_residue: s(p.day_residue), censored: s(p.censored),
      disguises: (Array.isArray(p.disguises) ? p.disguises : [])
        .map(d => ({ dreamt: s(d?.dreamt), stands_for: s(d?.stands_for), mechanism: MECHANISMS.includes(d?.mechanism) ? d.mechanism : 'displacement' }))
        .filter(d => d.dreamt && d.stands_for).slice(0, 4),
    }),
    ok: p => p.gist && p.wish && p.day_residue && p.censored && p.disguises.length >= 2,
    text: p => [p.gist, p.wish, p.day_residue, p.censored],
  },

  symbolic: {
    prompt: `symbolic: the dictionary. Voice: learned and concrete, like a well-kept dream book.
  - gist: one sentence on what the symbols say together.
  - symbols: the 2 to 4 strongest images. For each: symbol (1 to 3 words), lore (1 or 2 entries. If the image is in <lore>: source is the name from there, short and in their language, and meaning is what it says there in under 15 words. If it isn't: source is "A common link" in their language and meaning is what most people connect with such a thing while awake; never call that a belief, a tradition or a dream book, and never make up a saying), for_you: what it may mean in this dream, under 20 words.
  - thread: 1 or 2 sentences tying the symbols together.`,
    schema: obj({ gist: str, symbols: list(obj({ symbol: str, lore: list(obj({ source: str, meaning: str })), for_you: str })), thread: str }),
    clean: p => ({
      gist: s(p.gist), thread: s(p.thread),
      symbols: (Array.isArray(p.symbols) ? p.symbols : []).map(x => ({ symbol: s(x?.symbol), for_you: s(x?.for_you), lore: rows(x?.lore, ['source', 'meaning'], 1, 2) }))
        .filter(x => x.symbol && x.for_you && x.lore.length).slice(0, 4),
    }),
    ok: p => p.gist && p.thread && p.symbols.length >= 2,
    text: p => [p.gist, ...p.symbols.map(x => x.for_you), p.thread],
  },

  neuroscience: {
    prompt: `neuroscience: the lab notes. Voice: plain and factual, short sentences, no metaphors, no poetry. Say "research suggests" (in their language); never claim a single cause.
  - gist: one sentence on what the brain was most likely sorting.
  - processes: 2 or 3 processes that may have been at work, each with kind (memory: consolidating recent memories; emotion: processing feelings in REM sleep; threat: rehearsing a danger; association: linking new and old memories; problem: working on an unsolved problem), from_dream (the detail it shows in, under 8 words) and text (1 to 2 sentences).
  - stage: the sleep stage the dream most likely came from (rem, nrem or unclear) and why, in 1 sentence.
  - charge: how much emotion the brain had to handle: low, medium or high.
  - fact: one research finding about dreaming that fits this dream, in 1 sentence.`,
    schema: obj({ gist: str, processes: list(obj({ kind: { type: 'string', enum: PROCESSES }, from_dream: str, text: str })), stage: obj({ stage: { type: 'string', enum: STAGES }, why: str }), charge: { type: 'string', enum: CHARGE }, fact: str }),
    clean: p => ({
      gist: s(p.gist), fact: s(p.fact),
      processes: (Array.isArray(p.processes) ? p.processes : []).filter(x => PROCESSES.includes(x?.kind))
        .map(x => ({ kind: x.kind, from_dream: s(x.from_dream), text: s(x.text) })).filter(x => x.text).slice(0, 3),
      stage: { stage: STAGES.includes(p.stage?.stage) ? p.stage.stage : 'unclear', why: s(p.stage?.why) },
      charge: CHARGE.includes(p.charge) ? p.charge : 'medium',
    }),
    ok: p => p.gist && p.fact && p.processes.length && p.stage.why,
    text: p => [p.gist, ...p.processes.map(x => x.text), p.stage.why, p.fact],
  },

  // Miki, 31 December 2026: it retold the dream and analysed nothing. Now every part says what something means;
  // the method is in skills/dream-story. Phones with an older version still draw turning_point and other_ending.
  narrative: {
    prompt: `narrative: the story. Read the dream the way a good editor reads a story: what is wanted, what stands in the way, who makes things happen, where it can't go back any more, and what is left open. This is an analysis, not a retelling: they know what happened, so every part has to tell them something they had not noticed. Voice: someone telling it at the table, present tense, short sentences, no film-school words.
  - gist: the bare plot, one sentence, once the props are taken away ("I've brought something and nobody has made room for it"). Not a summary of what happened.
  - reading: the analysis, 4 to 6 sentences. What do they want in this dream, and what or who stands in the way? Who makes things happen at the start, and who at the end: they themselves, somebody else, or nobody? What changes, and what does that say about how they may be living something right now? Tie every claim to a moment of the dream. Less than a quarter may retell it.
  - beats: the 2 to 4 moments that carry the story, in order. act: opening, turn, rising, climax, ending, or "cut off" when the dream stops before an ending. text: the moment in under 12 words, with the dream's own things. means: 1 or 2 sentences on what that moment gives away (what is wanted, who holds the reins, what is won or lost), never the same thing said again.
  - left_open: the very last picture and what stays unsettled in it, 1 to 2 sentences.
  - your_story: 1 to 2 sentences on where this plot may be running in their waking life, as a possibility. If they told you something about their life, use it.
  - other_ending: 1 to 2 sentences on something they, or somebody who helps them, could do in the next minute of the dream. An empty string when the dream replays something that really happened, is about somebody who died, or is a nightmare that keeps coming back.
  Don't fill gaps the dream leaves: a jump is a jump. Say what happens in the dream, never "you are someone who", and no news about real people: "in the dream, he ...".`,
    schema: obj({ gist: str, reading: str, beats: list(obj({ act: { type: 'string', enum: ACTS }, text: str, means: str })), left_open: str, your_story: str, other_ending: str }),
    clean: p => {
      const beats = (Array.isArray(p.beats) ? p.beats : []).map(b => ({ act: ACTS.includes(b?.act) ? b.act : 'rising', text: s(b?.text), means: s(b?.means) })).filter(b => b.text && b.means).slice(0, 5)
      const turn = beats.find(b => b.act === 'turn') ?? beats.find(b => b.act === 'climax') ?? beats[beats.length - 1]
      return { gist: s(p.gist), reading: s(p.reading), beats, left_open: s(p.left_open), your_story: s(p.your_story), other_ending: s(p.other_ending), turning_point: turn?.text ?? '' }
    },
    ok: p => p.gist && p.reading && p.left_open && p.your_story && p.beats.length,
    text: p => [p.gist, p.reading, ...p.beats.map(b => b.means), p.left_open, p.your_story],
  },
}

/** The JSON schema for all five lenses together. */
export const LENS_SCHEMA = obj(Object.fromEntries(FRAMEWORKS.map(f => [f, LENSES[f].schema])))

/** The lens part of the system prompt. */
export const LENS_PROMPT = FRAMEWORKS.map(f => LENSES[f].prompt).join('\n\n')

/** A clean lens reading, or null when the model left out something the screen needs. */
export function cleanLens(framework, raw) {
  const lens = LENSES[framework]
  if (!lens || !raw || typeof raw !== 'object') return null
  const parts = lens.clean(raw)
  if (!lens.ok(parts)) return null
  return { framework, text: prose(lens.text(parts)), parts }
}

function s(v) { return typeof v === 'string' ? v.trim() : '' }
function rows(v, keys, min, max) {
  const out = (Array.isArray(v) ? v : []).map(x => Object.fromEntries(keys.map(k => [k, s(x?.[k])]))).filter(x => keys.every(k => x[k]))
  return out.length >= min ? out.slice(0, max) : []
}
/** The model's own sentences joined, with no glue words, so it stays in the dream's language. */
function prose(sentences) { return sentences.filter(Boolean).map(x => /[.!?…。？！]$/.test(x) ? x : x + '.').join(' ') }
