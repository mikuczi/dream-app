/** A stand-in for the Claude API on this computer, so the real SDK can be tested without a key or a bill. */
import http from 'node:http'
import { SAMPLE_READING } from '../scripts/sampleReading.js'

/** An answer from before the lenses had parts: every lens one string. readSoFar works on any JSON. */
export const PLAIN_ANSWER = {
  title: 'The Red Boat', mood: 'peaceful', tags: ['boat', 'sea'], support_note: '',
  interpretations: {
    jungian: 'You step into a "red" boat.\nThe sea may be what you don’t know yet.',
    freudian: 'The café on the shore 🌊 may be a wish \\ a memory.',
    symbolic: 'Boats have long carried people between worlds.',
    neuroscience: 'Research suggests the day’s walk came along.',
    narrative: 'It ends before you land.',
  },
  reflection: 'Where to?',
}

/** What Claude answers now: every lens with its own parts (lenses.js). */
export const ANSWER = { ...PLAIN_ANSWER, interpretations: structuredClone(SAMPLE_READING.interpretations) }

const wait = ms => new Promise(r => setTimeout(r, ms))

/**
 * @param {object} [opts]
 * @param {number} [opts.thinkMs]  before the first word
 * @param {number} [opts.pieceMs]  between two pieces
 * @param {number} [opts.piece]    characters in a piece
 * @param {'refuse'|'break'|'early'} [opts.midway]  what goes wrong with a streamed answer: halfway, or before the first word
 */
export async function fakeClaude({ answer = ANSWER, thinkMs = 0, pieceMs = 0, piece = 7, midway } = {}) {
  const asked = []
  const usage = { input_tokens: 10, output_tokens: 1 }
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = JSON.parse(raw)
    asked.push(body)
    const text = JSON.stringify(answer)
    const pieces = text.match(new RegExp(`[^]{1,${piece}}`, 'gu'))
    const message = { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, stop_sequence: null, usage }
    if (!body.stream) {
      await wait(thinkMs + pieceMs * pieces.length)
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ ...message, content: [{ type: 'text', text }], stop_reason: 'end_turn' }))
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const send = event => res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    send({ type: 'message_start', message: { ...message, content: [], stop_reason: null } })
    await wait(thinkMs)
    if (midway === 'early') { await wait(5); return res.destroy() }
    send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
    for (const [i, more] of pieces.entries()) {
      if (midway && i > pieces.length / 2) {
        if (midway === 'break') { await wait(20); return res.destroy() } // the words before it still arrive
        send({ type: 'content_block_stop', index: 0 })
        send({ type: 'message_delta', delta: { stop_reason: 'refusal', stop_sequence: null }, usage: { output_tokens: i } })
        send({ type: 'message_stop' })
        return res.end()
      }
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: more } })
      if (pieceMs) await wait(pieceMs)
    }
    send({ type: 'content_block_stop', index: 0 })
    send({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: pieces.length } })
    send({ type: 'message_stop' })
    res.end()
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, asked, close: () => { server.closeAllConnections(); server.close() } }
}
