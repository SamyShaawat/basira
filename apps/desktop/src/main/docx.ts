// A small writer of a Word file: a ZIP of a few XML parts and the pictures.
import { crc32, deflateRawSync } from 'node:zlib'
import { type KeyImage, NOTICE_BODY, NOTICE_HEAD, rightToLeft, TITLE } from '../core/report'
import { escaped } from './documents'

/** A ZIP archive with every file deflated. */
export function zip(files: [name: string, content: string | Uint8Array][]): Buffer {
  const parts: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, content] of files) {
    const data = Buffer.from(content)
    const packed = deflateRawSync(data)
    const path = Buffer.from(name)
    // Version 2.0, names in UTF-8, deflated, on 1 January 1980: the file says nothing of its time.
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(0x0800, 2)
    common.writeUInt16LE(8, 4)
    common.writeUInt16LE(0x21, 8)
    common.writeUInt32LE(crc32(data), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(data.length, 18)
    common.writeUInt16LE(path.length, 22)
    const local = Buffer.alloc(4)
    local.writeUInt32LE(0x04034b50)
    const central = Buffer.alloc(6)
    central.writeUInt32LE(0x02014b50)
    central.writeUInt16LE(20, 4)
    const place = Buffer.alloc(14)
    place.writeUInt32LE(offset, 10)
    parts.push(local, common, path, packed)
    directory.push(central, common, place, path)
    offset += local.length + common.length + path.length + packed.length
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...parts, ...directory, end])
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml'
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`

type Look = { style?: string; bold?: boolean; color?: string; breakBefore?: boolean }

function paragraph(text: string, { style, bold, color, breakBefore }: Look = {}) {
  const rtl = rightToLeft(text)
  const of = (style ? `<w:pStyle w:val="${style}"/>` : '') +
    (breakBefore ? '<w:pageBreakBefore/>' : '') +
    (rtl ? '<w:bidi/>' : '')
  const run = (bold ? '<w:b/>' : '') +
    (color ? `<w:color w:val="${color}"/>` : '') +
    (rtl ? '<w:rtl/>' : '')
  return (
    `<w:p>${of && `<w:pPr>${of}</w:pPr>`}<w:r>${run && `<w:rPr>${run}</w:rPr>`}` +
    `<w:t xml:space="preserve">${escaped(text)}</w:t></w:r></w:p>`
  )
}

/** Sizes in EMU, 360000 to a centimetre: at most 16 cm wide and 10 cm high. */
function fitted(png: Uint8Array) {
  const header = Buffer.from(png.buffer, png.byteOffset, png.byteLength)
  // The width and height of a PNG are the first two numbers of its first chunk.
  const [width, height] =
    header.length >= 24 ? [header.readUInt32BE(16), header.readUInt32BE(20)] : [0, 0]
  if (!width || !height) return { cx: 3_600_000, cy: 3_600_000 }
  const scale = Math.min(5_760_000 / width, 3_600_000 / height)
  return { cx: Math.round(width * scale), cy: Math.round(height * scale) }
}

function drawing(png: Uint8Array, id: number) {
  const { cx, cy } = fitted(png)
  const size = `cx="${cx}" cy="${cy}"`
  return (
    `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent ${size}/>` +
    `<wp:docPr id="${id}" name="image${id}"/><a:graphic><a:graphicData uri="${DRAWING}/picture">` +
    `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="image${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="image${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  )
}

const style = (id: string, name: string, size: number, more = '') =>
  `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${more}` +
  `<w:rPr><w:sz w:val="${size}"/></w:rPr></w:style>`

export function wordDocument(text: string, images: KeyImage[]): Buffer {
  const pictures = images.flatMap(({ label, png }, i) => [
    // At most two on a page.
    paragraph(label, { breakBefore: i % 2 === 0 }),
    drawing(png, i + 1),
  ])
  const body = [
    paragraph(TITLE, { style: 'Title' }),
    ...text.split('\n').map((line) => paragraph(line)),
    ...pictures,
  ].join('')
  // A4 with margins of 2 cm, and the notice as the footer of every page.
  const page =
    '<w:sectPr><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1134" w:right="1134" w:bottom="1417" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>'
  const relation = (id: string, type: string, target: string) =>
    `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"/>`
  const relations = (list: string[]) =>
    xml(`<Relationships xmlns="${PACKAGE}/relationships">${list.join('')}</Relationships>`)
  const override = (part: string, type: string) =>
    `<Override PartName="/word/${part}.xml" ContentType="${WORD}.${type}+xml"/>`

  return zip([
    [
      '[Content_Types].xml',
      xml(
        `<Types xmlns="${PACKAGE}/content-types">` +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Default Extension="png" ContentType="image/png"/>' +
          override('document', 'document.main') +
          override('footer1', 'footer') +
          override('styles', 'styles') +
          '</Types>',
      ),
    ],
    ['_rels/.rels', relations([relation('document', 'officeDocument', 'word/document.xml')])],
    [
      'word/_rels/document.xml.rels',
      relations([
        relation('styles', 'styles', 'styles.xml'),
        relation('footer', 'footer', 'footer1.xml'),
        ...images.map((_, i) => relation(`image${i + 1}`, 'image', `media/image${i + 1}.png`)),
      ]),
    ],
    [
      'word/document.xml',
      xml(
        `<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${DRAWING}/wordprocessingDrawing" ` +
          `xmlns:a="${DRAWING}/main" xmlns:pic="${DRAWING}/picture"><w:body>${body}${page}</w:body></w:document>`,
      ),
    ],
    [
      'word/footer1.xml',
      xml(
        `<w:ftr xmlns:w="${W}">` +
          paragraph(NOTICE_HEAD, { style: 'Footer', bold: true, color: 'B31B1B' }) +
          paragraph(NOTICE_BODY, { style: 'Footer' }) +
          '</w:ftr>',
      ),
    ],
    [
      'word/styles.xml',
      xml(
        `<w:styles xmlns:w="${W}">` +
          style('Normal', 'Normal', 22) +
          style('Title', 'Title', 36, '<w:pPr><w:jc w:val="center"/></w:pPr>') +
          style('Footer', 'footer', 16) +
          '</w:styles>',
      ),
    ],
    ...images.map(({ png }, i): [string, Uint8Array] => [`word/media/image${i + 1}.png`, png]),
  ])
}
