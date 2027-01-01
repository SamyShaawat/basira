// The listener on this PC that takes the answer of the browser. It only listens: nothing is sent
// from here, so the network lock of the sessions has nothing to filter.
import { createServer, type Server, type ServerResponse } from 'node:http'
import { SIGN_IN_MINUTES } from '../core/limits'

export type Ending = 'cancelled' | 'timeout' | 'no-browser' | 'refused'
export type Answer = Ending | { code: string }

const DONE = 'You can close this tab and go back to Basira.'
const NOT_DONE = 'Sign-in did not finish. You can close this tab and go back to Basira.'

/** A fixed text: nothing of the request is echoed. */
function page(response: ServerResponse, text: string) {
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'none'",
    'cache-control': 'no-store',
    connection: 'close',
  })
  response.end(`<!doctype html><title>Basira</title><p>${text}</p>`)
}

function read(query: URLSearchParams, state: string, issuer: string): Answer {
  // Anybody on this PC can call the address: only the state tells our browser apart.
  if (query.get('state') !== state) return 'refused'
  if (query.has('iss') && query.get('iss') !== issuer) return 'refused'
  if (query.has('error')) return query.get('error') === 'access_denied' ? 'cancelled' : 'refused'
  const code = query.get('code')
  return code ? { code } : 'refused'
}

/** A listening TCP server has an address with a port. */
const portOf = (server: Server) => (server.address() as { port: number }).port

export async function listen(state: string, issuer: string) {
  let settle: (answer: Answer) => void
  const answer = new Promise<Answer>((resolve) => (settle = resolve))
  const server = createServer((request, response) => {
    const port = portOf(server)
    const url = URL.parse(request.url ?? '', `http://127.0.0.1:${port}`)
    const ours = request.method === 'GET' && request.headers.host === `127.0.0.1:${port}`
    if (!ours || url?.pathname !== '/callback') return void response.writeHead(404).end()
    // A second answer that came on an open connection finds the first one taken.
    if (!server.listening) return void response.writeHead(404).end()
    const given = read(url.searchParams, state, issuer)
    response.on('close', () => server.closeAllConnections())
    page(response, typeof given === 'string' ? NOT_DONE : DONE)
    end(given)
  })
  const deadline = Date.now() + SIGN_IN_MINUTES * 60_000
  // By the clock, so that time asleep counts too.
  const timer = setInterval(() => Date.now() >= deadline && abort('timeout'), 1000)
  function end(given: Answer) {
    clearInterval(timer)
    server.close()
    settle(given)
  }
  function abort(why: Ending) {
    end(why)
    server.closeAllConnections()
  }
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve)
  }).catch((error: unknown) => {
    clearInterval(timer)
    throw error
  })
  return { redirect: `http://127.0.0.1:${portOf(server)}/callback`, answer, end: abort }
}
