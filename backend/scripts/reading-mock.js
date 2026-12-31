// Local only: serves POST /analyze with the real route, prompt and checks, but a fake Claude
// that returns SAMPLE_READING. For looking at the design when the API key isn't on this machine.
// Run: node backend/scripts/reading-mock.js   (port 3998), then start the app with
//      VITE_BACKEND_URL=http://localhost:3998 VITE_LOCAL_MOCK_API=1
import express from 'express'
import { analyzeHandler } from '../analyzeRoute.js'
import { interpretDream } from '../interpret.js'
import { SAMPLE_CLAIMS, SAMPLE_READING, SAMPLE_SCHOOLS } from './sampleReading.js'
import { SKILLS } from '../schools/skills.js'
import { oracleHandler, dreamChatHandler, askOracle, talkToDream } from '../talk.js'
import { dreamTitleHandler } from '../dreamTitle.js'

const app = express()
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json())

// The oracle and the dream chat: canned answers, so the screens can be looked at. The real prompts still run.
const ORACLE_SAMPLE = { remark: 'You make things with your hands and still bring work home. That kind of mind keeps building at night.', question: 'And the dog: does she sleep in your room?' }
// The reader in the dream chat: an opening, then answers that join the dots, and one school when asked
const CHAT_OPEN = {
  reply: 'Your brother at the checkout, holding a key you didn’t reach for. For a firstborn that’s a strange swap: usually you’re the one carrying things. Who is he to you these days?',
  question: 'person', answers: ['We’re close', 'We hardly talk', 'He lives far away'],
  reading: 'none', learned: [], title: 'The Key at the Checkout', mood: 'strange', tags: ['key', 'brother', 'supermarket', 'queue'], hold: 'stuck', support_note: '',
}
const CHAT_TURNS = [
  { reply: 'So he’s the one who left and you’re the one who stayed. Then the queue makes sense: you waited, he walked to the front. What would you have done with the key?', question: 'next', answers: [], learned: [{ kind: 'people', fact: 'Has a younger brother who moved abroad last year' }] },
  { reply: 'That’s the Gemini in you: two doors, and you want both open. When did you last let someone else hold the keys at work?', question: 'own', answers: ['Last week', 'Months ago', 'Never'], learned: [{ kind: 'days', fact: 'Runs a small design studio' }] },
  { reply: 'Then this dream is less about him than about the move on your mind. Want me to read it through one school? Jung would have a lot to say about that key.', question: 'none', answers: [], learned: [] },
]
// The plain analysis, which comes after the first answer
const CHAT_ANALYSIS = {
  gist: 'You are waiting for permission that nobody but you can give.',
  moments: [
    { detail: 'You queue at the checkout', means: 'You do what is expected and wait your turn, even where nobody asked you to.' },
    { detail: 'Your brother has the key', means: 'He left, and in your eyes that made him the one who decides. The key is that choice, and he holds it without effort.' },
    { detail: 'You don’t reach for it', means: 'You saw a way out and stayed where you were. That is the part of the dream that is about now.' },
  ],
  together: 'You said he moved away and you stayed. The dream puts you both in the same queue again, but only one of you came to leave. I lean towards envy rather than worry: not of him, but of how easily he went.',
  today: 'Ask him what it was like in the week before he left.',
}
const SCHOOL_WORDS = [[/jung/i, 'jungian'], [/freud/i, 'freudian'], [/dream ?book|symbol/i, 'symbolic'], [/scien|brain/i, 'neuroscience'], [/story|film/i, 'narrative'], [/star|astro|horoscope|sign/i, 'stars'], [/parts? of|gestalt/i, 'gestalt'], [/adler|rehears|practis/i, 'adlerian'], [/my days/i, 'continuity'], [/without symbols/i, 'existential'], [/other people/i, 'group'], [/ending/i, 'nightmare']]
const HAND_OVER = { jungian: 'Here is how Jung would read it.', freudian: 'Freud, then. He’d go straight for what it hides.', symbolic: 'The old dream books, picture by picture.', neuroscience: 'What sleep science would say.', narrative: 'As a film, then: where it turns.', stars: 'Your stars, then.' }
let said = 0
const talkClaude = {
  beta: { messages: { create: async req => {
    console.log('[mock]', req.system.slice(0, 40), '…', req.messages.length, 'messages')
    if (req.system.startsWith('You are the reader in the onboarding')) return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(ORACLE_SAMPLE) }] }
    await new Promise(r => setTimeout(r, 900))
    const answer = (() => {
      if (req.output_config.format.schema.properties.title) return CHAT_OPEN
      const last = req.messages[req.messages.length - 1].content
      const school = SCHOOL_WORDS.find(([re]) => re.test(last))?.[1]
      if (school && /read|way|through|what would|how would/i.test(last)) return { reply: HAND_OVER[school] ?? `${SKILLS[school].label}, then.`, reading: school, question: 'none', answers: [], learned: [] }
      if (req.output_config.format.schema.properties.analysis) return { reply: 'Here is how I read it.', reading: 'none', learned: CHAT_TURNS[0].learned, question: 'none', answers: [], analysis: CHAT_ANALYSIS }
      return { reading: 'none', ...CHAT_TURNS[said++ % CHAT_TURNS.length] }
    })()
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }] }
  } } },
}
const local = { verifyToken: async () => ({ uid: 'local-preview' }), getTier: async () => 'premium', getUsage: async () => 0, addUsage: async () => {} }
app.post('/oracle', oracleHandler({ ...local, ask: input => askOracle(input, talkClaude) }))
app.post('/dream-title', dreamTitleHandler({ ...local, name: async () => 'The key he holds' }))
app.post('/dream-chat', dreamChatHandler({ ...local, talk: clean => talkToDream(clean, talkClaude) }))

const fakeClaude = {
  beta: { messages: { create: async req => {
    console.log('[mock] user message:', req.messages[0].content.slice(0, 400))
    console.log('[mock] system prompt is', req.system.length, 'chars; schema lenses:', Object.keys(req.output_config.format.schema.properties.interpretations.properties).join(', '))
    const lenses = Object.keys(req.output_config.format.schema.properties.interpretations.properties)
    await new Promise(r => setTimeout(r, 1500))
    const reading = { ...SAMPLE_READING, interpretations: Object.fromEntries(lenses.map(l => [l, SAMPLE_READING.interpretations[l] ?? SAMPLE_SCHOOLS[l]])), ...(req.output_config.format.schema.properties.claims ? { claims: SAMPLE_CLAIMS } : {}) }
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reading) }] }
  } } },
}

app.post('/analyze', analyzeHandler({
  verifyToken: async () => ({ uid: 'local-preview' }),
  getTier: async () => 'premium',
  getUsage: async () => [],
  addUsage: async () => {},
  interpret: dream => interpretDream(dream, fakeClaude),
}))
app.use((_q, res) => res.status(503).json({ error: 'not_connected' }))
const PORT = Number(process.env.MOCK_PORT ?? 3998)
app.listen(PORT, () => console.log(`reading mock on http://localhost:${PORT}`))
