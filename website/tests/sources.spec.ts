// The documentation takes its text from the files of the repository.
import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { expand, section, sourcesOf, targets } from '../src/loaders/include.ts'
import { NOTICE } from './servers'

const PAGES = new URL('../src/content/docs/docs/', import.meta.url)
const bodies = readdirSync(PAGES).map((name) => ({ name, body: readFileSync(new URL(name, PAGES), 'utf8') }))

/** The only files whose text may reach the website. Written out: a new one is a decision. */
const ALLOWED = [
  'CONTRIBUTING.md',
  'LICENSE',
  'README.md',
  'SECURITY.md',
  'TERMS.txt',
  'docs/guide/development.md',
  'docs/guide/user-guide.md',
]

test('pages take text only from the allowed files', () => {
  const used = new Set(bodies.flatMap(({ body }) => sourcesOf(body).map(({ file }) => file)))
  expect([...used].sort()).toEqual(ALLOWED)
})

const SOURCE = '## One\n\nSee [two](#two) and [the plan](../planning/plan.md).\n\n```bash\n# not a heading\n```\n\n### Inner\n\n## Two\n\ntext\n'
const read = () => SOURCE
const page = (id: string, body: string) => ({ id, title: id, body })
const options = { base: '/basira', read, data: () => undefined }

test('a section ends at the next heading of its level, not at one in code', () => {
  const found = section(SOURCE, 'a.md', 'One')
  expect(found.headings.map((heading) => heading.text)).toEqual(['One', 'Inner'])
  expect(found.lines.join('\n')).toContain('# not a heading')
})

test('a heading, a page or data that does not exist stops the build', () => {
  expect(() => section(SOURCE, 'a.md', 'Three')).toThrow('a.md has no heading "Three"')
  const one = page('docs/one', '<!-- from: docs/guide/a.md # One -->')
  // Neither "#two" nor the plan is on a page here.
  expect(() => expand(one, targets([one], read), options)).toThrow('"#two" is on no page of the website')
  const both = [one, page('docs/two', '<!-- from: docs/guide/a.md # Two -->')]
  expect(() => expand(one, targets(both, read), options)).toThrow('"../planning/plan.md" is on no page')
  const data = page('docs/data', '<!-- data: nothing -->')
  expect(() => expand(data, targets([data], read), options)).toThrow('no data "nothing"')
})

test('a link between sections becomes a link between pages', async ({ page: visit }) => {
  await visit.goto('./docs/settings/')
  await expect(visit.getByRole('link', { name: 'welcome dialog' })).toHaveAttribute('href', '/basira/docs/first-start/#help')
  await expect(visit.getByRole('link', { name: 'Local models' })).toHaveAttribute('href', '/basira/docs/local-ai/#local-ai-models')
  await expect(visit.getByRole('link', { name: 'what leaves this computer' })).toHaveAttribute('href', '/basira/docs/privacy/#what-leaves-this-computer')
})

test('a link of a page to another page of the site gets the base path', () => {
  const one = page('docs/one', 'See [Download](site:download/) and <https://example.invalid/>.')
  expect(expand(one, new Map(), options)).toBe('See [Download](/basira/download/) and <https://example.invalid/>.')
})

test('a note in a page is not published', async ({ page: visit, request }) => {
  const one = page('docs/one', 'text\n\n<!-- PICTURE from real Windows -->\n')
  expect(expand(one, new Map(), options)).toBe('text\n\n')
  await visit.goto('./docs/install-windows/')
  expect(await (await request.get(visit.url())).text()).not.toContain('PICTURE')
})

test('the guide pages show the sections of the user guide', async ({ page: visit }) => {
  const guide = readFileSync(new URL('../../docs/guide/user-guide.md', import.meta.url), 'utf8')
  // The first cell of each row of the settings tables: a tab, a control or a setting.
  const settings = section(guide, 'user guide', 'Settings').lines.join('\n')
  const names = [...settings.matchAll(/^\| (?!Tab \||Control \||Setting \|)([^|\n-][^|\n]*?) \|/gm)].map((row) => row[1]!)
  expect(names.length).toBeGreaterThan(30)
  await visit.goto('./docs/settings/')
  for (const name of names) {
    // The page sets three dots and a straight apostrophe as one typographic character each.
    const shown = name.replace('...', '…').replaceAll("'", '’')
    await expect(visit.getByRole('cell', { name: shown, exact: true }).first()).toBeVisible()
  }
})

test('every documentation page says under its title that Basira is not for diagnosis', async ({ page: visit }) => {
  for (const { name } of bodies) {
    const id = name.replace(/\.md$/, '')
    await visit.goto(id === 'index' ? './docs/' : `./docs/${id}/`)
    await expect(visit.getByRole('main').getByText(`${NOTICE}.`), name).toBeVisible()
    await expect(visit.getByRole('main').getByText(`${NOTICE}.`), name).toBeInViewport()
  }
})

test('the changelog shows each version in short, without the list for developers', async ({ page: visit }) => {
  await visit.goto('./docs/changelog/')
  await expect(visit.getByRole('heading', { name: 'Version 0.1.0' })).toBeVisible()
  await expect(visit.getByRole('main')).toContainText('The first installable version of Basira')
  await expect(visit.getByRole('heading', { name: /Fixed|Changed|Added|Unreleased/ })).toHaveCount(0)
  await expect(visit.getByRole('main')).not.toContainText('#381')
})

test('the acknowledgements name the shipped packages and decoders', async ({ page: visit }) => {
  await visit.goto('./docs/acknowledgements/')
  for (const name of ['react', 'dicom-parser', '@cornerstonejs/core'])
    await expect(visit.getByRole('cell', { name, exact: true })).toBeVisible()
  await expect(visit.getByRole('listitem').filter({ hasText: /^openjpeg$/ })).toBeVisible()
})

test('licence, terms and security are pages of the site', async ({ page: visit }) => {
  await visit.goto('./docs/licence/')
  await expect(visit.getByRole('main')).toContainText('This is proprietary software. It is not open source.')
  await expect(visit.getByRole('main')).toContainText('No copying, changing or passing on.')
  await visit.goto('./docs/security/')
  await expect(visit.getByRole('main')).toContainText('Report it privately to the repository owner')
})

test('search finds a text that a page takes from the guide', async ({ page: visit }) => {
  await visit.goto('./docs/')
  await visit.getByRole('button', { name: /search/i }).click()
  await visit.getByRole('textbox').fill('content-aware scoring')
  await expect(visit.getByRole('link', { name: /Analysis|Settings/ }).first()).toBeVisible()
})
