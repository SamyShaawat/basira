import { protocol } from 'electron'
import { lstat, readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { MAX_FILE_BYTES } from '../core/limits'
import { appOrigin, appPath } from './app-path'

const csp = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self' dicom:",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

const instance = /^dicom:\/\/instance\/([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i

/** Must run before the app is ready. */
export function registerSchemes(): void {
  const privileges = { standard: true, secure: true, supportFetchAPI: true }
  protocol.registerSchemesAsPrivileged([
    { scheme: 'app', privileges },
    { scheme: 'dicom', privileges: { ...privileges, corsEnabled: true } },
  ])
}

/** The bytes of a path that is still a regular file, not a link to one, else null. */
async function bytesOf(path: string) {
  try {
    const stat = await lstat(path)
    return stat.isFile() && stat.size <= MAX_FILE_BYTES ? await readFile(path) : null
  } catch {
    return null
  }
}

/** Serves the built renderer from root, and the instances of the open study. */
export function handleProtocols(
  root: string,
  sourceOf: (id: string) => string | Uint8Array | undefined,
): void {
  const reply = (status: number, body: BodyInit | null = null, type = 'text/plain') =>
    new Response(body, {
      status,
      headers: {
        'content-security-policy': csp,
        'content-type': type,
        'x-content-type-options': 'nosniff',
      },
    })

  protocol.handle('app', async (request) => {
    const file = request.method === 'GET' ? appPath(request.url, root) : null
    if (!file) return reply(400)
    try {
      // net.fetch of a file: URL would be cancelled by the network lock.
      const body = await readFile(file)
      return reply(200, body, types[extname(file)] ?? 'application/octet-stream')
    } catch {
      return reply(404)
    }
  })

  protocol.handle('dicom', async (request) => {
    const headers = { 'access-control-allow-origin': appOrigin }
    const id = request.method === 'GET' ? instance.exec(request.url)?.[1] : undefined
    if (!id) return new Response(null, { status: 400, headers })
    const source = sourceOf(id)
    const bytes = typeof source === 'string' ? await bytesOf(source) : source
    if (!bytes) return new Response(null, { status: 404, headers })
    return new Response(bytes as BodyInit, { headers: { ...headers, 'content-type': 'application/dicom' } })
  })
}
