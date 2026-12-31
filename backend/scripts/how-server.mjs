// Local only: the real routes and instructions for the dream chat and the readings, answered by Claude through the
// Claude Code app on this computer (claude-cli.mjs). Used by how.html, which shows how a dream is read step by step.
// With { how: true } in the body, a reply also carries exactly what was sent.
// Run: node backend/scripts/how-server.mjs   (port 5261, only reachable from this computer)
import express from 'express'
import { analyzeHandler } from '../analyzeRoute.js'
import { interpretDream } from '../interpret.js'
import { dreamChatHandler, oracleHandler, askOracle, talkToDream } from '../talk.js'
import { cliClaude, sent } from './claude-cli.mjs'

const PORT = Number(process.env.MOCK_PORT ?? 5261)
const HERE = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/

const app = express()
app.use((req, res, next) => {
  // Any website could otherwise ask Claude in this person's name
  if (req.headers.origin && !HERE.test(req.headers.origin)) return res.sendStatus(403)
  if (req.headers.origin) res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json({ limit: '1mb' }))
app.use((req, res, next) => {
  const list = []
  const json = res.json.bind(res)
  if (req.body?.how) res.json = body => json({ ...body, sent: list[list.length - 1] })
  sent.run(list, next)
})

const local = { verifyToken: async () => ({ uid: 'local' }), getTier: async () => 'tester', addUsage: async () => {} }
app.get('/ready', (_q, res) => res.json({ ok: true }))
app.post('/oracle', oracleHandler({ ...local, getUsage: async () => 0, ask: input => askOracle(input, cliClaude) }))
app.post('/dream-chat', dreamChatHandler({ ...local, getUsage: async () => 0, talk: clean => talkToDream(clean, cliClaude) }))
app.post('/analyze', analyzeHandler({ ...local, getUsage: async () => [], interpret: dream => interpretDream(dream, cliClaude) }))
app.use((_q, res) => res.status(503).json({ error: 'not_connected' }))
app.listen(PORT, '127.0.0.1', () => console.log(`real readings on http://localhost:${PORT}`))
