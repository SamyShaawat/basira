// The summary's pages, drawn in a window that is never shown: written as a PDF or given to the
// system's print window. It has a session of its own that reaches nothing: its one document comes
// from memory, and no script of it runs.
import { BrowserWindow, session, type WebContents } from 'electron'
import type { PrintResult } from '../core/report'
import { lock } from './network'

const ADDRESS = 'print://summary/'

/** `name` is that of the session: a PDF can be written while a print window is open. */
async function drawn<T>(
  name: string,
  html: string,
  use: (contents: WebContents) => Promise<T>,
  parent?: BrowserWindow,
): Promise<T> {
  const own = session.fromPartition(name)
  lock(own, ({ protocol }) => protocol === 'print:' || protocol === 'data:')
  own.protocol.handle(
    'print',
    () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }),
  )
  const window = new BrowserWindow({
    show: false,
    ...(parent && { parent }),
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
    return await use(window.webContents)
  } finally {
    // It goes with its parent, when the application is closed over an open print window.
    if (!window.isDestroyed()) window.destroy()
    own.protocol.unhandle('print')
  }
}

export const pdfOf = (html: string): Promise<Buffer> =>
  drawn('print', html, (contents) =>
    contents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    }),
  )

/** The system asks for the printer and the rest; nothing is printed without that. */
export const print = (
  html: string,
  landscape: boolean,
  parent: BrowserWindow,
): Promise<PrintResult> =>
  drawn(
    'printer',
    html,
    (contents) =>
      new Promise((resolve) => {
        contents.print(
          {
            silent: false,
            printBackground: true,
            landscape,
            pageSize: 'A4',
            margins: { marginType: 'none' },
          },
          (done, reason) =>
            resolve(done ? 'printed' : /cancel/i.test(reason) ? 'cancelled' : 'failed'),
        )
      }),
    parent,
  )
