// The pages of a summary as this window measures them, with the page box of the PDF.
import { paginate, SHEET, sheets } from '../core/pages'
import '../core/print.css'
import type { Block } from '../core/report'

export function measurePages(text: string, images: number, landscape = false): Block[][] {
  const sheet = document.body.appendChild(document.createElement('div'))
  sheet.className = `sheet${landscape ? ' landscape' : ''} measure`
  const { room } = sheets[landscape ? 'landscape' : 'portrait']
  const line = sheet.appendChild(document.createElement('div'))
  line.className = 'line'
  try {
    return paginate(text, images, {
      room: (page) => room - (page ? 0 : SHEET.title),
      image: SHEET.image,
      measure: (piece, dir) => {
        line.dir = dir ?? 'auto'
        line.textContent = piece
        return line.getBoundingClientRect().height
      },
    })
  } finally {
    sheet.remove()
  }
}
