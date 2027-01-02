// All of Cornerstone is here. The page loads this module with its first study.
import {
  cache,
  Enums,
  eventTarget,
  getWebWorkerManager,
  imageLoader,
  init,
  metaData,
  registerImageLoader,
  RenderingEngine,
  setCapabilityStorage,
  type Types,
  utilities as rendering,
} from '@cornerstonejs/core'
import { init as initLoader, wadouri } from '@cornerstonejs/dicom-image-loader'
import { Enums as MetadataEnums, utilities } from '@cornerstonejs/metadata'
import {
  type Calibration,
  calibrationOf,
  ellipse,
  type Image,
  type Point as ImagePoint,
  pointText,
  type RoiStats,
} from '../core/measure'
import { contentScore, type Field, fieldOf } from '../core/analysis'
import { settings } from './stored'

// One viewport needs one WebGL context. The default is 7, and a browser allows only 16 in all.
// DIAG: the candidate fix, switched on by the test.
if ((window as { diagFix?: boolean }).diagFix) {
  const kept = new Map<string, string>()
  setCapabilityStorage({
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
    keys: (prefix) => [...kept.keys()].filter((key) => key.startsWith(prefix)),
  })
}
// `debug` is there for the type only.
init({ debug: {}, rendering: { webGlContextCount: 1 } })
initLoader()
cache.setMaxCacheSize(1024 ** 3)

// Where the loader keeps the bytes of each file it read.
const FILES = MetadataEnums.MetadataModules.NATURALIZED
// What is left of a file goes with its image when the cache makes room.
eventTarget.addEventListener(Enums.Events.IMAGE_CACHE_IMAGE_REMOVED, (event: Event) =>
  utilities.clearTypedCacheData(FILES, (event as CustomEvent<{ imageId: string }>).detail.imageId),
)

// How long one try for an image may take. Long, because a slow disc must still get through.
const LIMIT = 30_000
// Why a load was given up. Only these are tried again.
const LATE = new Error('The image did not arrive in time')
const RESTARTED = new Error('The workers were restarted')
/** Gives up each load that is under way. */
const underWay = new Set<(reason: Error) => void>()

/**
 * Ends the decoding workers and makes new ones. Comlink never settles what was under way in an
 * ended worker, so every load is given up, and `read` asks again.
 */
function restartWorkers(): void {
  const manager = getWebWorkerManager()
  const { workerFn, instances } = manager.workerRegistry.dicomImageLoader!
  // Not `terminate` alone: after it the manager makes only one worker again.
  manager.terminate('dicomImageLoader')
  manager.registerWorker('dicomImageLoader', workerFn, {
    overwrite: true,
    maxWorkerInstances: instances.length,
  })
  // The pool still counts the decodes that will never end. At five it would start no other.
  const { numRequests } = manager.workerPoolManager as unknown as {
    numRequests: Record<string, number>
  }
  for (const type in numRequests) numRequests[type] = 0
  for (const giveUp of underWay) giveUp(RESTARTED)
}

/**
 * The loader's own promise with a time limit. The cache gets this one, so that what comes after
 * it was given up is neither cached nor drawn.
 */
function limited(imageId: string, made: Promise<unknown>): Promise<Types.IImage> {
  return new Promise((resolve, reject) => {
    let givenUp = false
    const settled = () => {
      clearTimeout(timer)
      underWay.delete(giveUp)
    }
    const giveUp = (reason: Error) => {
      givenUp = true
      settled()
      reject(reason)
    }
    const timer = setTimeout(() => {
      giveUp(LATE)
      restartWorkers()
    }, LIMIT)
    underWay.add(giveUp)
    void (made as Promise<Types.IImage>).then(resolve, reject).finally(() => {
      settled()
      // A late answer has put its file back. Nothing would drop it if no newer try holds it.
      if (givenUp && !cache.getImageLoadObject(imageId)) utilities.clearTypedCacheData(FILES, imageId)
    })
  })
}

registerImageLoader('wadouri', (imageId, options) => ({
  promise: limited(imageId, wadouri.loadImageFromNaturalizedMetadata(imageId, options).promise),
}))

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
/**
 * The thumbnail of each series, by its instances: it goes when its study does. With it the
 * default window it was made with.
 */
const thumbnails = new WeakMap<string[], [window: string, made: Promise<string>]>()
/** The end of the line of thumbnails, which are made one at a time. */
let queue: Promise<unknown> = Promise.resolve()

export type Voi = { width: number; center: number }
/** The window wanted for every image instead of its file's own. */
let wanted: Voi | undefined
/** The viewport holds a window set here, which it would keep for the next image. */
let overridden = false

function applyWindow(target: Types.IStackViewport): void {
  const image = cache.getImage(target.getCurrentImageId())
  if (!image || !(wanted || overridden || withoutWindow(image))) return
  overridden = true
  const { width, center } = wanted ?? {
    width: Number(image.windowWidth),
    center: Number(image.windowCenter),
  }
  target.setProperties({
    voiRange: rendering.windowLevel.toLowHighRange(width, center, image.voiLUTFunction),
  })
}

/** The picture as it is drawn now: which image, and where its points are on the canvas. */
export type View = {
  instance: string
  rows: number
  columns: number
  calibration: Calibration
  /** A colour image has no values to take statistics of. */
  colour: boolean
  /** The statistics of the oval region between two corners. */
  roi: (a: ImagePoint, b: ImagePoint) => RoiStats | undefined
  /** The position and value at a place of the canvas; nothing outside the image. */
  read: (at: Types.Point2) => string | undefined
  toCanvas: (point: ImagePoint) => Types.Point2
  toImage: (at: Types.Point2) => ImagePoint
}
let watcher: ((view: View) => void) | undefined
/** Ends the listener for the drawn images of the viewport. */
let listening: AbortController | undefined

/** Is told after each draw: another image, zoom, pan, Fit or size. */
export const watch = (listener: (view: View) => void) => void (watcher = listener)

/** What the file says, not Cornerstone's defaults: numbers or text, one value or several. */
const numbers = (value: unknown) => [value].flat().map(Number)
const fileOf = (imageId: string) =>
  utilities.getCacheData(FILES, imageId) as Record<string, unknown> | undefined

function calibration(imageId: string): Calibration {
  const file = fileOf(imageId)
  return calibrationOf(numbers(file?.PixelSpacing), numbers(file?.ImagerPixelSpacing))
}

/** The pixels of the image for core's statistics and pointer line, so that no value is rescaled twice. */
function values(image: Types.IImage, file: Record<string, unknown> | undefined): Image {
  const [slope] = numbers(file?.RescaleSlope)
  const [intercept] = numbers(file?.RescaleIntercept)
  const rescale = Number.isFinite(slope) && Number.isFinite(intercept) && slope !== 0
  const plane = {
    pixels: image.getPixelData(),
    components: image.numberOfComponents,
    rows: image.rows,
    columns: image.columns,
    modality: String(file?.Modality),
  }
  // As a rule the loader has rescaled the values while it decoded them.
  if (!image.preScale?.scaled) return { ...plane, slope, intercept }
  // On PET and dose images it may have multiplied them further: that is taken back.
  const { suvbw, doseGridScaling } = (image.preScale.scalingParameters ?? {}) as {
    suvbw?: number
    doseGridScaling?: number
  }
  const factor = suvbw || doseGridScaling || 1
  return { ...plane, factor, ...(rescale && { slope: 1, intercept: 0 }) }
}

function report(target: Types.IStackViewport): void {
  const image = target.getCornerstoneImage()
  const data = target.getImageData()?.imageData
  if (!image || !data) return
  // Our points have the centre of the first pixel at (0, 0), as the image data has. The
  // rendering without a GPU counts from the corner of that pixel.
  const half = target['useCPURendering'] ? 0.5 : 0
  const spacing = calibration(image.imageId)
  const file = fileOf(image.imageId)
  // Taken now: the viewport takes the place of the next image before it draws it. Nothing turns
  // an image, so its rows and columns lie along the canvas.
  const toWorld = (x: number, y: number) =>
    data.indexToWorld!([x + half, y + half, 0]) as Types.Point3
  const [left, top] = target.worldToCanvas(toWorld(0, 0))
  const [right, bottom] = target.worldToCanvas(toWorld(image.columns, image.rows))
  const dx = (right - left) / image.columns
  const dy = (bottom - top) / image.rows
  const toImage = ([x, y]: Types.Point2) => ({ x: (x - left) / dx, y: (y - top) / dy })
  watcher?.({
    instance: image.imageId.slice(toImageId('').length),
    rows: image.rows,
    columns: image.columns,
    calibration: spacing,
    colour: image.numberOfComponents > 1,
    roi: (a, b) => ellipse(values(image, file), a, b, spacing),
    read: (at) => pointText(values(image, file), toImage(at)),
    toCanvas: ({ x, y }) => [left + x * dx, top + y * dy],
    toImage,
  })
}

function destroy(): void {
  listening?.abort()
  observer?.disconnect()
  // The engine stays: `destroy` leaves its WebGL context to the garbage collector.
  if (viewport) engine!.disableElement('stack')
  viewport = mounted = undefined
  overridden = false
}

function mount(element: HTMLDivElement): Types.IStackViewport {
  destroy()
  const created = (engine ??= new RenderingEngine('basira'))
  created.enableElement({
    viewportId: 'stack',
    element,
    type: Enums.ViewportType.STACK,
    // The colour of the image area around the image.
    defaultOptions: { background: [5 / 255, 8 / 255, 15 / 255] },
  })
  // Fitted again at each size. The point in the middle and the zoom, relative to the fit, stay.
  observer = new ResizeObserver(() => {
    if (!element.clientWidth || !element.clientHeight) return
    const target = viewport!
    if (!mounted) return created.resize(true, false)
    const zoom = target.getZoom()
    const { focalPoint, position } = target.getCamera()
    created.resize(true, false)
    target.setCamera({ focalPoint, position })
    target.setZoom(zoom)
    target.render()
  })
  observer.observe(element)
  const target = created.getViewport<Types.IStackViewport>('stack')
  listening = new AbortController()
  element.addEventListener(Enums.Events.IMAGE_RENDERED, () => report(target), {
    signal: listening.signal,
  })
  return (viewport = target)
}

const toImageId = (instance: string) => `wadouri:dicom://instance/${instance}`

/** A greyscale CT image whose file gives no usable window: it takes the one of the settings. */
function withoutWindow(image: Types.IImage): boolean {
  const { imageId, color, voiLUT } = image
  if (color || voiLUT || fileOf(imageId)?.Modality !== 'CT') return false
  const voi = metaData.get(MetadataEnums.MetadataModules.VOI_LUT, imageId) as
    | { windowCenter?: unknown; windowWidth?: unknown }
    | undefined
  const [center] = numbers(voi?.windowCenter)
  const [width] = numbers(voi?.windowWidth)
  return !(Number.isFinite(center) && width! > 0)
}

/** Asks for the image, and once more if it did not arrive in time. */
async function load(imageId: string, study: number): Promise<Types.IImage> {
  for (let late = 0; ; ) {
    const asking = imageLoader.loadAndCacheImage(imageId)
    try {
      return await asking
    } catch (error) {
      if (error !== LATE && error !== RESTARTED) throw error
      // The cache lets go of it a moment later. Another read may have asked anew already.
      if (cache.getImageLoadObject(imageId)?.promise === asking) forget(imageId)
      // A try lost to a restart for another image does not count.
      if (error === LATE) late++
      if (late === 2 || study !== dropped) throw error
    }
  }
}

/** The decoded image, from the cache or from its file. */
async function read(imageId: string): Promise<Types.IImage> {
  const study = dropped
  try {
    const image = await load(imageId, study)
    // The pixels are decoded: the bytes of the file are not needed any more. What describes
    // the image stays, because the viewport asks for it at each draw.
    const file = utilities.getCacheData(FILES, imageId) as Record<string, unknown> | undefined
    for (const key of ['PixelData', 'FloatPixelData', 'DoubleFloatPixelData']) delete file?.[key]
    // At each read, also from the cache: the setting may have changed.
    if (withoutWindow(image)) {
      const { width, center } = settings()
      Object.assign(image, { windowWidth: width, windowCenter: center })
    }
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
  if (image.getPixelData().length < image.rows * image.columns * image.numberOfComponents)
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
  // Another series starts fitted, also one that was on the screen before.
  if (instances !== asked) reading = mounted = undefined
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
    // A new stack takes over the zoom and pan of the old one.
    target.resetCamera()
    mounted = instances
  }
  applyWindow(target)
  target.render()
  void readAhead(imageIds, index, turn)
  return { width: Number(image.windowWidth), center: Number(image.windowCenter) }
}

/** Sets the window of the image on the screen and of those after it; none is the file's own. */
export function setWindow(voi?: Voi): void {
  wanted = voi
  if (!viewport) return
  applyWindow(viewport)
  viewport.render()
}

/** From the 1st to the 99th percentile of the values of the image on the screen. */
export function autoWindow(): Voi {
  const image = cache.getImage(viewport!.getCurrentImageId())!
  const values = Float64Array.from(image.getPixelData())
  // The loader rescales most images while it decodes them.
  if (!image.preScale?.scaled)
    values.forEach((value, i) => (values[i] = value * image.slope + image.intercept))
  values.sort()
  const at = (share: number) => values[Math.round(share * (values.length - 1))]!
  const [low, high] = [at(0.01), at(0.99)]
  return { width: high - low + 1, center: (low + high + 1) / 2 }
}

type Point = Types.Point2

/** Moves the image so that its point under `from` comes under `to`. */
function shift(target: Types.IStackViewport, from: Point, to: Point): void {
  const [a, b] = [target.canvasToWorld(from), target.canvasToWorld(to)]
  const { focalPoint, position } = target.getCamera()
  const move = (p: Types.Point3) => p.map((x, i) => x + a[i]! - b[i]!) as Types.Point3
  target.setCamera({ focalPoint: move(focalPoint!), position: move(position!) })
  target.render()
}

export const pan = (from: Point, to: Point) => viewport && shift(viewport, from, to)

/** Zooms around a point of the canvas, between a tenth and twenty times the fit. */
export function zoom(factor: number, at: Point): void {
  if (!viewport) return
  const under = viewport.canvasToWorld(at)
  viewport.setZoom(Math.min(20, Math.max(0.1, viewport.getZoom() * factor)))
  shift(viewport, viewport.worldToCanvas(under), at)
}

/** The whole image, centred. */
export function fit(): void {
  viewport?.resetCamera()
  viewport?.render()
}

/** The longer side of a thumbnail: twice its box, so that it is sharp on a scaled screen. */
const THUMB = 72

/**
 * The image as the viewer draws it, with square pixels and its longest side as asked. Without
 * `enlarge` it keeps its size or gets smaller, in both directions.
 */
function picture(image: Types.IImage, longest: number, enlarge: boolean, voi?: Voi) {
  const { data, width, height } = rendering.renderToImageDataCPU(
    // A window of the screen counts, not the table of the file.
    voi ? { ...image, voiLUT: undefined } : image,
    voi && { viewport: { voi: { windowWidth: voi.width, windowCenter: voi.center } } },
  )
  const full = Object.assign(document.createElement('canvas'), { width, height })
  full.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
  const spacing = [image.columnPixelSpacing || 1, image.rowPixelSpacing || 1] as const
  const across = image.columns * spacing[0]
  const down = image.rows * spacing[1]
  const fit = longest / Math.max(across, down)
  const scale = enlarge ? fit : Math.min(fit, 1 / Math.max(...spacing))
  const small = Object.assign(document.createElement('canvas'), {
    width: Math.max(1, Math.round(across * scale)),
    height: Math.max(1, Math.round(down * scale)),
  })
  const context = small.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(full, 0, 0, small.width, small.height)
  return small
}

/** Reads an image after whatever the viewer is waiting for, and makes something of it. */
async function use<T>(
  instance: string,
  study: number,
  make: (image: Types.IImage) => T | Promise<T>,
): Promise<T> {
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
    if (study !== dropped) throw new Error('The study is closed')
    complete(image)
    return await make(image)
  } finally {
    // Only the small picture is kept, unless the viewer holds the image.
    if (!had && !asked?.includes(instance)) forget(imageId)
  }
}

/** The thumbnail of a series. */
export function thumbnail(instances: string[]): Promise<string> {
  const { width, center } = settings()
  const window = `${width}/${center}`
  const had = thumbnails.get(instances)
  if (had?.[0] === window) return had[1]
  const study = dropped
  // ponytail: in the order asked for, also for rows scrolled past meanwhile.
  const middle = instances[Math.floor(instances.length / 2)]!
  const made = queue.then(() =>
    use(middle, study, (image) => picture(image, THUMB, true).toDataURL()),
  )
  queue = made.catch(() => {})
  thumbnails.set(instances, [window, made])
  return made
}

/**
 * One image as the bytes of a PNG: the whole of it, without overlay or drawings, in the window
 * given or else in its own; with the real size it shows, where the image is calibrated. Nothing
 * where its content score is below the threshold.
 */
export function png(
  instance: string,
  longest: number,
  voi?: Voi,
  threshold?: number,
): Promise<{ bytes: Uint8Array; field?: Field } | undefined> {
  return use(instance, dropped, async (image) => {
    if (threshold !== undefined) {
      const small = picture(image, 64, false, voi)
      const { data } = small.getContext('2d')!.getImageData(0, 0, small.width, small.height)
      if (contentScore(data) < threshold) return
    }
    const canvas = picture(image, longest, false, voi)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    if (!blob) throw new Error('The picture cannot be made')
    const field = fieldOf(calibration(image.imageId), image.columns, image.rows)
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ...(field && { field }) }
  })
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
