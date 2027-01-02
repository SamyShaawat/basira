import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { networkInterfaces } from 'node:os'

/** A loopback HTTP server that counts what reaches it. */
export async function serve(
  listener: RequestListener = (_request, response) => response.end(),
  listenPort = 0,
) {
  const seen = { requests: 0, connections: 0 }
  const tunnels: string[] = []
  const server = createServer((request, response) => {
    seen.requests++
    listener(request, response)
  })
    .on('connect', (request, socket) => {
      tunnels.push(request.url ?? '')
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n')
    })
    .on('connection', () => seen.connections++)
    .on('upgrade', (_request, socket) => {
      seen.requests++
      socket.destroy()
    })
    .listen(listenPort, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    seen,
    tunnels,
    port,
    url: `http://127.0.0.1:${port}/`,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

/** Bind STUN to a local interface WebRTC can use on Windows. */
export async function listenUdp() {
  const seen = { datagrams: 0 }
  const local = Object.values(networkInterfaces())
    .flat()
    .filter((entry) => entry?.family === 'IPv4' && !entry.internal)
    .map((entry) => entry!.address)
  const host = local[0]
  if (!host) throw new Error('WebRTC control needs a non-loopback IPv4 interface')
  const socket = createSocket('udp4').on('message', (_, sender) => {
    if (local.includes(sender.address)) seen.datagrams++
  })
  socket.bind(0, host)
  await once(socket, 'listening')
  return { seen, host, port: socket.address().port, close: () => socket.close() }
}

/** One event of a server-sent stream. */
export const sse = (event: object) => `data: ${JSON.stringify(event)}\n\n`
