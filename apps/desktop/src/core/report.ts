// The summary as a document: its text, its fixed notices and what the page may ask to export. Every
// page of every export carries the notice, which no edit of the text can remove.
import { picture } from './analysis'
import { MAX_KEY_IMAGES, SLIDE_LABEL } from './summary'

export const TITLE = 'Imaging Summary'
export const NOTICE_HEAD = 'NON-DIAGNOSTIC REFERENCE ONLY — NOT FOR CLINICAL USE OR DIAGNOSIS.'
export const NOTICE_BODY =
  'This text is AI-generated and unverified. It may contain errors and must be checked by a ' +
  'qualified professional.'

const DISCLAIMER = `⚠️ EDUCATIONAL DISCLAIMER
==============================
This is AI-generated text for education, NOT a medical report.
What the AI wrote may be inaccurate, incomplete or misleading.
Do NOT use it for diagnosis, treatment or clinical decisions.
A qualified professional must check all of it.`

/** The text of a new summary. The measurement lines are made by the page, not by a model. */
export function summaryText(note: string, answer: string, measurements: string[]): string {
  const parts = [`${note}\n\n${answer.trim()}`]
  if (measurements.length)
    parts.push(
      `MANUAL MEASUREMENTS (APPROXIMATE)\n${'-'.repeat(30)}\n${measurements.join('\n')}`,
    )
  return [...parts, DISCLAIMER].join('\n\n')
}

/** The Observations tab of the summary window: each slide's full note. */
export function observationsText(
  note: string,
  observations: { label: string; text: string }[],
): string {
  const entries = observations.map(
    ({ label, text }) => `${label}:\n${note}\n\n${text.trim()}\n${'-'.repeat(30)}`,
  )
  return ['OBSERVATIONS SUMMARY', '='.repeat(50), '', ...entries].join('\n')
}

/** A line in capitals with a rule under it is a heading; the rule is part of it. */
export function headings(text: string): { line: string; heading: boolean }[] {
  const lines = text.split('\n')
  const out: { line: string; heading: boolean }[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const heading =
      /\p{Lu}/u.test(line) && !/\p{Ll}/u.test(line) && /^(-{3,}|={3,})\s*$/.test(lines[i + 1] ?? '')
    out.push({ line, heading })
    if (heading) i++
  }
  return out
}

/** Written from the right: the first letter is Hebrew, Arabic or of a related script. */
export const rightToLeft = (line: string) =>
  /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u.test(line)

export const formats = {
  pdf: { name: 'PDF', extension: 'pdf' },
  docx: { name: 'Word (DOCX)', extension: 'docx' },
  html: { name: 'HTML', extension: 'html' },
  txt: { name: 'Plain Text', extension: 'txt' },
} as const
export type Format = keyof typeof formats

export type KeyImage = { label: string; png: Uint8Array }
/** One thing on a page: a piece of a line of the text, or a key image by its place. */
export type Block = { text: string; dir?: 'rtl' | 'ltr' } | { image: number }

export const MAX_TEXT_LENGTH = 200_000
export const MAX_PAGES = 2000

/** What the page asks of the main process. It never names a path. */
export type ExportRequest =
  | { format: 'pdf'; pages: Block[][]; images: KeyImage[] }
  | { format: 'docx' | 'html'; text: string; images: KeyImage[] }
  | { format: 'txt'; text: string }

export type ExportResult =
  | { state: 'done'; path: string }
  | { state: 'cancelled' }
  | { state: 'failed'; reason: 'permission' | 'space' | 'missing' | 'other' }

/** The pages as the preview shows them. */
export type PrintRequest = { pages: Block[][]; images: KeyImage[]; landscape: boolean }
export type PrintResult = 'printed' | 'cancelled' | 'failed'

const only = (value: unknown, keys: string[]): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  Object.keys(value).every((key) => keys.includes(key))

const keyImages = (images: unknown): images is KeyImage[] =>
  Array.isArray(images) &&
  images.length <= MAX_KEY_IMAGES &&
  images.every(
    (image) =>
      only(image, ['label', 'png']) &&
      typeof image.label === 'string' &&
      SLIDE_LABEL.test(image.label) &&
      picture(image.png),
  )

function pageBlocks(pages: unknown, images: number): boolean {
  let length = 0
  return (
    Array.isArray(pages) &&
    pages.length > 0 &&
    pages.length <= MAX_PAGES &&
    pages.every(
      (page) =>
        Array.isArray(page) &&
        page.every((block: unknown) => {
          if (only(block, ['image']))
            return Number.isInteger(block.image) && (block.image as number) >= 0 && (block.image as number) < images
          return (
            only(block, ['text', 'dir']) &&
            typeof block.text === 'string' &&
            (block.dir === undefined || block.dir === 'rtl' || block.dir === 'ltr') &&
            (length += block.text.length) <= MAX_TEXT_LENGTH
          )
        }),
    )
  )
}

export function exportRequest(value: unknown): value is ExportRequest {
  if (typeof value !== 'object' || value === null) return false
  const { format } = value as Record<string, unknown>
  if (format === 'pdf')
    return (
      only(value, ['format', 'pages', 'images']) &&
      keyImages(value.images) &&
      pageBlocks(value.pages, value.images.length)
    )
  if (format !== 'docx' && format !== 'html' && format !== 'txt') return false
  return (
    only(value, format === 'txt' ? ['format', 'text'] : ['format', 'text', 'images']) &&
    typeof value.text === 'string' &&
    value.text.length <= MAX_TEXT_LENGTH &&
    (format === 'txt' || keyImages(value.images))
  )
}

export const printRequest = (value: unknown): value is PrintRequest =>
  only(value, ['pages', 'images', 'landscape']) &&
  typeof value.landscape === 'boolean' &&
  keyImages(value.images) &&
  pageBlocks(value.pages, value.images.length)
