// The data that changes what the pages say: the release and the chapters of the demo.
import chapterData from '#data/chapters.json'
import fullData from '#data/full-video.json'
import releaseData from '#data/release.json'
import { videoOf, type Video } from './video.ts'

export const SYSTEMS = ['windows', 'linux'] as const
export type System = (typeof SYSTEMS)[number]
export const SYSTEM_NAMES: Record<System, string> = { windows: 'Windows', linux: 'Linux' }

// What each installer is for. No other version is claimed to work.
export const SYSTEM_NEEDS: Record<System, string> = {
  windows: 'Windows 11, 64-bit. It installs for your user only and needs no administrator rights.',
  linux: 'Ubuntu 24.04 or later, or another Debian-based system, 64-bit.',
}

export type Download = {
  system: System
  file: string
  url: string
  size: string
  /** Of the file, as the release's SHA256SUMS.txt says it. */
  sha256: string
  installedSize?: string
}
/** `date` is the day it was published; `sums` is the address of its SHA256SUMS.txt. */
export type Published = { version: string; date: string; sums: string; downloads: Download[] }
/** The release that is offered, and the other published ones, newest first. */
export type Release = Published & { earlier: Published[] }

export type Chapter = {
  id: string
  title: string
  description: string
  /** The documentation page of the chapter, if there is one. */
  guide: string | null
  video: Video | null
}

export const release = releaseData as Release | null
export const chapters: Chapter[] = chapterData.map((chapter) => ({
  ...chapter,
  video: videoOf(chapter.id, chapter.video),
}))

const full = videoOf('full', fullData)
/** What the demo page lists and plays: the chapters, and the full video once it exists. */
export const entries: Chapter[] = full
  ? [...chapters, { id: 'full', title: 'The full video', description: 'All chapters in one video.', guide: null, video: full }]
  : chapters

// A link says "watch" only where there is a video to watch.
export const demoLink = chapters.some((chapter) => chapter.video) ? 'Watch the demo' : 'See the chapters'
export const chapterLink = (id: string) =>
  chapters.find((chapter) => chapter.id === id)?.video ? 'Watch this chapter' : 'See this chapter'
