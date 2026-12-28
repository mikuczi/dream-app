/**
 * A reading sent to the app while Claude is still writing it, as server-sent events. Each event is one JSON object:
 *
 *   { supportNote }                the note for somebody in a crisis, before anything else
 *   { framework, more }            the next words of one lens
 *   { again: true }                forget the words so far, the reading starts over
 *   { reading: {...} }             the whole checked reading, the same as the plain reply. Always the last event,
 *   { error: 'code', message }     or this one, when it broke off
 *
 * Nothing is sent before the first words, so anything that goes wrong earlier is still an ordinary error reply.
 */

/** What can be read of a JSON answer that is still being written, or null when it stops at an awkward place. */
export function readSoFar(json) {
  const open = []
  let inWords = false
  let escape = null // where a \n or \u00e9 starts, until it's complete
  let left = 0
  for (let i = 0; i < json.length; i++) {
    const c = json[i]
    if (escape !== null) {
      left = left ? left - 1 : c === 'u' ? 4 : 0
      if (!left) escape = null
    } else if (inWords) {
      if (c === '\\') escape = i
      else if (c === '"') inWords = false
    } else if (c === '"') inWords = true
    else if (c === '{') open.push('}')
    else if (c === '[') open.push(']')
    else if (c === '}' || c === ']') open.pop()
  }
  try {
    return JSON.parse((escape === null ? json : json.slice(0, escape)) + (inWords ? '"' : '') + open.reverse().join(''))
  } catch {
    return null
  }
}

/** @param {import('express').Response} res */
export function liveReading(res) {
  const send = event => {
    if (res.destroyed || res.writableEnded) return // they closed the app; the reading is still finished and counted
    if (!res.headersSent) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' })
    }
    res.write(`data: ${JSON.stringify(event)}\n\n`)
  }
  let sent = {}
  let note = ''
  return {
    begun: () => res.headersSent,
    /** @param {string} json Claude's answer so far */
    onWords(json) {
      const soFar = readSoFar(json)
      if (!soFar) return
      // The note comes before the lenses, and is sent once it's whole
      if (soFar.interpretations && !note && soFar.support_note?.trim()) send({ supportNote: note = soFar.support_note.trim() })
      for (const [framework, text] of Object.entries(soFar.interpretations ?? {})) {
        const more = text.slice(sent[framework]?.length ?? 0)
        if (more) send({ framework, more })
        sent[framework] = text
      }
    },
    onAgain() {
      sent = {}
      note = ''
      if (res.headersSent) send({ again: true })
    },
    end(event) {
      send(event)
      res.end()
    },
  }
}
