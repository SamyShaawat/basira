// The script that the deployment uses to write release.json, with sample answers of GitHub.
import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { releaseFrom } from '../scripts/release.ts'

const HASH = { windows: 'a'.repeat(64), linux: 'b'.repeat(64) }

/** SHA256SUMS.txt of the release at this address, as sha256sum writes it. */
const sumsOf = async (url: string) => {
  const version = /\/v([^/]+)\//.exec(url)![1]
  return `${HASH.linux}  Basira-${version}-linux-amd64.deb\n${HASH.windows}  Basira-${version}-windows-x64.exe\n`
}
const from = (answer: unknown) => releaseFrom(answer, sumsOf)

const address = (tag: string, name: string) => `https://github.com/SamyShaawat/basira/releases/download/${tag}/${name}`

function release(version: string, more: { draft?: boolean; prerelease?: boolean; published_at?: string } = {}) {
  const tag_name = `v${version}`
  const names = [`Basira-${version}-windows-x64.exe`, `Basira-${version}-linux-amd64.deb`, 'SHA256SUMS.txt']
  return {
    tag_name,
    draft: false,
    prerelease: false,
    published_at: '2027-01-01T00:00:00Z',
    assets: names.map((name, index) => ({ name, size: (index + 1) * 100_400_000, browser_download_url: address(tag_name, name) })),
    ...more,
  }
}

test('the newest stable release gives its files, sizes and checksums, and the others follow', async () => {
  const answer = [
    release('1.0.0', { published_at: '2027-01-01T00:00:00Z' }),
    release('1.1.0', { published_at: '2027-02-01T00:00:00Z' }),
    release('2.0.0-rc.1', { prerelease: true, published_at: '2027-03-01T00:00:00Z' }),
    release('3.0.0', { draft: true, published_at: '2027-04-01T00:00:00Z' }),
  ]
  const found = await from(answer)
  expect(found).toMatchObject({
    version: '1.1.0',
    date: '2027-02-01',
    sums: address('v1.1.0', 'SHA256SUMS.txt'),
    downloads: [
      {
        system: 'windows',
        file: 'Basira-1.1.0-windows-x64.exe',
        url: address('v1.1.0', 'Basira-1.1.0-windows-x64.exe'),
        size: '100 MB',
        sha256: HASH.windows,
      },
      {
        system: 'linux',
        file: 'Basira-1.1.0-linux-amd64.deb',
        url: address('v1.1.0', 'Basira-1.1.0-linux-amd64.deb'),
        size: '201 MB',
        sha256: HASH.linux,
      },
    ],
  })
  // Newest first, without the draft.
  expect(found!.earlier.map((one) => one.version)).toEqual(['2.0.0-rc.1', '1.0.0'])
})

test('a pre-release is used while there is no stable release', async () => {
  expect((await from([release('0.1.0', { prerelease: true })]))?.version).toBe('0.1.0')
})

test('without a published release there is none', async () => {
  expect(await from([])).toBeNull()
  expect(await from([release('1.0.0', { draft: true })])).toBeNull()
})

test('a release of videos is not a release of Basira', async () => {
  const videos = { ...release('1.0.0', { published_at: '2027-05-01T00:00:00Z' }), tag_name: 'videos-1', assets: [] }
  expect((await from([videos, release('1.0.0')]))?.version).toBe('1.0.0')
  expect(await from([videos])).toBeNull()
})

test('a release without one of its files fails, and says which', async () => {
  for (const name of ['Basira-1.0.0-windows-x64.exe', 'Basira-1.0.0-linux-amd64.deb', 'SHA256SUMS.txt']) {
    const broken = release('1.0.0')
    broken.assets = broken.assets.filter((asset) => asset.name !== name)
    await expect(from([broken])).rejects.toThrow(`Release v1.0.0 has no file ${name}.`)
  }
})

test('an answer that cannot be trusted fails', async () => {
  await expect(from({ message: 'Not Found' })).rejects.toThrow('not answer with a list')
  await expect(from([{ tag_name: 'v1.0.0' }])).rejects.toThrow('not answer with a list')
  await expect(from([{ ...release('1.0.0'), tag_name: 'latest' }])).rejects.toThrow('is not a version')
  const elsewhere = release('1.0.0')
  elsewhere.assets[0]!.browser_download_url = 'https://example.invalid/Basira.exe'
  await expect(from([elsewhere])).rejects.toThrow('unexpected address')
  const empty = release('1.0.0')
  empty.assets[1]!.size = 0
  await expect(from([empty])).rejects.toThrow('is empty')
})

test('a checksum that is missing or not one fails', async () => {
  const answer = [release('1.0.0')]
  for (const sums of ['', `${'z'.repeat(64)}  Basira-1.0.0-windows-x64.exe\n`])
    await expect(releaseFrom(answer, async () => sums)).rejects.toThrow(
      'Release v1.0.0: SHA256SUMS.txt has no checksum of Basira-1.0.0-windows-x64.exe.',
    )
})

test('the command reads the answer and the checksums and prints the data', () => {
  // GitHub is not asked: fetch answers with a file of sample checksums, or with an error.
  const print = (input: string, sums: string | null = `${HASH.windows}  Basira-1.0.0-windows-x64.exe\n${HASH.linux}  Basira-1.0.0-linux-amd64.deb\n`) => {
    const fake = `globalThis.fetch = async () => new Response(${JSON.stringify(sums)}, { status: ${sums === null ? 404 : 200} })`
    const args = ['--import', `data:text/javascript,${encodeURIComponent(fake)}`, 'scripts/release.ts']
    return execFileSync('node', args, { input, encoding: 'utf8', stdio: 'pipe' })
  }
  const one = JSON.stringify([release('1.0.0')])
  expect(JSON.parse(print(one)).downloads[0].sha256).toBe(HASH.windows)
  expect(print('[]').trim()).toBe('null')
  expect(() => print('')).toThrow()
  expect(() => print(one, null)).toThrow('answered 404')
})
