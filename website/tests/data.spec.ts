// What the pages say without and with a version and a video.
import { expect, test, type Page } from '@playwright/test'
import { RELEASED } from './servers'

const CHAPTERS = [
  'install', 'first-start', 'studies', 'viewer', 'measurements', 'local-ai', 'cloud-ai',
  'analysis', 'chat', 'summary-export', 'settings', 'sign-in', 'privacy', 'update-remove',
]

/** The name of a step's link: the part for screen readers may be read after a space. */
const step = (text: string, title: string) => new RegExp(`^${text} ?: ${title}$`)

const installers = (page: Page) => page.locator('a[href$=".exe"], a[href$=".deb"]')

test('without a release the download button leads to the page that says so', async ({ page }) => {
  await page.goto('./')
  const buttons = page.getByRole('link', { name: 'Download (not released yet)' })
  await expect(buttons).toHaveCount(2)
  await expect(page.getByText('No release yet.')).toBeVisible()
  await expect(installers(page)).toHaveCount(0)
  await buttons.first().click()
  await expect(page).toHaveURL(/\/basira\/download\/$/)
  await expect(page.getByText('The first version is being prepared. There is nothing to download yet.')).toBeVisible()
  await expect(installers(page)).toHaveCount(0)
})

test('without videos every chapter says it is not recorded, and there is no player', async ({ page }) => {
  await page.goto('./demo/')
  const list = page.getByRole('navigation', { name: 'Chapters' })
  await expect(list.getByRole('link')).toHaveCount(CHAPTERS.length)
  await expect(list.getByText('Not recorded yet')).toHaveCount(CHAPTERS.length)
  await expect(page.locator('video')).toHaveCount(0)
})

test('without videos no link offers to watch one', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('link', { name: 'See the chapters' })).toHaveAttribute('href', '/basira/demo/')
  for (const title of ['Open', 'View', 'Measure', 'Ask', 'Export'])
    await expect(page.getByRole('link', { name: step('See this chapter', title) })).toBeVisible()
  await expect(page.getByRole('link', { name: step('Read how', 'Measure') })).toBeVisible()
  await expect(page.getByRole('link', { name: /Watch/ })).toHaveCount(0)
})

test('without a release the releases page says so, and offers no file', async ({ page }) => {
  await page.goto('./docs/releases/')
  await expect(page.getByText('There is no released version yet.')).toBeVisible()
  await expect(installers(page)).toHaveCount(0)
})

test('without a release the documentation says so', async ({ page }) => {
  await page.goto('./docs/')
  await expect(page.getByText('There is no released version yet.')).toBeVisible()
})

/** Written out, so that a changed word in the owner's terms fails here. */
const TERMS = 'Free to install and use for education and reference. No copying, changing or passing on. Not for diagnosis.'

/** The download page and the question about copying say the owner's terms. */
async function saysTheTerms(page: Page) {
  await page.goto('./download/')
  await expect(page.getByRole('heading', { name: 'Terms', exact: true })).toBeVisible()
  await expect(page.getByText(TERMS, { exact: true })).toBeVisible()
  await page.goto('./')
  await page.getByText('May I copy or change Basira?').click()
  await expect(page.getByText(`No. The terms: ${TERMS}`)).toBeVisible()
}

test('without a release the terms are stated, and nothing about an installer', async ({ page }) => {
  await saysTheTerms(page)
  await page.goto('./download/')
  await expect(page.getByText('not signed')).toHaveCount(0)
})

test('next and previous lead through all chapters in order', async ({ page }) => {
  await page.goto(`./demo/${CHAPTERS[0]}/`)
  const current = page.locator('a[aria-current="page"][href*="/demo/"]:has(span)')
  for (const id of CHAPTERS.slice(1)) {
    await page.getByRole('link', { name: /^Next: / }).click()
    await expect(current).toHaveAttribute('href', `/basira/demo/${id}/`)
  }
  await expect(page.getByRole('link', { name: /^Next: / })).toHaveCount(0)
  await page.getByRole('link', { name: /^Previous: / }).click()
  await expect(current).toHaveAttribute('href', `/basira/demo/${CHAPTERS.at(-2)}/`)
})

test.describe('with a release and a video', () => {
  test.use({ baseURL: RELEASED.url })

  const VISITORS = [
    ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Basira-9.9.9-windows-x64.exe'],
    ['Linux', 'Mozilla/5.0 (X11; Linux x86_64)', 'Basira-9.9.9-linux-amd64.deb'],
  ] as const

  for (const [system, userAgent, file] of VISITORS) {
    test.describe(system, () => {
      test.use({ userAgent })

      test('gets one button for its system, and can choose the other', async ({ page }) => {
        for (const path of ['./', './download/']) {
          await page.goto(path)
          await expect(page.getByRole('link', { name: `Download for ${system}` }).first()).toHaveAttribute(
            'href',
            `https://example.invalid/${file}`,
          )
          await expect(page.getByText('Version 9.9.9', { exact: false })).toBeVisible()
        }
        for (const [, , each] of VISITORS) await expect(page.getByRole('link', { name: each })).toBeVisible()
      })
    })
  }

  for (const userAgent of [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    'Mozilla/5.0 (Linux; Android 16; Mobile)',
  ]) {
    test.describe(userAgent, () => {
      test.use({ userAgent })

      test('gets the download page with every system', async ({ page }) => {
        await page.goto('./')
        await page.getByRole('link', { name: 'Download Basira' }).first().click()
        await expect(page).toHaveURL(/\/basira\/download\/$/)
        await expect(installers(page)).toHaveCount(2)
      })
    })
  }

  test('links offer to watch only what is recorded', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('link', { name: 'Watch the demo' })).toBeVisible()
    await expect(page.getByRole('link', { name: step('Watch this chapter', 'Open') })).toBeVisible()
    await expect(page.getByRole('link', { name: step('See this chapter', 'View') })).toBeVisible()
  })

  test('the releases page lists each version and its files', async ({ page }) => {
    await page.goto('./docs/releases/')
    for (const version of ['9.9.9', '9.9.8']) {
      await expect(page.getByRole('heading', { name: `Version ${version}` })).toBeVisible()
      await expect(page.getByRole('link', { name: `Basira-${version}-linux-amd64.deb` })).toBeVisible()
    }
  })

  test('the documentation names the version', async ({ page }) => {
    await page.goto('./docs/')
    await expect(page.getByText('The released version is 9.9.9.')).toBeVisible()
    await expect(page.getByText('no released version')).toHaveCount(0)
  })

  test('the download page says the terms and what each installer needs and is', async ({ page }) => {
    await saysTheTerms(page)
    await page.goto('./download/')
    const windows = page.getByRole('region', { name: 'Windows' })
    await expect(windows).toContainText('Basira-9.9.9-windows-x64.exe, 111 MB, 333 MB installed.')
    await expect(windows).toContainText('Windows 11, 64-bit. It installs for your user only and needs no administrator rights.')
    await expect(windows).toContainText('not signed, so at the first start Windows warns about an unknown publisher')
    await expect(windows).toContainText('Get-FileHash Basira-9.9.9-windows-x64.exe')
    await expect(windows).toContainText(`SHA-256 of this file: ${'ab'.repeat(32)}`)
    await expect(windows.getByRole('link', { name: 'How to install on Windows' })).toHaveAttribute('href', '/basira/docs/install-windows/')
    await expect(page.getByText('Version 9.9.9, published 2027-01-01')).toBeVisible()
    await expect(page.getByRole('link', { name: 'SHA256SUMS.txt' })).toHaveAttribute('href', 'https://example.invalid/SHA256SUMS.txt')
    await expect(page.getByRole('link', { name: 'Release notes' })).toHaveAttribute('href', '/basira/docs/changelog/')
    await expect(page.getByRole('link', { name: 'All releases' })).toHaveAttribute('href', '/basira/docs/releases/')
    const linux = page.getByRole('region', { name: 'Linux' })
    await expect(linux).toContainText('Basira-9.9.9-linux-amd64.deb, 122 MB.')
    await expect(linux).toContainText('Ubuntu 24.04 or later, or another Debian-based system, 64-bit.')
    await expect(linux).toContainText(`SHA-256 of this file: ${'cd'.repeat(32)}`)
    await expect(linux).not.toContainText('installed.')
    await expect(linux).not.toContainText('signed')
  })

  test('a recorded chapter has a player', async ({ page }) => {
    await page.goto('./demo/install/')
    await expect(page.locator('video[controls]')).toHaveAttribute('src', '/basira/videos/sample.webm')
    await expect(page.getByRole('navigation', { name: 'Chapters' }).getByText('Not recorded yet')).toHaveCount(12)
  })
})
