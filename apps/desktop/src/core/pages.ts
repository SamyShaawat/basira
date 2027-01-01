// The pages of a printed summary, from measured heights. The PDF is made of these page boxes, so
// whatever else draws them shows the same pages.
import { type Block, rightToLeft } from './report'

export type Sizes = {
  /** The height for blocks on the page with this number, from 0. */
  room: (page: number) => number
  image: number
  /** The height of one line of the text, wrapped to the page's width. */
  measure: (text: string, dir?: 'rtl' | 'ltr') => number
}

const IMAGES_A_PAGE = 2
/** The blocks' heights in CSS pixels, as print.css has them. */
export const SHEET = { title: 48, image: 400 }
const MM = 96 / 25.4
/** The page boxes of print.css, and the height for blocks on them: without the margins and foot. */
export const sheets = {
  portrait: { width: 210 * MM, height: 296.6 * MM, room: 940 },
  landscape: { width: 297 * MM, height: 209.6 * MM, room: 610 },
}

const pieces = (text: string, granularity: 'word' | 'grapheme') =>
  Array.from(new Intl.Segmenter(undefined, { granularity }).segment(text), (part) => part.segment)

/** How many of the parts, from the start, fit in the height. */
function fitting(parts: string[], height: number, measure: (text: string) => number): number {
  let [low, high] = [0, parts.length]
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (measure(parts.slice(0, middle).join('')) <= height) low = middle
    else high = middle - 1
  }
  return low
}

export function paginate(text: string, images: number, { room, image, measure }: Sizes): Block[][] {
  const pages: Block[][] = [[]]
  let used = 0
  const page = () => pages.at(-1)!
  const left = () => room(pages.length - 1) - used
  const turn = () => {
    pages.push([])
    used = 0
  }
  for (const line of text.split('\n')) {
    // A piece of a line that goes over two pages keeps the direction of the whole line.
    let dir: 'rtl' | 'ltr' | undefined
    let rest = line
    for (;;) {
      const height = measure(rest || ' ', dir)
      if (height <= left()) {
        page().push({ text: rest, ...(dir && { dir }) })
        used += height
        break
      }
      dir = rightToLeft(line) ? 'rtl' : 'ltr'
      const size = (part: string) => measure(part, dir)
      let parts = pieces(rest, 'word')
      let count = fitting(parts, left(), size)
      // A word that is longer than a whole page is cut between characters.
      if (!count && !used) {
        parts = pieces(rest, 'grapheme')
        count = Math.max(1, fitting(parts, left(), size))
      }
      if (count) {
        page().push({ text: parts.slice(0, count).join(''), dir })
        rest = parts.slice(count).join('')
      }
      turn()
      if (!rest) break
    }
  }
  for (let index = 0; index < images; index++) {
    const here = page().filter((block) => 'image' in block).length
    if (here >= IMAGES_A_PAGE || (image > left() && page().length)) turn()
    page().push({ image: index })
    used += image
  }
  return pages
}
