import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'

/** Matches desktopName in package.json; also the Windows AppUserModelID. */
export const appId = 'io.github.samyshaawat.Basira'

const marker = '# Written by Basira for development and overwritten by it. Safe to delete.'

// Desktop Entry Specification: the escapes of a string value.
const text = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\r/g, '\\r')

// An Exec argument is quoted first, then escaped as a string value; % starts a field code.
const argument = (value: string) =>
  text(`"${value.replace(/["`$\\]/g, '\\$&')}"`).replace(/%/g, '%%')

const read = (path: string) => {
  try {
    return readFileSync(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return undefined
  }
}

/**
 * Linux takes the dock icon from the .desktop file named after the window's app_id, not from
 * the window. This writes that file for an unpackaged app, leaving a file it did not write.
 */
export function writeLauncher(env: NodeJS.ProcessEnv, icon: string, command: string[]): void {
  const data = env['XDG_DATA_HOME']
  const base = data && isAbsolute(data) ? data : join(homedir(), '.local/share')
  const folder = join(base, 'applications')
  const file = join(folder, `${appId}.desktop`)
  // A copy outside the checkout: GNOME gives a window that opens within seconds of a rewrite the
  // entry it had before, so that entry's icon must outlive the folder that wrote it.
  const copy = join(base, appId, 'icon.png')
  const entry = [
    marker,
    '[Desktop Entry]',
    'Type=Application',
    'Name=Basira',
    `Exec=${command.map(argument).join(' ')}`,
    `Icon=${text(copy)}`,
    `StartupWMClass=${appId}`,
    // Not for the app grid: it would start without the development server.
    'NoDisplay=true',
    '',
  ].join('\n')
  try {
    const old = read(file)?.toString()
    if (old !== undefined && !old.startsWith(`${marker}\n`))
      return console.warn(`Kept ${file}: Basira did not write it`)
    const logo = readFileSync(icon)
    if (!read(copy)?.equals(logo)) {
      mkdirSync(dirname(copy), { recursive: true })
      writeFileSync(copy, logo)
    }
    if (old === entry) return
    mkdirSync(folder, { recursive: true })
    writeFileSync(file, entry)
  } catch (error) {
    console.warn(`No dock icon, cannot write ${file}: ${(error as Error).message}`)
  }
}
