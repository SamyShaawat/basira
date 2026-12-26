import { protocol } from 'electron'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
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

const instance = /^dicom:\/\/instance\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

/** Must run before the app is ready. */
export function registerSchemes(): void {
  const privileges = { standard: true, secure: true, supportFetchAPI: true }
  protocol.registerSchemesAsPrivileged([
    { scheme: 'app', privileges },
    { scheme: 'dicom', privileges: { ...privileges, corsEnabled: true } },
  ])
}

/** Serves the built renderer from root. */
export function handleProtocols(root: string): void {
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

  protocol.handle('dicom', (request) => {
    // Nothing registers instances until M1-4, so every well-formed id is unknown.
    const status = request.method === 'GET' && instance.test(request.url) ? 404 : 400
    return new Response(null, { status, headers: { 'access-control-allow-origin': appOrigin } })
  })
}
