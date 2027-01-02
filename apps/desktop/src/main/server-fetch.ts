// How main asks a sign-in or institute server: no redirect, no cache, no cookies, and limits on
// time and size. Nothing of an answer is logged or passed on in an error.
import type { SignInOutcome } from '../shared/ipc'

export type Fetch = (url: string, init: RequestInit) => Promise<Response>

const TIMEOUT_MS = 5000
const MAX_ANSWER_BYTES = 64 * 1024

/** Why sign-in failed, and nothing else. */
export class SignInFailure extends Error {
  constructor(readonly outcome: Extract<SignInOutcome, 'unreachable' | 'refused' | 'no-role'>) {
    super(outcome)
  }
}

/** A failed server is unreachable to the user; anything else is a refused answer. */
export const failed = (status: number) =>
  new SignInFailure(status >= 500 ? 'unreachable' : 'refused')

/** `path` below the base address, whose trailing slash does not count. */
export function under(base: URL, path: string): string {
  const url = new URL(base)
  url.pathname = url.pathname.replace(/\/?$/, path)
  return url.href
}

async function limited(response: Response): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  // Leaving the loop early cancels the rest of the answer.
  for await (const chunk of (response.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > MAX_ANSWER_BYTES) throw new SignInFailure('refused')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function parsed(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value === 'object' && value) return value as Record<string, unknown>
  } catch {
    // Not JSON: the caller misses the fields it needs and refuses the answer.
  }
  return {}
}

/** The status and the fields of the answer. Throws when there is none, or it is too large. */
export async function ask(fetch: Fetch, url: string, init: RequestInit = {}) {
  try {
    const response = await fetch(url, {
      ...init,
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return { status: response.status, body: parsed(await limited(response)) }
  } catch (error) {
    // Refused, timed out or redirected: all the same to the user.
    throw error instanceof SignInFailure ? error : new SignInFailure('unreachable')
  }
}
