// The script that the deployment uses to write release.json, with sample answers of GitHub.
import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { releaseFrom } from '../scripts/release.ts'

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

test('the newest stable release gives the version, the files, their sizes and the sums', () => {
  const answer = [
    release('1.0.0', { published_at: '2027-01-01T00:00:00Z' }),
    release('1.1.0', { published_at: '2027-02-01T00:00:00Z' }),
    release('2.0.0-rc.1', { prerelease: true, published_at: '2027-03-01T00:00:00Z' }),
    release('3.0.0', { draft: true, published_at: '2027-04-01T00:00:00Z' }),
  ]
  expect(releaseFrom(answer)).toEqual({
    version: '1.1.0',
    sums: address('v1.1.0', 'SHA256SUMS.txt'),
    downloads: [
      {
        system: 'windows',
        file: 'Basira-1.1.0-windows-x64.exe',
        url: address('v1.1.0', 'Basira-1.1.0-windows-x64.exe'),
        size: '100 MB',
      },
      {
        system: 'linux',
        file: 'Basira-1.1.0-linux-amd64.deb',
        url: address('v1.1.0', 'Basira-1.1.0-linux-amd64.deb'),
        size: '201 MB',
      },
    ],
  })
})

test('a pre-release is used while there is no stable release', () => {
  expect(releaseFrom([release('0.1.0', { prerelease: true })])?.version).toBe('0.1.0')
})

test('without a published release there is none', () => {
  expect(releaseFrom([])).toBeNull()
  expect(releaseFrom([release('1.0.0', { draft: true })])).toBeNull()
})

test('a release without one of its files fails, and says which', () => {
  for (const name of ['Basira-1.0.0-windows-x64.exe', 'Basira-1.0.0-linux-amd64.deb', 'SHA256SUMS.txt']) {
    const broken = release('1.0.0')
    broken.assets = broken.assets.filter((asset) => asset.name !== name)
    expect(() => releaseFrom([broken])).toThrow(`Release v1.0.0 has no file ${name}.`)
  }
})

test('an answer that cannot be trusted fails', () => {
  expect(() => releaseFrom({ message: 'Not Found' })).toThrow('not answer with a list')
  expect(() => releaseFrom([{ tag_name: 'v1.0.0' }])).toThrow('not answer with a list')
  expect(() => releaseFrom([{ ...release('1.0.0'), tag_name: 'latest' }])).toThrow('is not a version')
  const elsewhere = release('1.0.0')
  elsewhere.assets[0]!.browser_download_url = 'https://example.invalid/Basira.exe'
  expect(() => releaseFrom([elsewhere])).toThrow('unexpected address')
  const empty = release('1.0.0')
  empty.assets[1]!.size = 0
  expect(() => releaseFrom([empty])).toThrow('is empty')
})

test('the command reads the answer and prints the data', () => {
  const print = (input: string) => execFileSync('node', ['scripts/release.ts'], { input, encoding: 'utf8', stdio: 'pipe' })
  expect(JSON.parse(print(JSON.stringify([release('1.0.0')]))).version).toBe('1.0.0')
  expect(print('[]').trim()).toBe('null')
  expect(() => print('')).toThrow()
})
