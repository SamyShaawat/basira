import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { NOTICE, PAGES, TODAY } from './servers'

const OURS = new URL(TODAY.url).origin

/** Every address that a page or a style sheet names. */
function named(text: string, type: string): string[] {
  if (type.includes('css')) return [...text.matchAll(/url\(["']?([^"')]+)/g)].map((match) => match[1]!)
  const plain = text.replace(/&quot;|&#34;/g, '"')
  const one = [...plain.matchAll(/<(?:a|link|img|script|video|source)\b[^>]*?\s(?:href|src)="([^"]*)"/g)]
  const sets = [...plain.matchAll(/\ssrcset="([^"]*)"/g)].flatMap((match) =>
    match[1]!.split(',').map((part) => part.trim().split(' ')[0]!),
  )
  const slices = [...plain.matchAll(/data-slices="\[([^\]]*)\]"/g)].flatMap((match) =>
    [...match[1]!.matchAll(/"([^"]+)"/g)].map((part) => part[1]!),
  )
  return [...one.map((match) => match[1]!), ...sets, ...slices]
}

test('every internal link and asset answers under the base path', async ({ request }) => {
  const bodies = new Map<string, string>()
  const queue = [TODAY.url]
  const anchors: [string, string, string][] = []
  const broken: string[] = []
  while (queue.length) {
    const address = queue.pop()!
    if (bodies.has(address)) continue
    const answer = await request.get(address)
    const type = answer.headers()['content-type'] ?? ''
    const body = /html|css/.test(type) ? await answer.text() : ''
    bodies.set(address, body)
    if (!answer.ok()) broken.push(`${answer.status()} ${address}`)
    // The canonical address and the sitemap name the published site, not the one under test.
    for (const name of named(body, type)) {
      if (/^(data:|mailto:|https?:\/\/)/.test(name)) continue
      const to = new URL(name, address)
      if (!to.pathname.startsWith('/basira/')) broken.push(`outside the base: ${name} on ${address}`)
      if (to.hash.length > 1) anchors.push([to.origin + to.pathname, to.hash.slice(1), address])
      queue.push(to.origin + to.pathname)
    }
  }
  for (const [page, id, from] of anchors)
    if (!bodies.get(page)?.includes(`id="${decodeURIComponent(id)}"`)) broken.push(`no #${id} in ${page}, from ${from}`)
  expect(broken).toEqual([])
  // The crawl did reach the pages, the documentation and the assets.
  const paths = [...bodies.keys()].map((address) => new URL(address).pathname)
  for (const path of ['/basira/demo/update-remove/', '/basira/docs/ai/', '/basira/docs/settings/', '/basira/download/'])
    expect(paths).toContain(path)
  expect(paths.filter((path) => /\.(webp|woff2|css|js)$/.test(path)).length).toBeGreaterThan(20)
})

test('nothing is asked of another host', async ({ page }) => {
  const others: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.origin !== OURS) others.push(request.url())
  })
  for (const path of PAGES) await page.goto(path, { waitUntil: 'networkidle' })
  expect(others).toEqual([])
})

for (const path of ['./', './docs/view-and-measure/']) {
  test(`the footer of ${path} says who powers Basira, with a picture of our own`, async ({ page }) => {
    const linkedIn: string[] = []
    page.on('request', (request) => {
      if (new URL(request.url()).hostname.endsWith('linkedin.com')) linkedIn.push(request.url())
    })
    await page.goto(path, { waitUntil: 'networkidle' })
    await expect(page.getByText('Powered by')).toBeVisible()
    const link = page.getByRole('link', { name: 'Smart Scientific Solutions (3S) on LinkedIn', exact: true })
    await expect(link).toHaveAttribute('href', 'https://www.linkedin.com/company/smart-scientific-solutions-3s/')
    const box = (await link.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    const picture = link.getByRole('img')
    await picture.scrollIntoViewIfNeeded()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThanOrEqual(80)
    const source = new URL(await picture.evaluate((image: HTMLImageElement) => image.currentSrc))
    expect(source.origin).toBe(OURS)
    expect(source.pathname).toMatch(/^\/basira\/.*3s-logo.*\.webp$/)
    expect(linkedIn).toEqual([])
  })
}

test('the settings page lists every setting of the user guide', async ({ page }) => {
  const guide = readFileSync(new URL('../../docs/guide/user-guide.md', import.meta.url), 'utf8')
  const section = guide.split('\n## Settings\n')[1]!.split('\n## ')[0]!
  // The first cell of each table row: a tab, a control or a setting.
  const names = [...section.matchAll(/^\| (?!Tab \||Control \||Setting \|)([^|\n-][^|\n]*?) \|/gm)].map((row) => row[1]!)
  expect(names.length).toBeGreaterThan(30)
  await page.goto('./docs/settings/')
  for (const name of names) {
    // The page sets three dots and a straight apostrophe as one typographic character each.
    const shown = name.replace('...', '…').replaceAll("'", '’')
    const cell = page.getByRole('cell', { name: shown, exact: true })
    await expect(cell.first(), name).toBeVisible()
  }
})

test('the search of the documentation finds a page', async ({ page }) => {
  await page.goto('./docs/')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('textbox', { name: 'Search' }).fill('oval region')
  await expect(page.getByRole('link', { name: 'View and measure' }).first()).toHaveAttribute(
    'href',
    /^\/basira\/docs\/view-and-measure\//,
  )
})

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)

test('the theme follows the system, and a choice is kept and shared with the documentation', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./')
  expect(await theme(page)).toBe('dark')
  await page.getByRole('button', { name: 'Light theme' }).click()
  expect(await theme(page)).toBe('light')
  await page.reload()
  expect(await theme(page)).toBe('light')
  await page.goto('./docs/')
  expect(await theme(page)).toBe('light')
  await page.getByRole('combobox', { name: 'Select theme' }).first().selectOption('dark')
  await page.goto('./download/')
  expect(await theme(page)).toBe('dark')
})

/** Texts whose colour is under 4.5:1 against what lies behind them. */
function faintTexts() {
  const rgb = (colour: string) => colour.match(/[\d.]+/g)!.map(Number)
  const light = ([r, g, b]: number[]) => {
    const [x, y, z] = [r!, g!, b!].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!
  }
  const behind = (element: Element | null): number[] => {
    if (!element) return [255, 255, 255]
    const colour = rgb(getComputedStyle(element).backgroundColor)
    return colour[3] === 0 ? behind(element.parentElement) : colour
  }
  const faint: string[] = []
  let seen = 0
  for (const element of document.querySelectorAll('body *')) {
    const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
    if (!text || !element.checkVisibility({ checkOpacity: true, visibilityProperty: true })) continue
    // Text that only a screen reader gets.
    if (element.getBoundingClientRect().width <= 1 || element.closest('.sr-only, .visually-hidden')) continue
    seen++
    const [a, b] = [light(rgb(getComputedStyle(element).color)), light(behind(element))].sort((p, q) => q - p)
    const ratio = (a! + 0.05) / (b! + 0.05)
    if (ratio < 4.5) faint.push(`${ratio.toFixed(2)} ${element.tagName} "${element.textContent!.trim().slice(0, 40)}"`)
  }
  return { faint, seen }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`text has a contrast of at least 4.5:1, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    for (const path of PAGES) {
      await page.goto(path)
      const { faint, seen } = await page.evaluate(faintTexts)
      expect(seen).toBeGreaterThan(5)
      expect(faint, path).toEqual([])
    }
  })
}

test('each page has one h1, and every control and picture has a name', async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path)
    await expect(page.locator('h1'), path).toHaveCount(1)
    await expect(page.locator('img:not([alt])'), path).toHaveCount(0)
    const unnamed = await page
      .locator('a[href], button, input, select, summary')
      .evaluateAll((controls) =>
        controls
          .filter((control) => control.checkVisibility())
          .filter(
            (control) =>
              !(control.textContent!.trim() || control.getAttribute('aria-label') || control.querySelector('img[alt]:not([alt=""])') || (control as HTMLInputElement).labels?.length),
          )
          .map((control) => control.outerHTML.slice(0, 80)),
      )
    expect(unnamed, path).toEqual([])
  }
})

test('the keyboard reaches everything, in sight and with a visible focus', async ({ page }) => {
  await page.goto('./')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  await page.goto('./')
  const controls = await page
    .locator('a[href], button, input, summary, [tabindex="0"]')
    .evaluateAll((all) => all.filter((control) => control.checkVisibility()).length)
  const reached = new Set<number>()
  for (let press = 0; press < controls; press++) {
    await page.keyboard.press('Tab')
    const focus = await page.evaluate(() => {
      const element = document.activeElement!
      const style = getComputedStyle(element)
      return {
        at: [...document.querySelectorAll('*')].indexOf(element),
        what: element.outerHTML.slice(0, 80),
        outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      }
    })
    expect(focus.outline, focus.what).toBe(true)
    reached.add(focus.at)
  }
  expect(reached.size).toBe(controls)
})

for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]] as const) {
  test(`at ${width}x${height} nothing is wider than the window, and the notice is in view`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const path of PAGES) {
      await page.goto(path)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    }
    await page.goto('./')
    await expect(page.getByText(NOTICE, { exact: true })).toBeInViewport({ ratio: 1 })
  })
}

test('on a narrow screen the menu opens, and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  const demo = page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Demo' })
  await expect(demo).toBeHidden()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(demo).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(demo).toBeHidden()
})
