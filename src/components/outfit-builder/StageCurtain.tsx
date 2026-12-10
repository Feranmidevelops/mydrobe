import { ViewerLoading } from './ViewerLoading'

export type CurtainState = 'closed' | 'opening' | 'open'

interface StageCurtainProps {
  state: CurtainState
  /** Called once it has drawn back, so the stage can take it away. */
  onOpened: () => void
}

/**
 * It's a fitting room: while the 3D view loads, a linen curtain hangs across
 * the stage with word of how it's going, and once the mannequin is drawn it
 * draws back to either side. Plain CSS, so there's nothing to download. With
 * reduced motion it fades instead (see .stage-curtain in index.css).
 */
export function StageCurtain({ state, onOpened }: StageCurtainProps) {
  if (state === 'open') return null
  const opening = state === 'opening'
  return (
    <div
      data-curtain={state}
      aria-hidden={opening || undefined}
      className={`stage-curtain ${opening ? 'pointer-events-none' : ''}`}
      onTransitionEnd={(event) => {
        // The left panel's draw, or the whole curtain's fade with reduced motion.
        if (opening && (event.target === event.currentTarget || event.target === event.currentTarget.firstElementChild)) onOpened()
      }}
    >
      <div className="stage-curtain-panel" data-side="left" />
      <div className="stage-curtain-panel" data-side="right" />
      {!opening && (
        <div className="absolute inset-0">
          <ViewerLoading />
        </div>
      )}
    </div>
  )
}
