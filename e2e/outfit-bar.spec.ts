import { currentOutfit, garmentCard, openFittingRoom, wardrobe } from './support/fitting-room.ts'
import { expect, test } from './support/test.ts'

/*
 * The outfit, with its Save, sits at the top of the side panel, and browsing
 * the wardrobe scrolls it away. A bar along the bottom keeps it in reach, and
 * stays out of the way the rest of the time.
 */

test('saving stays in reach after browsing down the wardrobe', async ({ page }) => {
  await openFittingRoom(page)
  const outfit = currentOutfit(page)
  const bar = page.getByRole('group', { name: 'Your outfit' })
  const browseTo = (where: 'top' | 'bottom') =>
    wardrobe(page).evaluate((panel, where) => panel.scrollTo(0, where === 'top' ? 0 : panel.scrollHeight), where)

  await browseTo('bottom')
  await expect(bar, 'with nothing on').toHaveCount(0)

  await garmentCard(page, 'Oxford stripe shirt').click()
  await garmentCard(page, 'Black tailored trousers').click()
  await browseTo('top')
  await expect(outfit.getByRole('button', { name: 'Save outfit' })).toBeInViewport()
  await expect(bar, 'while the outfit is in sight').toHaveCount(0)

  // Browsing to the bottom of the wardrobe takes the outfit and its Save out of sight.
  await browseTo('bottom')
  await expect(outfit.getByRole('button', { name: 'Save outfit' })).not.toBeInViewport()
  await expect(bar).toBeInViewport()
  await expect(bar).toContainText('Oxford stripe shirt')
  await expect(bar).toContainText('Black tailored trousers')

  // Its Save goes back up to the outfit, ready for a name.
  await bar.getByRole('button', { name: 'Save outfit' }).click()
  const name = outfit.getByLabel('Name this outfit')
  await expect(name).toBeFocused()
  await expect(name).toBeInViewport()
  await expect(bar).toHaveCount(0)
  await outfit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(outfit.getByText('Saved as “Look 1”')).toBeVisible()
})
