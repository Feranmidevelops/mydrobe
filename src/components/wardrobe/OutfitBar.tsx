import type { RefObject } from 'react'
import type { Garment } from '../../features/garments/garment.types'
import { isWearingOutfit } from '../../features/outfits/outfit.operations'
import { resolveSelection } from '../../features/outfits/outfit.selection'
import { useWardrobeStore } from '../../store/wardrobe.store'
import { CheckIcon } from '../ui/icons'
import { GarmentThumbnail } from './GarmentThumbnail'
import { useOutOfReach } from './useOutOfReach'

interface OutfitBarProps {
  garments: Garment[]
  /** Where the outfit's own Save sits, at the top of the panel; the bar shows while that's out of sight. */
  saveArea: RefObject<HTMLElement | null>
  /** Takes you back up to the outfit and opens its name form. */
  onSave: () => void
}

/**
 * Keeps saving in reach while you browse the wardrobe: once the outfit at the
 * top of the panel has scrolled away, a slim bar along the bottom shows what's
 * worn and a Save button that takes you back to name it.
 */
export function OutfitBar({ garments, saveArea, onSave }: OutfitBarProps) {
  const selection = useWardrobeStore((state) => state.selection)
  const bodyPreset = useWardrobeStore((state) => state.bodyPreset)
  const outfits = useWardrobeStore((state) => state.outfits)
  const worn = resolveSelection(selection, garments)
  const wornIds = worn.map(({ garment }) => garment.id).join()
  const shown = useOutOfReach(saveArea, worn.length > 0, wornIds)
  if (!shown) return null

  const savedAs = outfits.find((outfit) => isWearingOutfit(outfit, selection, bodyPreset, garments))
  return (
    <div
      role="group"
      aria-label="Your outfit"
      className="sticky bottom-0 z-10 -mx-4 -mb-4 flex animate-appear items-center gap-3 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:-mb-6 sm:px-6"
    >
      <ul aria-hidden="true" className="flex shrink-0 -space-x-2">
        {worn.map(({ garment }) => (
          <li key={garment.id} className="grid size-9 place-items-center rounded-full bg-mist ring-2 ring-surface">
            <GarmentThumbnail garment={garment} size={28} />
          </li>
        ))}
      </ul>
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
        {worn.map(({ garment }) => garment.name).join(' · ')}
      </p>
      {savedAs ? (
        <p className="flex shrink-0 items-center gap-1.5 text-xs text-ink-soft">
          <CheckIcon className="size-3.5 text-ink" />
          Saved
        </p>
      ) : (
        <button
          type="button"
          onClick={onSave}
          className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-cream transition hover:bg-cocoa"
        >
          Save outfit
        </button>
      )}
    </div>
  )
}
