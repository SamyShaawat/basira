// Writes every synthetic folder that a scene of the chapter videos names (sets.json) into one
// folder outside the repository. Run with Node 24: node tools/video/make_data.ts OUT [SET ...]
// Everything is computed: no patient, no name, no file from elsewhere.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dicom, dicomdir, type Fields } from '../../apps/desktop/test/dicom.ts'
import NAMES from './sets.json' with { type: 'json' }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
/** Stands in a folder this script made, which it may therefore replace. */
export const MARKER = 'made-for-the-basira-videos.txt'

const SIZE = 256
const MM = 0.8

type Pixel = (x: number, y: number) => number
const image = (pixel: Pixel, columns = SIZE, rows = SIZE): number[] =>
  Array.from({ length: rows * columns }, (_, i) => pixel(i % columns, Math.floor(i / columns)))

const disc = (x: number, y: number, radius: number, cx = SIZE / 2, cy = SIZE / 2) => (x - cx) ** 2 + (y - cy) ** 2 < radius ** 2
/** A body-like round shape with two darker ovals, grey levels around `level`. */
const shape = (level: number, n = 0): Pixel => (x, y) => {
  if (!disc(x, y, 100)) return 0
  if (disc(x, y, 22 + n, 95, 120) || disc(x, y, 30 - n, 160, 128)) return level / 4
  return level + ((x ^ y) % 16)
}

/** Blocky capitals, 5 by 7, for text that is part of the picture. */
const FONT: Record<string, string> = {
  C: '01110 10001 10000 10000 10000 10001 01110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  N: '10001 11001 10101 10101 10011 10001 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
}
const written = (text: string, left: number, top: number, scale: number, under: Pixel): Pixel => (x, y) => {
  const column = Math.floor((x - left) / scale)
  const row = Math.floor((y - top) / scale)
  const glyph = FONT[text[Math.floor(column / 6)] ?? ' ']
  const on = column >= 0 && row >= 0 && row < 7 && glyph?.split(' ')[row]?.[column % 6] === '1'
  return on ? 4000 : under(x, y)
}

const plain = (name: string, study: number, more: Fields = {}): Fields => ({
  studyUid: `1.2.826.0.1.3680043.10.999.1.${study}`,
  seriesUid: `1.2.826.0.1.3680043.10.999.1.${study}.1`,
  studyDescription: `${name} (synthetic)`,
  seriesDescription: name,
  patient: 'SYNTHETIC^PHANTOM',
  patientId: 'SYNTHETIC',
  seriesNumber: 1,
  instanceNumber: 1,
  rows: SIZE,
  columns: SIZE,
  spacing: [MM, MM],
  center: [1000],
  width: [2000],
  values: image(shape(1000)),
  ...more,
})
/** Series `number` of the study of `fields`. */
const series = (fields: Fields, number: number, description: string, more: Fields): Fields => ({
  ...fields,
  seriesUid: `${fields.studyUid}.${number}`,
  seriesNumber: number,
  seriesDescription: description,
  ...more,
})

type Files = Record<string, Buffer | string>
const stack = (fields: Fields, count: number, more: (n: number) => Fields = (n) => ({ values: image(shape(1000, n)) }), prefix = 'image') =>
  Object.fromEntries(
    Array.from({ length: count }, (_, n) => [
      `${prefix}-${String(n + 1).padStart(3, '0')}.dcm`,
      dicom({ ...fields, instanceNumber: n + 1, ...more(n) }),
    ]),
  )

/** A study of one series on a disc: the images in IMAGES, and the DICOMDIR that names `also` too. */
function media(name: string, study: number, also: string[] = []): Files {
  const images = Object.values(stack(plain(name, study), 8))
  const names = images.map((_, i) => `IM${String(i + 1).padStart(4, '0')}`)
  return {
    DICOMDIR: dicomdir([...names.map((file) => `IMAGES\\${file}`), ...also]),
    ...Object.fromEntries(images.map((bytes, i) => [`IMAGES/${names[i]}`, bytes])),
  }
}

const JPEG2000_PART2 = '1.2.840.10008.1.2.4.100'
const junk = Buffer.from('not an image')

const SETS: Record<keyof typeof NAMES, () => Files> = {
  'chest-ct': () => ({}), // Written by tools/phantom.
  patterns: () => {
    const fields = plain('Test patterns', 2)
    const ramp = image((x, y) => (disc(x, y, 60) ? 2000 - x * 6 : x * 8))
    return {
      'unsigned.dcm': dicom(series(fields, 1, 'Unsigned', { values: ramp })),
      'signed.dcm': dicom(
        series(fields, 2, 'Signed with rescale', { values: ramp.map((v) => v - 1000), signed: true, slope: 1, intercept: 1000 }),
      ),
      'inverted.dcm': dicom(series(fields, 3, 'Inverted greyscale', { values: ramp, photometric: 'MONOCHROME1' })),
      'no-window.dcm': dicom(series(fields, 4, 'No window stored', { values: ramp, center: undefined, width: undefined })),
    }
  },
  'unequal-spacing': () => ({
    // Twice as far between rows as between columns: a circle in mm is half as high in pixels.
    'circle.dcm': dicom(
      plain('Unequal pixel spacing', 3, {
        spacing: [MM * 2, MM],
        values: image((x, y) => (disc(x, y * 2, 90, SIZE / 2, SIZE) ? 1600 : 200)),
      }),
    ),
  }),
  colour: () => ({
    'colour.dcm': dicom(
      plain('Colour image', 4, {
        colour: true,
        center: undefined,
        width: undefined,
        values: image((x, y) => x | (y << 8) | (128 << 16))
          .flatMap((v) => [v & 255, (v >> 8) & 255, v >> 16]),
      }),
    ),
  }),
  square: () => ({
    // 100 pixels of 1 mm: each side measures 100 mm.
    'square.dcm': dicom(
      plain('Square of 100 mm', 5, {
        spacing: [1, 1],
        values: image((x, y) => (x >= 78 && x < 178 && y >= 78 && y < 178 ? 1600 : 200)),
      }),
    ),
  }),
  'no-spacing': () => ({ 'image.dcm': dicom(plain('No pixel spacing', 6, { spacing: undefined })) }),
  projection: () => ({
    'projection.dcm': dicom(plain('Projection image', 7, { modality: 'DX', spacing: undefined, imagerSpacing: [MM, MM] })),
  }),
  // Four of the twelve hold nothing: they are not sent when content is scored.
  'blank-images': () =>
    stack(plain('Series with blank images', 8), 12, (n) => ({ values: image(n % 3 === 0 ? () => 0 : shape(1600, n)) })),
  'burned-in': () => ({
    'burned-in.dcm': dicom(
      plain('Burned-in text', 9, {
        annotation: 'YES',
        values: image(written('SYNTHETIC TEXT', 8, 12, 2, shape(1000))),
      }),
    ),
  }),
  'no-window': () =>
    stack(plain('CT without a window', 10, { center: undefined, width: undefined, intercept: -1024, slope: 1 }), 5, (n) => ({
      values: image(shape(1064, n)),
    })),
  disc: () => media('Disc with DICOMDIR', 11),
  // Enough to read for some seconds, so that "Cancel" can be clicked.
  large: () => stack(plain('Large study', 12), 15_000, () => ({ rows: 64, columns: 64, values: image(shape(1000), 64, 64) })),
  'over-limit': () => ({
    ...stack(plain('Over 20000 files', 13), 4),
    // One more than an open examines (MAX_FILES in core/limits.ts).
    ...Object.fromEntries(Array.from({ length: 20_000 }, (_, n) => [`note-${String(n).padStart(5, '0')}.txt`, ''])),
  }),
  'text-only': () => ({ 'read me.txt': 'No images here.\n', 'list.txt': 'Only text.\n' }),
  problems: () => {
    const images = stack(plain('Folder with problem files', 15), 4)
    const first = images['image-001.dcm']!
    return {
      ...images,
      'broken.dcm': first.subarray(0, first.length - 500),
      'image-001 copy.dcm': first,
      'notes.txt': 'A text file beside the images.\n',
    }
  },
  'damaged-disc': () => ({ DICOMDIR: Buffer.concat([Buffer.alloc(128), Buffer.from('DICM'), junk]) }),
  'disc-missing': () => media('Disc with missing files', 17, ['IMAGES\\MISSING', '..\\OUTSIDE']),
  'to-delete': () => stack(plain('Folder to delete', 18), 3),
  unreadable: () => {
    const fields = plain('Unreadable images', 19)
    const good = stack(fields, 5, (n) =>
      // Not the middle one: that is the thumbnail, and only the second series is to have the mark.
      n === 1 ? { syntax: JPEG2000_PART2, frame: junk } : { values: image(shape(1000, n * 3)) },
    )
    return {
      ...good,
      'unreadable.dcm': dicom(series(fields, 2, 'One unreadable image', { syntax: JPEG2000_PART2, frame: junk })),
    }
  },
  'very-large': () => {
    const columns = 6000
    const values = image((x, y) => (disc(x, y, 2800, 3000, 3000) ? 600 + ((x ^ y) % 800) : 0), columns, columns)
    return stack(plain('Very large images', 20), 4, () => ({ rows: columns, columns, values }))
  },
  'no-writing': () => ({}),
}

/** The files of tools/phantom, made by Python with the versions the checks use. */
function phantom(folder: string) {
  const run = spawnSync(
    'uv',
    ['run', '--no-project', '--python', '3.12', '--with-requirements', join(ROOT, 'tools/ci/requirements.txt'), 'python', join(ROOT, 'tools/phantom/make_phantom.py'), folder],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  )
  if (run.status !== 0) throw new Error(`The phantom was not made: ${run.error?.message ?? `uv ended with ${run.status}`}`)
}

function make(out: string, set: keyof typeof NAMES) {
  const folder = join(out, NAMES[set])
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  for (const [name, content] of Object.entries(SETS[set]())) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), content)
  }
  if (set === 'chest-ct') phantom(folder)
  // A junction needs no right on Windows; elsewhere the type is ignored and a link is made.
  if (set === 'problems') symlinkSync(join(out, NAMES['text-only']), join(folder, 'linked folder'), 'junction')
}

/** Makes the named sets, or all, in `out`, which is new, empty or made by this script. */
export function makeData(out: string, sets: string[] = []) {
  const into = relative(ROOT, resolve(out))
  if (into.split(sep)[0] !== '..' && !isAbsolute(into)) throw new Error('Choose a folder outside the repository.')
  const unknown = sets.filter((set) => !(set in NAMES))
  if (unknown.length) throw new Error(`No such data set: ${unknown.join(', ')}. There are: ${Object.keys(NAMES).join(', ')}.`)
  if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, MARKER)))
    throw new Error('The folder is not empty and was not made by this script. Choose another.')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, MARKER), 'Synthetic data for the Basira videos. No patient. This folder may be deleted.\n')
  for (const set of (sets.length ? sets : Object.keys(NAMES)) as (keyof typeof NAMES)[]) make(resolve(out), set)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...sets] = process.argv.slice(2)
  try {
    if (!out) throw new Error('Give the folder: node tools/video/make_data.ts OUT [SET ...]')
    makeData(out, sets)
    console.log(`Made ${sets.length || Object.keys(NAMES).length} data sets in ${resolve(out)}`)
  } catch (error) {
    console.error((error as Error).message)
    process.exitCode = 1
  }
}
