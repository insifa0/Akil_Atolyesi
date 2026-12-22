import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Box, Grid2x2 } from 'lucide-react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { Tabletop3DView, isWebGLAvailable } from '../../components/Tabletop3DView'
import type { Tabletop3DContext } from '../../components/Tabletop3DView'
import { SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  COLS,
  ROWS,
  chooseBotColumn,
  createInitialState,
  dropDisc,
  getDropRow,
  isValidColumn,
  toIndex,
} from './rules'
import type { Connect4State } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

interface SavedConnect4 {
  state: Connect4State
  history: Connect4State[]
  mode: PlayMode
}

const CELL_SIZE = 54
const PAD_X = 18
const HEADER_H = 44
const PAD_BOTTOM = 18
const SVG_W = PAD_X * 2 + COLS * CELL_SIZE
const SVG_H = HEADER_H + ROWS * CELL_SIZE + PAD_BOTTOM

const STEP_3D = 1.04
const BOARD_Y_OFFSET = 0.38
const MAX_TILT_Y = (12 * Math.PI) / 180
const MAX_TILT_X = (5 * Math.PI) / 180
const DRAG_THRESHOLD_PX = 8

function colToX3D(col: number): number {
  return (col - (COLS - 1) / 2) * STEP_3D
}

function rowToY3D(row: number): number {
  return ((ROWS - 1) / 2 - row) * STEP_3D + BOARD_Y_OFFSET
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2
  const hh = height / 2
  const s = new THREE.Shape()
  s.moveTo(-hw + radius, -hh)
  s.lineTo(hw - radius, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + radius)
  s.lineTo(hw, hh - radius)
  s.quadraticCurveTo(hw, hh, hw - radius, hh)
  s.lineTo(-hw + radius, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - radius)
  s.lineTo(-hw, -hh + radius)
  s.quadraticCurveTo(-hw, -hh, -hw + radius, -hh)
  return s
}

interface Connect4Stage3DProps {
  state: Connect4State
  isBotTurn: boolean
  blockedCol: number | null
  reducedMotion: boolean
  onColumnClick: (col: number) => void
}

interface DiscEntry3D {
  group: THREE.Group
  player: 1 | 2
  targetY: number
  y: number
  vy: number
  bounces: number
  settled: boolean
}

function Connect4Stage3D({
  state,
  isBotTurn,
  blockedCol,
  reducedMotion,
  onColumnClick,
}: Connect4Stage3DProps) {
  const stateRef = useRef(state)
  const isBotTurnRef = useRef(isBotTurn)
  const blockedColRef = useRef(blockedCol)
  const reducedMotionRef = useRef(reducedMotion)
  const onColumnClickRef = useRef(onColumnClick)

  useEffect(() => {
    stateRef.current = state
    isBotTurnRef.current = isBotTurn
    blockedColRef.current = blockedCol
    reducedMotionRef.current = reducedMotion
    onColumnClickRef.current = onColumnClick
  }, [state, isBotTurn, blockedCol, reducedMotion, onColumnClick])

  const handleSetup = useCallback((ctx: Tabletop3DContext) => {
    const { scene, camera, renderer, pbr } = ctx
    camera.position.set(0, 0.85, 13.4)
    camera.lookAt(0, 0.25, 0)

    const boardGroup = new THREE.Group()
    scene.add(boardGroup)

    // Ground shadow catcher beneath oak pedestal
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 12),
      new THREE.ShadowMaterial({ opacity: 0.22 }),
    )
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = -3.35
    shadowPlane.receiveShadow = true
    scene.add(shadowPlane)

    // Perforated glossy blue front & back plates
    const boardW = COLS * STEP_3D + 0.56
    const boardH = ROWS * STEP_3D + 0.56
    const plateShape = createRoundedRectShape(boardW, boardH, 0.34)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const hole = new THREE.Path()
        hole.absarc(
          colToX3D(c),
          ((ROWS - 1) / 2 - r) * STEP_3D,
          0.405,
          0,
          Math.PI * 2,
          true,
        )
        plateShape.holes.push(hole)
      }
    }

    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.032,
      bevelSegments: 2,
      curveSegments: 22,
    })

    const glaze = pbr.materials.toyBlue.clone()
    glaze.color.set('#168f80')
    const frontPlate = new THREE.Mesh(plateGeo, glaze)
    frontPlate.position.set(0, BOARD_Y_OFFSET, 0.14)
    frontPlate.castShadow = true
    frontPlate.receiveShadow = true
    boardGroup.add(frontPlate)

    const backPlate = new THREE.Mesh(plateGeo, glaze)
    backPlate.position.set(0, BOARD_Y_OFFSET, -0.26)
    backPlate.castShadow = true
    backPlate.receiveShadow = true
    boardGroup.add(backPlate)

    // Warm oak wooden side pillars & bottom rail
    const pillarGeo = new THREE.BoxGeometry(0.32, boardH + 0.52, 0.72)
    const leftPillar = new THREE.Mesh(pillarGeo, pbr.materials.wood)
    leftPillar.position.set(-boardW / 2 - 0.14, BOARD_Y_OFFSET - 0.1, 0)
    leftPillar.castShadow = true
    leftPillar.receiveShadow = true
    boardGroup.add(leftPillar)

    const rightPillar = new THREE.Mesh(pillarGeo, pbr.materials.wood)
    rightPillar.position.set(boardW / 2 + 0.14, BOARD_Y_OFFSET - 0.1, 0)
    rightPillar.castShadow = true
    rightPillar.receiveShadow = true
    boardGroup.add(rightPillar)

    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(boardW + 1.15, 0.36, 1.45),
      pbr.materials.wood,
    )
    pedestal.position.set(0, BOARD_Y_OFFSET - boardH / 2 - 0.28, 0)
    pedestal.castShadow = true
    pedestal.receiveShadow = true
    boardGroup.add(pedestal)

    const pedestalTrim = new THREE.Mesh(
      new THREE.BoxGeometry(boardW + 0.9, 0.12, 1.52),
      pbr.materials.woodDark,
    )
    pedestalTrim.position.set(0, BOARD_Y_OFFSET - boardH / 2 - 0.1, 0)
    pedestalTrim.receiveShadow = true
    boardGroup.add(pedestalTrim)

    // Shared geometries for discs and rings
    const discGeo = new THREE.CylinderGeometry(0.425, 0.425, 0.2, 32)
    discGeo.rotateX(Math.PI / 2)
    const discInsetGeo = new THREE.TorusGeometry(0.27, 0.024, 10, 28)
    const winRingGeo = new THREE.TorusGeometry(0.475, 0.052, 14, 36)
    const landingRingGeo = new THREE.TorusGeometry(0.41, 0.036, 12, 32)
    const landingRingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFB81C'),
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.5,
      transparent: true,
      opacity: 0.9,
    })

    const hoverHighlightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFB81C'),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
    const blockedHighlightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#EF4444'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })

    const hoverStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(STEP_3D * 0.92, boardH + 0.2),
      hoverHighlightMat,
    )
    hoverStrip.position.set(0, BOARD_Y_OFFSET, 0.32)
    hoverStrip.visible = false
    boardGroup.add(hoverStrip)

    const landingRing = new THREE.Mesh(landingRingGeo, landingRingMat)
    landingRing.visible = false
    boardGroup.add(landingRing)

    // Floating top preview disc
    const previewDiscGroup = new THREE.Group()
    const previewDiscMesh = new THREE.Mesh(discGeo, pbr.materials.ivory)
    previewDiscMesh.castShadow = true
    previewDiscGroup.add(previewDiscMesh)
    previewDiscGroup.visible = false
    boardGroup.add(previewDiscGroup)

    // Invisible column hit planes for raycasting
    const hitPlaneGeo = new THREE.PlaneGeometry(STEP_3D, boardH + 1.8)
    const hitPlaneMat = new THREE.MeshBasicMaterial({ visible: false })
    const hitPlanes: THREE.Mesh[] = []
    for (let c = 0; c < COLS; c++) {
      const plane = new THREE.Mesh(hitPlaneGeo, hitPlaneMat)
      plane.position.set(colToX3D(c), BOARD_Y_OFFSET + 0.55, 0.34)
      plane.userData = { col: c }
      boardGroup.add(plane)
      hitPlanes.push(plane)
    }

    // Dynamic containers for discs & winning rings
    const discsGroup = new THREE.Group()
    boardGroup.add(discsGroup)
    const winRingsGroup = new THREE.Group()
    boardGroup.add(winRingsGroup)

    const discMap = new Map<number, DiscEntry3D>()
    const winRingMap = new Map<number, THREE.Mesh>()
    let initialized = false
    let hoveredCol: number | null = null

    // Pointer tilt & raycast interaction
    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()
    let isPointerDown = false
    let startX = 0
    let startY = 0
    let movedBeyondThreshold = false
    let targetTiltY = 0
    let targetTiltX = 0
    let currentTiltY = 0
    let currentTiltX = 0

    const dom = renderer.domElement

    const raycastColumn = (clientX: number, clientY: number): number | null => {
      const rect = dom.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(hitPlanes, false)
      if (hits.length > 0 && typeof hits[0].object.userData.col === 'number') {
        return hits[0].object.userData.col as number
      }
      return null
    }

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true
      startX = e.clientX
      startY = e.clientY
      movedBeyondThreshold = false
      dom.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDown) {
        const dx = e.clientX - startX
        const dy = e.clientY - startY
        if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
          movedBeyondThreshold = true
        }
        if (movedBeyondThreshold) {
          targetTiltY = THREE.MathUtils.clamp(dx * 0.0042, -MAX_TILT_Y, MAX_TILT_Y)
          targetTiltX = THREE.MathUtils.clamp(dy * 0.0022, -MAX_TILT_X, MAX_TILT_X)
          hoveredCol = null
        }
        return
      }
      hoveredCol = raycastColumn(e.clientX, e.clientY)
      dom.style.cursor =
        hoveredCol !== null && !isBotTurnRef.current && stateRef.current.winner === null
          ? 'pointer'
          : 'grab'
    }

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return
      isPointerDown = false
      targetTiltY = 0
      targetTiltX = 0
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId)
      }
      if (!movedBeyondThreshold) {
        const col = raycastColumn(e.clientX, e.clientY)
        if (col !== null) {
          onColumnClickRef.current(col)
        }
      }
    }

    const onPointerCancel = () => {
      isPointerDown = false
      targetTiltY = 0
      targetTiltX = 0
      hoveredCol = null
    }

    const onPointerLeave = () => {
      if (!isPointerDown) {
        hoveredCol = null
      }
    }

    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('pointercancel', onPointerCancel)
    dom.addEventListener('pointerleave', onPointerLeave)

    const topDropY = rowToY3D(0) + 1.55

    const createDiscGroup = (player: 1 | 2): THREE.Group => {
      const mat = player === 1 ? pbr.materials.ivory : pbr.materials.coral
      const g = new THREE.Group()
      const body = new THREE.Mesh(discGeo, mat)
      body.castShadow = true
      body.receiveShadow = true
      g.add(body)

      const frontInset = new THREE.Mesh(discInsetGeo, mat)
      frontInset.position.z = 0.095
      g.add(frontInset)

      const backInset = new THREE.Mesh(discInsetGeo, mat)
      backInset.position.z = -0.095
      g.add(backInset)
      return g
    }

    return {
      onFrame: (dt: number, elapsed: number) => {
        const curState = stateRef.current
        const botTurn = isBotTurnRef.current
        const blocked = blockedColRef.current
        const reduced = reducedMotionRef.current
        let needsMore = false

        // Smooth board tilt spring
        const lerpAlpha = 1 - Math.exp(-10 * dt)
        if (Math.abs(targetTiltY - currentTiltY) > 1e-4) {
          currentTiltY += (targetTiltY - currentTiltY) * lerpAlpha
          needsMore = true
        } else {
          currentTiltY = targetTiltY
        }
        if (Math.abs(targetTiltX - currentTiltX) > 1e-4) {
          currentTiltX += (targetTiltX - currentTiltX) * lerpAlpha
          needsMore = true
        } else {
          currentTiltX = targetTiltX
        }
        boardGroup.rotation.y = currentTiltY
        boardGroup.rotation.x = currentTiltX

        // Sync discs with board state
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const idx = toIndex(r, c)
            const cell = curState.board[idx]
            const existing = discMap.get(idx)

            if (cell === 0) {
              if (existing) {
                discsGroup.remove(existing.group)
                discMap.delete(idx)
              }
              continue
            }

            if (existing && existing.player !== cell) {
              discsGroup.remove(existing.group)
              discMap.delete(idx)
            }

            if (!discMap.has(idx)) {
              const g = createDiscGroup(cell)
              const targetY = rowToY3D(r)
              const startInstant = !initialized || reduced
              const startY = startInstant ? targetY : topDropY
              g.position.set(colToX3D(c), startY, 0)
              discsGroup.add(g)
              discMap.set(idx, {
                group: g,
                player: cell,
                targetY,
                y: startY,
                vy: startInstant ? 0 : -1.8,
                bounces: 0,
                settled: startInstant,
              })
            }
          }
        }
        initialized = true

        // Step gravity + physical bounce animation
        for (const entry of discMap.values()) {
          if (entry.settled) continue
          needsMore = true
          entry.vy -= 44 * dt
          entry.y += entry.vy * dt
          if (entry.y <= entry.targetY) {
            entry.y = entry.targetY
            if (Math.abs(entry.vy) > 1.7 && entry.bounces < 3) {
              entry.vy = -entry.vy * 0.34
              entry.bounces += 1
            } else {
              entry.vy = 0
              entry.settled = true
            }
          }
          entry.group.position.y = entry.y
        }

        // Sync winning 4 golden rings
        const winSetLocal = new Set(curState.winningCells)
        for (const [idx, ring] of winRingMap.entries()) {
          if (!winSetLocal.has(idx)) {
            winRingsGroup.remove(ring)
            winRingMap.delete(idx)
          }
        }
        for (const idx of curState.winningCells) {
          if (!winRingMap.has(idx)) {
            const r = Math.floor(idx / COLS)
            const c = idx % COLS
            const ring = new THREE.Mesh(winRingGeo, pbr.materials.gold)
            ring.position.set(colToX3D(c), rowToY3D(r), 0.16)
            winRingsGroup.add(ring)
            winRingMap.set(idx, ring)
          }
        }
        for (const ring of winRingMap.values()) {
          if (!reduced) {
            ring.rotation.y = elapsed * 2.5
            ring.rotation.x = Math.sin(elapsed * 3.1) * 0.35
            const pulse = 1 + 0.065 * Math.sin(elapsed * 5.2)
            ring.scale.setScalar(pulse)
            needsMore = true
          }
        }

        // Hover preview disc & landing slot indicator
        const canInteract = !botTurn && curState.winner === null
        if (blocked !== null) {
          hoverStrip.visible = true
          hoverStrip.material = blockedHighlightMat
          hoverStrip.position.x = colToX3D(blocked)
          previewDiscGroup.visible = false
          landingRing.visible = false
        } else if (canInteract && hoveredCol !== null) {
          const dropRow = getDropRow(curState.board, hoveredCol)
          hoverStrip.visible = true
          hoverStrip.material = dropRow === -1 ? blockedHighlightMat : hoverHighlightMat
          hoverStrip.position.x = colToX3D(hoveredCol)

          if (dropRow !== -1) {
            previewDiscGroup.visible = true
            previewDiscMesh.material =
              curState.currentPlayer === 1 ? pbr.materials.ivory : pbr.materials.coral
            const bob = reduced ? 0 : Math.sin(elapsed * 5.2) * 0.1
            previewDiscGroup.position.set(colToX3D(hoveredCol), rowToY3D(0) + 1.12 + bob, 0)
            previewDiscGroup.rotation.y = reduced ? 0 : Math.sin(elapsed * 2.2) * 0.25

            landingRing.visible = true
            landingRing.position.set(colToX3D(hoveredCol), rowToY3D(dropRow), 0.28)
            const s = reduced ? 1 : 1 + 0.06 * Math.sin(elapsed * 6)
            landingRing.scale.setScalar(s)
            if (!reduced) needsMore = true
          } else {
            previewDiscGroup.visible = false
            landingRing.visible = false
          }
        } else {
          hoverStrip.visible = false
          previewDiscGroup.visible = false
          landingRing.visible = false
        }
        return needsMore
      },
      onCleanup: () => {
        dom.removeEventListener('pointerdown', onPointerDown)
        dom.removeEventListener('pointermove', onPointerMove)
        dom.removeEventListener('pointerup', onPointerUp)
        dom.removeEventListener('pointercancel', onPointerCancel)
        dom.removeEventListener('pointerleave', onPointerLeave)
        plateGeo.dispose()
        glaze.dispose()
        pillarGeo.dispose()
        discGeo.dispose()
        discInsetGeo.dispose()
        winRingGeo.dispose()
        landingRingGeo.dispose()
        landingRingMat.dispose()
        hoverHighlightMat.dispose()
        blockedHighlightMat.dispose()
        hitPlaneGeo.dispose()
        hitPlaneMat.dispose()
      },
    }
  }, [])

  return (
    <Tabletop3DView
      aspectRatio="7 / 6.6"
      minHeight={320}
      fov={36}
      background="radial-gradient(circle at 50% 22%, #EFFAFF 0%, #D9F0FC 44%, #F5E6CD 100%)"
      ariaLabel="Dörtlü Sıra 3D PBR Tahtası"
      hint="Dokun: Bırak · Sürükle: Eğ"
      renderTrigger={`${state.moveCount}-${state.winner ?? ''}-${isBotTurn ? 1 : 0}-${blockedCol ?? ''}-${reducedMotion ? 1 : 0}`}
      onSetup={handleSetup}
    />
  )
}

export default function DortluSiraGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedConnect4>(meta.id), [meta.id])
  const webglAvailable = useMemo(() => isWebGLAvailable(), [])

  const [view3D, setView3D] = useState<boolean>(() => isWebGLAvailable())
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<Connect4State>(
    () => initialSaved?.state ?? createInitialState(),
  )
  const [history, setHistory] = useState<Connect4State[]>(() => initialSaved?.history ?? [])
  const [hoverCol, setHoverCol] = useState<number | null>(null)
  const [blockedCol, setBlockedCol] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)
  const blockedTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (blockedTimerRef.current !== null) window.clearTimeout(blockedTimerRef.current)
    }
  }, [])

  // Persist active match
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedConnect4>(meta.id, { state, history: history.slice(-24), mode })
    }
  }, [state, history, mode, meta.id])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  // Record game result once
  useEffect(() => {
    if (state.winner === null) {
      recordedRef.current = false
      return
    }
    if (recordedRef.current) return
    recordedRef.current = true

    let payload: GameResultPayload
    if (state.winner === 'draw') {
      sfx.turn()
      payload = {
        title: 'Berabere!',
        subtitle: '42 yuvanın tamamı doldu, dörtlü kurulmadı.',
        winner: 'draw',
      }
    } else if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
        subtitle: 'Dört disk kesintisiz hizalandı.',
        winner: 'p1',
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
        subtitle:
          mode === 'bot'
            ? 'Bot dörtlü sırayı tamamladı.'
            : `${names.p2} dörtlü sırayı tamamladı.`,
        winner: mode === 'bot' ? 'lose' : 'p2',
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, mode, recordResult])

  // Side effects (history push, sound) stay outside the state updater:
  // StrictMode calls updaters twice, which used to duplicate history entries.
  const commitColumn = useCallback((col: number) => {
    if (!isValidColumn(state, col)) return
    const next = dropDisc(state, col)
    setHistory((h) => [...h, state])
    setState(next)
    sfx.place()
  }, [state])

  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const col = chooseBotColumn(state, 5)
      if (col !== null) {
        commitColumn(col)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, settings.reducedMotion, commitColumn])

  const handleColumnClick = (col: number) => {
    if (isBotTurn || state.winner !== null) return
    if (!isValidColumn(state, col)) {
      sfx.invalid()
      setBlockedCol(col)
      if (blockedTimerRef.current !== null) window.clearTimeout(blockedTimerRef.current)
      blockedTimerRef.current = window.setTimeout(() => setBlockedCol(null), 650)
      showToast('Bu sütun tamamen dolu! Sıran korunuyor, başka sütun seç.', 'error')
      return
    }
    commitColumn(col)
  }

  const handleUndo = () => {
    if (isBotTurn) return
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.currentPlayer === 1)
    if (targetIdx < 0) return
    setState(history[targetIdx])
    setHistory(history.slice(0, targetIdx))
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState())
    setHistory([])
    setHoverCol(null)
    setBlockedCol(null)
    setResultModal(null)
    recordedRef.current = false
    resetRecord()
  }

  const winSet = useMemo(() => new Set(state.winningCells), [state.winningCells])
  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen (Fildişi)' : names.p1
  const p2Name = mode === 'bot' ? 'Bot (Mercan)' : names.p2

  const hoverDropRow =
    hoverCol !== null && !isBotTurn && state.winner === null
      ? getDropRow(state.board, hoverCol)
      : -1

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle="7×6 Dikey Izgara"
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart(mode)}
      onBack={onBack}
      toast={toast}
      result={resultModal}
      onDismissResult={() => setResultModal(null)}
    >
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'bot') {
                sfx.tap()
                handleRestart('bot')
              }
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'pvp') {
                sfx.tap()
                handleRestart('pvp')
              }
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
            title={webglAvailable ? '3D PBR Masa Görünümü' : 'WebGL desteklenmiyor'}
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

        <span className="font-mono" style={{ color: 'var(--oak-deep)', fontSize: '0.82rem', fontWeight: 700 }}>
          {state.moveCount} / {COLS * ROWS}
        </span>
      </div>

      <div className="status-bar">
        <div className="status-pill">
          <span
            className="turn-dot"
            style={{
              backgroundColor:
                state.winner === 'draw'
                  ? '#CBA675'
                  : (state.winner ?? state.currentPlayer) === 1
                    ? TEAM_COLORS[0].hex
                    : TEAM_COLORS[1].hex,
            }}
          />
          <span>
            {state.winner === 'draw'
              ? 'Berabere'
              : state.winner === 1
                ? `${p1Name} Kazandı`
                : state.winner === 2
                  ? `${p2Name} Kazandı`
                  : isBotTurn
                    ? 'Bot düşünüyor…'
                    : `Sıra: ${state.currentPlayer === 1 ? p1Name : p2Name}`}
          </span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-soft)', fontWeight: 700 }}>Sütun seç</span>
      </div>

      <div className="oak-frame">
        <div
          className="board-stage"
          style={{
            background: 'linear-gradient(180deg, #E6F7FF 0%, #FFF7E8 100%)',
            borderRadius: 'calc(var(--radius-lg) - 8px)',
            boxShadow: 'inset 0 3px 10px rgba(2, 119, 189, 0.14)',
          }}
        >
          {view3D && webglAvailable ? (
            <Connect4Stage3D
              state={state}
              isBotTurn={isBotTurn}
              blockedCol={blockedCol}
              reducedMotion={settings.reducedMotion}
              onColumnClick={handleColumnClick}
            />
          ) : (
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              width="100%"
              style={{ display: 'block' }}
              role="grid"
              aria-label="Dörtlü Sıra 7x6 Tahtası"
              onPointerLeave={() => setHoverCol(null)}
            >
            <SvgTabletopDefs />
            <defs>
              <linearGradient id="c4-glazed-teal" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#60CFBB" />
                <stop offset="50%" stopColor="#168F80" />
                <stop offset="100%" stopColor="#096257" />
              </linearGradient>
              <radialGradient id="c4-recess" cx="50%" cy="78%" r="77%">
                <stop offset="0%" stopColor="#41a997" />
                <stop offset="76%" stopColor="#145f54" />
                <stop offset="100%" stopColor="#0a443e" />
              </radialGradient>
            </defs>

            {/* Column hover / blocked vertical guides */}
            {Array.from({ length: COLS }, (_, col) => {
              const x = PAD_X + col * CELL_SIZE
              const isBlocked = blockedCol === col
              const isHovered = hoverCol === col && !isBotTurn && state.winner === null
              const isFull = state.board[toIndex(0, col)] !== 0

              return (
                <g key={`col-bg-${col}`}>
                  {(isHovered || isBlocked) && (
                    <rect
                      x={x + 2}
                      y={HEADER_H - 4}
                      width={CELL_SIZE - 4}
                      height={ROWS * CELL_SIZE + 8}
                      rx={10}
                      fill={
                        isBlocked
                          ? 'rgba(239, 68, 68, 0.24)'
                          : isFull
                            ? 'rgba(239, 68, 68, 0.14)'
                            : 'rgba(255, 179, 0, 0.18)'
                      }
                      stroke={isBlocked ? '#EF4444' : 'none'}
                      strokeWidth={isBlocked ? 2.5 : 0}
                    />
                  )}
                  {/* Top bouncing disc & arrow preview */}
                  {isHovered && !isFull && (
                    <g className="anim-float" pointerEvents="none">
                      <circle
                        cx={x + CELL_SIZE / 2}
                        cy={HEADER_H / 2 - 2}
                        r={16}
                        fill={
                          settings.colorblindPatterns
                            ? state.currentPlayer === 1
                              ? 'url(#pat-ivory)'
                              : 'url(#pat-coral)'
                            : state.currentPlayer === 1
                              ? 'url(#grad-ivory)'
                              : 'url(#grad-coral)'
                        }
                        stroke={state.currentPlayer === 1 ? '#B45309' : '#991B1B'}
                        strokeWidth={2}
                        filter="url(#piece-shadow)"
                      />
                      <path
                        d={`M${x + CELL_SIZE / 2 - 7} ${HEADER_H - 9} L${x + CELL_SIZE / 2 + 7} ${HEADER_H - 9} L${x + CELL_SIZE / 2} ${HEADER_H - 1} Z`}
                        fill="#FFB300"
                        stroke="#8C5314"
                        strokeWidth={1.2}
                      />
                    </g>
                  )}
                  {/* Subtle idle arrow for available columns */}
                  {!isHovered && !isFull && !isBotTurn && state.winner === null && (
                    <path
                      d={`M${x + CELL_SIZE / 2 - 5} ${HEADER_H - 13} L${x + CELL_SIZE / 2 + 5} ${HEADER_H - 13} L${x + CELL_SIZE / 2} ${HEADER_H - 6} Z`}
                      fill="#168F80"
                      opacity={0.35}
                      pointerEvents="none"
                    />
                  )}
                  {(isBlocked || (isHovered && isFull)) && (
                    <text
                      x={x + CELL_SIZE / 2}
                      y={HEADER_H / 2 + 5}
                      textAnchor="middle"
                      fontSize="17"
                      fontWeight="800"
                      fill="#DC2626"
                    >
                      ✕
                    </text>
                  )}
                </g>
              )
            })}

            {/* Bright Toybox Blue Board Frame */}
            <rect
              x={PAD_X - 5}
              y={HEADER_H}
              width={COLS * CELL_SIZE + 10}
              height={ROWS * CELL_SIZE + 6}
              rx={16}
              fill="url(#c4-glazed-teal)"
              stroke="#094D46"
              strokeWidth={2.5}
            />
            <rect
              x={PAD_X - 2}
              y={HEADER_H + 3}
              width={COLS * CELL_SIZE + 4}
              height={ROWS * CELL_SIZE}
              rx={13}
              fill="none"
              stroke="#A5EBDD"
              strokeWidth={1.5}
              opacity={0.7}
              pointerEvents="none"
            />

            {/* Slots and Discs */}
            {Array.from({ length: ROWS }, (_, row) =>
              Array.from({ length: COLS }, (__, col) => {
                const idx = toIndex(row, col)
                const cell = state.board[idx]
                const cx = PAD_X + col * CELL_SIZE + CELL_SIZE / 2
                const cy = HEADER_H + row * CELL_SIZE + CELL_SIZE / 2 + 2
                const isWin = winSet.has(idx)
                const isLast = state.lastMove === idx
                const isLandingPreview = hoverCol === col && hoverDropRow === row

                return (
                  <g key={`slot-${idx}`}>
                    {/* Recessed well */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={20.5}
                      fill={isLandingPreview ? '#FFF3D1' : 'url(#c4-recess)'}
                      stroke={isLandingPreview ? '#FFB300' : '#094D46'}
                      strokeWidth={isLandingPreview ? 2.8 : 2}
                      strokeDasharray={isLandingPreview ? '5 3' : undefined}
                    />
                    {cell !== 0 && (
                      <g
                        key={`disc-${idx}`}
                        className={isLast ? 'piece-normal anim-drop' : 'piece-normal'}
                        filter="url(#piece-shadow)"
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={19}
                          fill={
                            settings.colorblindPatterns
                              ? cell === 1
                                ? 'url(#pat-ivory)'
                                : 'url(#pat-coral)'
                              : cell === 1
                                ? 'url(#grad-ivory)'
                                : 'url(#grad-coral)'
                          }
                          stroke={isWin ? '#FFB300' : cell === 1 ? '#8C6239' : '#991B1B'}
                          strokeWidth={isWin ? 3.8 : 1.8}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={15.5}
                          fill="none"
                          stroke={cell === 1 ? '#fff7d6' : '#ffc1a8'}
                          strokeOpacity=".72"
                          pointerEvents="none"
                        />
                        {settings.colorblindPatterns && (
                          <text
                            x={cx}
                            y={cy + 5}
                            textAnchor="middle"
                            fontSize="14"
                            fontWeight="700"
                            fill={cell === 1 ? '#5A4A32' : '#FFF4EE'}
                            pointerEvents="none"
                          >
                            {cell === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                          </text>
                        )}
                        {isLast && !isWin && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={9.5}
                            fill="none"
                            stroke="#FFB300"
                            strokeWidth={2.5}
                            opacity={0.95}
                          />
                        )}
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle burst on last dropped disc */}
            {state.lastMove !== null && state.moveCount > 0 && (() => {
              const row = Math.floor(state.lastMove / COLS)
              const col = state.lastMove % COLS
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastMove}`}
                  x={PAD_X + col * CELL_SIZE + CELL_SIZE / 2}
                  y={HEADER_H + row * CELL_SIZE + CELL_SIZE / 2 + 2}
                  color="#FFB300"
                  radius={24}
                />
              )
            })()}

            {/* Full-height column hit zones */}
            {Array.from({ length: COLS }, (_, col) => (
              <rect
                key={`hit-col-${col}`}
                x={PAD_X + col * CELL_SIZE}
                y={0}
                width={CELL_SIZE}
                height={SVG_H}
                fill="transparent"
                style={{ cursor: !isBotTurn && state.winner === null ? 'pointer' : 'default' }}
                onPointerEnter={() => setHoverCol(col)}
                onClick={() => handleColumnClick(col)}
              />
            ))}
          </svg>
          )}
        </div>
      </div>
    </GameFrame>
  )
}
