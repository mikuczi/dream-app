// A stand-in for our server, only for the iPhone tests (docs/app-store-checklist.md). Nothing real is behind it.
// It remembers which AI addresses were called, so a test can see that nothing was sent before a yes: GET /asked
// node scripts/iphone-test-server.mjs [port]
import http from 'node:http'

const AI = {
  '/oracle': { remark: 'A house by the water, then.', question: 'Who else was in that house?' },
  '/dream-chat': { reply: 'Your grandmother was already swimming. Did she wait for you?', reading: null, learned: [], title: 'The lake behind the school', mood: 'peaceful', tags: ['water'] },
  '/dream-image': { error: 'image_busy' },
  '/analyze': { error: 'busy' },
  '/astro-reading': { error: 'busy' },
}
let asked = []

http.createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  const say = (status, body) => res.writeHead(status, {
    'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, Authorization',
  }).end(status === 204 ? undefined : JSON.stringify(body))
  if (req.method === 'OPTIONS') return say(204)
  if (path === '/asked') return say(200, asked)
  if (path === '/forget') { asked = []; return say(200, asked) }
  if (path === '/health') return say(200, { ok: true, readings: true, images: true, transcripts: false, database: true })
  let body = ''
  req.on('data', c => { body += c }).on('end', () => {
    if (!AI[path]) return say(503, { error: 'test' })
    asked.push(path)
    say(AI[path].error ? 503 : 200, AI[path])
  })
}).listen(Number(process.argv[2]) || 18791, '127.0.0.1')
