// For the release workflow: checks the tag, and takes the notes from CHANGELOG.md.
//   node release.ts <tag or ""> <notes file>
// Prints version=… and prerelease=…, and adds them to GITHUB_OUTPUT when that is set.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** An empty tag is a dry run without one. A suffix, or a version 0.x, is a pre-release. */
export function release(tag: string, version: string): { version: string; prerelease: boolean } {
  if (tag && tag !== `v${version}`) throw new Error(`Tag ${tag} is not v${version} of package.json`)
  return { version, prerelease: version.includes('-') || version.startsWith('0.') }
}

const UNSIGNED =
  'The installers are not signed: Windows warns at the first start ("Windows protected your PC"; "More info", then "Run anyway").'

/** Of a CHANGELOG section that begins with a summary, before its first "###", only the summary. */
export function summary(section: string): string {
  const text = section.slice(section.indexOf('\n')).trim()
  return text.split(/^### /m)[0]!.trim() || text
}

/**
 * The terms, the warning, and the CHANGELOG section of this version, else the one of what is not
 * released yet. Of a section that begins with a summary, only the summary.
 */
export function notes(changelog: string, version: string, terms: string): string {
  const sections = changelog.split(/^## /m).slice(1)
  const section = [version, 'Unreleased']
    .map((name) => sections.find((text) => text.startsWith(`[${name}]`)))
    .find(Boolean)
  const body = section ? summary(section) : ''
  if (!body) throw new Error(`CHANGELOG.md has no notes for ${version}`)
  return `${terms.trim()}\n\n${UNSIGNED}\n\n${body}\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [tag = '', file] = process.argv.slice(2)
  if (!file) throw new Error('Usage: node release.ts <tag or ""> <notes file>')
  const root = join(import.meta.dirname, '../../..')
  const { version } = JSON.parse(readFileSync(join(root, 'apps/desktop/package.json'), 'utf8')) as {
    version: string
  }
  const result = release(tag, version)
  const read = (name: string) => readFileSync(join(root, name), 'utf8')
  writeFileSync(file, notes(read('CHANGELOG.md'), version, read('TERMS.txt')))
  const output = `version=${result.version}\nprerelease=${result.prerelease}\n`
  process.stdout.write(output)
  if (process.env['GITHUB_OUTPUT']) appendFileSync(process.env['GITHUB_OUTPUT'], output)
}
