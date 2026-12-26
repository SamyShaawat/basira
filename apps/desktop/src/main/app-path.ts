import { join, resolve, sep } from 'node:path'

export const appOrigin = 'app://basira'

/** The file a URL names inside root, or null if the URL is refused. */
export function appPath(url: string, root: string): string | null {
  // The built files need none of these, so any spelling of an escape is refused.
  if (/\\|\0|%2e|%2f|%5c|%00|\/\.\.(\/|$|\?|#)/i.test(url)) return null
  try {
    const { protocol, host, username, password, pathname } = new URL(url)
    if (protocol !== 'app:' || host !== 'basira' || username || password) return null
    const path = pathname === '/' ? '/index.html' : decodeURIComponent(pathname)
    const file = join(root, path)
    return file.startsWith(resolve(root) + sep) ? file : null
  } catch {
    return null
  }
}
