// Runs in the utility process: walks the chosen paths and reads DICOM headers.
import dicomParser from 'dicom-parser'
import { constants } from 'node:fs'
import { lstat, open, readdir, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import * as limits from '../core/limits'
import { match, reference } from '../core/media'
import { sampleStudies } from '../core/samples'
import { group, type Instance, type LocalStudy } from '../core/study'
import { clean, decode } from '../core/text'
import type { Skip, SkipReason } from '../shared/ipc'

export type IndexResult = {
  studies: LocalStudy[]
  skipped: Skip[]
  skippedTotal: number
  /** More files than the limit: the rest were not examined. */
  truncated: boolean
  /** None of the chosen paths could be read. */
  unreadable: boolean
  /** The chosen DICOMDIR is not one, or is damaged or unreadable. */
  notDicomdir?: boolean
  /** What the one chosen path was, when it was a folder or a media set. */
  source?: 'folder' | 'disc'
  /** The sample studies only: their instances are names, and these are the bytes. */
  files?: Map<string, Uint8Array>
}

/** What main asks of the reading process: chosen paths, a DICOMDIR or the sample studies. */
export type IndexRequest = string[] | { dicomdir: string } | 'samples'

const PIXEL_DATA = 'x7fe00010'
const DEFLATE = '1.2.840.10008.1.2.1.99'
// Never through a link, and never waiting on a pipe. Windows has neither flag.
const READ_FLAGS = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)

/** The header of a file, a reason to skip it, or 'more' when the bytes end too early. */
function parse(bytes: Buffer, size: number, path: string): Instance | SkipReason | 'more' {
  const partial = bytes.length < size
  let data: dicomParser.DataSet
  try {
    if (dicomParser.readPart10Header(bytes).string('x00020010') === DEFLATE) return 'deflated'
    data = dicomParser.parseDicom(bytes, { untilTag: PIXEL_DATA })
  } catch {
    return partial ? 'more' : 'unreadable'
  }
  const pixels = data.elements[PIXEL_DATA]
  if (!pixels) return partial ? 'more' : 'no-image'
  if (!pixels.hadUndefinedLength && pixels.dataOffset + pixels.length > size) return 'unreadable'
  if (!data.uint16('x00280010') || !data.uint16('x00280011')) return 'no-image'

  const [studyUid, seriesUid, sopUid] = ['x0020000d', 'x0020000e', 'x00080018'].map((tag) =>
    data.string(tag),
  )
  if (!studyUid || !seriesUid || !sopUid) return 'no-ids'

  const charset = data.string('x00080005') ?? ''
  const text = (tag: string) => {
    const element = data.elements[tag]
    if (!element) return ''
    const end = element.dataOffset + Math.min(element.length, 4 * limits.MAX_TEXT)
    return clean(decode(bytes.subarray(element.dataOffset, end), charset))
  }
  const numbers = (tag: string, count: number) => {
    const values = Array.from({ length: count }, (_, i) => data.floatString(tag, i))
    return values.every((v): v is number => Number.isFinite(v)) ? values : undefined
  }
  const integer = (tag: string) => {
    const value = data.intString(tag)
    return Number.isFinite(value) ? value : undefined
  }
  const date = text('x00080020')
  return {
    path,
    studyUid,
    seriesUid,
    sopUid,
    studyDescription: text('x00081030'),
    // The first component group of the name, its parts separated by spaces.
    patientId: text('x00100020').trim(),
    birth: text('x00100030').trim(),
    patient: text('x00100010').split('=')[0]!.replace(/[\^ ]+/g, ' ').trim(),
    date: date.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'),
    seriesDescription: text('x0008103e'),
    modality: text('x00080060'),
    annotation: text('x00280301'),
    seriesNumber: integer('x00200011'),
    instanceNumber: integer('x00200013'),
    position: numbers('x00200032', 3),
    orientation: numbers('x00200037', 6),
  }
}

/** Reads no more of the file than its header needs. */
export async function readInstance(path: string): Promise<Instance | SkipReason> {
  const handle = await open(path, READ_FLAGS)
  try {
    const stat = await handle.stat()
    if (!stat.isFile()) return 'special'
    if (stat.size > limits.MAX_FILE_BYTES) return 'too-large'
    // DICOM by content: the prefix after the 128-byte preamble, never the name.
    const prefix = Buffer.alloc(4)
    await handle.read(prefix, 0, 4, 128)
    if (prefix.toString('latin1') !== 'DICM') return 'not-dicom'
    for (let length = limits.HEADER_BYTES; ; length *= 4) {
      const bytes = Buffer.alloc(Math.min(length, stat.size))
      await handle.read(bytes, 0, bytes.length, 0)
      const found = parse(bytes, stat.size, path)
      if (found !== 'more') return found
      if (length >= limits.MAX_HEADER_BYTES) return 'unreadable'
    }
  } finally {
    await handle.close()
  }
}

/** The Referenced File IDs of a DICOMDIR, or undefined when the file is not one. */
export async function readDirectory(path: string): Promise<string[] | undefined> {
  try {
    // Never through a link; Windows has no flag for that.
    if (!(await lstat(path)).isFile()) return
    const handle = await open(path, READ_FLAGS)
    try {
      const stat = await handle.stat()
      if (!stat.isFile() || stat.size > limits.MAX_DICOMDIR_BYTES) return
      // DICOM by content, before the whole file is read.
      const prefix = Buffer.alloc(4)
      await handle.read(prefix, 0, 4, 128)
      if (prefix.toString('latin1') !== 'DICM') return
      const bytes = Buffer.alloc(stat.size)
      await handle.read(bytes, 0, bytes.length, 0)
      // The parser would inflate a deflated file without a limit.
      if (dicomParser.readPart10Header(bytes).string('x00020010') === DEFLATE) return
      const data = dicomParser.parseDicom(bytes)
      const records = data.elements['x00041220']?.items
      // A cut sequence of undefined length is only a warning to the parser.
      if (!records?.length || data.warnings.length) return
      return records.flatMap(({ dataSet }) => {
        const id = dataSet?.elements['x00041500']
        // The Record In-use Flag of a deleted record is 0.
        if (!id || dataSet!.uint16('x00041410') === 0) return []
        // The bytes, not string(): that one stops at a NUL and would hide what follows.
        const text = bytes.toString('latin1', id.dataOffset, id.dataOffset + id.length)
        return text.replace(/[ \0]+$/, '') || []
      })
    } finally {
      await handle.close()
    }
  } catch {
    return
  }
}

/** Whether a real path is inside a real folder. */
function inside(folder: string, path: string): boolean {
  const way = relative(folder, path)
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way)
}

const absent = (error: NodeJS.ErrnoException) => {
  if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
  return undefined
}

/** The file a reference names below the media folder, or why it is not opened. */
async function locate(
  folder: string,
  parts: string[],
  listings: Map<string, string[]>,
): Promise<{ path: string } | SkipReason> {
  let path = folder
  for (const [at, part] of parts.entries()) {
    let next = join(path, part)
    let stat = await lstat(next).catch(absent)
    if (!stat) {
      let names = listings.get(path)
      if (!names) listings.set(path, (names = await readdir(path).catch(() => [])))
      const name = match(names, part)
      if (!name) return 'missing'
      next = join(path, name)
      stat = await lstat(next)
    }
    if (at === parts.length - 1) {
      if (stat.isSymbolicLink()) return 'link'
      // Its real name: Windows also opens another spelling, which would count as a second file.
      return stat.isFile() ? { path: await realpath(next) } : 'special'
    }
    const real = await realpath(next).catch(absent)
    if (!real) return 'missing'
    // Before anything in it is looked at.
    if (!inside(folder, real)) return 'outside'
    path = real
  }
  return 'missing'
}

export async function indexPaths(
  request: string[] | { dicomdir: string },
  progress: (files: number) => void,
  { maxFiles = limits.MAX_FILES, maxDepth = limits.MAX_DEPTH } = {},
): Promise<IndexResult> {
  const instances: Instance[] = []
  const skipped: Skip[] = []
  let skippedTotal = 0
  let files = 0
  let entries = 0
  let failedRoots = 0
  let truncated = false
  let notDicomdir = false
  let source: IndexResult['source']
  const one = !Array.isArray(request) || request.length === 1

  function skip(path: string, reason: SkipReason) {
    skippedTotal++
    if (skipped.length < limits.MAX_SKIPPED_LISTED)
      // The name only: a full path can hold a patient's or a user's name.
      skipped.push({ name: clean(basename(path)), reason })
  }

  async function read(path: string, root = false): Promise<void> {
    if (files >= maxFiles) {
      truncated = true
      return
    }
    const found = await readInstance(path)
    // A chosen or dropped file that holds no image may be a DICOMDIR.
    if (root && (found === 'no-image' || found === 'unreadable')) {
      const references = await readDirectory(path)
      if (references) {
        if (one) source = 'disc'
        return mediaSet(path, references)
      }
    }
    progress(++files)
    if (typeof found === 'string') skip(path, found)
    else instances.push(found)
  }

  /** The files a DICOMDIR refers to. Nothing else of its text is used. */
  async function mediaSet(dicomdir: string, references: string[]): Promise<void> {
    const folder = await realpath(dirname(dicomdir))
    const listings = new Map<string, string[]>()
    const seen = new Set<string>()
    const taken = new Set<string>()
    for (const id of references) {
      if (truncated) return
      if (++entries > limits.MAX_ENTRIES) {
        truncated = true
        return
      }
      // Also for absent files, so that a long list of them is not taken for a hang.
      progress(files)
      if (seen.has(id)) continue
      seen.add(id)
      // The last name of the reference, for the list of skipped files.
      const name = id.split('\\').filter(Boolean).at(-1) ?? ''
      const parts = reference(id)
      try {
        const found = parts ? await locate(folder, parts, listings) : 'outside'
        if (typeof found === 'string') skip(name, found)
        else if (!taken.has(found.path)) {
          taken.add(found.path)
          await read(found.path)
        }
      } catch {
        skip(name, 'unreadable')
      }
    }
  }

  async function walk(path: string, depth: number): Promise<void> {
    if (truncated) return
    if (++entries > limits.MAX_ENTRIES) {
      truncated = true
      return
    }
    try {
      const stat = await lstat(path)
      if (stat.isSymbolicLink()) return skip(path, 'link')
      if (stat.isDirectory()) {
        if (depth === 0 && one) source = 'folder'
        if (depth > maxDepth) return skip(path, 'too-deep')
        const names = await readdir(path)
        progress(files)
        for (const name of names.sort()) await walk(join(path, name), depth + 1)
        return
      }
      if (!stat.isFile()) return skip(path, 'special')
      await read(path, depth === 0)
    } catch {
      if (depth === 0) failedRoots++
      skip(path, 'unreadable')
    }
  }

  const roots = Array.isArray(request) ? request : []
  for (const root of roots) await walk(root, 0)
  if (!Array.isArray(request)) {
    const references = await readDirectory(request.dicomdir)
    if (references) {
      source = 'disc'
      await mediaSet(request.dicomdir, references)
    } else notDicomdir = true
  }
  const { studies, duplicates } = group(instances)
  for (const path of duplicates) skip(path, 'duplicate')
  return {
    studies,
    skipped,
    skippedTotal,
    truncated,
    unreadable: roots.length > 0 && failedRoots === roots.length,
    ...(notDicomdir && { notDicomdir }),
    ...(source && { source }),
  }
}

/** The sample studies, computed in memory and read by the same rules as files. */
function indexSamples(): IndexResult {
  const files = new Map<string, Uint8Array>()
  const instances: Instance[] = []
  for (const { name, bytes } of sampleStudies()) {
    const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const found = parse(view, bytes.length, name)
    // Our own files: anything else is a bug, and ends the reading process.
    if (typeof found === 'string') throw new Error('unreadable sample')
    instances.push(found)
    files.set(name, bytes)
  }
  const { studies } = group(instances)
  return { studies, skipped: [], skippedTotal: 0, truncated: false, unreadable: false, files }
}

export async function index(
  request: IndexRequest,
  progress: (files: number) => void,
): Promise<IndexResult> {
  return request === 'samples' ? indexSamples() : indexPaths(request, progress)
}
