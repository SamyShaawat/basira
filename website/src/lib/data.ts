// The data that changes what the pages say: the release and the chapters of the demo.
import chapterData from '#data/chapters.json'
import releaseData from '#data/release.json'

export const SYSTEMS = ['windows', 'linux'] as const
export type System = (typeof SYSTEMS)[number]
export const SYSTEM_NAMES: Record<System, string> = { windows: 'Windows', linux: 'Linux' }

// What each installer is for. No other version is claimed to work.
export const SYSTEM_NEEDS: Record<System, string> = {
  windows: 'Windows 11, 64-bit. It installs for your user only and needs no administrator rights.',
  linux: 'Ubuntu 24.04 or later, or another Debian-based system, 64-bit.',
}

export type Download = { system: System; file: string; url: string; size: string; installedSize?: string }
/** `sums` is the address of the release's SHA256SUMS.txt. */
export type Release = { version: string; sums: string; downloads: Download[] }

export type Chapter = {
  id: string
  title: string
  description: string
  /** The documentation page of the chapter, if there is one. */
  guide: string | null
  video: string | null
}

export const release = releaseData as Release | null
export const chapters: Chapter[] = chapterData

// A link says "watch" only where there is a video to watch.
export const demoLink = chapters.some((chapter) => chapter.video) ? 'Watch the demo' : 'See the chapters'
export const chapterLink = (id: string) =>
  chapters.find((chapter) => chapter.id === id)?.video ? 'Watch this chapter' : 'See this chapter'
