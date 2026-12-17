import { useEffect, useRef, useState } from 'react'
import type { ComponentRef, ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { RotateCcw } from 'lucide-react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { isWebGLAvailable } from '../Tabletop3DView'

export interface OrbitLimits {
  minPolarAngle?: number
  maxPolarAngle?: number
  minDistance?: number
  maxDistance?: number
}

export interface Stage25DProps {
  ariaLabel: string
  aspectRatio?: string
  minHeight?: number
  background?: string
  cameraPosition: [number, number, number]
  cameraTarget?: [number, number, number]
  fov?: number
  enableOrbit?: boolean
  orbitLimits?: OrbitLimits
  frameloop?: 'demand' | 'always'
  hint?: string
  badge?: string
  fallback?: ReactNode
  children: ReactNode
}

function OfflineStudioEnv() {
  const { gl, scene, invalidate } = useThree()

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    pmrem.compileEquirectangularShader()
    const roomEnv = new RoomEnvironment()
    const envRT = pmrem.fromScene(roomEnv, 0.04)
    const prevEnv = scene.environment
    scene.environment = envRT.texture
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = 0.58
    }
    invalidate()

    return () => {
      scene.environment = prevEnv
      envRT.dispose()
      roomEnv.dispose()
      pmrem.dispose()
    }
  }, [gl, scene, invalidate])

  return null
}

function ContextCleanup() {
  const { gl } = useThree()

  useEffect(() => {
    return () => {
      gl.dispose()
      // Release GPU context immediately so 2D/3D toggles and navigation never hit browser limits.
      gl.forceContextLoss()
    }
  }, [gl])

  return null
}

interface CameraRigProps {
  cameraPosition: [number, number, number]
  cameraTarget: [number, number, number]
  enableOrbit: boolean
  orbitLimits?: OrbitLimits
  resetVersion: number
}

function CameraRig({
  cameraPosition,
  cameraTarget,
  enableOrbit,
  orbitLimits,
  resetVersion,
}: CameraRigProps) {
  const { camera, invalidate } = useThree()
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null)
  const [px, py, pz] = cameraPosition
  const [tx, ty, tz] = cameraTarget

  useEffect(() => {
    camera.position.set(px, py, pz)
    camera.lookAt(tx, ty, tz)
    camera.updateProjectionMatrix()
    if (controlsRef.current) {
      controlsRef.current.target.set(tx, ty, tz)
      controlsRef.current.update()
    }
    invalidate()
  }, [camera, px, py, pz, tx, ty, tz, resetVersion, invalidate])

  if (!enableOrbit) return null

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[tx, ty, tz]}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={orbitLimits?.minPolarAngle ?? 0.32}
      maxPolarAngle={orbitLimits?.maxPolarAngle ?? 1.18}
      minDistance={orbitLimits?.minDistance ?? 4.5}
      maxDistance={orbitLimits?.maxDistance ?? 16}
    />
  )
}

/**
 * Shared R3F 2.5D/3D tabletop stage with offline RoomEnvironment studio reflections,
 * warm 3-point lighting, on-demand rendering, WebGL fallback, and clean GPU disposal.
 */
export function Stage25D({
  ariaLabel,
  aspectRatio = '1 / 1',
  minHeight = 280,
  background = 'radial-gradient(circle at 50% 24%, #FFF9EC 0%, #EADAC0 62%, #D4B892 100%)',
  cameraPosition,
  cameraTarget = [0, 0, 0],
  fov = 28,
  enableOrbit = false,
  orbitLimits,
  frameloop = 'demand',
  hint,
  badge,
  fallback = null,
  children,
}: Stage25DProps) {
  const [resetVersion, setResetVersion] = useState(0)
  const webglOk = isWebGLAvailable()

  if (!webglOk) {
    return <>{fallback}</>
  }

  return (
    <div
      className="canvas-3d-wrap"
      role="application"
      aria-label={ariaLabel}
      style={{
        aspectRatio,
        minHeight,
        background,
      }}
    >
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        frameloop={frameloop}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        camera={{
          position: cameraPosition,
          fov,
          near: 0.1,
          far: 100,
        }}
      >
        <OfflineStudioEnv />
        <ContextCleanup />
        <CameraRig
          cameraPosition={cameraPosition}
          cameraTarget={cameraTarget}
          enableOrbit={enableOrbit}
          orbitLimits={orbitLimits}
          resetVersion={resetVersion}
        />

        {/* Warm Nintendo Clubhouse Games inspired 3-point studio lighting */}
        <hemisphereLight args={['#FFF9EE', '#D8B282', 0.95]} position={[0, 12, 0]} />
        <directionalLight
          color="#FFF3DC"
          intensity={1.55}
          position={[5.5, 10.5, 6.5]}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={30}
          shadow-camera-left={-7.5}
          shadow-camera-right={7.5}
          shadow-camera-top={7.5}
          shadow-camera-bottom={-7.5}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <directionalLight color="#FFDFB8" intensity={0.55} position={[-6, 5.5, 5]} />
        <directionalLight color="#D9F1FF" intensity={0.38} position={[-2, 7, -7.5]} />

        {children}
      </Canvas>

      {badge && <div className="view-3d-badge">{badge}</div>}

      {enableOrbit && (
        <div className="stage-25d-toolbar">
          <button
            type="button"
            className="stage-25d-reset-btn"
            onClick={() => setResetVersion((v) => v + 1)}
            title="Kamera açısını sıfırla"
          >
            <RotateCcw size={13} />
            Açıyı Sıfırla
          </button>
        </div>
      )}

      {hint && <div className="hint-3d-bar">{hint}</div>}
    </div>
  )
}

// GameFrame detects board children by displayName; minified builds rename functions.
Stage25D.displayName = 'Stage25D'
