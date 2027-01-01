import type { Series, Study } from '../shared/ipc'

/** What the header of one image file says. */
export type Instance = {
  path: string
  studyUid: string
  seriesUid: string
  sopUid: string
  studyDescription: string
  patient: string
  patientId: string
  birth: string
  date: string
  seriesDescription: string
  modality: string
  /** Burned In Annotation: whether text is drawn into the pixels. */
  annotation?: string
  seriesNumber?: number
  instanceNumber?: number
  /** Image Position and Image Orientation (Patient), when the file has them. */
  position?: number[]
  orientation?: number[]
}

/** A study that main still holds: instances are file paths, nothing has an id yet. */
export type LocalSeries = Omit<Series, 'id'>
export type LocalStudy = Omit<Study, 'id' | 'series'> & { series: LocalSeries[] }

/** Devices that as a rule write the patient's name into the picture. */
const WRITTEN = ['US', 'SC', 'XC', 'OT']

const order = (a = Number.MAX_SAFE_INTEGER, b = Number.MAX_SAFE_INTEGER) => a - b
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** By position along the slice normal when the whole series shares one plane, then by number. */
function sortInstances(instances: Instance[]): Instance[] {
  const plane = instances[0]!.orientation
  const same = instances.every(
    ({ position, orientation }) =>
      position && orientation && orientation.every((v, i) => Math.abs(v - plane![i]!) < 1e-3),
  )
  let along: (instance: Instance) => number = () => 0
  if (plane && same) {
    const [a, b, c, d, e, f] = plane as [number, number, number, number, number, number]
    const normal = [b * f - c * e, c * d - a * f, a * e - b * d]
    along = ({ position }) => position!.reduce((sum, v, i) => sum + v * normal[i]!, 0)
  }
  const sort = (direction: number) =>
    instances.sort(
      (a, b) => direction * (along(a) - along(b)) || order(a.instanceNumber, b.instanceNumber),
    )
  sort(1)
  const [first, last] = [instances[0]!.instanceNumber, instances.at(-1)!.instanceNumber]
  // The numbers give the direction. Sorted again, not reversed: that would turn ties round.
  return first !== undefined && last !== undefined && first > last ? sort(-1) : instances
}

function groupBy(instances: Instance[], key: (instance: Instance) => string): Instance[][] {
  const groups = new Map<string, Instance[]>()
  for (const instance of instances) {
    const group = groups.get(key(instance))
    if (group) group.push(instance)
    else groups.set(key(instance), [instance])
  }
  return [...groups.values()]
}

/** Studies (newest first), their series (by number) and instances; repeats are set apart. */
export function group(instances: Instance[]): { studies: LocalStudy[]; duplicates: string[] } {
  const seen = new Set<string>()
  const duplicates: string[] = []
  const unique = instances.filter(({ sopUid, path }) => {
    if (seen.has(sopUid)) return !duplicates.push(path)
    seen.add(sopUid)
    return true
  })
  const studies = groupBy(unique, (i) => i.studyUid)
    .sort((a, b) => byText(b[0]!.date, a[0]!.date) || byText(a[0]!.studyUid, b[0]!.studyUid))
    .map((study) => ({
      description: study[0]!.studyDescription,
      patient: study[0]!.patient,
      patientId: study[0]!.patientId,
      birth: study[0]!.birth,
      date: study[0]!.date,
      series: groupBy(study, (i) => i.seriesUid)
        .sort(
          (a, b) =>
            order(a[0]!.seriesNumber, b[0]!.seriesNumber) ||
            byText(a[0]!.seriesUid, b[0]!.seriesUid),
        )
        .map((series) => ({
          description: series[0]!.seriesDescription,
          modality: series[0]!.modality,
          // Only a plain NO says that no text is drawn in.
          burned: series.some((i) => i.annotation !== 'NO' || WRITTEN.includes(i.modality)),
          instances: sortInstances(series).map((i) => i.path),
        })),
    }))
  return { studies, duplicates }
}

/** The study as the page sees it: every path is replaced by a new id. */
export function publish(
  local: LocalStudy[],
  newId: () => string,
): { studies: Study[]; paths: Map<string, string> } {
  const paths = new Map<string, string>()
  const studies = local.map((study) => ({
    ...study,
    id: newId(),
    series: study.series.map((series) => ({
      ...series,
      id: newId(),
      instances: series.instances.map((path) => {
        const id = newId()
        paths.set(id, path)
        return id
      }),
    })),
  }))
  return { studies, paths }
}
