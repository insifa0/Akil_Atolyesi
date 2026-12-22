import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { ArrowUpCircle, Box, Check, Eye, Grid2x2, Layers } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { Tabletop3DView, isWebGLAvailable } from '../../components/Tabletop3DView'
import type { Tabletop3DContext } from '../../components/Tabletop3DView'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { scheduleBotMove } from '../../core/geometry'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  ALL_NODES,
  LEVEL_SIZES,
  NODE_MAP,
  applyAction,
  chooseBotAction,
  createInitialState,
  getFreeOwnSpheres,
  getPlayableTargets,
  getValidElevationTargets,
  isFreeSphere,
} from './rules'
import type { PyramidNode, PylosAction, PylosState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

type LayerViewMode = 'all' | 'xray' | 0 | 1 | 2 | 3

const SPACING = 76
const BASE_X = 76
const BASE_Y = 86

function projectNode(n: PyramidNode): { cx: number; cy: number; r: number } {
  const cx = BASE_X + (n.x + n.z * 0.5) * SPACING
  // Slight upward shift per layer gives tactile 2.5D pyramid relief while keeping exact pocket alignment
  const cy = BASE_Y + (n.y + n.z * 0.5) * SPACING - n.z * 7
  const r = 30 - n.z * 1.6
  return { cx, cy, r }
}

const SPHERE_R_3D = 0.5
const CELL_D_3D = 1.04
const LAYER_H_3D = CELL_D_3D / Math.SQRT2
const DRAG_THRESHOLD_PX = 8

function nodeToPos3D(n: PyramidNode): THREE.Vector3 {
  const size = LEVEL_SIZES[n.z]
  const half = (size - 1) / 2
  const wx = (n.x - half) * CELL_D_3D
  const wz = (n.y - half) * CELL_D_3D
  const wy = SPHERE_R_3D * 0.84 + n.z * LAYER_H_3D
  return new THREE.Vector3(wx, wy, wz)
}

interface PylosStage3DProps {
  state: PylosState
  viewMode: LayerViewMode
  isBotTurn: boolean
  elevateFrom: string | null
  playableTargets: ReadonlySet<string>
  elevateTargets: ReadonlySet<string>
  freeOwnSpheres: ReadonlySet<string>
  reducedMotion: boolean
  onNodeClick: (node: PyramidNode) => void
}

interface SphereEntry3D {
  mesh: THREE.Mesh
  owner: 'p1' | 'p2'
  baseY: number
  animProgress: number
}

function PylosStage3D({
  state,
  viewMode,
  isBotTurn,
  elevateFrom,
  playableTargets,
  elevateTargets,
  freeOwnSpheres,
  reducedMotion,
  onNodeClick,
}: PylosStage3DProps) {
  const stateRef = useRef(state)
  const viewModeRef = useRef(viewMode)
  const isBotTurnRef = useRef(isBotTurn)
  const elevateFromRef = useRef(elevateFrom)
  const playableRef = useRef(playableTargets)
  const elevateTargetsRef = useRef(elevateTargets)
  const freeOwnRef = useRef(freeOwnSpheres)
  const reducedMotionRef = useRef(reducedMotion)
  const onNodeClickRef = useRef(onNodeClick)

  useEffect(() => {
    stateRef.current = state
    viewModeRef.current = viewMode
    isBotTurnRef.current = isBotTurn
    elevateFromRef.current = elevateFrom
    playableRef.current = playableTargets
    elevateTargetsRef.current = elevateTargets
    freeOwnRef.current = freeOwnSpheres
    reducedMotionRef.current = reducedMotion
    onNodeClickRef.current = onNodeClick
  }, [
    state,
    viewMode,
    isBotTurn,
    elevateFrom,
    playableTargets,
    elevateTargets,
    freeOwnSpheres,
    reducedMotion,
    onNodeClick,
  ])

  const handleSetup = useCallback((ctx: Tabletop3DContext) => {
    const { scene, camera, renderer, pbr } = ctx

    // Orbit camera state (360° azimuth, comfortable vertical pitch)
    let targetAzimuth = Math.PI / 4
    let targetElevation = 0.62
    let currentAzimuth = targetAzimuth
    let currentElevation = targetElevation
    const camRadius = 9.0
    const lookTarget = new THREE.Vector3(0, 0.92, 0)

    const updateCamera = () => {
      const horiz = Math.cos(currentElevation) * camRadius
      camera.position.set(
        Math.sin(currentAzimuth) * horiz,
        lookTarget.y + Math.sin(currentElevation) * camRadius,
        Math.cos(currentAzimuth) * horiz,
      )
      camera.lookAt(lookTarget)
    }
    updateCamera()

    // Soft shadow catcher under the wooden pyramid board
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ opacity: 0.24 }),
    )
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = -0.45
    shadowPlane.receiveShadow = true
    scene.add(shadowPlane)

    // Handcrafted 4×4 wooden base with raised walnut rim & 16 carved pockets
    const baseGroup = new THREE.Group()
    scene.add(baseGroup)

    const baseSlab = new THREE.Mesh(
      new THREE.BoxGeometry(5.15, 0.42, 5.15),
      pbr.materials.wood,
    )
    baseSlab.position.y = -0.21
    baseSlab.castShadow = true
    baseSlab.receiveShadow = true
    baseGroup.add(baseSlab)

    const rimH = 0.16
    const rimThick = 0.28
    const rimSpan = 5.15
    const rimGeoLong = new THREE.BoxGeometry(rimSpan, rimH, rimThick)
    const rimGeoSide = new THREE.BoxGeometry(rimThick, rimH, rimSpan - rimThick * 2)

    const rimNorth = new THREE.Mesh(rimGeoLong, pbr.materials.woodDark)
    rimNorth.position.set(0, rimH / 2, -rimSpan / 2 + rimThick / 2)
    rimNorth.castShadow = true
    rimNorth.receiveShadow = true
    baseGroup.add(rimNorth)

    const rimSouth = new THREE.Mesh(rimGeoLong, pbr.materials.woodDark)
    rimSouth.position.set(0, rimH / 2, rimSpan / 2 - rimThick / 2)
    rimSouth.castShadow = true
    rimSouth.receiveShadow = true
    baseGroup.add(rimSouth)

    const rimWest = new THREE.Mesh(rimGeoSide, pbr.materials.woodDark)
    rimWest.position.set(-rimSpan / 2 + rimThick / 2, rimH / 2, 0)
    rimWest.castShadow = true
    rimWest.receiveShadow = true
    baseGroup.add(rimWest)

    const rimEast = new THREE.Mesh(rimGeoSide, pbr.materials.woodDark)
    rimEast.position.set(rimSpan / 2 - rimThick / 2, rimH / 2, 0)
    rimEast.castShadow = true
    rimEast.receiveShadow = true
    baseGroup.add(rimEast)

    // 16 recessed dark-wood circular pockets for base layer (z = 0)
    const pocketGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.045, 24)
    const pocketRingGeo = new THREE.TorusGeometry(0.42, 0.02, 8, 24)
    pocketRingGeo.rotateX(Math.PI / 2)

    for (const node of ALL_NODES) {
      if (node.z !== 0) continue
      const pos = nodeToPos3D(node)
      const pocket = new THREE.Mesh(pocketGeo, pbr.materials.woodDark)
      pocket.position.set(pos.x, 0.008, pos.z)
      pocket.receiveShadow = true
      baseGroup.add(pocket)

      const pocketRing = new THREE.Mesh(pocketRingGeo, pbr.materials.wood)
      pocketRing.position.set(pos.x, 0.025, pos.z)
      baseGroup.add(pocketRing)
    }

    // Shared sphere & preview geometries and dedicated materials
    const sphereGeo = new THREE.SphereGeometry(SPHERE_R_3D, 32, 24)
    const previewGeo = new THREE.SphereGeometry(SPHERE_R_3D * 0.72, 24, 18)
    const haloGeo = new THREE.TorusGeometry(SPHERE_R_3D * 1.12, 0.048, 12, 32)
    haloGeo.rotateX(Math.PI / 2)

    const ivoryXrayMat = pbr.materials.ivory.clone()
    ivoryXrayMat.transparent = true
    ivoryXrayMat.opacity = 0.44
    ivoryXrayMat.depthWrite = false

    const coralXrayMat = pbr.materials.coral.clone()
    coralXrayMat.transparent = true
    coralXrayMat.opacity = 0.44
    coralXrayMat.depthWrite = false

    const previewPlaceMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFE08A'),
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })

    const previewApexMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFD05B'),
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.55,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })

    const previewElevateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4CE0B3'),
      emissive: new THREE.Color('#10B981'),
      emissiveIntensity: 0.7,
      roughness: 0.22,
      metalness: 0.2,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })

    const previewHoverMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFF8D6'),
      emissive: new THREE.Color('#FFB81C'),
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.3,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })

    const elevHaloMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4CE0B3'),
      emissive: new THREE.Color('#10B981'),
      emissiveIntensity: 0.8,
      roughness: 0.22,
      metalness: 0.4,
    })

    const lastHaloMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38BDF8'),
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.35,
    })

    const spheresGroup = new THREE.Group()
    const previewsGroup = new THREE.Group()
    const halosGroup = new THREE.Group()
    scene.add(spheresGroup)
    scene.add(previewsGroup)
    scene.add(halosGroup)

    // Pre-create preview meshes (one per node) and toggle visibility cleanly
    const previewMap = new Map<string, THREE.Mesh>()
    const haloMap = new Map<string, THREE.Mesh>()
    for (const node of ALL_NODES) {
      const pos = nodeToPos3D(node)
      const pm = new THREE.Mesh(previewGeo, previewPlaceMat)
      pm.position.copy(pos)
      pm.visible = false
      pm.userData = { nodeKey: node.key }
      previewsGroup.add(pm)
      previewMap.set(node.key, pm)

      const hm = new THREE.Mesh(haloGeo, pbr.materials.gold)
      hm.position.copy(pos)
      hm.visible = false
      halosGroup.add(hm)
      haloMap.set(node.key, hm)
    }

    const sphereMap = new Map<string, SphereEntry3D>()
    let initialized = false
    let hoveredKey: string | null = null

    // Raycaster & 360° orbit drag controls with > 8px tap-vs-drag guard
    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()
    let isPointerDown = false
    let startX = 0
    let startY = 0
    let lastX = 0
    let lastY = 0
    let movedBeyondThreshold = false

    const dom = renderer.domElement

    const getRaycastKey = (clientX: number, clientY: number): string | null => {
      const rect = dom.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointerNdc, camera)

      const targets: THREE.Object3D[] = []
      for (const entry of sphereMap.values()) {
        if (entry.mesh.visible) targets.push(entry.mesh)
      }
      for (const pm of previewMap.values()) {
        if (pm.visible) targets.push(pm)
      }

      const hits = raycaster.intersectObjects(targets, false)
      if (hits.length > 0 && typeof hits[0].object.userData.nodeKey === 'string') {
        return hits[0].object.userData.nodeKey as string
      }
      return null
    }

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true
      startX = e.clientX
      startY = e.clientY
      lastX = e.clientX
      lastY = e.clientY
      movedBeyondThreshold = false
      dom.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDown) {
        const totalDist = Math.hypot(e.clientX - startX, e.clientY - startY)
        if (totalDist > DRAG_THRESHOLD_PX) {
          movedBeyondThreshold = true
        }
        if (movedBeyondThreshold) {
          const dx = e.clientX - lastX
          const dy = e.clientY - lastY
          targetAzimuth -= dx * 0.0085
          targetElevation = THREE.MathUtils.clamp(targetElevation + dy * 0.0055, 0.32, 1.18)
          hoveredKey = null
          dom.style.cursor = 'grabbing'
        }
        lastX = e.clientX
        lastY = e.clientY
        return
      }

      hoveredKey = getRaycastKey(e.clientX, e.clientY)
      dom.style.cursor =
        hoveredKey !== null && !isBotTurnRef.current && stateRef.current.winner === null
          ? 'pointer'
          : 'grab'
    }

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return
      isPointerDown = false
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId)
      }
      dom.style.cursor = 'grab'
      if (!movedBeyondThreshold) {
        const hitKey = getRaycastKey(e.clientX, e.clientY)
        if (hitKey && NODE_MAP[hitKey]) {
          onNodeClickRef.current(NODE_MAP[hitKey])
        }
      }
    }

    const onPointerCancel = () => {
      isPointerDown = false
      hoveredKey = null
      dom.style.cursor = 'grab'
    }

    const onPointerLeave = () => {
      if (!isPointerDown) {
        hoveredKey = null
      }
    }

    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('pointercancel', onPointerCancel)
    dom.addEventListener('pointerleave', onPointerLeave)

    return {
      onFrame: (dt: number, elapsed: number) => {
        const curState = stateRef.current
        const curViewMode = viewModeRef.current
        const botTurn = isBotTurnRef.current
        const curElevateFrom = elevateFromRef.current
        const curPlayable = playableRef.current
        const curElevateTargets = elevateTargetsRef.current
        const curFreeOwn = freeOwnRef.current
        const reduced = reducedMotionRef.current
        let needsMore = false

        // Smooth damped 360° camera orbit
        const damp = 1 - Math.exp(-11 * dt)
        if (Math.abs(targetAzimuth - currentAzimuth) > 1e-4) {
          currentAzimuth += (targetAzimuth - currentAzimuth) * damp
          needsMore = true
        } else {
          currentAzimuth = targetAzimuth
        }
        if (Math.abs(targetElevation - currentElevation) > 1e-4) {
          currentElevation += (targetElevation - currentElevation) * damp
          needsMore = true
        } else {
          currentElevation = targetElevation
        }
        updateCamera()

        // Sync placed spheres, preview targets, and highlight halos
        for (const node of ALL_NODES) {
          const owner = curState.board[node.key]
          const pos = nodeToPos3D(node)
          const hiddenByLayer = typeof curViewMode === 'number' && node.z > curViewMode
          const isXrayUpper = curViewMode === 'xray' && node.z > 0

          const existing = sphereMap.get(node.key)
          if (owner === null) {
            if (existing) {
              spheresGroup.remove(existing.mesh)
              sphereMap.delete(node.key)
            }
          } else {
            const targetMat = isXrayUpper
              ? owner === 'p1'
                ? ivoryXrayMat
                : coralXrayMat
              : owner === 'p1'
                ? pbr.materials.ivory
                : pbr.materials.coral

            if (!existing || existing.owner !== owner) {
              if (existing) {
                spheresGroup.remove(existing.mesh)
                sphereMap.delete(node.key)
              }
              const mesh = new THREE.Mesh(sphereGeo, targetMat)
              mesh.castShadow = true
              mesh.receiveShadow = true
              mesh.position.copy(pos)
              mesh.userData = { nodeKey: node.key }
              spheresGroup.add(mesh)
              sphereMap.set(node.key, {
                mesh,
                owner,
                baseY: pos.y,
                animProgress: !initialized || reduced ? 1 : 0,
              })
            } else {
              existing.mesh.material = targetMat
            }

            const entry = sphereMap.get(node.key)
            if (entry) {
              entry.mesh.visible = !hiddenByLayer
              if (entry.animProgress < 1) {
                entry.animProgress = Math.min(1, entry.animProgress + dt * 4.2)
                needsMore = true
              }
              const t = entry.animProgress
              const easeOut = 1 - Math.pow(1 - t, 3)
              const dropOffset = (1 - easeOut) * 0.65
              const liftForElevate = curElevateFrom === node.key ? 0.22 : 0
              const hoverLift =
                hoveredKey === node.key &&
                !botTurn &&
                curState.winner === null &&
                ((curState.phase === 'reclaim' && curFreeOwn.has(node.key)) ||
                  (curState.phase === 'play' && curFreeOwn.has(node.key)))
                  ? 0.08
                  : 0
              entry.mesh.position.y = entry.baseY + dropOffset + liftForElevate + hoverLift
              const scaleVal = t < 1 ? 0.35 + 0.65 * easeOut : 1
              entry.mesh.scale.setScalar(scaleVal)
            }
          }

          // Preview glowing semi-transparent spheres on empty playable / elevation targets
          const pm = previewMap.get(node.key)
          if (pm) {
            const isElevTarget = curElevateTargets.has(node.key)
            const isPlayable =
              curPlayable.has(node.key) && curState.reserves[curState.turn] > 0 && !curElevateFrom
            const showPreview =
              owner === null &&
              !hiddenByLayer &&
              !botTurn &&
              curState.winner === null &&
              (isElevTarget || isPlayable)

            pm.visible = showPreview
            if (showPreview) {
              if (hoveredKey === node.key) {
                pm.material = previewHoverMat
              } else if (isElevTarget) {
                pm.material = previewElevateMat
              } else if (node.z === 3) {
                pm.material = previewApexMat
              } else {
                pm.material = previewPlaceMat
              }
              const pulse = reduced ? 1 : 1 + 0.08 * Math.sin(elapsed * 4.2 + node.z * 0.9)
              const bob = reduced ? 0 : Math.sin(elapsed * 3.5 + node.x + node.y) * 0.035
              pm.position.set(pos.x, pos.y + bob, pos.z)
              pm.scale.setScalar(hoveredKey === node.key ? 1.15 : pulse)
              if (!reduced && (hoveredKey === node.key || isElevTarget || node.z === 3)) {
                needsMore = true
              }
            }
          }

          // Halos for elevate-selected, reclaimable spheres, and last moved sphere
          const hm = haloMap.get(node.key)
          if (hm) {
            const isElevSelected = curElevateFrom === node.key
            const isReclaimCandidate =
              curState.phase === 'reclaim' &&
              !botTurn &&
              curState.winner === null &&
              curFreeOwn.has(node.key)
            const isLast = curState.lastNodeKey === node.key && owner !== null
            const showHalo =
              owner !== null && !hiddenByLayer && (isElevSelected || isReclaimCandidate || isLast)

            hm.visible = showHalo
            if (showHalo) {
              hm.material = isElevSelected
                ? elevHaloMat
                : isReclaimCandidate
                  ? pbr.materials.gold
                  : lastHaloMat
              const yOffset = isElevSelected ? 0.22 : 0
              hm.position.set(pos.x, pos.y + yOffset, pos.z)
              if (!reduced) {
                const s =
                  isReclaimCandidate || isElevSelected
                    ? 1 + 0.08 * Math.sin(elapsed * 5.2)
                    : 1
                hm.scale.setScalar(s)
                hm.rotation.z = elapsed * (isElevSelected ? 2.2 : 1.1)
                if (isReclaimCandidate || isElevSelected) needsMore = true
              }
            }
          }
        }

        initialized = true
        return needsMore
      },
      onCleanup: () => {
        dom.removeEventListener('pointerdown', onPointerDown)
        dom.removeEventListener('pointermove', onPointerMove)
        dom.removeEventListener('pointerup', onPointerUp)
        dom.removeEventListener('pointercancel', onPointerCancel)
        dom.removeEventListener('pointerleave', onPointerLeave)
        rimGeoLong.dispose()
        rimGeoSide.dispose()
        pocketGeo.dispose()
        pocketRingGeo.dispose()
        sphereGeo.dispose()
        previewGeo.dispose()
        haloGeo.dispose()
        ivoryXrayMat.dispose()
        coralXrayMat.dispose()
        previewPlaceMat.dispose()
        previewApexMat.dispose()
        previewElevateMat.dispose()
        previewHoverMat.dispose()
        elevHaloMat.dispose()
        lastHaloMat.dispose()
      },
    }
  }, [])

  return (
    <Tabletop3DView
      aspectRatio="1 / 1"
      minHeight={330}
      fov={35}
      background="radial-gradient(circle at 46% 20%, #e9f5dc 0%, #b9dfc9 52%, #6cae9c 100%)"
      ariaLabel="Piramit Küre 3D PBR Piramidi"
      hint="Sürükle: 360° Döndür · Dokun: Hamle"
      renderTrigger={`${state.lastNodeKey ?? ''}-${state.phase}-${state.turn}-${String(viewMode)}-${elevateFrom ?? ''}-${state.winner ?? ''}-${isBotTurn ? 1 : 0}-${reducedMotion ? 1 : 0}-${state.reserves.p1}:${state.reserves.p2}`}
      onSetup={handleSetup}
    />
  )
}

export default function PiramitKuleGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const webglAvailable = useMemo(() => isWebGLAvailable(), [])
  const [view3D, setView3D] = useState<boolean>(() => isWebGLAvailable())
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [viewMode, setViewMode] = useState<LayerViewMode>('all')
  const [state, setState] = useState<PylosState>(() => createInitialState())
  const [history, setHistory] = useState<PylosState[]>([])
  const [elevateFrom, setElevateFrom] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )

  // Toasts fade out on their own (they used to stay until the next move).
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])
  const [callout, setCallout] = useState<{
    id: number
    text: string
    tone: 'bonus' | 'win' | 'error'
  } | null>(null)
  const [moveFx, setMoveFx] = useState<{
    seq: number
    key: string
    kind: 'place' | 'elevate' | 'reclaim'
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const isBotTurn = mode === 'bot' && state.turn === 'p2' && state.winner === null

  const playableTargets = useMemo(
    () => (state.phase === 'play' && !isBotTurn ? new Set(getPlayableTargets(state.board)) : new Set<string>()),
    [state.board, state.phase, isBotTurn],
  )

  const elevateTargets = useMemo(
    () =>
      elevateFrom && state.phase === 'play' && !isBotTurn
        ? new Set(getValidElevationTargets(state.board, elevateFrom, state.turn))
        : new Set<string>(),
    [state.board, state.phase, state.turn, elevateFrom, isBotTurn],
  )

  const freeOwnSpheres = useMemo(
    () => (!isBotTurn ? new Set(getFreeOwnSpheres(state.board, state.turn)) : new Set<string>()),
    [state.board, state.turn, isBotTurn],
  )

  const commitAction = useCallback(
    (action: PylosAction) => {
      const prev = state
      const next = applyAction(prev, action)
      if (next === prev) return

      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setElevateFrom(null)

      if (action.type === 'place' || action.type === 'elevate' || action.type === 'reclaim') {
        setMoveFx({ seq, key: action.target, kind: action.type })
      }

      if (action.type === 'reclaim') {
        sfx.capture()
      } else if (action.type === 'elevate') {
        sfx.slide()
      } else if (action.type === 'finish-reclaim') {
        sfx.turn()
      } else {
        sfx.place()
      }

      if (next.phase === 'reclaim' && prev.phase !== 'reclaim') {
        setCallout({
          id: seq,
          text: '2×2 KARE! Taş Geri Al! ⭐',
          tone: 'bonus',
        })
      }

      if (next.phase === 'reclaim') {
        setToast({
          text: next.lastAction ?? '2×2 kare kuruldu! 1–2 serbest küreni geri al.',
          kind: 'success',
        })
      } else if (next.lastAction) {
        setToast({ text: next.lastAction, kind: 'info' })
      } else {
        setToast(null)
      }
    },
    [state],
  )

  useEffect(() => {
    if (!isBotTurn) return
    return scheduleBotMove(() => {
      const act = chooseBotAction(state, difficulty)
      if (act) commitAction(act)
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
  }, [isBotTurn, state, difficulty, commitAction, settings.reducedMotion, settings.teacherMode])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  useEffect(() => {
    if (state.winner && !recordedRef.current) {
      recordedRef.current = true
      const payload: GameResultPayload =
        state.winner === 'p1'
          ? {
              title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
              subtitle: `Kalan rezervler: ${names.p1} ${state.reserves.p1} – ${mode === 'bot' ? 'Bot' : names.p2} ${state.reserves.p2}`,
              winner: 'p1',
              score: state.reserves.p1 + 10,
            }
          : {
              title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
              subtitle: `Kalan rezervler: ${names.p1} ${state.reserves.p1} – ${mode === 'bot' ? 'Bot' : names.p2} ${state.reserves.p2}`,
              winner: mode === 'bot' ? 'lose' : 'p2',
              score: state.reserves.p1,
            }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state.winner, state.reserves.p1, state.reserves.p2, mode, recordResult])

  const handleRestart = (nextMode: PlayMode = mode, nextDiff: Difficulty = difficulty) => {
    recordedRef.current = false
    resetRecord()
    setMode(nextMode)
    setDifficulty(nextDiff)
    setState(createInitialState())
    setHistory([])
    setElevateFrom(null)
    setMoveFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && history[targetIdx].turn === 'p2') {
        targetIdx--
      }
    }
    setState(history[targetIdx])
    setHistory((h) => h.slice(0, targetIdx))
    setElevateFrom(null)
    setMoveFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleNodeClick = (node: PyramidNode) => {
    if (state.winner !== null || isBotTurn) return
    const owner = state.board[node.key]

    if (state.phase === 'reclaim') {
      if (owner === state.turn && isFreeSphere(state.board, node.key)) {
        commitAction({ type: 'reclaim', target: node.key })
      } else {
        sfx.invalid()
        setToast({ text: 'Üstü boş (serbest) kendi kürelerinden birini seç!', kind: 'error' })
      }
      return
    }

    // Play phase
    if (elevateFrom) {
      if (node.key === elevateFrom) {
        sfx.tap()
        setElevateFrom(null)
        setToast(null)
        return
      }
      if (elevateTargets.has(node.key)) {
        commitAction({ type: 'elevate', from: elevateFrom, target: node.key })
        return
      }
    }

    // Clicking an empty playable socket places from reserve
    if (owner === null) {
      if (playableTargets.has(node.key)) {
        if (state.reserves[state.turn] <= 0) {
          sfx.invalid()
          setToast({ text: 'Rezervin bitti! Serbest bir küreni üst kata yükselt.', kind: 'error' })
          return
        }
        commitAction({ type: 'place', target: node.key })
      } else {
        sfx.invalid()
        setToast({ text: 'Bu yuvaya koymak için altındaki 4 kürenin dolu olması gerekir.', kind: 'error' })
      }
      return
    }

    // Clicking own free sphere starts Elevation (stone-saving move)
    if (owner === state.turn && isFreeSphere(state.board, node.key)) {
      const targets = getValidElevationTargets(state.board, node.key, state.turn)
      if (targets.length === 0) {
        sfx.invalid()
        setToast({ text: 'Bu kürenin yükseltilebileceği hazır üst yuva yok.', kind: 'error' })
        return
      }
      sfx.tap()
      setElevateFrom(node.key)
      setToast({
        text: 'Yükseltme seçildi! Parlayan üst kat yuvalarından birine dokun (taş tasarrufu).',
        kind: 'info',
      })
      return
    }

    sfx.invalid()
    setToast({ text: 'Sadece serbest kendi kürelerini yükseltebilirsin.', kind: 'error' })
  }

  const getFill = (player: 'p1' | 'p2') =>
    settings.colorblindPatterns
      ? player === 'p1'
        ? 'url(#pat-ivory)'
        : 'url(#pat-coral)'
      : player === 'p1'
        ? 'url(#grad-ivory)'
        : 'url(#grad-coral)'

  const layerCounts = useMemo(() => {
    return LEVEL_SIZES.map((_, z) =>
      ALL_NODES.filter((n) => n.z === z && state.board[n.key] !== null).length,
    )
  }, [state.board])

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart()}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Mode, 3D/2D & Difficulty */}
      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('bot', difficulty)
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('pvp', difficulty)
            }}
          >
            2 Kişi
          </button>
        </div>

        <div className="seg-group" role="group" aria-label="Görünüm Modu">
          <button
            type="button"
            className={`seg-btn ${view3D && webglAvailable ? 'active' : ''}`}
            disabled={!webglAvailable}
            title={webglAvailable ? '3D PBR Piramit Görünümü' : 'WebGL desteklenmiyor'}
            onClick={() => {
              if (!view3D && webglAvailable) {
                sfx.tap()
                setView3D(true)
              }
            }}
          >
            <Box size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            3D Masa
          </button>
          <button
            type="button"
            className={`seg-btn ${!view3D || !webglAvailable ? 'active' : ''}`}
            onClick={() => {
              if (view3D) {
                sfx.tap()
                setView3D(false)
              }
            }}
          >
            <Grid2x2 size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            2D
          </button>
        </div>

        {mode === 'bot' && (
          <div className="seg-group">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  handleRestart('bot', d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reserve Counters */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'p1' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            {names.p1} Rezerv
          </span>
          <span className="score-val">{state.reserves.p1}</span>
        </div>
        <div className={`score-box ${state.turn === 'p2' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            {mode === 'bot' ? 'Bot' : names.p2} Rezerv
          </span>
          <span className="score-val">{state.reserves.p2}</span>
        </div>
      </div>

      {/* Layer Filter & X-Ray Upper Layer Transparency Bar */}
      <div className="control-bar" style={{ justifyContent: 'center' }}>
        <div className="seg-group" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'all' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('all')
            }}
          >
            <Layers size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Tümü
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'xray' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('xray')
            }}
          >
            <Eye size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Üst Saydam
          </button>
          {([0, 1, 2, 3] as const).map((z) => (
            <button
              key={z}
              type="button"
              className={`seg-btn ${viewMode === z ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setViewMode(z)
              }}
            >
              K{z} ({layerCounts[z]}/{LEVEL_SIZES[z] * LEVEL_SIZES[z]})
            </button>
          ))}
        </div>
      </div>

      {/* 4-Layer Pyramid 3D PBR / 2D SVG */}
      <div className="oak-frame">
        <div className="wood-surface board-stage" style={{ padding: 6 }}>
          {view3D && webglAvailable ? (
            <PylosStage3D
              state={state}
              viewMode={viewMode}
              isBotTurn={isBotTurn}
              elevateFrom={elevateFrom}
              playableTargets={playableTargets}
              elevateTargets={elevateTargets}
              freeOwnSpheres={freeOwnSpheres}
              reducedMotion={settings.reducedMotion}
              onNodeClick={handleNodeClick}
            />
          ) : (
            <svg viewBox="0 0 380 380" width="100%" style={{ display: 'block' }}>
              <SvgTabletopDefs />

            {/* Recessed oak pyramid tray frame */}
            <rect
              x="24"
              y="32"
              width="332"
              height="332"
              rx="22"
              fill="url(#tex-wood)"
              stroke="#523618"
              strokeWidth="3"
            />
            <rect
              x="34"
              y="42"
              width="312"
              height="312"
              rx="16"
              fill="url(#glazed-board-cell)"
              stroke="rgba(255, 240, 212, 0.22)"
              strokeWidth="1.5"
            />

            {/* Render layers strictly bottom-to-top (z = 0..3) */}
            {[0, 1, 2, 3].map((z) => {
              if (typeof viewMode === 'number' && z > viewMode) return null
              const layerNodes = ALL_NODES.filter((n) => n.z === z)
              const isXrayUpper = viewMode === 'xray' && z > 0
              const isBelowFilter = typeof viewMode === 'number' && z < viewMode

              return (
                <g
                  key={z}
                  opacity={isBelowFilter ? 0.55 : isXrayUpper ? 0.48 : 1}
                  style={{ pointerEvents: isBelowFilter ? 'none' : 'auto' }}
                >
                  {layerNodes.map((node) => {
                    const { cx, cy, r } = projectNode(node)
                    const owner = state.board[node.key]
                    const isPlayable = playableTargets.has(node.key)
                    const isElevTarget = elevateTargets.has(node.key)
                    const isElevSelected = elevateFrom === node.key
                    const isReclaimCandidate =
                      state.phase === 'reclaim' && freeOwnSpheres.has(node.key)
                    const isLast = state.lastNodeKey === node.key
                    const canSelectForElevate =
                      state.phase === 'play' &&
                      !isBotTurn &&
                      owner === state.turn &&
                      freeOwnSpheres.has(node.key) &&
                      getValidElevationTargets(state.board, node.key, state.turn).length > 0

                    // Only draw empty upper sockets when they are playable, elevation targets, or explicitly filtered to this layer
                    if (
                      owner === null &&
                      z > 0 &&
                      !isPlayable &&
                      !isElevTarget &&
                      viewMode !== z
                    ) {
                      return null
                    }

                    const interactive =
                      !isBotTurn &&
                      state.winner === null &&
                      (isPlayable || isElevTarget || isReclaimCandidate || canSelectForElevate || isElevSelected)
                    const isJustMoved =
                      moveFx !== null &&
                      moveFx.key === node.key &&
                      (moveFx.kind === 'place' || moveFx.kind === 'elevate')

                    return (
                      <g
                        key={node.key}
                        style={{ cursor: interactive ? 'pointer' : 'default' }}
                        onClick={() => handleNodeClick(node)}
                      >
                        {owner === null ? (
                          <g className={isElevTarget || (isPlayable && z > 0) ? 'anim-pulse-target' : undefined}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={z === 0 ? 22 : 18}
                              fill={
                                isElevTarget
                                  ? 'rgba(62, 180, 137, 0.38)'
                                  : isPlayable
                                    ? 'rgba(16, 41, 48, 0.72)'
                                    : 'rgba(68, 43, 18, 0.55)'
                              }
                              stroke={
                                isElevTarget
                                  ? '#4CE0B3'
                                  : isPlayable
                                    ? z === 3
                                      ? '#FFD066'
                                      : '#FFE4A3'
                                    : 'rgba(255, 240, 212, 0.25)'
                              }
                              strokeWidth={isElevTarget || (isPlayable && z > 0) ? 2.8 : 1.5}
                              strokeDasharray={z > 0 ? '4 3' : undefined}
                              className={isPlayable && z === 0 && !elevateFrom ? 'anim-pulse-target' : undefined}
                            />
                            {z > 0 && (isPlayable || isElevTarget) && (
                              <text
                                x={cx}
                                y={cy + 4}
                                textAnchor="middle"
                                fill={isElevTarget ? '#4CE0B3' : '#FFF8EA'}
                                fontSize="10"
                                fontWeight="800"
                                style={{ pointerEvents: 'none' }}
                              >
                                {z === 3 ? '★' : `K${z}`}
                              </text>
                            )}
                          </g>
                        ) : (
                          <g
                            key={isJustMoved && moveFx ? `sphere-${node.key}-${moveFx.seq}` : `sphere-${node.key}`}
                            filter={isElevSelected ? undefined : 'url(#piece-shadow)'}
                            className={
                              isElevSelected
                                ? 'piece-selected'
                                : isJustMoved
                                  ? 'anim-pop'
                                  : isReclaimCandidate
                                    ? 'anim-pulse-target'
                                    : undefined
                            }
                          >
                            <circle
                              cx={cx}
                              cy={cy}
                              r={r}
                              fill={getFill(owner)}
                              stroke={
                                isElevSelected
                                  ? '#4CE0B3'
                                  : isReclaimCandidate
                                    ? '#FFD066'
                                    : isLast
                                      ? '#38BDF8'
                                      : owner === 'p1'
                                        ? TEAM_COLORS[0].stroke
                                        : TEAM_COLORS[1].stroke
                              }
                              strokeWidth={
                                isElevSelected || isReclaimCandidate || isLast ? 3.2 : 1.8
                              }
                            />
                            {/* Specular highlight for 3D spherical feel */}
                            <ellipse
                              cx={cx - r * 0.28}
                              cy={cy - r * 0.3}
                              rx={r * 0.28}
                              ry={r * 0.17}
                              fill="rgba(255, 255, 255, 0.38)"
                              transform={`rotate(-25 ${cx - r * 0.28} ${cy - r * 0.3})`}
                              style={{ pointerEvents: 'none' }}
                            />
                            {/* Layer badge & colorblind symbol */}
                            <text
                              x={cx}
                              y={cy + 4.5}
                              textAnchor="middle"
                              fill={owner === 'p1' ? '#5B4021' : '#FFFDF7'}
                              fontSize="11"
                              fontWeight="800"
                              style={{ pointerEvents: 'none' }}
                            >
                              {settings.colorblindPatterns
                                ? owner === 'p1'
                                  ? `●${z}`
                                  : `◆${z}`
                                : `K${z}`}
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}
                </g>
              )
            })}

            {/* Sparkle Burst on placed / elevated / reclaimed sphere */}
            {moveFx && (() => {
              const targetNode = ALL_NODES.find((n) => n.key === moveFx.key)
              if (!targetNode) return null
              const { cx, cy } = projectNode(targetNode)
              return (
                <SparkleBurst
                  key={`sp-${moveFx.seq}`}
                  x={cx}
                  y={cy}
                  color={
                    moveFx.kind === 'reclaim'
                      ? '#FFB300'
                      : moveFx.kind === 'elevate'
                        ? '#4CE0B3'
                        : '#FFD05B'
                  }
                  radius={moveFx.kind === 'elevate' ? 26 : 22}
                />
              )
            })()}
          </svg>
          )}
        </div>
      </div>

      {/* Phase Action Bar */}
      <div className="status-bar">
        <div className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.turn === 'p1' ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
          />
          <span>
            {state.winner
              ? 'Piramit Tamamlandı!'
              : isBotTurn
                ? 'Bot oynuyor...'
                : state.phase === 'reclaim'
                  ? `Küre İade (${state.reclaimedThisTurn}/2)`
                  : elevateFrom
                    ? 'Üst yuva seç'
                    : state.turn === 'p1'
                      ? `Sıra: ${names.p1}`
                      : `Sıra: ${names.p2}`}
          </span>
        </div>

        {state.phase === 'reclaim' && state.reclaimedThisTurn >= 1 && !isBotTurn ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => commitAction({ type: 'finish-reclaim' })}
          >
            <Check size={15} />
            Turu Bitir ({state.reclaimedThisTurn} İade)
          </button>
        ) : elevateFrom ? (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              sfx.tap()
              setElevateFrom(null)
              setToast(null)
            }}
          >
            İptal
          </button>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.76rem',
              color: '#B45309',
              fontWeight: 700,
            }}
          >
            <ArrowUpCircle size={14} />
            Serbest kürene dokun = Yükselt
          </span>
        )}
      </div>
    </GameFrame>
  )
}
