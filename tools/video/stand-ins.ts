// The stand-in servers of the recording, on 127.0.0.1 only: a model server that speaks OpenAI's
// chat completions, an identity provider with the institute's server, and with --ollama an Ollama
// that lists a cloud model (quit the real one first). The servers are those of the end-to-end
// tests. Run with Node 24 and stop with Ctrl+C: node tools/video/stand-ins.ts [--ollama]
import type { IncomingMessage, ServerResponse } from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
import { identity } from '../../apps/desktop/e2e/identity-server.ts'
import { fakeOllama } from '../../apps/desktop/e2e/ollama-server.ts'
import { serve, sse } from '../../apps/desktop/e2e/servers.ts'

const MODEL_PORT = 11_500
const IDENTITY_PORTS = [11_501, 11_502]
const OLLAMA_PORT = 11_434

const NOTE = 'Simulated answer: this text comes from a stand-in server, not from a model. '
const ANSWER = `${NOTE}The picture is synthetic and shows round shapes in shades of grey. It is for education only and is no diagnosis.`

/** What the model's ID asks for, so that no second window is needed to change the behaviour. */
type Way = 'demo' | 'demo-slow' | 'demo-nonsense' | 'demo-cut' | 'demo-no-answer' | 'demo-fail'

const chunk = (content: string, finish_reason: string | null = null) => sse({ choices: [{ delta: { content }, finish_reason }] })

/** The request for a plan of series is told apart by its own words (core/plan.ts). */
const answerTo = (way: string, system: string) => {
  if (way === 'demo-nonsense') return `${NOTE}Purple elephants enjoy quiet afternoons.`
  return system.includes('numbered list of the series') ? '{"series": [1]}' : ANSWER
}

async function complete(body: string, response: ServerResponse) {
  const { model, messages } = JSON.parse(body) as { model: string; messages: { content: unknown }[] }
  const way = model as Way
  if (way === 'demo-fail') return void response.writeHead(500).end()
  response.writeHead(200, { 'content-type': 'text/event-stream' })
  if (way === 'demo-no-answer') return void response.end(`${chunk('', 'length')}data: [DONE]\n\n`)
  const words = answerTo(way, String(messages[0]?.content)).split(/(?<= )/)
  const said = way === 'demo-cut' ? words.slice(0, 20) : words
  for (const word of said) {
    await wait(way === 'demo-slow' ? 2000 : 60)
    if (response.destroyed) return
    response.write(chunk(word))
  }
  response.end(`${chunk('', way === 'demo-cut' ? 'length' : 'stop')}data: [DONE]\n\n`)
}

/** A key with "refused" in it is refused, as a wrong key is. */
function models(request: IncomingMessage, response: ServerResponse) {
  const refused = request.headers.authorization?.includes('refused')
  response.writeHead(refused ? 401 : 200, { 'content-type': 'application/json' })
  response.end(JSON.stringify(refused ? { error: 'refused' } : { data: [{ id: 'demo' }] }))
}

const modelServer = () =>
  serve((request, response) => {
    if (request.url === '/v1/models') return models(request, response)
    if (request.url !== '/v1/chat/completions') return void response.writeHead(404).end()
    let body = ''
    request.on('data', (part) => (body += String(part)))
    request.on('end', () => void complete(body, response))
  }, MODEL_PORT)

async function ollama() {
  const fake = await fakeOllama(OLLAMA_PORT)
  fake.tags = [
    { name: 'qwen3.5:2b', size: 2.7e9 },
    { name: 'demo-model:cloud', size: 400, remote_host: 'https://ollama.com', remote_model: 'demo-model' },
  ]
  return fake
}

const servers = [await modelServer(), await identity({ consent: true, ports: IDENTITY_PORTS })] as const
const [model, institute] = servers
const extra = process.argv.includes('--ollama') ? await ollama() : undefined

const variables = Object.entries(institute.env)
console.log(`Stand-in servers, on this computer only. Every answer is simulated.

Model server (Settings > Custom models, provider "Other endpoint"): ${model.url}v1
  Model IDs: demo, demo-slow, demo-nonsense, demo-cut, demo-no-answer, demo-fail
  A key that contains the word "refused" is refused.
Ollama: ${extra ? `a stand-in on 127.0.0.1:${OLLAMA_PORT}, which lists a cloud model` : 'not started (add --ollama, with the real Ollama quit)'}
Sign-in: set these, then start Basira from the same window.
  PowerShell:
${variables.map(([name, value]) => `    $env:${name} = '${value}'`).join('\n')}
    & "<full path of Basira.exe>"   (right-click Basira in the Start menu, Open file location)
  Any other shell:
${variables.map(([name, value]) => `    ${name}=${value}`).join('\n')}

Ctrl+C stops the servers.`)

process.once('SIGINT', () => {
  for (const server of [model, institute, extra]) server?.close()
})
