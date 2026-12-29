// Local only: serves POST /astro-reading with the real route, checks and prompt, but a fake Claude
// that returns a fixed reading. For looking at the design when the API key isn't on this machine.
// Run: node backend/scripts/astro-mock.js   (port 3999), then start the app with
//      VITE_BACKEND_URL=http://localhost:3999 VITE_LOCAL_MOCK_API=1
import express from 'express'
import { astroHandler, readAgainstSky, skyItems } from '../astroReading.js'

const app = express()
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json())

const fakeClaude = clean => ({
  beta: { messages: { create: async req => {
    console.log('[mock] prompt sent to Claude:\n' + req.messages[0].content + '\n')
    const items = skyItems(clean)
    const reply = {
      headline: 'you’re not drowning. you’re carrying plates up the stairs.',
      lines: ['the water is everything you said yes to.', 'grandma’s house means the old rules still run you.', 'it only rose because you kept checking.'],
      why: items.slice(0, 2).map((about, i) => ({ about, text: [
        'Mercury sitting on your sun turns up the inner voice. Everything gets narrated, rehearsed, answered in your head. The plates are the replies you haven’t sent.',
        'The sun pressing on your moon puts what is expected of you against what you need. Water in a family house is that pressure, made visible.',
      ][i] })),
      do: ['one clear no', 'leave a plate', 'early night'],
      dont: ['the group chat', 'old house rules', 'carrying it all'],
    }
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply) }] }
  } } },
})

let used = 0
app.post('/astro-reading', astroHandler({
  verifyToken: async () => ({ uid: 'local-preview' }),
  getTier: async () => null,
  getUsage: async () => 0,
  addUsage: async () => { used++ },
  read: (dream, clean) => readAgainstSky(dream, clean, fakeClaude(clean)),
}))
app.get('/health', (_q, res) => res.json({ ok: true, mock: true, used }))
app.listen(3999, () => console.log('astro mock on http://localhost:3999'))
