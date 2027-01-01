// The words and numbers of the local models.
import type { LocalCheck, LocalDownload } from '../shared/ipc'

export const refusals: Record<Exclude<LocalCheck, 'ok'>, (name: string) => string> = {
  cloud: (name) => `${name} runs in Ollama's cloud, so Basira does not use it.`,
  'no-images': (name) => `${name} cannot read images.`,
  missing: (name) => `${name} is not installed any more. Click Refresh.`,
  offline: () => 'Ollama does not answer. Start it, then try again.',
  error: (name) => `Ollama could not check ${name}. Try again.`,
}

/** Why a chosen model gave no answer, to a test or an analysis. */
export function unanswered(reason: Exclude<LocalCheck, 'ok'>, name: string): string {
  if (reason === 'missing') return `${name} is not installed. Open Local models to download it.`
  if (reason === 'error') return `Ollama could not answer with ${name}. Try again.`
  return refusals[reason](name)
}

export const failed =
  'The download did not finish. Check the internet connection and the free disk space, then ' +
  'click Download again: it continues where it stopped.'

/** Bytes as Ollama's library writes them. */
export const amount = (bytes: number) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} GB`
    : bytes >= 1e6
      ? `${Math.round(bytes / 1e6)} MB`
      : `${Math.round(bytes / 1e3)} KB`

export function progress({ done, total, speed }: Extract<LocalDownload, { state: 'running' }>) {
  if (!total) return 'Starting...'
  const parts = [`${amount(done)} of ${amount(total)}`]
  if (speed) {
    const seconds = (total - done) / speed
    parts.push(`${amount(speed)}/s`)
    parts.push(seconds < 60 ? 'less than 1 min left' : `about ${Math.ceil(seconds / 60)} min left`)
  }
  return parts.join(' · ')
}
