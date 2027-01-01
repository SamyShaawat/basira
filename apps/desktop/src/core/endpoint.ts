// The Custom provider: a server that speaks OpenAI's chat completions, at any https address
// (ADR 0024). Over http only on this PC or in the own network, by its number, so that nothing
// crosses the internet in clear.
import { keyText, MODEL_ID } from './providers'

const MAX_ADDRESS = 300
export const ENDPOINT_EXAMPLE = 'http://127.0.0.1:1234/v1'

function near(host: string): boolean {
  if (host === 'localhost' || host === '[::1]') return true
  // fc00::/7, the addresses of a private network. An IPv4 address inside one is not among them.
  if (/^\[f[cd][0-9a-f]{2}:/.test(host)) return true
  const parts = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host)
  if (!parts) return false
  const [a, b] = [Number(parts[1]), Number(parts[2])]
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

/** Whether the server is on this PC or in the own network: it is then asked without the proxy. */
export const nearby = ({ protocol, hostname }: URL) =>
  /^https?:$/.test(protocol) && near(hostname)

/** Whether a request may go there. */
export const reachable = (url: URL) => url.protocol === 'https:' || nearby(url)

/** The address as it is kept, or undefined if it is not such a server. */
export function endpoint(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MAX_ADDRESS || !URL.canParse(value.trim())) return
  const url = new URL(value.trim())
  if (!reachable(url) || url.username || url.password || url.search || url.hash) return
  return (url.origin + url.pathname).replace(/\/+$/, '')
}

/** A model and its server as one text, which is what is stored and asked for. */
export const endpointChoice = (model: string, url: string) => `${model} ${url}`

export function readChoice(value: unknown): { model: string; url: string } | undefined {
  if (typeof value !== 'string') return
  const [model, url, ...rest] = value.split(' ')
  return !rest.length && MODEL_ID.test(model!) && url && endpoint(url) === url
    ? { model: model!, url }
    : undefined
}

/** The server of a choice, if it is one. */
export function serverOf(choice: unknown): URL | undefined {
  const url = readChoice(choice)?.url
  return url === undefined ? undefined : new URL(url)
}

/** The key as it is sealed: the one server that may get it, then the key. */
export const boundKey = (url: string, key: string) => `${new URL(url).origin} ${key}`

/** The key for this server, if the sealed one is bound to it. */
export function keyFor(sealed: string | undefined, url: string): string | undefined {
  const bound = `${new URL(url).origin} `
  return sealed?.startsWith(bound) ? keyText(sealed.slice(bound.length)) : undefined
}
