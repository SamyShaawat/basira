// All of Cornerstone is here. The page loads this module with its first study.
import {
  cache,
  Enums,
  eventTarget,
  imageLoader,
  init,
  RenderingEngine,
  type Types,
  utilities as rendering,
} from '@cornerstonejs/core'
import { init as initLoader } from '@cornerstonejs/dicom-image-loader'
import { Enums as MetadataEnums, utilities } from '@cornerstonejs/metadata'

init()
initLoader()
cache.setMaxCacheSize(1024 ** 3)

// Where the loader keeps the bytes of each file it read.
const FILES = MetadataEnums.MetadataModules.NATURALIZED
// What is left of a file goes with its image when the cache makes room.
eventTarget.addEventListener(Enums.Events.IMAGE_CACHE_IMAGE_REMOVED, (event: Event) =>
  utilities.clearTypedCacheData(FILES, (event as CustomEvent<{ imageId: string }>).detail.imageId),
)

let engine: RenderingEngine | undefined
let viewport: Types.IStackViewport | undefined
let observer: ResizeObserver | undefined
/** The series of the newest call of `show`, and the series the viewport has as its stack. */
let asked: string[] | undefined
let mounted: string[] | undefined
/** The file that is being read for the viewer. */
let reading: Promise<void> | undefined
/** The newest call of `show`; an older one must not draw. */
let latest = 0
/** How often the images were dropped. */
let dropped = 0
/** The thumbnail of each series, by its instances: it goes when its study does. */
const thumbnails = new WeakMap<string[], Promise<string>>()
/** The end of the line of thumbnails, which are made one at a time. */
let queue: Promise<unknown> = Promise.resolve()

function destroy(): void {
  observer?.disconnect()
  engine?.destroy()
  engine = viewport = mounted = undefined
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

const toImageId = (instance: string) => `wadouri:dicom://instance/${instance}`

/** The decoded image, from the cache or from its file. */
async function read(imageId: string): Promise<Types.IImage> {
  const study = dropped
  try {
    const image = await imageLoader.loadAndCacheImage(imageId)
    // The pixels are decoded: the bytes of the file are not needed any more. What describes
    // the image stays, because the viewport asks for it at each draw.
    const file = utilities.getCacheData(FILES, imageId) as Record<string, unknown> | undefined
    for (const key of ['PixelData', 'FloatPixelData', 'DoubleFloatPixelData']) delete file?.[key]
    return image
  } catch (error) {
    utilities.clearTypedCacheData(FILES, imageId)
    throw error
  } finally {
    // It was read after its study was closed: drop it too.
    if (study !== dropped) forget(imageId)
  }
}

/** Drops what is held of one image. */
function forget(imageId: string): void {
  if (cache.getImageLoadObject(imageId)) cache.removeImageLoadObject(imageId, { force: true })
  utilities.clearTypedCacheData(FILES, imageId)
}

/** Cornerstone draws what there is of too short pixel data, without an error. */
function complete(image: Types.IImage): void {
  if (image.getPixelData().length < image.rows * image.columns * image.numberOfComponents!)
    throw new Error('The pixel data is too short')
}

/**
 * Reads the rest of the series, nearest first, until a newer call or a full cache. Each image
 * is touched, and the cache drops the longest untouched first: never one nearer than the next.
 */
async function readAhead(imageIds: string[], index: number, turn: number): Promise<void> {
  let total = 0
  for (let step = 0; step < 2 * imageIds.length; step++) {
    // 0, +1, -1, +2, -2...
    const imageId = imageIds[index + (step % 2 ? (step + 1) / 2 : -step / 2)]
    if (!imageId) continue
    const image = await read(imageId).catch(() => undefined)
    if (turn !== latest) return
    if (!image) continue
    total += image.sizeInBytes
    // ponytail: takes the next image to be as large as this one.
    if (total + image.sizeInBytes > cache.getMaxCacheSize()) return
  }
}

/**
 * Shows one image of the series and returns its window. Returns nothing when a later call,
 * or `clear`, has overtaken this one.
 */
export async function show(element: HTMLDivElement, instances: string[], index: number) {
  const turn = ++latest
  const imageIds = instances.map(toImageId)
  const imageId = imageIds[index]!
  if (instances !== asked) reading = undefined
  asked = instances
  // One file at a time is read for the viewer: images passed over meanwhile are not read.
  while (reading && !cache.isLoaded(imageId)) {
    await reading
    if (turn !== latest) return
  }
  const load = read(imageId)
  if (!cache.isLoaded(imageId)) {
    const done = () => {
      if (reading === settled) reading = undefined
    }
    const settled: Promise<void> = load.then(done, done)
    reading = settled
  }
  const image = await load
  if (turn !== latest || !element.isConnected) return
  complete(image)
  const target = viewport?.element === element ? viewport : mount(element)
  if (mounted === instances) await target.setImageIdIndex(index)
  else {
    await target.setStack(imageIds, index)
    mounted = instances
  }
  target.render()
  void readAhead(imageIds, index, turn)
  return { width: Number(image.windowWidth), center: Number(image.windowCenter) }
}

/** The longer side of a thumbnail: twice its box, so that it is sharp on a scaled screen. */
const THUMB = 72

/** The image as the viewer draws it, small and with square pixels, as a data: address. */
function shrink(image: Types.IImage): string {
  const { data, width, height } = rendering.renderToImageDataCPU(image)
  const full = Object.assign(document.createElement('canvas'), { width, height })
  full.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
  const across = image.columns * (image.columnPixelSpacing || 1)
  const down = image.rows * (image.rowPixelSpacing || 1)
  const scale = THUMB / Math.max(across, down)
  const small = Object.assign(document.createElement('canvas'), {
    width: Math.max(1, Math.round(across * scale)),
    height: Math.max(1, Math.round(down * scale)),
  })
  const context = small.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(full, 0, 0, small.width, small.height)
  return small.toDataURL()
}

/** Reads and draws the middle image, after whatever the viewer is waiting for. */
async function draw(instance: string, study: number): Promise<string> {
  while (reading) {
    await reading
    // The viewer goes on first, and may ask for its next file.
    await new Promise((done) => setTimeout(done))
  }
  if (study !== dropped) throw new Error('The study is closed')
  const imageId = toImageId(instance)
  const had = cache.isLoaded(imageId)
  try {
    const image = await read(imageId)
    complete(image)
    return shrink(image)
  } finally {
    // Only the small picture is kept, unless the viewer holds the image.
    if (!had && !asked?.includes(instance)) forget(imageId)
  }
}

/** The thumbnail of a series. */
export function thumbnail(instances: string[]): Promise<string> {
  let made = thumbnails.get(instances)
  if (!made) {
    const study = dropped
    // ponytail: in the order asked for, also for rows scrolled past meanwhile.
    made = queue.then(() => draw(instances[Math.floor(instances.length / 2)]!, study))
    queue = made.catch(() => {})
    thumbnails.set(instances, made)
  }
  return made
}

/** Removes the viewport and every image and file that is held. */
export function clear(): void {
  latest++
  dropped++
  asked = reading = undefined
  // A file of the closed study that never comes must not hold up the next one.
  queue = Promise.resolve()
  destroy()
  cache.purgeCache()
  utilities.clearTypedCacheData(FILES)
}

/** The memory the values of a file are views of, or are. */
function buffers(value: unknown, found = new Set<ArrayBufferLike>(), seen = new Set<unknown>()) {
  if (ArrayBuffer.isView(value)) found.add(value.buffer)
  else if (value instanceof ArrayBuffer) found.add(value)
  else if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value)
    for (const inner of Object.values(value)) buffers(inner, found, seen)
  }
  return found
}

/** What is still held of these instances. The end-to-end tests read it. */
export function held(instances: string[]) {
  const imageIds = instances.map(toImageId)
  const files = imageIds.map((id) => utilities.getCacheData(FILES, id)).filter(Boolean)
  return {
    bytes: cache.getCacheSize(),
    limit: cache.getMaxCacheSize(),
    images: imageIds.filter((id) => cache.getImageLoadObject(id)).length,
    files: files.length,
    fileBytes: [...buffers(files)].reduce((sum, buffer) => sum + buffer.byteLength, 0),
  }
}

/** Lets the end-to-end tests fill the cache without gigabytes. */
export const setLimit = (bytes: number) => cache.setMaxCacheSize(bytes)
