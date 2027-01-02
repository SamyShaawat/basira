// The website's pictures of the application that the README does not have: the window of the hero
// with one picture per slice of the sample chest CT, and the brain MR.
import type { Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { appDir, expect, resize } from './app'
import { opened } from './capturing'
import { area, playback } from './drawing'
import { installed, test } from './ollama'
import { panel, provider } from './locators'

const out = join(appDir, '../../website/src/assets/app')

type Clip = { x: number; y: number; width: number; height: number }

/** A WebP of the window or of a part of it. */
async function picture(page: Page, name: string, clip?: Clip) {
  const png = join(out, `${name}.png`)
  await writeFile(png, await page.screenshot({ clip }))
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '80', join(out, `${name}.webp`)])
  await rm(png)
}

test.use({ env: {} })
test.beforeEach(async ({ fake }) => {
  fake.tags = [installed('qwen3.5:2b')]
})

test('website pictures', async ({ app, page }) => {
  await resize(app, page, 1100, 720)
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await opened(page)
  await provider(page).selectOption('ollama')
  await expect(panel(page).getByLabel('Model', { exact: true })).toHaveValue('qwen3.5:2b')
  await page.keyboard.press('Control+Shift+L')

  const slider = playback(page).getByRole('slider')
  const images = Number(await slider.getAttribute('max'))
  const image = (await area(page).boundingBox())!
  // The window ends with the image: the website draws the playback bar itself, as a working one.
  const frame = { x: 0, y: 0, width: 1100, height: Math.round(image.y + image.height) }
  for (let slice = 1; slice <= images; slice++) {
    await slider.fill(String(slice))
    await expect(playback(page)).toContainText(`Image ${slice} of ${images}`)
    // Two frames, so that the new image is the one on the screen.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await page.mouse.move(2, 2)
    await picture(page, `slice-${String(slice).padStart(2, '0')}`, image)
  }
  const start = Math.ceil(images / 2)
  await slider.fill(String(start))
  await expect(playback(page)).toContainText(`Image ${start} of ${images}`)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await picture(page, 'window', frame)
  // Where the slices lie in the window, in its pixels.
  await writeFile(
    join(out, 'window.json'),
    `${JSON.stringify({ window: { width: frame.width, height: frame.height }, image, start }, null, 2)}\n`,
  )

  await page.getByRole('complementary', { name: 'Series' }).getByRole('button', { name: /MR/ }).first().click()
  await expect(playback(page)).toContainText('Image 1 of')
  await slider.fill(String(Math.ceil(Number(await slider.getAttribute('max')) / 2)))
  await page.evaluate(() => new Promise((done) => setTimeout(done, 500)))
  await page.mouse.move(2, 2)
  await picture(page, 'brain', { x: 0, y: 0, width: 1100, height: 720 })
})
