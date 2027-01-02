// A recorded video as the data describes it. All of it or none: half of it stops the build.

/** Addresses are paths of this site; `seconds` and `bytes` are of the file itself. */
export type Video = { src: string; poster: string; captions: string; seconds: number; bytes: number }

const TEXTS = ['src', 'poster', 'captions'] as const
const NUMBERS = ['seconds', 'bytes'] as const

export function videoOf(id: string, value: unknown): Video | null {
  if (value === null) return null
  const video = (value ?? {}) as Record<string, unknown>
  const missing = [
    ...TEXTS.filter((key) => typeof video[key] !== 'string' || !video[key]),
    ...NUMBERS.filter((key) => !(Number.isFinite(video[key]) && (video[key] as number) > 0)),
  ]
  if (missing.length) throw new Error(`The video of "${id}" has no ${missing.join(', ')}.`)
  return video as Video
}

/** As "m:ss". Rounded first, so that 59.6 is "1:00". */
export function length(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export const megabytes = (bytes: number) => `${Math.max(bytes / 1e6, 0.1).toFixed(bytes < 10e6 ? 1 : 0)} MB`
