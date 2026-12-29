// Local only: serves POST /analyze with the real route, prompt and checks, but a fake Claude
// that returns SAMPLE_READING. For looking at the design when the API key isn't on this machine.
// Run: node backend/scripts/reading-mock.js   (port 3998), then start the app with
//      VITE_BACKEND_URL=http://localhost:3998 VITE_LOCAL_MOCK_API=1
import express from 'express'
import { analyzeHandler } from '../analyzeRoute.js'
import { interpretDream } from '../interpret.js'
import { SAMPLE_READING } from './sampleReading.js'

const app = express()
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json())

const fakeClaude = {
  beta: { messages: { create: async req => {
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
app.listen(3998, () => console.log('reading mock on http://localhost:3998'))
