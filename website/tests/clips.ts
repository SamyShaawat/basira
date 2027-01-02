// The sample videos of the test build, made when the tests start, so that nothing binary is kept:
//   node tests/clips.ts <built site>
// A moving test pattern, a poster and one caption for each video that tests/data names.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const site = process.argv[2]!
const data = (name: string) => JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), 'utf8'))
type Video = { src: string; poster: string; captions: string; seconds: number }
const videos: Video[] = [...data('chapters').map((chapter: { video: Video | null }) => chapter.video), data('full-video')]

mkdirSync(join(site, 'videos'), { recursive: true })
for (const { src, poster, captions, seconds } of videos.filter(Boolean)) {
  const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])
  const pattern = ['-f', 'lavfi', '-i', `testsrc=size=320x180:rate=10:duration=${seconds}`]
  // A key picture every second, so that a jump lands where it aims.
  ffmpeg(...pattern, '-c:v', 'libvpx', '-g', '10', '-b:v', '200k', join(site, src))
  ffmpeg(...pattern, '-frames:v', '1', join(site, poster))
  writeFileSync(join(site, captions), `WEBVTT\n\n00:00.000 --> 00:0${seconds}.000\nCaption of ${src}\n`)
}
