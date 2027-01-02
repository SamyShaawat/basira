// Writes release/THIRD-PARTY-LICENSES.txt: the licence texts of the npm packages the application
// ships (the production dependencies, which Vite builds into out/) and of the native libraries
// compiled into their WASM files. Electron's and Chromium's own files are added by electron-builder.
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Published without a licence file, and why that is accepted. None at present. */
export const WITHOUT_TEXT: Record<string, string> = {}

// The names below are files in licences/, each starting with its version and source.

/** Packages without a licence file of their own, and where their text is. */
export const PACKAGE_TEXTS: Record<string, string> = {
  '@cornerstonejs/core': 'cornerstone3d',
  '@cornerstonejs/metadata': 'cornerstone3d',
  '@cornerstonejs/utils': 'cornerstone3d',
  '@cornerstonejs/codec-libjpeg-turbo-8bit': 'cornerstone-codecs',
  '@cornerstonejs/codec-libjxl': 'cornerstone-codecs',
  '@cornerstonejs/codec-openjpeg': 'cornerstone-codecs',
  seedrandom: 'seedrandom',
}

/** What Emscripten itself links into every module. */
const RUNTIME = ['emscripten', 'musl']

/** The libraries compiled into each shipped WASM file, named as it is before Vite's hash. */
export const WASM_LIBRARIES: Record<string, string[]> = {
  charlswasm_decode: ['charls'],
  jpegxlwasm_decode: ['libjxl', 'highway', 'brotli', 'skcms'],
  libjpegturbowasm_decode: ['libjpeg-turbo'],
  openjpegwasm_decode: ['openjpeg'],
  openjphjs: ['openjph'],
}

const licences = join(import.meta.dirname, 'licences')

const section = (title: string, ...texts: string[]) =>
  [`${'='.repeat(80)}\n${title}`, ...texts].join('\n\n')

const stored = (name: string, folder: string) => readFileSync(join(folder, `${name}.txt`), 'utf8').trim()

/** One section for each library of these WASM files; an unknown file or a missing text fails. */
export function libraryNotices(files: string[], folder = licences): string[] {
  const names = files.flatMap((file) => {
    const known = Object.keys(WASM_LIBRARIES).find((name) => file.startsWith(`${name}-`))
    if (!known) throw new Error(`No libraries listed for ${file}`)
    return [...WASM_LIBRARIES[known]!, ...RUNTIME]
  })
  return [...new Set(names)].sort().map((name) => section(name, stored(name, folder)))
}

export type Package = { name: string; version: string; licence: string; path: string }

const licenceFile = /^(licen[cs]e|copying|notice)/i

function texts(path: string): string[] {
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isFile() && licenceFile.test(entry.name))
    .map((entry) => readFileSync(join(path, entry.name), 'utf8').trim())
    .filter(Boolean)
}

/** The part for the packages, or an error that names every one without a text or a reason. */
export function notices(packages: Package[], without = WITHOUT_TEXT, folder = licences): string[] {
  const missing: string[] = []
  const parts = packages.map(({ name, version, licence, path }) => {
    const found = texts(path)
    const file = PACKAGE_TEXTS[name]
    if (file) found.push(stored(file, folder))
    if (!found.length && !without[name]) missing.push(`${name}@${version}`)
    return section(`${name} ${version} (${licence})`, ...(found.length ? found : [without[name]!]))
  })
  if (missing.length) throw new Error(`No licence text for: ${missing.join(', ')}`)
  if (!parts.length) throw new Error('No shipped packages found')
  return parts
}

type Listed = Record<string, { name: string; versions: string[]; paths: string[] }[]>

export function shipped(appDir: string): Package[] {
  const listed = JSON.parse(
    execSync('pnpm licenses list --prod --json', { cwd: appDir, encoding: 'utf8', maxBuffer: 1 << 24 }),
  ) as Listed
  const byPath = new Map<string, Package>()
  for (const [licence, entries] of Object.entries(listed))
    for (const { name, versions, paths } of entries)
      paths.forEach((path, i) => byPath.set(path, { name, version: versions[i]!, licence, path }))
  return [...byPath.values()].sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const appDir = join(import.meta.dirname, '..')
  const packages = shipped(appDir)
  const wasm = readdirSync(join(appDir, 'out'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.wasm'))
    .map((file) => basename(file))
  if (!wasm.length) throw new Error('No WASM files in out/: build first')
  const parts = [...notices(packages), ...libraryNotices(wasm)]
  mkdirSync(join(appDir, 'release'), { recursive: true })
  writeFileSync(join(appDir, 'release/THIRD-PARTY-LICENSES.txt'), `Third-party software in Basira\n\n${parts.join('\n\n')}\n`)
  console.log(`notices ok (${packages.length} packages, ${wasm.length} WASM files)`)
}
