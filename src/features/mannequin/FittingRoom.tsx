import { ContactShadows } from '@react-three/drei'
import { addAfterEffect, Canvas } from '@react-three/fiber'
import { lazy, Suspense } from 'react'
import { useWardrobeGarments } from '../../hooks/useWardrobeGarments'
import { mark, PERF_MARKS, PERF_PROBE } from '../../lib/perf'
import { useWardrobeStore } from '../../store/wardrobe.store'
import { resolveSelection } from '../outfits/outfit.selection'
import { bodyShapeFor } from './body-geometry'
import { BodySizePrefetch } from './BodySizePrefetch'
import { CameraRig } from './CameraRig'
import { CAMERA_FOV } from './camera-views'
import { GarmentMesh } from './GarmentMesh'
import { PLINTH_COLOR } from './light-rig'
import { Mannequin } from './Mannequin'
import { ShaderWarmup } from './ShaderWarmup'
import { StudioLighting } from './StudioLighting'

/**
 * Drei's ContactShadows blurs on a helper plane fixed at y = 0, so its own
 * plane must sit slightly below 0: above it, the blur plane falls behind the
 * shadow camera and the shadow comes out empty.
 */
const CONTACT_SHADOW_Y = -0.001

/** Only with ?perf: frame timings and renderer figures for the performance suite. */
const PerfProbe = PERF_PROBE ? lazy(() => import('./PerfProbe')) : null

/** The plinth's top sits just under the contact shadow; see CONTACT_SHADOW_Y. */
function Plinth() {
  return (
    <mesh position={[0, -0.018, 0]}>
      <cylinderGeometry args={[0.62, 0.64, 0.03, 96]} />
      <meshStandardMaterial color={PLINTH_COLOR} roughness={0.85} />
    </mesh>
  )
}

interface FittingRoomProps {
  /** Called if the browser takes the 3D context away, as phones short of memory can. */
  onContextLost?: () => void
  /** Called once the mannequin has been drawn for the first time. */
  onFirstFrame?: () => void
}

export default function FittingRoom({ onContextLost, onFirstFrame }: FittingRoomProps) {
  const preset = useWardrobeStore((state) => state.bodyPreset)
  const selection = useWardrobeStore((state) => state.selection)
  const garments = useWardrobeGarments()
  const shape = bodyShapeFor(preset)
  const worn = resolveSelection(selection, garments).flatMap(({ garment, renderability }) =>
    renderability.renderable ? [{ garment, templateId: renderability.template.id }] : [],
  )

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [0, 1.2, 4.5], fov: CAMERA_FOV, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      // A label alone on the wrapper div isn't read out; as a picture it is.
      role="img"
      aria-label="3D mannequin. Drag to rotate, scroll or pinch to zoom."
      onCreated={({ gl }) => {
        // This runs before anything is drawn. With frameloop="demand" frames only
        // run when asked for, so the first frame is the first after-render pass in
        // which the renderer has actually drawn.
        mark(PERF_MARKS.canvasCreated)
        const stopWatching = addAfterEffect(() => {
          if (gl.info.render.frame === 0) return
          stopWatching()
          // The tone mapping it was drawn with, so a test can see the studio's is in place.
          mark(PERF_MARKS.firstFrame, {
            calls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            toneMapping: gl.toneMapping,
            exposure: gl.toneMappingExposure,
          })
          onFirstFrame?.()
        })
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          // Let the page offer a restart rather than leave a frozen picture.
          event.preventDefault()
          onContextLost?.()
        })
      }}
    >
      <StudioLighting />
      <group scale={shape.scale}>
        <Mannequin shape={shape} />
        {worn.map(({ garment, templateId }) => (
          <GarmentMesh key={garment.id} garment={garment} templateId={templateId} shape={shape} />
        ))}
      </group>
      <Plinth />
      <ContactShadows
        // Drawn once, then again each time this re-renders, which every change of
        // body size or outfit does. Never remount it to redraw it (with a key, say):
        // drei doesn't free its render targets, so each remount kept nearly 4 MB of GPU memory.
        frames={1}
        position={[0, CONTACT_SHADOW_Y, 0]}
        scale={1.6}
        resolution={512}
        blur={2.2}
        far={1.2}
        opacity={0.55}
        color="#3a2a1e"
      />
      <CameraRig />
      <ShaderWarmup />
      <BodySizePrefetch templateIds={worn.map(({ templateId }) => templateId)} />
      {PerfProbe && (
        <Suspense fallback={null}>
          <PerfProbe />
        </Suspense>
      )}
    </Canvas>
  )
}
