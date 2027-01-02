import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { libraryNotices, notices, PACKAGE_TEXTS, WASM_LIBRARIES, type Package } from '../packaging/notices'
import { notes, release } from '../packaging/release'

describe('third-party licences', () => {
  const root = mkdtempSync(join(tmpdir(), 'notices-'))
  afterAll(() => rmSync(root, { recursive: true, force: true }))

  function packed(name: string, files: Record<string, string>): Package {
    const path = join(root, name)
    mkdirSync(path)
    for (const [file, text] of Object.entries(files)) writeFileSync(join(path, file), text)
    return { name, version: '1.0.0', licence: 'MIT', path }
  }

  test('holds every text, and the reason of a package without one', () => {
    const text = notices(
      [packed('with', { LICENSE: 'Permission is granted' }), packed('without', { 'index.js': '' })],
      { without: 'Stated in package.json.' },
    ).join('\n')
    expect(text).toContain('with 1.0.0 (MIT)\n\nPermission is granted')
    expect(text).toContain('without 1.0.0 (MIT)\n\nStated in package.json.')
  })

  test('fails on a package without a text or a reason, an empty file included', () => {
    const bare = [packed('bare', {}), packed('empty', { 'LICENSE.md': ' \n' })]
    expect(() => notices(bare, {})).toThrow('No licence text for: bare@1.0.0, empty@1.0.0')
  })

  test('fails when no package was found', () => {
    expect(() => notices([], {})).toThrow('No shipped packages')
  })
})

describe('licences of the native libraries', () => {
  const stored = join(import.meta.dirname, '../packaging/licences')
  // As Vite names them.
  const wasm = Object.keys(WASM_LIBRARIES).map((name) => `${name}-AbC_1-x.wasm`)

  test('has a text for every library of every WASM file, and for the packages without one', () => {
    const text = libraryNotices(wasm).join('\n')
    for (const words of ['Victor Derks', 'Universite catholique de Louvain', 'Independent JPEG Group', 'JPEG XL Project', 'Brotli', 'musl'])
      expect(text).toContain(words)
    const packages = Object.keys(PACKAGE_TEXTS).map((name) => ({ name, version: '1', licence: 'x', path: stored + '/..' }))
    expect(() => notices(packages, {})).not.toThrow()
  })

  test('fails on a WASM file with no libraries listed', () => {
    expect(() => libraryNotices(['newcodec-AbC.wasm'])).toThrow('No libraries listed for newcodec-AbC.wasm')
  })

  test('fails when the file of a library is missing', () => {
    const folder = mkdtempSync(join(tmpdir(), 'licences-'))
    for (const file of readdirSync(stored))
      if (file !== 'charls.txt') copyFileSync(join(stored, file), join(folder, file))
    expect(() => libraryNotices(wasm, folder)).toThrow('charls.txt')
    rmSync(folder, { recursive: true, force: true })
  })
})

describe('release', () => {
  test('takes the tag of the version, or none for a dry run', () => {
    expect(release('v1.2.0', '1.2.0')).toEqual({ version: '1.2.0', prerelease: false })
    expect(release('', '1.2.0')).toEqual({ version: '1.2.0', prerelease: false })
  })

  test('marks 0.x and a version with a suffix as a pre-release', () => {
    expect(release('v0.1.0', '0.1.0').prerelease).toBe(true)
    expect(release('v1.0.0-rc.1', '1.0.0-rc.1').prerelease).toBe(true)
  })

  test('refuses another tag', () => {
    for (const tag of ['v0.2.0', '0.1.0', 'v0.1.0-rc.1'])
      expect(() => release(tag, '0.1.0')).toThrow('is not v0.1.0')
  })

  const changelog = '# Changelog\n\n## [Unreleased]\n\n- next\n\n## [0.1.0] - 2027-01-02\n\n- first\n'

  test('begins the notes with the terms and the warning, then the version or the unreleased ones', () => {
    const text = notes(changelog, '0.1.0', 'Terms\n')
    expect(text).toMatch(/^Terms\n\nThe installers are not signed: Windows warns/)
    expect(text).toContain('\n\n- first\n')
    expect(notes(changelog, '0.2.0', 'Terms')).toContain('\n\n- next\n')
  })

  test('takes only the summary of a section that begins with one', () => {
    const text = notes('## [0.1.0]\n\nSummary\n\n### Added\n\n- detail\n', '0.1.0', 'Terms')
    expect(text).toContain('Summary')
    expect(text).not.toContain('detail')
  })

  test('refuses a changelog without notes', () => {
    expect(() => notes('# Changelog\n\n## [Unreleased]\n', '0.1.0', 'Terms')).toThrow('no notes for 0.1.0')
  })
})
