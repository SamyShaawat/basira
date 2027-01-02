// What the pictures of the README and of the website share. The model's answers are canned text,
// written here.
import type { Page } from '@playwright/test'
import { expect, prepared } from './app'
import { area } from './drawing'
import { end, type Fake, finish, chat, said } from './ollama'

export const SLICES = [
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
/** The sample study is open and its thumbnails are drawn. */
export async function opened(page: Page) {
  await prepared(page)
  await expect(page.getByRole('complementary', { name: 'Series' }).locator('img.thumb')).toHaveCount(5)
}

/** Answers the chats of one analysis of the sample of this series. */
export async function answer(fake: Fake, from: number) {
  for (const [i, text] of SLICES.entries()) {
    await chat(fake, from + i)
    finish(fake, said(text), end())
  }
}

/** The place of a point of the image, as shares of its square, in the window. */
export async function on(page: Page, x: number, y: number) {
  const box = (await area(page).boundingBox())!
  const side = Math.min(box.width, box.height)
  return [box.x + box.width / 2 + (x - 0.5) * side, box.y + box.height / 2 + (y - 0.5) * side] as const
}

/** A drag, or two clicks of a measure tool, from one point of the image to another. */
export async function line(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...(await on(page, ...from)))
  await page.mouse.down()
  await page.mouse.move(...(await on(page, ...to)))
  await page.mouse.up()
}
