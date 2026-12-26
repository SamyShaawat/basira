// All of Cornerstone is here. The page loads this module with its first study.
import { cache, Enums, imageLoader, init, RenderingEngine, type Types } from '@cornerstonejs/core'
import { init as initLoader } from '@cornerstonejs/dicom-image-loader'
import { Enums as MetadataEnums, utilities } from '@cornerstonejs/metadata'

init()
initLoader()
cache.setMaxCacheSize(1024 ** 3)

// Where the loader keeps the bytes of each file it read.
const FILES = MetadataEnums.MetadataModules.NATURALIZED

let engine: RenderingEngine | undefined
let viewport: Types.IStackViewport | undefined
let observer: ResizeObserver | undefined
/** The newest call of `show`; an older one must not draw. */
let latest = 0
/** How often the images were dropped. */
let dropped = 0

function destroy(): void {
  observer?.disconnect()
  engine?.destroy()
  engine = viewport = undefined
}

function mount(element: HTMLDivElement): Types.IStackViewport {
  destroy()
  const created = new RenderingEngine('basira')
  created.enableElement({
    viewportId: 'stack',
    element,
    type: Enums.ViewportType.STACK,
    // The colour of the image area around the image.
    defaultOptions: { background: [5 / 255, 8 / 255, 15 / 255] },
  })
  engine = created
  // Fitted again at each size: there is no zoom or pan yet to keep.
  observer = new ResizeObserver(() => {
    if (element.clientWidth && element.clientHeight) created.resize(true, false)
  })
  observer.observe(element)
  return (viewport = created.getViewport('stack') as Types.IStackViewport)
}

/**
 * Shows the first image of the series and returns its window. Returns nothing when a later
 * call, or `clear`, has overtaken this one.
 */
export async function show(element: HTMLDivElement, instances: string[]) {
  const turn = ++latest
  const study = dropped
  const imageIds = instances.map((id) => `wadouri:dicom://instance/${id}`)
  const first = imageIds[0]!
  let image: Types.IImage
  try {
    image = await imageLoader.loadAndCacheImage(first)
  } finally {
    // It was read after its study was closed: drop it too.
    if (study !== dropped) {
      if (cache.getImageLoadObject(first)) cache.removeImageLoadObject(first, { force: true })
      utilities.clearTypedCacheData(FILES, first)
    }
  }
  if (turn !== latest || !element.isConnected) return
  // Cornerstone draws what there is of too short pixel data, without an error.
  if (image.getPixelData().length < image.rows * image.columns * image.numberOfComponents!)
    throw new Error('The pixel data is too short')
  const target = viewport?.element === element ? viewport : mount(element)
  await target.setStack(imageIds)
  target.render()
  return { width: Number(image.windowWidth), center: Number(image.windowCenter) }
}

/** Removes the viewport and every image and file that is held. */
export function clear(): void {
  latest++
  dropped++
  destroy()
  cache.purgeCache()
  utilities.clearTypedCacheData(FILES)
}

/** What is still held of these instances. The end-to-end tests read it. */
export function held(instances: string[]) {
  return {
    bytes: cache.getCacheSize(),
    limit: cache.getMaxCacheSize(),
    images: instances.filter((id) => cache.getImageLoadObject(`wadouri:dicom://instance/${id}`))
      .length,
    files: instances.filter((id) => utilities.getCacheData(FILES, `wadouri:dicom://instance/${id}`))
      .length,
  }
}
