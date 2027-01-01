// "Include the patient's name, ID and birth date in AI requests": off, none of them is sent; on,
// they go with an analysis, a chat and a summary, and the panel says so. Synthetic values only.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { expect, launch, lowContrast, openFolder, write } from './app'
import { last, panel, tab } from './chatting'
import { slices } from './drawing'
import { KEY, test as withProvider } from './fake-provider'
import { bodies, chat, end, type Fake, finish, said, test } from './ollama'

const LABEL = "Include the patient's name, ID and birth date in AI requests"
const TOO = "The patient's name, ID and birth date are sent too, as chosen in Settings."
const BLOCK =
  '\n<patient>\nName: ZEBRA QUOKKA\nID: MARMOT77\nBirth date: 19700102\n</patient>'
const RULE = ' Between <patient> and </patient> are details of the patient from the file.'
const header = {
  patient: 'ZEBRA^QUOKKA',
  patientId: 'MARMOT77',
  birth: '19700102',
  studyDescription: 'OCELOT',
  annotation: 'NO',
}
const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const box = (page: Page) => settings(page).getByRole('checkbox', { name: LABEL })
const too = (page: Page) => panel(page).getByText(TOO)

async function study(app: ElectronApplication, page: Page, data: string, provider: string) {
  const folder = join(data, 'study')
  await write(folder, slices(1, header))
  await openFolder(app, page, folder)
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
  await panel(page).getByLabel('Provider').selectOption(provider)
}

async function tick(page: Page, checked: boolean) {
  await page.keyboard.press('Control+,')
  await box(page).setChecked(checked)
  await settings(page).getByRole('button', { name: 'Save' }).click()
  await expect(settings(page)).toHaveCount(0)
}

/** An analysis, a chat and a summary; `says` is whether each place names the details. */
async function all(page: Page, fake: Fake, says: boolean) {
  const before = fake.chats.length
  const count = says ? 1 : 0
  await expect(too(page)).toHaveCount(count)
  await panel(page).getByRole('button', { name: 'Start analysis' }).click()
  await chat(fake, before + 1)
  finish(fake, said('A rib.'), end())
  await expect(page.locator('.statusbar [role=status]')).toHaveText('Analysis finished')
  await tab(page, 'Chat').click()
  await expect(too(page)).toHaveCount(count)
  await panel(page).getByRole('textbox').fill('What is it?')
  await panel(page).getByRole('textbox').press('Enter')
  await chat(fake, before + 2)
  finish(fake, said('Bone.'), end())
  await expect(panel(page).getByText('Bone.')).toHaveCount(count + 1)
  await tab(page, 'Summary').click()
  await expect(too(page)).toHaveCount(count)
  await panel(page).getByRole('button', { name: 'Create summary' }).click()
  await chat(fake, before + 3)
  finish(fake, said('One rib.'), end())
  await page
    .getByRole('dialog', { name: 'Summary', exact: true })
    .getByRole('button', { name: 'Close', exact: true })
    .click()
  return bodies(fake).slice(before)
}

test('sends none of the three unless the box is ticked, and all three when it is', async ({ app, page, data, fake }) => {
  test.slow()
  await study(app, page, data, 'ollama')
  await page.keyboard.press('Control+,')
  await expect(box(page)).not.toBeChecked()
  await page.keyboard.press('Escape')

  for (const { messages } of await all(page, fake, false)) {
    const text = JSON.stringify(messages)
    expect(text).not.toMatch(/ZEBRA|QUOKKA|MARMOT77|19700102|patient>|OCELOT/)
  }

  await tick(page, true)
  await tab(page, 'Analyze').click()
  // The summary that was made before was not exported: it is asked about.
  await expect(too(page)).toHaveCount(1)
  const sent = await all(page, fake, true)
  expect(sent).toHaveLength(3)
  for (const { messages } of sent) {
    expect(messages[0]!.content).toContain(RULE)
    expect(messages.at(-1)!.content.endsWith(BLOCK)).toBe(true)
    expect(JSON.stringify(messages).match(/ZEBRA/g)).toHaveLength(1)
    expect(JSON.stringify(messages)).not.toContain('OCELOT')
  }

  await tick(page, false)
  await tab(page, 'Analyze').click()
  await expect(too(page)).toHaveCount(0)
})

test('shows no tag of the request in a chat answer, also while it is written', async ({ app, page, data, fake }) => {
  await study(app, page, data, 'ollama')
  await tick(page, true)
  await tab(page, 'Chat').click()
  await panel(page).getByRole('textbox').fill('What is it?')
  await panel(page).getByRole('textbox').press('Enter')
  await chat(fake, 1)
  const answer = last(page).locator('p')
  // Everything that the list ever showed.
  await panel(page).evaluate((list) => {
    const seen: string[] = []
    Object.assign(window, { seen })
    new MutationObserver(() => seen.push(list.textContent)).observe(list, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  fake.say(said('<pat'))
  // Longer than the page waits between two pieces.
  await page.waitForTimeout(500)
  fake.say(said('ient>\nBone'))
  await expect(answer).toHaveText('Bone')
  fake.say(said(', 3 < 4.\n</pati'))
  await expect(answer).toHaveText('Bone, 3 < 4.')
  finish(fake, said('ent>'), end())
  await expect(answer).toHaveText(['Informational note only (unverified):', 'Bone, 3 < 4.'])
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.length).toBeGreaterThan(1)
  expect(seen.join()).not.toMatch(/<\/?p/)
})

test('keeps the box after a restart, and Cancel changes nothing', async ({ app, page, userData, env }) => {
  await tick(page, true)
  await page.keyboard.press('Control+,')
  await box(page).uncheck()
  await settings(page).getByRole('button', { name: 'Cancel' }).click()
  await app.close()
  const again = await launch(userData, env)
  const second = await again.firstWindow()
  await expect(second.getByRole('menubar')).toBeVisible()
  await second.keyboard.press('Control+,')
  await expect(box(second)).toBeChecked()
  expect(await second.evaluate(lowContrast)).toEqual([])
  await again.close()
})

withProvider('sends them to a cloud provider only with the box', async ({ app, page, data, fake }) => {
  const seen: string[] = []
  fake.post = ({ headers, url, body }, response) => {
    seen.push(JSON.stringify([headers, url, body]))
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.end(
      `data: ${JSON.stringify({ type: 'response.output_text.delta', delta: 'Pale.' })}\n\n` +
        `data: ${JSON.stringify({ type: 'response.completed', response: {} })}\n\n`,
    )
  }
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.evaluate((key) => window.basira.saveKey('openai', key), KEY)
  await page.reload()
  await study(app, page, data, 'openai')
  const start = panel(page).getByRole('button', { name: 'Start analysis' })
  await start.click()
  await expect.poll(() => seen.length).toBe(1)
  expect(seen[0]).not.toMatch(/ZEBRA|MARMOT77|19700102/)
  await expect(page.locator('.statusbar [role=status]')).toHaveText('Analysis finished')
  await tick(page, true)
  await tab(page, 'Analyze').click()
  await expect(too(page)).toBeVisible()
  await start.click()
  await expect.poll(() => seen.length).toBe(2)
  for (const word of ['ZEBRA QUOKKA', 'MARMOT77', '19700102']) expect(seen[1]).toContain(word)
})
