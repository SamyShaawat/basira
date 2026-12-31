// The PDF of the summary's pages, printed from a window that is never shown. It has a session of
// its own that reaches nothing: its one document comes from memory, and no script of it runs.
import { BrowserWindow, session } from 'electron'
import { lock } from './network'

const ADDRESS = 'print://summary/'

export async function pdfOf(html: string): Promise<Buffer> {
  const own = session.fromPartition('print')
  lock(own, ({ protocol }) => protocol === 'print:' || protocol === 'data:')
  own.protocol.handle(
    'print',
    () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }),
  )
  const window = new BrowserWindow({
    show: false,
    webPreferences: {
      session: own,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: false,
      spellcheck: false,
    },
  })
  try {
    await window.loadURL(ADDRESS)
    return await window.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    })
  } finally {
    window.destroy()
    own.protocol.unhandle('print')
  }
}
