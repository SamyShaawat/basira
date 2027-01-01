// The words of the status bar.
import type { Series } from '../shared/ipc'
import type { Run } from './useAnalysis'
import { PLANNING } from './usePlanner'

const ended = { done: 'finished', cancelled: 'cancelled', failed: 'failed' }

type State = {
  /** Files read so far, while files are being read. */
  reading: number | 'samples' | null
  writer: { running: boolean; told: boolean }
  chat: { running: boolean; told: boolean }
  planning: boolean
  series?: Series
  run?: Run
}

export function statusText({ reading, writer, chat, planning, series, run }: State): string {
  if (reading !== null)
    return reading === 'samples' ? 'Preparing the sample studies' : `Reading files: ${reading}`
  if (writer.running) return 'Generating summary...'
  if (writer.told || (chat.told && !chat.running)) return 'Ready'
  if (chat.running) return 'AI responding...'
  if (planning) return PLANNING
  if (!series) return 'Ready'
  if (!run?.told) {
    const images = series.instances.length
    return `Loaded ${images} ${images === 1 ? 'image' : 'images'}`
  }
  if (run.state === 'running') return `${run.observations.length} of ${run.total} images processed`
  return `Analysis ${ended[run.state]}`
}
