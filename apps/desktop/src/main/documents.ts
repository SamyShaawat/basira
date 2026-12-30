// The summary as plain text, as HTML and as the pages of the PDF. Every word is escaped: what a
// model or a user wrote is never markup.
import {
  type Block,
  type KeyImage,
  NOTICE_BODY,
  NOTICE_HEAD,
  TITLE,
} from '../core/report'

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
/** Also drops the control characters that XML cannot hold. */
export const escaped = (text: string) =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\ud800-\udfff\ufffe\uffff]/gu, '')
    .replace(/[&<>"']/g, (character) => entities[character]!)

const rule = '='.repeat(72)
const notice = `${rule}\n${NOTICE_HEAD}\n${NOTICE_BODY}\n${rule}`

export const textDocument = (text: string) => `${notice}\n\n${text}\n\n${notice}\n`

export const dataUrl = (png: Uint8Array) => `data:image/png;base64,${Buffer.from(png).toString('base64')}`

const figure = ({ label, png }: KeyImage) =>
  `<figure><figcaption>${escaped(label)}</figcaption><img alt="${escaped(label)}" src="${dataUrl(png)}"></figure>`

/** No script, and nothing from anywhere but the file itself. */
const csp = "default-src 'none'; img-src data:; style-src 'unsafe-inline'"

const document = (style: string, body: string) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${TITLE}</title>
<style>
${style}
</style>
</head>
<body>
${body}
</body>
</html>
`

const style = `body { max-width: 800px; margin: 40px auto; padding: 20px; font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; }
h1 { color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px; }
.text { padding: 15px; border-radius: 5px; background: #f8f9fa; }
.text div { min-height: 1.6em; white-space: pre-wrap; overflow-wrap: anywhere; }
figure { margin: 16px 0; text-align: center; break-inside: avoid; }
img { max-width: 100%; max-height: 100mm; }
.legal-footer { margin-top: 36px; padding: 12px 14px; border: 2px solid #b31b1b; border-radius: 6px; color: #444; background: #fff5f5; font-size: 12px; line-height: 1.4; }
.legal-footer strong { color: #b31b1b; }
@media print {
  .legal-footer { position: fixed; right: 0; bottom: 0; left: 0; margin: 0; border-width: 1px 0 0; border-radius: 0; }
  body { padding-bottom: 90px; }
  figure:nth-of-type(2n + 1) { break-before: page; }
}`

export function htmlDocument(text: string, images: KeyImage[]): string {
  const lines = text.split('\n').map((line) => `<div dir="auto">${escaped(line)}</div>`)
  return document(
    style,
    `<h1>${TITLE}</h1>
<div class="text">
${lines.join('\n')}
</div>
${images.map(figure).join('\n')}
<div class="legal-footer"><strong>${NOTICE_HEAD}</strong><br>${NOTICE_BODY}</div>`,
  )
}

/** The page boxes of the PDF and of a print, each with the notice and its number. `css` is print.css. */
export function sheetDocument(
  pages: Block[][],
  images: KeyImage[],
  css: string,
  landscape = false,
): string {
  const block = (one: Block) =>
    'image' in one
      ? figure(images[one.image]!)
      : `<div class="line" dir="${one.dir ?? 'auto'}">${escaped(one.text)}</div>`
  const sheets = pages.map(
    (blocks, i) => `<section class="sheet${landscape ? ' landscape' : ''}">
${i ? '' : `<h1>${TITLE}</h1>`}
${blocks.map(block).join('\n')}
<footer><strong>${NOTICE_HEAD}</strong>${NOTICE_BODY}<span>Page ${i + 1}</span></footer>
</section>`,
  )
  return document(`@page { size: A4${landscape ? ' landscape' : ''}; margin: 0; }\nbody { margin: 0; }\n${css}`, sheets.join('\n'))
}
