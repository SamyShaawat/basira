// The tooltips, which are the buttons' descriptions, and the note about the theme in Settings.
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './app'
import { open, playback, slices, tool, tools } from './drawing'

const top = (page: Page, name: string) =>
  page.locator('.topbar').getByRole('button', { name, exact: true })

/** The text is the tooltip and the description; the name stays what it was. */
async function tip(control: Locator, name: string, text: string) {
  await expect(control).toHaveAccessibleName(name)
  await expect(control).toHaveAttribute('title', text)
  await expect(control).toHaveAccessibleDescription(text)
}

const appearance = (to: string) => `Switch to the ${to} appearance (Ctrl+Shift+L)`
const OPEN = 'Open a folder, a DICOMDIR, the sample study or a recent study'

test('says on each control what it does and by which key, in both themes and while playing', async ({
  app,
  page,
  data,
}) => {
  // Also before a study is open.
  await tip(top(page, 'Open'), 'Open', OPEN)
  await tip(top(page, 'Dark mode'), 'Dark mode', appearance('dark'))

  await open(app, page, data, slices(2))
  await tip(top(page, 'Open'), 'Open', OPEN)
  for (const [name, text] of [
    ['Select', 'Inspect positions and pixel values (Esc)'],
    ['Pan', 'Drag to move the image. The middle mouse button also pans (P)'],
    ['Measure', 'Click two points to measure a distance (M)'],
    ['Angle', 'Click the corner first, then one point on each arm (A)'],
    ['ROI', 'Drag an oval to see the mean value and area inside it (R)'],
    ['Contrast', 'Drag sideways for contrast and up or down for brightness (C)'],
    ['Fit', 'Fit the image to the window and restore its contrast (F)'],
    ['Clear', 'Remove the drawings on this image'],
  ])
    await tip(tool(page, name!), name!, text!)
  await tip(tools(page).getByRole('combobox'), 'Window preset', 'Contrast preset')

  const button = (name: string) => playback(page).getByRole('button', { name, exact: true })
  await tip(button('Play'), 'Play', 'Play the images as a movie (Space)')
  await tip(button('Previous'), 'Previous', 'Previous image (Up arrow or mouse wheel)')
  await tip(button('Next'), 'Next', 'Next image (Down arrow or mouse wheel)')
  await page.keyboard.press(' ')
  await tip(button('Pause'), 'Pause', 'Pause the movie (Space)')
  await page.keyboard.press(' ')
  await tip(button('Play'), 'Play', 'Play the images as a movie (Space)')

  // The tour is not built: its button says nothing yet.
  await expect(top(page, 'Tour')).not.toHaveAttribute('title', /./)

  await page.keyboard.press('Control+Shift+L')
  await tip(top(page, 'Light mode'), 'Light mode', appearance('light'))
  await top(page, 'Light mode').click()
  await tip(top(page, 'Dark mode'), 'Dark mode', appearance('dark'))
})

test('names in Settings, Appearance the two other ways to switch the theme', async ({ page }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByRole('tab', { name: 'Appearance' }).click()
  await expect(dialog.getByRole('tabpanel').locator('p')).toHaveText(
    'You can also switch themes from View > Dark mode or the button in the top bar.',
  )
})
