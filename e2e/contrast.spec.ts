import type { Locator, Page } from '@playwright/test'
import { decodePng, type Pixels } from './support/png.ts'
import { currentOutfit, garmentCard, openFittingRoom, stage } from './support/fitting-room.ts'
import { expect, test } from './support/test.ts'

/*
 * Contrast where the automatic accessibility check can't look: axe skips text
 * on a gradient and doesn't measure a control's outline. So these read the
 * pixels on screen: WCAG asks 4.5:1 for small text and 3:1 for the edge that
 * shows where a text field is.
 */

type Rgb = [number, number, number]

const channel = (value: number) => {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
const contrast = (a: Rgb, b: Rgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}
const pixel = ({ data, width }: Pixels, x: number, y: number): Rgb => {
  const i = (y * width + x) * 4
  return [data[i], data[i + 1], data[i + 2]]
}

/** The text's colour against the darkest and lightest of what's behind it, with the text hidden. */
async function worstContrast(page: Page, text: Locator) {
  const colour = await text.evaluate((element) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = getComputedStyle(element).color
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)] as Rgb
  })
  const box = (await text.boundingBox())!
  await text.evaluate((element) => ((element as HTMLElement).style.visibility = 'hidden'))
  const backdrop = decodePng(await page.screenshot({ clip: box }))
  await text.evaluate((element) => ((element as HTMLElement).style.visibility = ''))
  let worst = Infinity
  for (let y = 0; y < backdrop.height; y++) {
    for (let x = 0; x < backdrop.width; x++) worst = Math.min(worst, contrast(colour, pixel(backdrop, x, y)))
  }
  return worst
}

test('small text on the 3D stage stays readable against its backdrop', async ({ page }) => {
  await openFittingRoom(page)
  for (const words of ['Drag to rotate · scroll to zoom', 'Visual body shapes, not size advice']) {
    expect(await worstContrast(page, stage(page).getByText(words)), words).toBeGreaterThanOrEqual(4.5)
  }
})

test('the outfit name field shows its edge', async ({ page }) => {
  await openFittingRoom(page)
  await garmentCard(page, 'Oxford stripe shirt').click()
  await currentOutfit(page).getByRole('button', { name: 'Save outfit' }).click()
  const field = currentOutfit(page).getByLabel('Name this outfit')
  await expect(field).toBeFocused()
  await field.blur() // the focus ring would stand in for the edge

  // Down the middle of the field's top edge: the outline and the colours either side of it.
  const box = (await field.boundingBox())!
  const x = Math.round(box.x + box.width / 2)
  const top = Math.round(box.y)
  const strip = decodePng(await page.screenshot({ clip: { x, y: top - 4, width: 1, height: 9 } }))
  const rows = Array.from({ length: strip.height }, (_, y) => pixel(strip, 0, y))
  const edge = rows.reduce((darkest, each) => (luminance(each) < luminance(darkest) ? each : darkest))
  const at = rows.indexOf(edge)
  const outside = rows[Math.max(0, at - 3)]
  const inside = rows[Math.min(rows.length - 1, at + 3)]
  expect(contrast(edge, outside), 'edge against the panel').toBeGreaterThanOrEqual(3)
  expect(contrast(edge, inside), 'edge against the field').toBeGreaterThanOrEqual(3)
})
