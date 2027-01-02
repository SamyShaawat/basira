// Prints src/data/release.json from GitHub's list of releases, which it reads from standard input,
// and from the SHA256SUMS.txt of each release:
//   gh api repos/OWNER/NAME/releases | node scripts/release.ts
// Without a published release it prints null.
import { realpathSync } from 'node:fs'
import { text } from 'node:stream/consumers'
import { fileURLToPath } from 'node:url'
import type { Published, Release, System } from '../src/lib/data.ts'
import { REPOSITORY } from '../src/lib/site.ts'

const FILES: [System, (version: string) => string][] = [
  ['windows', (version) => `Basira-${version}-windows-x64.exe`],
  ['linux', (version) => `Basira-${version}-linux-amd64.deb`],
]
const SUMS = 'SHA256SUMS.txt'

type Asset = { name: string; size: number; browser_download_url: string }
type GitHubRelease = { tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: Asset[] }

function check(holds: unknown, otherwise: string): asserts holds {
  if (!holds) throw new Error(otherwise)
}

function fromGitHub(value: unknown): value is GitHubRelease {
  const release = value as Partial<GitHubRelease> | null
  return (
    typeof release?.tag_name === 'string' &&
    typeof release.draft === 'boolean' &&
    typeof release.prerelease === 'boolean' &&
    (release.draft || typeof release.published_at === 'string') &&
    Array.isArray(release.assets)
  )
}

type SumsOf = (address: string) => Promise<string>

const download: SumsOf = async (address) => {
  const answer = await fetch(address)
  check(answer.ok, `${address} answered ${answer.status}.`)
  return answer.text()
}

/** One release as the site shows it: its two installers, their sizes and checksums. */
async function read(release: GitHubRelease, sumsOf: SumsOf): Promise<Published> {
  const tag = release.tag_name
  const version = tag.replace(/^v/, '')
  check(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version), `The release tag "${tag}" is not a version.`)

  const asset = (name: string) => {
    const found = release.assets.find((candidate) => candidate.name === name)
    check(found, `Release ${tag} has no file ${name}.`)
    // Only our own releases are ever offered for download.
    check(
      found.browser_download_url === `${REPOSITORY}/releases/download/${tag}/${name}`,
      `Release ${tag}: unexpected address of ${name}.`,
    )
    check(Number.isInteger(found.size) && found.size > 0, `Release ${tag}: ${name} is empty.`)
    return found
  }

  const sums = asset(SUMS).browser_download_url
  const lines = (await sumsOf(sums)).split('\n')
  const sha256 = (file: string) => {
    const hash = lines.map((line) => line.trim().split(/\s+\*?/)).find(([, name]) => name === file)?.[0]
    check(hash && /^[0-9a-f]{64}$/.test(hash), `Release ${tag}: ${SUMS} has no checksum of ${file}.`)
    return hash
  }

  return {
    version,
    date: release.published_at.slice(0, 10),
    sums,
    downloads: FILES.map(([system, fileName]) => {
      const file = fileName(version)
      const { size, browser_download_url: url } = asset(file)
      return { system, file, url, size: `${Math.round(size / 1e6)} MB`, sha256: sha256(file) }
    }),
  }
}

/** The newest stable release, or the newest pre-release while there is no stable one; and the rest. */
export async function releaseFrom(answer: unknown, sumsOf: SumsOf = download): Promise<Release | null> {
  check(Array.isArray(answer) && answer.every(fromGitHub), 'GitHub did not answer with a list of releases.')
  // A release of videos ("videos-…", see ADR 0029) holds no installers.
  const newestFirst = answer
    .filter((release) => !release.draft && !release.tag_name.startsWith('videos-'))
    .sort((a, b) => b.published_at.localeCompare(a.published_at))
  const offered = newestFirst.find((release) => !release.prerelease) ?? newestFirst[0]
  if (!offered) return null
  const others = newestFirst.filter((release) => release !== offered)
  return {
    ...(await read(offered, sumsOf)),
    earlier: await Promise.all(others.map((release) => read(release, sumsOf))),
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(await releaseFrom(JSON.parse(await text(process.stdin))), null, 2))
