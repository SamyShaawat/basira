// The text of the documentation that is made from data: <!-- data: name --> in a page.
import { fileURLToPath } from 'node:url'
import { shipped, WASM_LIBRARIES } from '../../../apps/desktop/packaging/notices.ts'
import { summary } from '../../../apps/desktop/packaging/release.ts'
import { release, SYSTEM_NAMES, type Published } from '../lib/data.ts'

export type Sources = { repository: URL; base: string; read: (file: string) => string }

/** The versions of the CHANGELOG, each with its summary for users. */
function changelog({ read }: Sources): string {
  const versions = read('CHANGELOG.md')
    .split(/^## /m)
    .slice(1)
    .flatMap((section) => {
      const [, version, date] = /^\[(\d[^\]]*)\] - (\S+)/.exec(section) ?? []
      return version ? [`## Version ${version}\n\nDated ${date}.\n\n${summary(section)}`] : []
    })
  if (!versions.length) throw new Error('CHANGELOG.md has no released version')
  return versions.join('\n\n')
}

const files = (one: Published) =>
  one.downloads.map(({ system, file, url }) => `- ${SYSTEM_NAMES[system]}: [${file}](${url})`).join('\n')

const releases = ({ base }: Sources) =>
  release
    ? [release, ...release.earlier]
        .map((one) => `## Version ${one.version}\n\nPublished ${one.date}.\n\n${files(one)}`)
        .concat(`What changed is on the [Changelog](${base}/docs/changelog/). How to check a file is on the [Download page](${base}/download/).`)
        .join('\n\n')
    : 'There is no released version yet.'

/** What the installers hold that others made: the packages, and the decoder libraries. */
function thirdParty({ repository }: Sources): string {
  const packages = shipped(fileURLToPath(new URL('apps/desktop/', repository)))
  const rows = packages.map(({ name, version, licence }) => `| ${name} | ${version} | ${licence} |`)
  const libraries = [...new Set(Object.values(WASM_LIBRARIES).flat())].sort()
  return [
    '## Packages',
    ['| Package | Version | Licence |', '|---|---|---|', ...rows].join('\n'),
    '## Libraries inside the image decoders',
    libraries.map((name) => `- ${name}`).join('\n'),
  ].join('\n\n')
}

export const DATA: Record<string, (sources: Sources) => string> = {
  changelog,
  releases,
  'third-party': thirdParty,
  'release-line': () => (release ? `The released version is ${release.version}.` : 'There is no released version yet.'),
}
