// The bundled sample studies (APP-04): computed in memory, the same bytes every time, no patient.
import { brainImages, MR_LEVELS, MR_PIXEL, MR_SIZE } from './brain'
import { chestImages, CT_LEVELS, CT_PIXEL, CT_SIZE, DX, SCOUT, type Image } from './chest'
import { part10, type Element } from './dicom'

export { NODULE } from './chest'

export interface SampleFile { name: string; bytes: Uint8Array }

const CT = '1.2.840.10008.5.1.4.1.1.2'
const DIGITAL_X_RAY = '1.2.840.10008.5.1.4.1.1.1.1'
const MR = '1.2.840.10008.5.1.4.1.1.4'

/** Fixed identifiers under the 2.25 root, so that every run gives the same ones. */
const uid = (n: number) => `2.25.${(218746352910463728190546372819000000n + BigInt(n)).toString()}`

interface Study { id: number; date: string; description: string }
const CHEST_CT: Study = { id: 1, date: '20260112', description: 'CT chest (synthetic sample)' }
const CHEST_XR: Study = { id: 2, date: '20260105', description: 'Chest X-ray PA and lateral (synthetic sample)' }
const BRAIN_MR: Study = { id: 3, date: '20251120', description: 'MRI brain (synthetic sample)' }

interface Series { study: Study; number: number; modality: 'CT' | 'DX' | 'MR'; description: string }

function file(series: Series, instance: number, sopClass: string, image: Image, extra: Element[], signed = false): SampleFile {
  const { study, number, modality, description } = series
  const at = study.id * 10000 + number * 100
  const bytes = new Uint8Array(image.pixels.buffer, image.pixels.byteOffset, image.pixels.byteLength)
  return {
    name: `${modality.toLowerCase()}-${study.id}-${number}-${String(instance).padStart(2, '0')}.dcm`,
    bytes: part10(sopClass, uid(at + instance), [
      [0x00080005, 'CS', 'ISO_IR 100'],
      [0x00080020, 'DA', study.date],
      [0x00080021, 'DA', study.date],
      [0x00080023, 'DA', study.date],
      [0x00080030, 'TM', '090000'],
      [0x00080031, 'TM', '090000'],
      [0x00080033, 'TM', '090000'],
      [0x00080050, 'SH', ''],
      [0x00080060, 'CS', modality],
      [0x00080070, 'LO', 'Basira sample generator'],
      [0x00080090, 'PN', ''],
      [0x00081030, 'LO', study.description],
      [0x0008103e, 'LO', description],
      [0x00082111, 'ST', 'Computed image of a synthetic model. It shows no patient.'],
      [0x00100010, 'PN', 'SAMPLE^SYNTHETIC'],
      [0x00100020, 'LO', 'SAMPLE'],
      [0x00100030, 'DA', ''],
      [0x00100040, 'CS', 'O'],
      [0x0020000d, 'UI', uid(study.id)],
      [0x0020000e, 'UI', uid(at)],
      [0x00200010, 'SH', String(study.id)],
      [0x00200011, 'IS', number],
      [0x00200013, 'IS', instance],
      [0x00204000, 'ST', 'Synthetic sample computed by Basira. No patient.'],
      [0x00280002, 'US', 1],
      [0x00280004, 'CS', 'MONOCHROME2'],
      [0x00280010, 'US', image.rows],
      [0x00280011, 'US', image.columns],
      [0x00280100, 'US', 16],
      [0x00280101, 'US', signed ? 16 : 12],
      [0x00280102, 'US', signed ? 15 : 11],
      [0x00280103, 'US', signed ? 1 : 0],
      [0x00280301, 'CS', 'NO'],
      [0x7fe00010, 'OW', bytes],
      ...extra,
    ]),
  }
}

/** Position, orientation and spacing of a cross-sectional image. */
const plane = (frame: number, position: number[], orientation: number[], spacing: number, thickness: number): Element[] => [
  [0x00180050, 'DS', thickness],
  [0x00200032, 'DS', position],
  [0x00200037, 'DS', orientation],
  [0x00200052, 'UI', uid(frame)],
  [0x00201040, 'LO', ''],
  [0x00280030, 'DS', [spacing, spacing]],
]

const hounsfield = (intercept: number, center: number[], width: number[]): Element[] => [
  [0x00180060, 'DS', 120],
  [0x00185100, 'CS', 'HFS'],
  [0x00200012, 'IS', 1],
  [0x00281050, 'DS', center],
  [0x00281051, 'DS', width],
  [0x00281052, 'DS', intercept],
  [0x00281053, 'DS', 1],
  [0x00281054, 'LO', 'HU'],
]

const radiograph = (view: 'PA' | 'LL'): Element[] => [
  [0x00080008, 'CS', ['DERIVED', 'PRIMARY']],
  [0x00080068, 'CS', 'FOR PRESENTATION'],
  [0x00180015, 'CS', 'CHEST'],
  [0x00181164, 'DS', [DX.step, DX.step]],
  [0x00185101, 'CS', view],
  [0x00187004, 'CS', 'DIRECT'],
  [0x00200020, 'CS', view === 'PA' ? ['L', 'F'] : ['P', 'F']],
  [0x00200062, 'CS', 'U'],
  [0x00281040, 'CS', 'LIN'],
  [0x00281041, 'SS', 1],
  [0x00281050, 'DS', 2048],
  [0x00281051, 'DS', 4096],
  [0x00281052, 'DS', 0],
  [0x00281053, 'DS', 1],
  [0x00281054, 'LO', 'US'],
  [0x00282110, 'CS', '00'],
  [0x00400555, 'SQ', ''],
  [0x20500020, 'CS', 'IDENTITY'],
]

export function sampleStudies(): SampleFile[] {
  const chest = chestImages()
  const scout: Series = { study: CHEST_CT, number: 1, modality: 'CT', description: 'Scout' }
  const axial: Series = { study: CHEST_CT, number: 2, modality: 'CT', description: 'Axial chest 5 mm (12 key levels)' }
  const pa: Series = { study: CHEST_XR, number: 1, modality: 'DX', description: 'Chest PA' }
  const lateral: Series = { study: CHEST_XR, number: 2, modality: 'DX', description: 'Chest lateral' }
  const t2: Series = { study: BRAIN_MR, number: 1, modality: 'MR', description: 'Axial T2' }
  const mrOrigin = -((MR_SIZE - 1) * MR_PIXEL) / 2
  const half = (SCOUT.step * (SCOUT.columns - 1)) / 2
  const origin = -200 + CT_PIXEL / 2
  return [
    file(scout, 1, CT, chest.scout, [
      [0x00080008, 'CS', ['ORIGINAL', 'PRIMARY', 'LOCALIZER']],
      ...plane(101, [-half, 0, SCOUT.zTop], [1, 0, 0, 0, 0, -1], SCOUT.step, 1),
      ...hounsfield(-1024, [1024], [4096]),
    ]),
    ...chest.axial.map((grid, i) => {
      const pixels = new Uint16Array(CT_SIZE * CT_SIZE)
      // Two's complement: Uint16Array keeps the low 16 bits of the signed value.
      for (let p = 0; p < pixels.length; p++) pixels[p] = Math.round(Math.min(3000, Math.max(-1024, grid.data[p]!)))
      return file(axial, i + 1, CT, { rows: CT_SIZE, columns: CT_SIZE, pixels }, [
        [0x00080008, 'CS', ['ORIGINAL', 'PRIMARY', 'AXIAL']],
        ...plane(101, [origin, origin, CT_LEVELS[i]!], [1, 0, 0, 0, 1, 0], CT_PIXEL, 5),
        [0x00201041, 'DS', CT_LEVELS[i]!],
        // lung (default), soft tissue
        ...hounsfield(0, [-200, 40], [1700, 400]),
      ], true)
    }),
    file(pa, 1, DIGITAL_X_RAY, chest.pa, radiograph('PA')),
    file(lateral, 1, DIGITAL_X_RAY, chest.lateral, radiograph('LL')),
    ...brainImages().map((image, i) =>
      file(t2, i + 1, MR, image, [
        [0x00080008, 'CS', ['ORIGINAL', 'PRIMARY', 'M', 'SE']],
        ...plane(301, [mrOrigin, mrOrigin, MR_LEVELS[i]!], [1, 0, 0, 0, 1, 0], MR_PIXEL, 5),
        [0x00201041, 'DS', MR_LEVELS[i]!],
        [0x00180020, 'CS', 'SE'],
        [0x00180021, 'CS', 'SK'],
        [0x00180022, 'CS', ''],
        [0x00180023, 'CS', '2D'],
        [0x00180080, 'DS', 4500],
        [0x00180081, 'DS', 100],
        [0x00180087, 'DS', 1.5],
        [0x00180091, 'IS', 16],
        [0x00185100, 'CS', 'HFS'],
        [0x00281050, 'DS', 1650],
        [0x00281051, 'DS', 3300],
      ])),
  ]
}
