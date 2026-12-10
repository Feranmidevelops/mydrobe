import type { Page } from '@playwright/test'
import { openFittingRoom, stage, stageCanvas, storageReady, VIEWER_CHUNK } from './support/fitting-room.ts'
import { waitForFirstFrame } from './support/marks.ts'
import { expect, test } from './support/test.ts'

/*
 * It's a fitting room: while the 3D view loads, a curtain hangs across the
 * stage with word of how it's going, and once the mannequin is drawn it draws
 * back out of the way.
 */

const curtain = (page: Page) => stage(page).locator('[data-curtain]')

/** Holds back every request matching `pattern` until the returned function is called. */
async function hold(page: Page, pattern: RegExp) {
  let release!: () => void
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(pattern, async (route) => {
    await released
    await route.continue()
  })
  return release
}

test('a curtain hangs across the stage while the 3D view loads, then opens on the mannequin', async ({ page }) => {
  const release = await hold(page, VIEWER_CHUNK)
  await page.goto('/fitting-room')
  await expect(storageReady(page)).toBeVisible()
  await expect(curtain(page)).toHaveAttribute('data-curtain', 'closed')
  await expect(curtain(page).getByRole('status')).toHaveText(/Setting up the fitting room/)

  release()
  await waitForFirstFrame(page)
  await expect(curtain(page)).toHaveCount(0)
  await expect(stageCanvas(page)).toBeVisible()
})

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  test('the curtain draws back to the sides and then leaves the stage', async ({ page }) => {
    const release = await hold(page, VIEWER_CHUNK)
    await page.goto('/fitting-room')
    await expect(curtain(page)).toHaveAttribute('data-curtain', 'closed')
    release()
    await expect(curtain(page)).toHaveAttribute('data-curtain', 'opening')
    // Gone once drawn back, so it never stands between a finger and the mannequin.
    await expect(curtain(page)).toHaveCount(0)
    await openFittingRoom(page)
  })
})
