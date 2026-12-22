import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { isWebGLAvailable } from '../core/webgl'
import woodTextureUrl from '../assets/textures/wood_texture.jpg'
import marbleIvoryUrl from '../assets/textures/marble_ivory.jpg'
import marbleCoralUrl from '../assets/textures/marble_coral.jpg'
import ceramicSpeckleUrl from '../assets/textures/ceramic_speckle.jpg'

export { isWebGLAvailable }

export interface PbrMaterialBundle {
  textures: {
    wood: THREE.Texture
    ivory: THREE.Texture
    coral: THREE.Texture
    ceramic: THREE.Texture
  }
  materials: {
    wood: THREE.MeshStandardMaterial
    woodDark: THREE.MeshStandardMaterial
    ivory: THREE.MeshStandardMaterial
    coral: THREE.MeshStandardMaterial
    ceramic: THREE.MeshStandardMaterial
    toyBlue: THREE.MeshStandardMaterial
    gold: THREE.MeshStandardMaterial
  }
  dispose: () => void
}

function configureTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
  onLoad?: () => void,
): THREE.Texture {
  const tex = loader.load(url, onLoad)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Loads tabletop PBR textures (wood, ivory marble, coral marble, speckled ceramic)
 * and constructs calibrated MeshStandardMaterial instances with bump maps.
 */
export function createPbrTextures(maxAnisotropy = 4, onLoad?: () => void): PbrMaterialBundle {
  const loader = new THREE.TextureLoader()
  const aniso = Math.min(Math.max(1, maxAnisotropy), 4)

  const wood = configureTexture(loader, woodTextureUrl, 1.6, 1.6, aniso, onLoad)
  const ivory = configureTexture(loader, marbleIvoryUrl, 1, 1, aniso, onLoad)
  const coral = configureTexture(loader, marbleCoralUrl, 1, 1, aniso, onLoad)
  const ceramic = configureTexture(loader, ceramicSpeckleUrl, 2, 2, aniso, onLoad)

  const materials = {
    wood: new THREE.MeshStandardMaterial({
      map: wood,
      bumpMap: wood,
      bumpScale: 0.018,
      color: new THREE.Color('#E5B883'),
      roughness: 0.44,
      metalness: 0.04,
    }),
    woodDark: new THREE.MeshStandardMaterial({
      map: wood,
      bumpMap: wood,
      bumpScale: 0.024,
      color: new THREE.Color('#8E5D30'),
      roughness: 0.54,
      metalness: 0.05,
    }),
    ivory: new THREE.MeshStandardMaterial({
      map: ivory,
      bumpMap: ivory,
      bumpScale: 0.008,
      color: new THREE.Color('#FFF8E7'),
      roughness: 0.22,
      metalness: 0.08,
    }),
    coral: new THREE.MeshStandardMaterial({
      map: coral,
      bumpMap: coral,
      bumpScale: 0.008,
      color: new THREE.Color('#FF6D66'),
      roughness: 0.2,
      metalness: 0.1,
    }),
    ceramic: new THREE.MeshStandardMaterial({
      map: ceramic,
      bumpMap: ceramic,
      bumpScale: 0.012,
      color: new THREE.Color('#F7EFE1'),
      roughness: 0.28,
      metalness: 0.06,
    }),
    toyBlue: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0288D1'),
      bumpMap: ceramic,
      bumpScale: 0.004,
      roughness: 0.24,
      metalness: 0.12,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFB81C'),
      roughness: 0.22,
      metalness: 0.78,
      emissive: new THREE.Color('#B45309'),
      emissiveIntensity: 0.35,
    }),
  }

  return {
    textures: { wood, ivory, coral, ceramic },
    materials,
    dispose: () => {
      wood.dispose()
      ivory.dispose()
      coral.dispose()
      ceramic.dispose()
      for (const mat of Object.values(materials)) {
        mat.dispose()
      }
    },
  }
}

export interface StudioLights {
  hemi: THREE.HemisphereLight
  key: THREE.DirectionalLight
  fill: THREE.DirectionalLight
  rim: THREE.DirectionalLight
}

/**
 * Nintendo Clubhouse Games inspired warm 3-point studio lighting:
 * Hemisphere bounce + shadowed key light + warm fill + subtle rim light.
 */
export function setupStudioLighting(
  scene: THREE.Scene,
  options?: { shadowExtent?: number; keyPosition?: [number, number, number] },
): StudioLights {
  const shadowExtent = options?.shadowExtent ?? 6.5
  const [kx, ky, kz] = options?.keyPosition ?? [5.5, 9.5, 6.5]

  const hemi = new THREE.HemisphereLight(0xfff9ee, 0xd8b282, 1.15)
  hemi.position.set(0, 12, 0)
  scene.add(hemi)

  const key = new THREE.DirectionalLight(0xfff3dc, 1.85)
  key.position.set(kx, ky, kz)
  key.castShadow = true
  key.shadow.mapSize.width = 1024
  key.shadow.mapSize.height = 1024
  key.shadow.camera.near = 1
  key.shadow.camera.far = 28
  key.shadow.camera.left = -shadowExtent
  key.shadow.camera.right = shadowExtent
  key.shadow.camera.top = shadowExtent
  key.shadow.camera.bottom = -shadowExtent
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.02
  scene.add(key)

  const fill = new THREE.DirectionalLight(0xffdfb8, 0.78)
  fill.position.set(-6, 5.5, 5)
  scene.add(fill)

  const rim = new THREE.DirectionalLight(0xd9f1ff, 0.48)
  rim.position.set(-2, 7, -7.5)
  scene.add(rim)

  return { hemi, key, fill, rim }
}

/**
 * Recursively disposes geometries and materials of a Three.js Object3D tree,
 * skipping shared materials present in `preserveMaterials`.
 */
export function disposeObject3D(
  root: THREE.Object3D,
  preserveMaterials?: ReadonlySet<THREE.Material>,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of mats) {
        if (!preserveMaterials || !preserveMaterials.has(m)) {
          m.dispose()
        }
      }
    }
  })
}

export interface Tabletop3DContext {
  container: HTMLDivElement
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  pbr: PbrMaterialBundle
  requestRender: () => void
}

interface Tabletop3DViewProps {
  /** Aspect ratio CSS string, e.g. '1 / 1' or '7 / 6.6' */
  aspectRatio?: string
  /** Optional minimum height in px */
  minHeight?: number
  /** Camera field of view in degrees */
  fov?: number
  /** Background CSS gradient behind the transparent WebGL canvas */
  background?: string
  /** Accessible label for the 3D stage */
  ariaLabel: string
  /** Hint badge displayed softly at bottom-right */
  hint?: string
  /**
   * Optional value whose changes wake demand-mode rendering without recreating
   * the WebGL context (e.g. moveCount or a state snapshot key).
   */
  renderTrigger?: unknown
  /**
   * Called once when the WebGL renderer, scene, camera and PBR bundle are ready.
   * Return `true` from `onFrame` while animations/damping still need another frame.
   */
  onSetup: (ctx: Tabletop3DContext) => {
    onFrame?: (dt: number, elapsed: number) => boolean | void
    onCleanup?: () => void
  } | void
}

/**
 * Reusable responsive 3D tabletop viewport with automatic ResizeObserver,
 * demand-driven rendering paused off-screen via IntersectionObserver, warm studio
 * lighting, PBR materials, and full WebGL disposal.
 */
export function Tabletop3DView({
  aspectRatio = '1 / 1',
  minHeight = 320,
  fov = 38,
  background = 'radial-gradient(circle at 50% 24%, #FFF9EC 0%, #F1DFC2 62%, #DFC092 100%)',
  ariaLabel,
  hint,
  renderTrigger,
  onSetup,
}: Tabletop3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const onSetupRef = useRef(onSetup)
  const requestRenderRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    onSetupRef.current = onSetup
  }, [onSetup])

  useEffect(() => {
    requestRenderRef.current?.()
  }, [renderTrigger])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !isWebGLAvailable()) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap // PCFSoftShadowMap was removed in three r18x
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.touchAction = 'none'
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const initialW = Math.max(container.clientWidth, 280)
    const initialH = Math.max(container.clientHeight, minHeight)
    const camera = new THREE.PerspectiveCamera(fov, initialW / initialH, 0.1, 100)
    renderer.setSize(initialW, initialH, false)

    let disposed = false
    let isIntersecting = true
    let isPageVisible = !document.hidden
    let rafId = 0
    let needsRenderOnResume = false
    let lastTime = performance.now()
    const startTime = lastTime

    let hooks: {
      onFrame?: (dt: number, elapsed: number) => boolean | void
      onCleanup?: () => void
    } | void = undefined

    const animate = (now: number) => {
      rafId = 0
      if (disposed) return
      if (!isIntersecting || !isPageVisible) {
        needsRenderOnResume = true
        return
      }
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05)
      lastTime = now
      const elapsed = (now - startTime) / 1000
      const keepGoing = hooks?.onFrame?.(dt, elapsed) === true
      renderer.render(scene, camera)
      if (keepGoing) {
        scheduleFrame()
      }
    }

    const scheduleFrame = () => {
      if (disposed || rafId !== 0) return
      if (!isIntersecting || !isPageVisible) {
        needsRenderOnResume = true
        return
      }
      rafId = window.requestAnimationFrame(animate)
    }

    const requestRender = () => {
      if (disposed) return
      if (!isIntersecting || !isPageVisible) {
        needsRenderOnResume = true
        return
      }
      scheduleFrame()
    }
    requestRenderRef.current = requestRender

    const pbr = createPbrTextures(renderer.capabilities.getMaxAnisotropy(), requestRender)
    setupStudioLighting(scene)

    hooks = onSetupRef.current({ container, renderer, scene, camera, pbr, requestRender })

    const handleResize = () => {
      const w = Math.max(container.clientWidth, 1)
      const h = Math.max(container.clientHeight, 1)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      requestRender()
    }

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(container)

    const resumeIfNeeded = () => {
      if (isIntersecting && isPageVisible && needsRenderOnResume) {
        needsRenderOnResume = false
        lastTime = performance.now()
        scheduleFrame()
      }
    }

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0]
              isIntersecting = entry ? entry.isIntersecting : true
              if (!isIntersecting && rafId !== 0) {
                window.cancelAnimationFrame(rafId)
                rafId = 0
                needsRenderOnResume = true
              } else {
                resumeIfNeeded()
              }
            },
            { threshold: 0 },
          )
        : null
    intersectionObserver?.observe(container)

    const onVisibility = () => {
      isPageVisible = !document.hidden
      if (!isPageVisible && rafId !== 0) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
        needsRenderOnResume = true
      } else {
        resumeIfNeeded()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const wakeOnPointer = () => requestRender()
    const canvasEl = renderer.domElement
    canvasEl.addEventListener('pointerdown', wakeOnPointer, { passive: true })
    canvasEl.addEventListener('pointermove', wakeOnPointer, { passive: true })
    canvasEl.addEventListener('pointerup', wakeOnPointer, { passive: true })
    canvasEl.addEventListener('pointerleave', wakeOnPointer, { passive: true })

    scheduleFrame()

    return () => {
      disposed = true
      requestRenderRef.current = null
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      intersectionObserver?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      canvasEl.removeEventListener('pointerdown', wakeOnPointer)
      canvasEl.removeEventListener('pointermove', wakeOnPointer)
      canvasEl.removeEventListener('pointerup', wakeOnPointer)
      canvasEl.removeEventListener('pointerleave', wakeOnPointer)
      hooks?.onCleanup?.()
      const sharedMats = new Set<THREE.Material>(Object.values(pbr.materials))
      disposeObject3D(scene, sharedMats)
      pbr.dispose()
      renderer.dispose()
      // Release the GPU context right away; browsers cap live WebGL contexts
      // (~16) and StrictMode / 2D↔3D toggles create new ones.
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [fov, minHeight])

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={ariaLabel}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        minHeight,
        background,
        borderRadius: 'calc(var(--radius-lg) - 8px)',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
      }}
    >
      {hint && (
        <div
          style={{
            position: 'absolute',
            right: 10,
            bottom: 8,
            padding: '3px 9px',
            borderRadius: 999,
            background: 'rgba(56, 36, 16, 0.62)',
            color: '#FFF9EC',
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.01em',
            pointerEvents: 'none',
            backdropFilter: 'blur(4px)',
            zIndex: 2,
          }}
        >
          {hint}
        </div>
      )}
    </div>
  )
}

// GameFrame detects board children by displayName; minified builds rename functions.
Tabletop3DView.displayName = 'Tabletop3DView'
