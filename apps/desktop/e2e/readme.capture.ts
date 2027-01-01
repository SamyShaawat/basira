// The README's pictures and animation, from the real application with the synthetic sample studies
// and the fake Ollama of ollama.ts. The model's answers are canned text, written here.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { appDir, expect, prepared, resize } from './app'
import { ask, box, panel, provider, tab } from './chatting'
import { area, playback, tool, tools } from './drawing'
import { seal } from './fake-provider'
import { chat, end, type Fake, finish, installed, said, test } from './ollama'

const out = join(appDir, '../../docs/screenshots/readme')

const SLICES = [
  'Axial CT through the upper chest. Both lungs appear dark and air-filled around the central ' +
    'airway. The shoulders and ribs frame the image. No focal opacity stands out to me, but one ' +
    'image cannot exclude anything.',
  'The trachea is seen in the midline, with the vessels of the upper mediastinum next to it. The ' +
    'lung fields look broadly alike on both sides. Fine detail is limited at this window.',
  'Level of the great vessels. The mediastinum is brighter than the lungs, which hold thin ' +
    'branching vessels. I cannot judge size or flow from a single unenhanced-looking image.',
  'Level of the heart. The heart shadow sits slightly to the patient’s left. A small rounded ' +
    'density may be present in one lung; it could also be a vessel seen end-on. Compare the ' +
    'neighbouring slices.',
  'Lower chest. The heart is still visible and the lungs are narrowing towards the diaphragm. ' +
    'Bone of the ribs and spine is bright, as expected on CT.',
  'Lung bases near the diaphragm, with upper abdominal tissue appearing. Edges are soft here, ' +
    'which may be partial volume. This is a description for learning, not a diagnosis.',
]
const SUMMARY =
  'Six sampled slices of a synthetic chest CT, from the upper chest to the lung bases.\n\n' +
  '- Lungs: air-filled and broadly symmetric on the sampled images.\n' +
  '- One small rounded density was noted at the level of the heart. It may be a vessel seen ' +
  'end-on; the neighbouring slices should be compared.\n' +
  '- Heart, mediastinum, ribs and spine appear where a learner would expect them.\n\n' +
  'Limits: only a sample of the series was read, one image at a time. Nothing here is a diagnosis.'
const ANSWER =
  'This is an axial chest slice in a lung window: air is dark, so the two lungs stand out. The ' +
  'bright ring around them is bone and soft tissue. I can point out structures for learning, ' +
  'but I cannot say whether anything is abnormal.'

// ---- Pictures ----

/** A PNG of the window, brought under the size limit by a palette when it is over it. */
async function picture(page: Page, name: string) {
  const path = join(out, `${name}.png`)
  await writeFile(path, await page.screenshot())
  const small = `${path}.small.png`
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', path,
    '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=single[p];[b][p]paletteuse=dither=none',
    '-frames:v', '1', '-update', '1', small,
  ])
  await rename(small, path)
}

// ---- Animation ----

const FPS = 10

/** Frames of the animation: each is one screenshot, shown for a number of tenths of a second. */
function film(page: Page, folder: string) {
  const frames: string[] = []
  let at = { x: 680, y: 750 }
  /** The pointer, drawn by this script: a real one is not part of a screenshot. */
  const pointer = (x: number, y: number) =>
    page.evaluate(
      ([x, y]) => {
        let dot = document.getElementById('readme-pointer')
        if (!dot) {
          dot = document.createElement('div')
          dot.id = 'readme-pointer'
          dot.popover = 'manual'
          Object.assign(dot.style, {
            position: 'fixed', margin: '0', padding: '0', border: '0', inset: 'auto',
            width: '18px', height: '27px', background: '#fff', pointerEvents: 'none',
            clipPath: 'polygon(0 0, 0 82%, 24% 64%, 40% 100%, 58% 92%, 42% 58%, 74% 58%)',
            filter: 'none', overflow: 'visible',
          })
          const inner = dot.appendChild(document.createElement('div'))
          Object.assign(inner.style, {
            width: '100%', height: '100%', background: '#111',
            clipPath: 'polygon(8% 9%, 8% 68%, 27% 53%, 44% 88%, 49% 86%, 32% 50%, 57% 50%)',
          })
          document.body.append(dot)
        }
        dot.style.left = `${x}px`
        dot.style.top = `${y}px`
        // Last shown is on top, also over a dialog opened since.
        if (dot.matches(':popover-open')) dot.hidePopover()
        dot.showPopover()
      },
      [x, y],
    )
  const shot = async (tenths: number) => {
    await pointer(at.x, at.y)
    const path = join(folder, `${String(frames.length).padStart(4, '0')}.png`)
    await writeFile(path, await page.screenshot())
    frames.push(`file '${path}'\nduration ${tenths / FPS}`)
  }
  /** Moves the real pointer and the drawn one, a frame a step. */
  const move = async (x: number, y: number, steps = 5) => {
    const from = at
    for (let step = 1; step <= steps; step++) {
      at = { x: from.x + ((x - from.x) * step) / steps, y: from.y + ((y - from.y) * step) / steps }
      await page.mouse.move(at.x, at.y)
      await shot(1)
    }
  }
  const to = async (target: Locator, steps?: number) => {
    const { x, y, width, height } = (await target.boundingBox())!
    await move(x + width / 2, y + height / 2, steps)
  }
  const click = async (target: Locator) => {
    await to(target)
    await target.click()
  }
  const gif = async (path: string) => {
    const list = join(folder, 'frames.txt')
    // The last file is named again, or its duration is ignored.
    await writeFile(list, `${frames.join('\n')}\n${frames.at(-1)!.split('\n')[0]}\n`)
    execFileSync('ffmpeg', [
      '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-vf',
      `fps=${FPS},scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];` +
        '[b][p]paletteuse=dither=none:diff_mode=rectangle',
      '-loop', '0', path,
    ])
  }
  return { shot, move, to, click, gif }
}

// ---- What the pictures and the animation share ----

const start = (page: Page) => panel(page).getByRole('button', { name: 'Start analysis' })
const cards = (page: Page) => panel(page).getByRole('list', { name: 'Observations' }).getByRole('button')
const create = (page: Page) => panel(page).getByRole('button', { name: 'Create summary' })
const summary = (page: Page) => page.getByRole('dialog', { name: 'Summary', exact: true })
const close = (page: Page) => summary(page).getByRole('button', { name: 'Close', exact: true })
const slider = (page: Page) => playback(page).getByRole('slider')

/** The sample study is open and its thumbnails are drawn. */
async function opened(page: Page) {
  await prepared(page)
  await expect(page.getByRole('complementary', { name: 'Series' }).locator('img.thumb')).toHaveCount(5)
}

/** Answers the chats of one analysis of the sample of this series. */
async function answer(fake: Fake, from: number) {
  for (const [i, text] of SLICES.entries()) {
    await chat(fake, from + i)
    finish(fake, said(text), end())
  }
}

/** The place of a point of the image, as shares of its square, in the window. */
async function on(page: Page, x: number, y: number) {
  const box = (await area(page).boundingBox())!
  const side = Math.min(box.width, box.height)
  return [box.x + box.width / 2 + (x - 0.5) * side, box.y + box.height / 2 + (y - 0.5) * side] as const
}

/** A drag, or two clicks of a measure tool, from one point of the image to another. */
async function line(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...(await on(page, ...from)))
  await page.mouse.down()
  await page.mouse.move(...(await on(page, ...to)))
  await page.mouse.up()
}

async function samples(app: ElectronApplication, page: Page, width: number, height: number) {
  await resize(app, page, width, height)
  await mkdir(out, { recursive: true })
}

test.use({ env: {} })
test.beforeEach(async ({ fake }) => {
  fake.tags = [installed('qwen3.5:2b')]
})

test('pictures', async ({ app, page, fake }) => {
  await samples(app, page, 1440, 900)
  await picture(page, 'start')

  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await opened(page)
  await provider(page).selectOption('ollama')
  await expect(panel(page).getByLabel('Model', { exact: true })).toHaveValue('qwen3.5:2b')
  await slider(page).fill('7')
  await tool(page, 'Measure').click()
  await line(page, [0.395, 0.42], [0.605, 0.42])
  await tool(page, 'Angle').click()
  for (const [x, y] of [[0.5, 0.72], [0.38, 0.84], [0.62, 0.84]] as const) {
    await page.mouse.click(...(await on(page, x, y)))
  }
  await tool(page, 'ROI').click()
  await line(page, [0.62, 0.36], [0.74, 0.48])
  await page.mouse.move(2, 2)
  await picture(page, 'measure')

  await start(page).click()
  await answer(fake, 1)
  await expect(cards(page)).toHaveCount(SLICES.length)
  await cards(page).nth(3).click()
  await page.mouse.move(2, 2)
  await picture(page, 'observations')

  await tab(page, 'Summary').click()
  await create(page).click()
  await chat(fake, SLICES.length + 1)
  finish(fake, said(SUMMARY), end())
  await summary(page).getByRole('button', { name: 'Print preview' }).click()
  const preview = page.getByRole('dialog', { name: 'Print Preview' })
  // One step in from the whole page: the text can be read and the first picture is still in view.
  await preview.getByRole('button', { name: 'Zoom in' }).click()
  await expect
    .poll(() => preview.locator('img').first().evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0)
  await page.mouse.move(2, 2)
  await picture(page, 'print-preview')
  await page.keyboard.press('Escape')
  await close(page).click()

  await page.keyboard.press('Control+Shift+L')
  await tab(page, 'Chat').click()
  await box(page).check()
  await ask(page, 'What am I looking at, and why are the lungs dark?')
  await chat(fake, SLICES.length + 2)
  finish(fake, said(ANSWER), end())
  await expect(panel(page)).toContainText(ANSWER.slice(-40))
  await page.mouse.move(2, 2)
  await picture(page, 'chat-dark')
  await page.keyboard.press('Control+Shift+L')

  // A stand-in for the system's key store, which the tests never touch.
  await seal(app)
  await page.keyboard.press('Control+Comma')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByLabel('Provider:').selectOption('openai')
  await page.mouse.move(2, 2)
  await picture(page, 'settings')
})

test('animation', async ({ app, page, fake, data }) => {
  // A little smaller than the pictures, so that the text stays readable at 960 pixels.
  await samples(app, page, 1360, 850)
  const { shot, move, to, click, gif } = film(page, data)
  await shot(10)
  await click(page.getByRole('button', { name: 'Open the sample study' }))
  await opened(page)
  await provider(page).selectOption('ollama')
  await shot(8)
  await to(slider(page))
  for (const slice of [3, 4, 5, 6, 7]) {
    await slider(page).fill(String(slice))
    await shot(2)
  }
  const preset = tools(page).getByRole('combobox', { name: 'Window preset' })
  await to(preset)
  await preset.selectOption('Soft tissue')
  await shot(9)
  await preset.selectOption('Lung')
  await shot(4)
  await click(tool(page, 'Measure'))
  await move(...(await on(page, 0.395, 0.42)))
  await page.mouse.down()
  await move(...(await on(page, 0.605, 0.42)), 6)
  await page.mouse.up()
  await shot(10)
  await click(start(page))
  for (const [i, text] of SLICES.entries()) {
    await chat(fake, i + 1)
    await shot(2)
    finish(fake, said(text), end())
  }
  await expect(cards(page)).toHaveCount(SLICES.length)
  await shot(18)
  await click(tab(page, 'Summary'))
  await click(create(page))
  await chat(fake, SLICES.length + 1)
  await shot(5)
  finish(fake, said(SUMMARY), end())
  await expect(summary(page)).toBeVisible()
  await shot(25)
  await gif(join(out, 'demo.gif'))
})
