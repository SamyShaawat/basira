// The demo page: as it is today, without videos, and with the sample videos of the test build.
import { expect, test, type Page } from '@playwright/test'
import { length, videoOf } from '../src/lib/video.ts'
import { CONTROLS, faintTexts, unnamedControls } from './checks'
import { NOTICE, RELEASED, TODAY } from './servers'

const video = (page: Page) => page.locator('video')
const state = <T>(page: Page, read: (video: HTMLVideoElement) => T) => video(page).evaluate(read)
const heading = (page: Page) => page.locator('h2#chapter')
const list = (page: Page) => page.getByRole('navigation', { name: 'Chapters' })
const now = (page: Page) => list(page).locator('a[aria-current="page"]')
const play = (page: Page) => state(page, (element) => element.play())
const end = async (page: Page) => {
  await play(page)
  await state(page, (element) => (element.currentTime = element.duration - 0.2))
  await expect.poll(() => state(page, (element) => element.ended || !element.currentSrc.includes('install'))).toBe(true)
}

test('a length is rounded to seconds before it is split into minutes', () => {
  expect([0, 9.4, 59.4, 59.6, 119.6, 125].map(length)).toEqual(['0:00', '0:09', '0:59', '1:00', '2:00', '2:05'])
})

test('data that is half there is refused, and says what is missing', () => {
  const whole = { src: 'v.mp4', poster: 'p.jpg', captions: 'c.vtt', seconds: 61, bytes: 1000 }
  expect(videoOf('a', whole)).toEqual(whole)
  expect(videoOf('a', null)).toBeNull()
  for (const key of Object.keys(whole) as (keyof typeof whole)[])
    for (const wrong of [undefined, '', 0])
      expect(() => videoOf('a', { ...whole, [key]: wrong })).toThrow(`The video of "a" has no ${key}.`)
  expect(() => videoOf('a', 'videos/a.mp4')).toThrow('has no src, poster, captions, seconds, bytes')
  expect(() => videoOf('a', undefined)).toThrow('has no')
})

test.describe('today, with nothing recorded', () => {
  test.use({ baseURL: TODAY.url })

  test('there is no player and no control of one, and the page says why', async ({ page }) => {
    await page.goto('./demo/?chapter=measurements&t=3')
    await expect(heading(page)).toHaveText('Measure')
    await expect(page.getByText('Not recorded yet. A still picture')).toBeVisible()
    await expect(video(page)).toHaveCount(0)
    for (const control of ['Speed', 'Play the next chapter']) await expect(page.getByLabel(control)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Copy link at this time' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Download this video' })).toBeHidden()
    await expect(page.getByText('Simulated answer')).toHaveCount(0)
    await expect(list(page).getByRole('link', { name: /full video/i })).toHaveCount(0)
  })
})

test.describe('with videos', () => {
  test.use({ baseURL: RELEASED.url })

  test('nothing of a video is loaded before Play, then it plays and can be moved through', async ({ page }) => {
    const asked: string[] = []
    page.on('request', (request) => /\.(webm|mp4)$/.test(request.url()) && asked.push(request.url()))
    await page.goto('./demo/install/', { waitUntil: 'networkidle' })
    await expect(video(page)).toHaveAttribute('preload', 'none')
    await expect(video(page)).toHaveAttribute('poster', '/basira/videos/install.png')
    await expect(video(page)).toHaveAttribute('controls', '')
    expect(asked).toEqual([])
    await play(page)
    await expect.poll(() => state(page, (element) => element.currentTime)).toBeGreaterThan(0.3)
    await state(page, (element) => (element.currentTime = 3))
    await expect.poll(() => state(page, (element) => element.currentTime)).toBeGreaterThanOrEqual(3)
    expect(asked.length).toBeGreaterThan(0)
    await expect(page.getByText('0:04 long, 2.5 MB.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Download this video' })).toHaveAttribute('href', '/basira/videos/install.webm')
  })

  test('captions are there to switch on, and are off', async ({ page }) => {
    await page.goto('./demo/install/')
    await play(page)
    expect(await state(page, (element) => element.textTracks[0]!.mode)).toBe('disabled')
    await state(page, (element) => (element.textTracks[0]!.mode = 'showing'))
    await expect.poll(() => state(page, (element) => element.textTracks[0]!.cues?.length ?? 0)).toBe(1)
  })

  test('the chosen speed holds, for the next chapter too', async ({ page }) => {
    await page.goto('./demo/install/')
    await page.getByLabel('Speed').selectOption('1.5')
    expect(await state(page, (element) => element.playbackRate)).toBe(1.5)
    await list(page).getByRole('link', { name: 'Open a study' }).click()
    await play(page)
    expect(await state(page, (element) => element.playbackRate)).toBe(1.5)
  })

  test('a chapter is chosen in the page, with its own address, and Back returns', async ({ page }) => {
    await page.goto('./demo/install/')
    await page.evaluate(() => ((window as { same?: boolean }).same = true))
    await list(page).getByRole('link', { name: 'Open a study' }).click()
    await expect(page).toHaveURL(/\/basira\/demo\/\?chapter=studies$/)
    await expect(page).toHaveTitle('Open a study: Basira demo')
    await expect(heading(page)).toHaveText('Open a study')
    await expect(now(page)).toContainText('Open a study')
    await expect(now(page)).toHaveCount(1)
    await expect(video(page)).toHaveAttribute('src', '/basira/videos/studies.webm')
    await expect(video(page)).toHaveAttribute('aria-label', 'Open a study')
    await expect(page.locator('video track')).toHaveAttribute('src', '/basira/videos/studies.vtt')
    await expect(page.getByRole('link', { name: 'Read how in the guide' })).toHaveAttribute('href', '/basira/docs/open-studies/')
    // A chapter without a video says so, and the player leaves.
    await list(page).getByRole('link', { name: 'Settings' }).click()
    await expect(page.getByText('Not recorded yet. A still picture')).toBeVisible()
    await expect(video(page)).toBeHidden()
    expect(await state(page, (element) => element.getAttribute('src'))).toBeNull()
    await page.goBack()
    await expect(heading(page)).toHaveText('Open a study')
    await expect(video(page)).toBeVisible()
    expect(await page.evaluate(() => (window as { same?: boolean }).same)).toBe(true)
  })

  test('previous and next step through the chapters, and the keyboard keeps its place', async ({ page }) => {
    await page.goto('./demo/first-start/')
    await page.getByRole('link', { name: /^Previous: / }).press('Enter')
    await expect(heading(page)).toHaveText('Install Basira')
    await expect(heading(page)).toBeFocused()
    await expect(page.getByRole('link', { name: /^Previous: / })).toHaveCount(0)
    await page.getByRole('link', { name: 'Next: First start' }).click()
    await expect(heading(page)).toHaveText('First start')
  })

  test('a link names a chapter and a moment', async ({ page }) => {
    await page.goto('./demo/?chapter=measurements&t=2')
    await expect(heading(page)).toHaveText('Measure')
    await expect(page.getByRole('status').filter({ hasText: 'Starts at 0:02.' })).toBeVisible()
    // The player itself stands there, before anything is loaded.
    expect(await state(page, (element) => element.currentTime)).toBe(2)
    await play(page)
    await expect.poll(() => state(page, (element) => element.currentTime)).toBeGreaterThanOrEqual(2)
  })

  test('what a link names wrongly is left out', async ({ page }) => {
    for (const [query, title] of [['chapter=nothing&t=2', 'Install Basira'], ['chapter=measurements&t=abc', 'Measure'], ['chapter=measurements&t=99', 'Measure'], ['chapter=measurements&t=-1', 'Measure']] as const) {
      await page.goto(`./demo/?${query}`)
      await expect(heading(page)).toHaveText(title)
      if (!query.includes('nothing')) expect(await state(page, (element) => element.currentTime), query).toBe(0)
      await expect(page.getByText('Starts at')).toHaveCount(0)
    }
  })

  test('the link of this moment is copied, or else stands in the address bar', async ({ page, context, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('./demo/install/')
    await play(page)
    await state(page, (element) => {
      element.pause()
      element.currentTime = 2.4
    })
    await page.getByRole('button', { name: 'Copy link at this time' }).click()
    await expect(page).toHaveURL(/\/basira\/demo\/\?chapter=install&t=2$/)
    if (browserName === 'chromium') {
      await expect(page.getByText('Link copied.')).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())
    }
    await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))))
    await page.getByRole('button', { name: 'Copy link at this time' }).click()
    await expect(page.getByText('The link is in the address bar.')).toBeVisible()
  })

  test('the next chapter plays only when the visitor asked for it', async ({ page }) => {
    await page.goto('./demo/install/')
    const onward = page.getByLabel('Play the next chapter')
    await expect(onward).not.toBeChecked()
    await end(page)
    await expect(heading(page)).toHaveText('Install Basira')
    await onward.check()
    await state(page, (element) => (element.currentTime = 0))
    await end(page)
    // The next one that has a video: "First start" has none.
    await expect(heading(page)).toHaveText('Open a study')
    await expect(page).toHaveURL(/chapter=studies$/)
    await expect.poll(() => state(page, (element) => !element.paused && element.currentTime > 0)).toBe(true)
  })

  test('the full video has its own entry, and playing in order stops before it', async ({ page }) => {
    await page.goto('./demo/?chapter=full')
    await expect(heading(page)).toHaveText('The full video')
    await expect(video(page)).toHaveAttribute('src', '/basira/videos/full.webm')
    await page.goto('./demo/measurements/')
    await page.getByLabel('Play the next chapter').check()
    await play(page)
    await expect.poll(() => state(page, (element) => element.ended), { timeout: 15_000 }).toBe(true)
    await expect(heading(page)).toHaveText('Measure')
  })

  test('the search finds chapters by their title and text', async ({ page }) => {
    await page.goto('./demo/')
    const search = page.getByRole('searchbox', { name: 'Search the chapters' })
    const links = list(page).getByRole('link')
    await search.fill('oval')
    await expect(links).toHaveCount(1)
    await expect(links).toContainText('Measure')
    await search.fill('no such words')
    await expect(links).toHaveCount(0)
    await expect(page.getByText('No chapter matches.')).toBeVisible()
    await search.fill('')
    await expect(links).toHaveCount(15)
    await expect(page.getByText('No chapter matches.')).toHaveCount(0)
  })

  test('a video that cannot be loaded says so and stays downloadable', async ({ page }) => {
    await page.route('**/videos/install.webm', (route) => route.abort())
    await page.goto('./demo/install/')
    await expect(page.getByRole('alert')).toBeHidden()
    await state(page, (element) => element.play().catch(() => {}))
    await expect(page.getByRole('alert')).toContainText('cannot be played here')
    await expect(page.getByRole('link', { name: 'Download this video' })).toBeVisible()
  })

  test('the logo, the notice and the word on simulated answers stand by the player', async ({ page }) => {
    await page.goto('./demo/install/')
    const main = page.getByRole('main')
    await expect(main.getByRole('link', { name: 'Smart Scientific Solutions (3S) on LinkedIn' })).toBeVisible()
    await expect(main.getByText(NOTICE, { exact: true })).toBeVisible()
    await expect(main.getByText('marked “Simulated answer” in the picture')).toBeVisible()
  })

  test('without scripts each chapter still plays and leads on', async ({ browser, browserName }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL: RELEASED.url })
    const page = await context.newPage()
    await page.goto('./demo/install/')
    await expect(page.locator('video[controls]'), browserName).toBeVisible()
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.getByLabel('Speed')).toBeHidden()
    await page.getByRole('link', { name: 'Next: First start' }).click()
    await expect(page).toHaveURL(/\/demo\/first-start\/$/)
    await context.close()
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the player's controls have names and contrast, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto('./demo/?chapter=measurements&t=2')
      expect((await page.evaluate(faintTexts)).faint).toEqual([])
      expect(await page.locator(CONTROLS).evaluateAll(unnamedControls)).toEqual([])
    })
  }

  test('on a phone nothing is wider than the window, and the video comes first', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./demo/install/')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await expect(video(page)).toBeInViewport()
  })

  test('the keyboard reaches the player and what is beside it', async ({ page }) => {
    await page.goto('./demo/install/')
    const wanted = ['VIDEO', 'Speed', 'Play the next chapter', 'Copy link at this time', 'Download this video', 'Search the chapters']
    const reached: string[] = []
    for (let press = 0; press < 60; press++) {
      await page.keyboard.press('Tab')
      reached.push(
        await page.evaluate(() => {
          const element = document.activeElement as HTMLInputElement
          return element.tagName === 'VIDEO' ? 'VIDEO' : (element.labels?.[0]?.textContent ?? element.textContent ?? '').trim()
        }),
      )
    }
    for (const name of wanted) expect(reached.some((text) => text.startsWith(name)), name).toBe(true)
  })
})
