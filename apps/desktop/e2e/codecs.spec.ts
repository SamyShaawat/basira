import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'vite'
import { appDir, expect, test } from './app'

const root = '1.2.840.10008.1.2'
const baseline = root + '.4.50'
const unsupported = root + '.4.100'
const syntaxes = [root, root + '.1', root + '.5', root + '.4.70', root + '.4.80', root + '.4.90', baseline]

function maxError(actual: string, reference: Buffer) {
  const pixels = Buffer.from(actual, 'base64')
  expect(pixels.length).toBe(256 * 256)
  expect(reference.length).toBe(pixels.length)
  return pixels.reduce((max, value, i) => Math.max(max, Math.abs(value - reference[i])), 0)
}

test('PT-11: render synthetic instances through dicom: under the app policy', async ({
  app, page, userData,
}) => {
  test.setTimeout(120_000)
  const folder = randomUUID()
  const outDir = join(appDir, 'out/renderer', folder)
  try {
    const setup = await Promise.allSettled([
      promisify(execFile)('uv', ['run', '--offline', '--python', '3.12', '--no-project',
        '--with-requirements', 'tools/phantom/codec-requirements.txt',
        'python', 'tools/phantom/make_codecs.py', userData], { cwd: join(appDir, '../..') }),
      build({
        // VTK imports an XML builder that extends EventEmitter in the browser.
        resolve: { alias: { events: 'events/' } },
        configFile: false, base: './', logLevel: 'warn', worker: { format: 'es' },
        build: {
          outDir, minify: false, assetsInlineLimit: 0,
          rolldownOptions: { input: join(appDir, 'e2e/codec-entry.ts'), output: { entryFileNames: 'codec.js' } },
        },
      }),
    ])
    for (const task of setup) {
      if (task.status === 'rejected') throw task.reason
    }
    const files: Record<string, string> = {}
    const urls: Record<string, string> = {}
    for (const uid of [...syntaxes, unsupported, 'corrupt']) {
      const url = 'dicom://instance/' + randomUUID()
      urls[uid] = url
      files[url] = uid === 'corrupt' ? 'AAAA' : await readFile(join(userData, uid + '.dcm'), 'base64')
    }
    await app.evaluate(({ protocol }, files) => {
      protocol.unhandle('dicom')
      protocol.handle('dicom', ({ method, url }) => {
        if (method !== 'GET' || !Object.hasOwn(files, url)) return new Response(null, { status: 404 })
        return new Response(Buffer.from(files[url], 'base64'), {
          headers: { 'access-control-allow-origin': 'app://baseerah', 'content-type': 'application/dicom' },
        })
      })
    }, files)
    await expect(page).toHaveTitle('Baseerah')
    const workers: string[] = []
    page.on('worker', (worker) => workers.push(worker.url()))
    const instances = new Set<string>()
    const wasm: string[] = []
    page.on('response', (response) => {
      if (response.url().startsWith('dicom:') && response.ok()) instances.add(response.url())
      if (response.url().endsWith('.wasm') && response.ok()) wasm.push(response.url())
    })
    // A document keeps its original protocol handlers until the next navigation.
    await page.reload()
    await page.addScriptTag({ type: 'module', url: `app://baseerah/${folder}/codec.js` })
    const decode = (uid: string) => page.evaluate((url) => window.decode(url), urls[uid])
    expect((await decode(unsupported)).error).toContain(unsupported)
    expect((await decode('corrupt')).error).toContain('RangeError')
    for (const uid of syntaxes) {
      const result = await decode(uid)
      expect(result.error, uid).toBeUndefined()
      expect(result.syntax).toBe(uid)
      const reference = await readFile(join(userData, uid === baseline ? 'baseline.raw' : 'original.raw'))
      const tolerance = uid === baseline ? 2 : 0
      expect(maxError(result.raw!, reference), `${uid} decoded`).toBeLessThanOrEqual(tolerance)
      expect(maxError(result.rendered!, reference), `${uid} canvas`).toBeLessThanOrEqual(tolerance)
    }
    expect(instances).toEqual(new Set(Object.keys(files)))
    expect(workers).toContainEqual(expect.stringContaining('/decodeImageFrameWorker-'))
    for (const codec of ['charls', 'openjpeg', 'libjpegturbo']) {
      expect(wasm).toContainEqual(expect.stringContaining('/' + codec))
    }
  } finally {
    await rm(outDir, { recursive: true, force: true })
  }
})
