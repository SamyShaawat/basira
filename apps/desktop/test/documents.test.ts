import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { htmlDocument, sheetDocument, textDocument } from '../src/main/documents'
import { wordDocument, zip } from '../src/main/docx'
import { save } from '../src/main/export'
import { unzip, wellFormed } from '../e2e/files'

vi.mock('electron', () => ({}))

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADklEQVR4nGNgYGD4DwYADQQC/pl6J0QAAAAASUVORK5CYII=',
  'base64',
)
const images = [1, 2, 3].map((n) => ({ label: `Slide ${n}`, png }))
const hostile = `<script>alert("x")</script> & 'y' \u0001\nمرحبا\n胸部の画像`
const notice = 'NON-DIAGNOSTIC REFERENCE ONLY — NOT FOR CLINICAL USE OR DIAGNOSIS.'

it('puts the notice at the top and the end of a text', () => {
  const text = textDocument('body')
  expect(text.indexOf(notice)).toBeLessThan(text.indexOf('body'))
  expect(text.lastIndexOf(notice)).toBeGreaterThan(text.indexOf('body'))
})

it('escapes everything in HTML, which has a strict policy, no script and the notice', () => {
  const html = htmlDocument(hostile, images)
  expect(html).not.toContain('<script')
  expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39; </div>')
  expect(html).toContain(`content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"`)
  expect(html).toContain('<div dir="auto">مرحبا</div>')
  expect(html).toContain(notice)
  expect(html.match(/<img /g)).toHaveLength(3)
})

it('draws one sheet a page, each with the notice and its number, the title on the first', () => {
  const html = sheetDocument([[{ text: '<b>' }], [{ text: 'x', dir: 'rtl' }, { image: 1 }]], images, '')
  expect(html.match(/<section class="sheet">/g)).toHaveLength(2)
  expect(html.split(notice)).toHaveLength(3)
  expect(html).toContain('Page 2')
  expect(html.match(/<h1>/g)).toHaveLength(1)
  expect(html).toContain('<div class="line" dir="rtl">x</div>')
  expect(html).toContain('&lt;b&gt;')
  expect(html).toContain('<figcaption>Slide 2</figcaption>')
})

it('draws landscape sheets on landscape paper', () => {
  const html = sheetDocument([[{ text: 'a' }]], images, '', true)
  expect(html).toContain('<section class="sheet landscape">')
  expect(html).toContain('@page { size: A4 landscape; margin: 0; }')
})

it('writes a ZIP that another reader opens', () => {
  const files = unzip(zip([['a.txt', 'é'], ['b/c.bin', png]]))
  expect([...files.keys()]).toEqual(['a.txt', 'b/c.bin'])
  expect(files.get('a.txt')!.toString()).toBe('é')
  expect(files.get('b/c.bin')).toEqual(png)
})

it('writes a Word file with well formed parts, a real footer and the pictures', () => {
  const files = unzip(wordDocument(hostile, images))
  for (const [name, content] of files)
    if (/\.(xml|rels)$/.test(name)) wellFormed(content.toString())
  const document = files.get('word/document.xml')!.toString()
  expect(document).toContain('&lt;script&gt;')
  expect(document).toContain('<w:bidi/>')
  expect(document).toContain('胸部の画像')
  expect(document).toContain('<w:footerReference w:type="default" r:id="footer"/>')
  expect(document.match(/<w:pageBreakBefore\/>/g)).toHaveLength(2)
  // 2 by 1 pixels: as wide as allowed, and half as high.
  expect(document).toContain('cx="5760000" cy="2880000"')
  expect(files.get('word/footer1.xml')!.toString()).toContain(notice)
  expect(files.get('word/media/image3.png')).toEqual(png)
})

it('saves beside the file and renames, and leaves nothing and keeps the old one when it fails', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'save-'))
  const path = join(folder, 'a.txt')
  await writeFile(path, 'old')
  await save(path, 'new')
  expect(await readFile(path, 'utf8')).toBe('new')
  // A folder in the way: the rename fails.
  await mkdir(join(folder, 'b.txt', 'inside'), { recursive: true })
  await expect(save(join(folder, 'b.txt'), 'x')).rejects.toThrow()
  expect(await readdir(folder)).toEqual(['a.txt', 'b.txt'])
  await rm(folder, { recursive: true })
})
