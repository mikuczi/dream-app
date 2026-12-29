// Local only: serves POST /analyze with the real route, prompt and checks, but a fake Claude
// that returns SAMPLE_READING. For looking at the design when the API key isn't on this machine.
// Run: node backend/scripts/reading-mock.js   (port 3998), then start the app with
//      VITE_BACKEND_URL=http://localhost:3998 VITE_LOCAL_MOCK_API=1
import express from 'express'
import { analyzeHandler } from '../analyzeRoute.js'
import { interpretDream } from '../interpret.js'
import { SAMPLE_READING } from './sampleReading.js'
import { oracleHandler, dreamChatHandler, askOracle, talkToDream } from '../talk.js'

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
const CHAT_SAMPLES = [
  'I put your brother at the checkout because he’s the one you still measure yourself against. You’re the firstborn, so I made you queue behind him for once.',
  'The key was never his. I left it in his hand so you’d notice you hadn’t reached for it. What would you open, if it were yours?',
  'You moved flats this month, and I’m still unpacking. The supermarket is the old neighbourhood, lit too brightly.',
]
let said = 0
const talkClaude = {
  beta: { messages: { create: async req => {
    console.log('[mock]', req.system.slice(0, 40), '…', req.messages.length, 'messages')
    if (req.system.startsWith('You are the reader')) return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(ORACLE_SAMPLE) }] }
    await new Promise(r => setTimeout(r, 900))
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: CHAT_SAMPLES[said++ % CHAT_SAMPLES.length] }] }
  } } },
}
const local = { verifyToken: async () => ({ uid: 'local-preview' }), getTier: async () => 'premium', getUsage: async () => 0, addUsage: async () => {} }
app.post('/oracle', oracleHandler({ ...local, ask: input => askOracle(input, talkClaude) }))
app.post('/dream-chat', dreamChatHandler({ ...local, talk: clean => talkToDream(clean, talkClaude) }))

const fakeClaude = {
  beta: { messages: { create: async req => {
    console.log('[mock] user message:', req.messages[0].content.slice(0, 400))
    console.log('[mock] system prompt is', req.system.length, 'chars; schema lenses:', Object.keys(req.output_config.format.schema.properties.interpretations.properties).join(', '))
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(SAMPLE_READING) }] }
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
