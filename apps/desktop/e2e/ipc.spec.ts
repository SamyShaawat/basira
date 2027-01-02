// Every channel that the page can call, in one table: who may call it, and with how much.
import { join } from 'node:path'
import { channels } from '../src/shared/ipc'
import { dicom } from '../test/dicom'
import { choose, saveAs, write } from './app'
import { ANSWERED, callers } from './callers'
import { ADDRESS, chat, end, expect, finish, said, test } from './ollama'

const PNG = 'Uint8Array.from([137,80,78,71,13,10,26,10])'
const SHORT = "model: 'a', depth: 'fast', tokens: 256"

/** What main sends to the page: nothing calls these. */
const pushed: string[] = [
  channels.progress,
  channels.localProgress,
  channels.localTestText,
  channels.localAnalyzeText,
  channels.localChatText,
  channels.signInChanged,
]

/** Each channel with its function of the bridge and the longest arguments that it answers. */
const table = (folder: string, recent: string): [string, string, string][] => [
  ['server:status', 'serverStatus', ''],
  // Before any open: opening the folder again gives it a new id.
  ['study:open-recent', 'openRecent', `'${recent}'`],
  ['study:open-folder', 'openFolder', ''],
  ['study:open-dropped', 'openDropped', JSON.stringify([folder])],
  ['study:open-dicomdir', 'openDicomdir', ''],
  ['study:open-samples', 'openSamples', ''],
  ['study:cancel', 'cancelOpen', ''],
  ['study:close', 'closeStudy', ''],
  ['study:recent', 'recent', ''],
  ['study:clear-recent', 'clearRecent', ''],
  ['providers:keys', 'providerKeys', 'undefined'],
  ['providers:save', 'saveKey', "'openai', 'k', undefined"],
  ['providers:remove', 'removeKey', "'openai'"],
  ['providers:test', 'testKey', "'openai', 'k', undefined"],
  ['providers:models', 'providerModels', 'false'],
  ['local:list', 'localList', ''],
  ['local:check', 'localCheck', "'a'"],
  ['local:download', 'localDownload', "'qwen3.5:2b'"],
  ['local:cancel', 'localCancel', ''],
  ['local:state', 'localState', ''],
  ['local:get', 'localGet', ''],
  ['local:test', 'localTest', "'sol', 'openai'"],
  ['local:stop-test', 'localStopTest', ''],
  ['local:analyze', 'localAnalyze', `{ ${SHORT}, image: ${PNG}, context: '' }`],
  ['local:stop-analyze', 'localStopAnalyze', ''],
  ['local:chat', 'localChat', `{ ${SHORT}, turns: [{ role: 'user', text: 'q' }] }`],
  ['local:stop-chat', 'localStopChat', ''],
  [
    'local:summary',
    'localSummary',
    `{ ${SHORT}, observations: [{ label: 'Slide 1', text: 'x' }], measurements: [], language: 'en', context: '' }`,
  ],
  ['local:stop-summary', 'localStopSummary', ''],
  ['local:plan', 'localPlan', `{ ${SHORT}, series: [{ modality: 'CT', description: 'x', images: 1 }] }`],
  ['local:stop-plan', 'localStopPlan', ''],
  ['app:open-company-page', 'openCompanyPage', ''],
  ['summary:export', 'exportSummary', "{ format: 'txt', text: 'x' }"],
  ['summary:print', 'printSummary', "{ pages: [[{ text: 'x' }]], images: [], landscape: false }"],
  // No institute server is set up here: sign-in answers 'refused' as a value and opens no browser.
  ['sign-in:state', 'signInState', ''],
  ['sign-in:start', 'signIn', ''],
  ['sign-in:cancel', 'cancelSignIn', ''],
  ['sign-in:reopen', 'reopenSignIn', ''],
  ['sign-in:sign-out', 'signOut', ''],
  ['sign-in:work-signed-out', 'workSignedOut', ''],
  // Last: answered, it would close every window. shell.spec.ts presses it.
  ['app:exit', 'exit', ''],
]

test('every channel answers our page only, and no argument more than it knows', async ({
  app,
  page,
  data,
  fake,
}) => {
  await write(data, { a: dicom() })
  // Nothing of the system opens: dialogs are cancelled, and no browser or printer is reached.
  await choose(app, data)
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await page.evaluate(() => window.basira.openFolder())
  const [recent] = await page.evaluate(() => window.basira.recent())
  await choose(app, null)
  await saveAs(app, null)
  await app.evaluate(({ app, shell }) => {
    shell.openExternal = async () => {}
    app.on('web-contents-created', (_event, contents) => {
      contents.print = (_options, done) => done?.(false, 'Print job canceled')
    })
  })
  // A model's answer is a failure at once, so that no call waits.
  fake.chatStatus = 500

  const rows = table(data, recent!.id)
  expect(rows.map(([channel]) => channel).sort()).toEqual(
    Object.values(channels).filter((channel) => !pushed.includes(channel)).sort(),
  )
  const invoke = ([channel]: string[], args: string) => [`'${channel}'`, args].filter(Boolean).join(', ')
  // A File made by script has no path, so the preload sends a foreign page's drop nowhere.
  const bridged = rows.filter(([channel]) => channel !== channels.openDropped)
  const answered = rows.filter(([channel]) => channel !== channels.exit)
  const { other, raw } = await callers(app, {
    // The fake's own page: no other address resolves.
    url: `${ADDRESS}/`,
    then: ANSWERED,
    other: bridged.map(([, name, args]) => `window.basira.${name}(${args})`),
    raw: [
      ...rows.map((row) => invoke(row, [row[2], '1'].filter(Boolean).join(', '))),
      ...answered.map((row) => invoke(row, row[2])),
      // No path, no second picture list: what print takes is its own.
      "'summary:print', { pages: [[{ text: 'x' }]], images: [], landscape: false, path: '/x' }",
    ],
  })
  const named = (of: string[][], results: string[]) =>
    Object.fromEntries(of.map(([channel], i) => [channel, results[i]]))
  const all = (of: string[][], result: string) => named(of, of.map(() => result))
  expect(named(bridged, other), 'from another origin').toEqual(all(bridged, 'refused'))
  expect(named(rows, raw), 'with one argument more').toEqual(all(rows, 'refused'))
  expect(named(answered, raw.slice(rows.length)), 'as it should be').toEqual(all(answered, 'answered'))
  expect(raw.at(-1)).toBe('refused')
})

test('opens one native dialog at a time, and a dialog that fails does not stop the next', async ({
  app,
  page,
}) => {
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await app.evaluate(({ dialog }) => {
    const state = { asked: 0, release: () => {} }
    Object.assign(globalThis, { state })
    dialog.showOpenDialog = () =>
      new Promise((resolve) => {
        state.asked++
        state.release = () => resolve({ canceled: true, filePaths: [] })
      })
  })
  const asked = () => app.evaluate(() => (globalThis as unknown as { state: { asked: number } }).state.asked)
  await page.evaluate(() => {
    Object.assign(window, { first: window.basira.openFolder() })
  })
  await expect.poll(asked).toBe(1)
  expect(await page.evaluate(() => window.basira.openDicomdir())).toEqual({ state: 'cancelled' })
  expect(await asked()).toBe(1)
  await app.evaluate(() => (globalThis as unknown as { state: { release: () => void } }).state.release())
  await page.evaluate(() => (window as unknown as { first: Promise<unknown> }).first)

  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = () => Promise.reject(new Error('no dialog'))
  })
  await expect(page.evaluate(() => window.basira.openFolder())).rejects.toThrow('no dialog')
  await choose(app, null)
  await page.evaluate(() => window.basira.openFolder())
  expect(await app.evaluate(() => (globalThis as unknown as { asked: unknown }).asked)).toBeDefined()

  // The same for the save dialog of an export.
  await app.evaluate(({ dialog }) => {
    const state = (globalThis as unknown as { state: { asked: number; release: () => void } }).state
    state.asked = 0
    dialog.showSaveDialog = () =>
      new Promise((resolve) => {
        state.asked++
        state.release = () => resolve({ canceled: true, filePath: '' })
      })
  })
  await page.evaluate(() => {
    Object.assign(window, { second: window.basira.exportSummary({ format: 'txt', text: 'x' }) })
  })
  await expect.poll(asked).toBe(1)
  expect(await page.evaluate(() => window.basira.exportSummary({ format: 'txt', text: 'y' }))).toEqual({
    state: 'cancelled',
  })
  expect(await asked()).toBe(1)
  await app.evaluate(() => (globalThis as unknown as { state: { release: () => void } }).state.release())
  await page.evaluate(() => (window as unknown as { second: Promise<unknown> }).second)
})

test('goes on writing while the pages of a PDF or a print are drawn and closed', async ({
  app,
  page,
  data,
  fake,
}) => {
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await saveAs(app, join(data, 'x.pdf'))
  await app.evaluate(({ app }) => {
    app.on('web-contents-created', (_event, contents) => {
      contents.print = (_options, done) => done?.(true, '')
    })
  })
  await page.evaluate(() => {
    Object.assign(window, { test: window.basira.localTest('qwen3.5:2b') })
  })
  await chat(fake, 1)
  const pages = { pages: [[{ text: 'x' }]], images: [] }
  expect(
    await page.evaluate((pages) => window.basira.exportSummary({ format: 'pdf', ...pages }), pages),
  ).toMatchObject({ state: 'done' })
  expect(
    await page.evaluate((pages) => window.basira.printSummary({ ...pages, landscape: false }), pages),
  ).toBe('printed')
  finish(fake, said('Ready.'), end())
  expect(await page.evaluate(() => (window as unknown as { test: Promise<unknown> }).test)).toMatchObject({
    state: 'done',
    text: 'Ready.',
  })
  expect(fake.chatsCut).toBe(0)
})
