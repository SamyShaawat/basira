// What was opened in this session. In memory only: paths can hold patient names.
import { randomUUID } from 'node:crypto'
import { basename, dirname, resolve } from 'node:path'
import { clean } from '../core/text'
import type { RecentEntry } from '../shared/ipc'

const MAX_RECENT = 8

// Windows spells one path in any case.
const same = (path: string) =>
  process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path)

export function recentList() {
  let entries: (RecentEntry & { path: string })[] = []
  return {
    /** For the page: no paths. */
    list: (): RecentEntry[] => entries.map(({ id, name, kind }) => ({ id, name, kind })),
    get: (id: string) => entries.find((entry) => entry.id === id),
    /** `path` is a folder, or the DICOMDIR of a disc, which is named after its folder. */
    add(path: string, kind: RecentEntry['kind']) {
      // The root of a drive has no name.
      const name =
        clean(basename(kind === 'disc' ? dirname(path) : path)) ||
        (kind === 'disc' ? 'Disc' : 'Drive')
      const others = entries.filter((entry) => same(entry.path) !== same(path))
      entries = [{ id: randomUUID(), name, kind, path }, ...others].slice(0, MAX_RECENT)
    },
    clear() {
      entries = []
    },
  }
}
