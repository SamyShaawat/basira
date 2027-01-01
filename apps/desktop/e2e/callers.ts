// Calls from where main must not answer: another origin with the same preload, outside the locked
// session, and our own origin able to send anything.
import type { ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { appDir } from './app'
import { serve } from './servers'

/** What a call that was answered or refused comes to, as page code for `then`. */
export const RAN = "() => 'ran', (error) => error.message"
export const ANSWERED = "() => 'answered', (error) => error.message.split(': ').pop()"

/**
 * Runs the scripts of `other` in the page of the foreign origin, then the arguments of `raw` as
 * `ipcRenderer.invoke` calls in ours, each after the one before, and returns what came back.
 * `url` is the foreign page; without it one is served for the calls.
 */
export async function callers(
  app: ElectronApplication,
  { other, raw, then = RAN, url }: { other: string[]; raw: string[]; then?: string; url?: string },
) {
  const served = url ? undefined : await serve((_request, response) => response.end('<title>x</title>'))
  try {
    return await app.evaluate(
      async ({ BrowserWindow }, { preload, url, other, raw, then }) => {
        const foreign = new BrowserWindow({ show: false, webPreferences: { preload, partition: 'other' } })
        await foreign.loadURL(url)
        const ours = new BrowserWindow({
          show: false,
          webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
        })
        await ours.loadURL('app://basira/')
        const attempt = async (window: Electron.BrowserWindow, scripts: string[]) => {
          const results: string[] = []
          for (const script of scripts)
            results.push(await window.webContents.executeJavaScript(`${script}.then(${then})`))
          return results
        }
        const results = {
          other: await attempt(foreign, other),
          raw: await attempt(
            ours,
            raw.map((args) => `require('electron').ipcRenderer.invoke(${args})`),
          ),
        }
        foreign.destroy()
        ours.destroy()
        return results
      },
      { preload: join(appDir, 'out/preload/index.cjs'), url: url ?? served!.url, other, raw, then },
    )
  } finally {
    served?.close()
  }
}
