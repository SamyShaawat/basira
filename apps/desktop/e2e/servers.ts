import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'

/** A loopback HTTP server that counts what reaches it. */
export async function serve(listener: RequestListener = (_request, response) => response.end()) {
  const seen = { requests: 0, connections: 0 }
  const server = createServer((request, response) => {
    seen.requests++
    listener(request, response)
  })
    .on('connection', () => seen.connections++)
    .on('upgrade', (_request, socket) => {
      seen.requests++
      socket.destroy()
    })
    .listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    seen,
    port,
    url: `http://127.0.0.1:${port}/`,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

/** A loopback UDP socket that counts datagrams, for STUN. */
export async function listenUdp() {
  const seen = { datagrams: 0 }
  const socket = createSocket('udp4').on('message', () => seen.datagrams++)
  socket.bind(0, '127.0.0.1')
  await once(socket, 'listening')
  return { seen, port: socket.address().port, close: () => socket.close() }
}
