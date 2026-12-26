// Rebuilds icon.png and icon.ico from the SVG sources with Electron's Chromium, in a hidden
// window: `pnpm --filter desktop icons`.
import { app, BrowserWindow } from 'electron'
import { Buffer } from 'node:buffer'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const file = (name) => join(import.meta.dirname, name)
const sizes = [16, 24, 32, 48, 64, 128, 256]
// Below this size the small drawing is used: thicker shapes, less detail.
const smallBelow = 48

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('about:blank')

  const render = async (size) => {
    const svg = readFileSync(file(size < smallBelow ? 'icon-small.svg' : 'icon.svg'))
    const url = await window.webContents.executeJavaScript(`(async () => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,${svg.toString('base64')}'
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: ${size}, height: ${size} })
      canvas.getContext('2d').drawImage(image, 0, 0, ${size}, ${size})
      return canvas.toDataURL('image/png')
    })()`)
    return Buffer.from(url.split(',')[1], 'base64')
  }

  writeFileSync(file('icon.png'), await render(512))

  // An .ico is a directory of entries followed by the images, which may be PNG files.
  const images = []
  for (const size of sizes) images.push(await render(size))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i
    header.writeUInt8(size % 256, at) // 0 means 256
    header.writeUInt8(size % 256, at + 1)
    header.writeUInt16LE(1, at + 4) // planes
    header.writeUInt16LE(32, at + 6) // bits per pixel
    header.writeUInt32LE(images[i].length, at + 8)
    header.writeUInt32LE(offset, at + 12)
    offset += images[i].length
  })
  writeFileSync(file('icon.ico'), Buffer.concat([header, ...images]))
  app.quit()
})
