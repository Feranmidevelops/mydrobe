import { PHOTOS } from './fixtures/photos.ts'
import { currentOutfit, garmentCard, openFittingRoom, photoGarment, seedGarments } from './support/fitting-room.ts'
import { expect, test } from './support/test.ts'

/*
 * Someone opening the fitting room for the first time finds the mannequin
 * dressed in a starter look, the one the landing page shows on its Medium
 * figure, instead of standing bare. Once they've dressed it themselves, it
 * opens as it always has: what's on isn't remembered between visits.
 */

test.use({ returningVisitor: false })

const HINT = 'Here’s a look to start with'

test('a first visit opens on a dressed mannequin, until you dress it yourself', async ({ page }) => {
  await openFittingRoom(page)
  const outfit = currentOutfit(page)
  await expect(garmentCard(page, 'Oxford stripe shirt')).toHaveAttribute('aria-pressed', 'true')
  await expect(garmentCard(page, 'Stone chinos')).toHaveAttribute('aria-pressed', 'true')
  await expect(outfit.getByText(HINT)).toBeVisible()
  // Coming back before choosing anything still counts as a first visit.
  await openFittingRoom(page)
  await expect(garmentCard(page, 'Stone chinos')).toHaveAttribute('aria-pressed', 'true')

  // Swapping a piece makes the look theirs: the hint goes, and later visits open bare as before.
  await garmentCard(page, 'Indigo denim').click()
  await expect(garmentCard(page, 'Indigo denim')).toHaveAttribute('aria-pressed', 'true')
  await expect(outfit.getByText(HINT)).toHaveCount(0)
  await openFittingRoom(page)
  await expect(garmentCard(page, 'Oxford stripe shirt')).toHaveAttribute('aria-pressed', 'false')
  await expect(outfit.getByText('Pick a shirt and trousers from your wardrobe')).toBeVisible()
})

test('someone with clothes saved here is no first-time visitor', async ({ page }) => {
  await openFittingRoom(page)
  await expect(garmentCard(page, 'Oxford stripe shirt'), 'a first visit').toHaveAttribute('aria-pressed', 'true')

  // Clothes added on an earlier visit, without ever dressing the mannequin.
  await seedGarments(page, [photoGarment('Saved red shirt', PHOTOS.shirt, 'shirt', '#b3261e')])
  await openFittingRoom(page)
  await expect(garmentCard(page, 'Saved red shirt')).toBeVisible()
  await expect(garmentCard(page, 'Oxford stripe shirt')).toHaveAttribute('aria-pressed', 'false')
  await expect(currentOutfit(page).getByText('Pick a shirt and trousers from your wardrobe')).toBeVisible()
})
