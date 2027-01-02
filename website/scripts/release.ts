// Prints src/data/release.json from GitHub's list of releases, which it reads from standard input:
//   gh api repos/OWNER/NAME/releases | node scripts/release.ts
// Without a published release it prints null.
import { realpathSync } from 'node:fs'
import { text } from 'node:stream/consumers'
import { fileURLToPath } from 'node:url'
import type { Release, System } from '../src/lib/data.ts'
import { REPOSITORY } from '../src/lib/site.ts'

const FILES: [System, (version: string) => string][] = [
  ['windows', (version) => `Basira-${version}-windows-x64.exe`],
  ['linux', (version) => `Basira-${version}-linux-amd64.deb`],
]
const SUMS = 'SHA256SUMS.txt'

type Asset = { name: string; size: number; browser_download_url: string }
type Published = { tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: Asset[] }

function check(holds: unknown, otherwise: string): asserts holds {
  if (!holds) throw new Error(otherwise)
}

function published(value: unknown): value is Published {
  const release = value as Partial<Published> | null
  return (
    typeof release?.tag_name === 'string' &&
    typeof release.draft === 'boolean' &&
    typeof release.prerelease === 'boolean' &&
    Array.isArray(release.assets)
  )
}

/** The newest stable release, or the newest pre-release while there is no stable one. */
export function releaseFrom(answer: unknown): Release | null {
  check(Array.isArray(answer) && answer.every(published), 'GitHub did not answer with a list of releases.')
  const newest = answer
    .filter((release) => !release.draft)
    .sort((a, b) => Number(a.prerelease) - Number(b.prerelease) || b.published_at.localeCompare(a.published_at))[0]
  if (!newest) return null

  const version = newest.tag_name.replace(/^v/, '')
  check(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version), `The release tag "${newest.tag_name}" is not a version.`)

  const asset = (name: string) => {
    const found = newest.assets.find((candidate) => candidate.name === name)
    check(found, `Release ${newest.tag_name} has no file ${name}.`)
    // Only our own releases are ever offered for download.
    check(
      found.browser_download_url === `${REPOSITORY}/releases/download/${newest.tag_name}/${name}`,
      `Release ${newest.tag_name}: unexpected address of ${name}.`,
    )
    check(Number.isInteger(found.size) && found.size > 0, `Release ${newest.tag_name}: ${name} is empty.`)
    return found
  }

  return {
    version,
    sums: asset(SUMS).browser_download_url,
    downloads: FILES.map(([system, fileName]) => {
      const file = fileName(version)
      const { size, browser_download_url: url } = asset(file)
      return { system, file, url, size: `${Math.round(size / 1e6)} MB` }
    }),
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(releaseFrom(JSON.parse(await text(process.stdin))), null, 2))
