// Local only: Claude through the Claude Code app on this computer, for a machine without an API key.
// It takes the same request as the Anthropic client in talk.js and interpret.js, so the real instructions are used.
// Turns of a chat are written out one under another, because the command line takes one message.
import { spawn } from 'node:child_process'
import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const EMPTY = mkdtempSync(join(tmpdir(), 'dream-cli-')) // no project files around it
/** Run something inside sent.run([], …) and the requests it makes are kept in that list */
export const sent = new AsyncLocalStorage()

function run({ system, user, schema, model, effort }) {
  return new Promise((done, failed) => {
    const args = ['-p', '--model', model, '--system-prompt', system, '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
      '--output-format', 'json', '--json-schema', JSON.stringify(schema), ...(effort ? ['--effort', effort] : [])]
    const env = { ...process.env }
    delete env.CLAUDECODE
    const p = spawn(process.env.CLAUDE_BIN ?? 'claude', args, { cwd: EMPTY, env })
    let out = '', err = ''
    p.stdout.on('data', d => { out += d })
    p.stderr.on('data', d => { err += d })
    p.on('error', failed)
    p.on('close', () => {
      try {
        const j = JSON.parse(out)
        done(j.structured_output ?? JSON.parse(j.result.replace(/^```json|```$/g, '')))
      } catch (e) { failed(new Error(`${e.message} ${err.slice(0, 300)} ${out.slice(0, 300)}`)) }
    })
    p.stdin.end(user)
  })
}

const lines = messages => (messages.length === 1 ? messages[0].content
  : `${messages.map(m => `[${m.role}]\n${m.content}`).join('\n\n')}\n\nAnswer the last [user] message as the reader.`)

export const cliClaude = {
  beta: { messages: { create: async req => {
    const user = lines(req.messages)
    sent.getStore()?.push({ system: req.system, user, model: req.model, effort: req.output_config.effort })
    const answer = await run({ system: req.system, user, schema: req.output_config.format.schema, model: req.model, effort: req.output_config.effort })
    return { stop_reason: 'end_turn', model: req.model, usage: {}, content: [{ type: 'text', text: JSON.stringify(answer) }] }
  } } },
}
