import { expect, test, type Page } from '@playwright/test'

const slider = (page: Page) => page.getByRole('slider', { name: 'Image of the chest CT' })
const stage = (page: Page) => page.getByRole('group', { name: /^Chest CT/ })

/** The slider, the count and the picture say this image. */
async function shows(page: Page, number: number) {
  await expect(slider(page)).toHaveValue(String(number))
  await expect(page.getByText(`Image ${number} of 12`, { exact: true })).toBeVisible()
  const slice = page.locator('.slice')
  await expect(slice).toHaveAttribute('src', new RegExp(`slice-${String(number).padStart(2, '0')}\\.`))
  await expect.poll(() => slice.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('the buttons and the slider move through the slices', async ({ page }) => {
  await page.getByRole('button', { name: 'Next' }).click()
  await shows(page, 7)
  await page.getByRole('button', { name: 'Previous' }).click()
  await page.getByRole('button', { name: 'Previous' }).click()
  await shows(page, 5)
  // A click on the right end of the track.
  const box = (await slider(page).boundingBox())!
  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
  await shows(page, 12)
  await page.getByRole('button', { name: 'Next' }).click()
  await shows(page, 12)
})

test('keys on the slider and on the image move through the slices', async ({ page }) => {
  await slider(page).press('ArrowRight')
  await shows(page, 7)
  await slider(page).press('Home')
  await shows(page, 1)
  await stage(page).press('ArrowDown')
  await shows(page, 2)
  await stage(page).press('ArrowUp')
  await stage(page).press('ArrowUp')
  await shows(page, 1)
  await stage(page).press('End')
  await shows(page, 12)
})

test('the wheel scrolls the page until the image has the focus', async ({ page }) => {
  await stage(page).hover()
  await page.mouse.wheel(0, 120)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await expect(slider(page)).toHaveValue('6')

  await page.evaluate(() => scrollTo(0, 0))
  await stage(page).focus()
  await stage(page).hover()
  await page.mouse.wheel(0, 120)
  await shows(page, 7)
  await page.mouse.wheel(0, -120)
  await shows(page, 6)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('at the last slice the wheel scrolls the page again', async ({ page }) => {
  await stage(page).press('End')
  await stage(page).hover()
  await page.mouse.wheel(0, 120)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
})

test('a drag on the image moves through the slices', async ({ page }) => {
  const box = (await stage(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 45, { steps: 9 })
  await page.mouse.up()
  await shows(page, 9)
  await page.mouse.move(x, y - 60, { steps: 5 })
  await shows(page, 9)
})

test('the slider moves once on first view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await shows(page, 9)
  await page.waitForTimeout(600)
  await shows(page, 9)
})

test('with reduced motion nothing moves by itself', async ({ page }) => {
  await page.waitForTimeout(900)
  await expect(slider(page)).toHaveValue('6')
})

test('without scripts it is a still picture with no controls', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL })
  await page.goto('./')
  await expect(page.getByRole('img', { name: /synthetic chest CT open/ })).toBeVisible()
  await expect(page.getByText('Synthetic sample study, shown in Basira.')).toBeVisible()
  await expect(page.getByText('Move the slider.')).toBeHidden()
  await expect(slider(page)).toBeHidden()
  await expect(page.getByRole('button', { name: /Next|Previous|theme/ })).toHaveCount(0)
  await page.close()
})

test('the first load is small and the slices stay under their limit', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL })
  const sizes: Promise<[string, number]>[] = []
  page.on('requestfinished', (request) =>
    sizes.push(request.sizes().then((size) => [request.url(), size.responseBodySize + size.responseHeadersSize])),
  )
  await page.goto('./')
  const isSlice = ([url]: [string, number]) => /slice-\d+\./.test(url)
  const total = async (wanted: (entry: [string, number]) => boolean) =>
    (await Promise.all(sizes)).filter(wanted).reduce((sum, [, size]) => sum + size, 0)
  // The slices come when the browser is idle.
  await expect.poll(async () => (await Promise.all(sizes)).filter(isSlice).length).toBe(12)
  // Also the pictures further down that the browser fetches early; without this the count was by chance.
  await page.waitForLoadState('networkidle')
  const first = await total((entry) => !isSlice(entry))
  const slices = await total(isSlice)
  test.info().annotations.push({ type: 'size', description: `first load ${first} B, slices ${slices} B` })
  console.log(`first load ${first} B, slices ${slices} B`)
  expect(first).toBeLessThan(600_000)
  expect(slices).toBeLessThan(1_200_000)
  await page.close()
})
