import { imageLoader, init, metaData, utilities } from '@cornerstonejs/core'
import { init as initDicom } from '@cornerstonejs/dicom-image-loader'

init()
initDicom({ maxWebWorkers: 1 })

async function decode(url: string) {
  try {
    const image = await imageLoader.loadImage('wadouri:' + url)
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    await utilities.renderToCanvasCPU(canvas, image)
    const rgba = canvas.getContext('2d')!.getImageData(0, 0, image.width, image.height).data
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i] !== rgba[i+1] || rgba[i] !== rgba[i+2] || rgba[i+3] !== 255)
        throw new Error('Expected opaque grayscale')
    }
    const encode = (pixels: ArrayLike<number>) => btoa(Array.from(pixels, (value) => String.fromCharCode(value)).join(''))
    return {
      syntax: metaData.get('transferSyntax', image.imageId).transferSyntaxUID,
      raw: encode(image.getPixelData()),
      rendered: encode(rgba.filter((_, index) => index % 4 === 0)),
    }
  } catch (failure) {
    const reason = (failure as { error?: unknown }).error ?? failure
    return { error: String(reason) }
  }
}

declare global {
  interface Window {
    decode: typeof decode
  }
}
window.decode = decode
