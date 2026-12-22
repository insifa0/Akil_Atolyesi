import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef, ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { OrbitControls, RoundedBox, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { isWebGLAvailable } from '../../core/webgl'
import { PALETTE_3D, useTabletopTextures } from '../../components/stage3d'
import {
  BOARD_SIZE,
  validateWallPlacement,
} from './rules'
import type {
  HintSuggestion,
  PeynirState,
  Player,
  Pos,
  Wall,
  WallOrientation,
  WallValidation,
} from './rules'

const BASE = import.meta.env.BASE_URL
const MODEL_URLS = {
  kitchen: `${BASE}models/peynir-kitchen.glb`,
  board: `${BASE}models/peynir-board.glb`,
  fare: `${BASE}models/peynir-fare.glb`,
} as const

useGLTF.preload(MODEL_URLS.kitchen)
useGLTF.preload(MODEL_URLS.board)
useGLTF.preload(MODEL_URLS.fare)

// Shared coordinate contract matching Blender export
const STEP = 0.68
const CELL = 0.56
const GAP = STEP - CELL // 0.12
const BOARD_SPAN = (BOARD_SIZE - 1) * STEP + CELL // 6.00

function gridToWorld(rc: number): number {
  return (rc - (BOARD_SIZE - 1) / 2) * STEP
}

function grooveToWorld(rc: number): number {
  return (rc + 0.5 - (BOARD_SIZE - 1) / 2) * STEP
}

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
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
      scene.environmentIntensity = 0.52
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
      gl.forceContextLoss()
    }
  }, [gl])

  return null
}

const CAMERA_PRESETS = {
  '3d': {
    pos: new THREE.Vector3(-3.5, 5.5, 8.7),
    target: new THREE.Vector3(0.15, -0.25, -0.45),
    fov: 35,
  },
  '25d': {
    pos: new THREE.Vector3(0, 11.4, 4.1),
    target: new THREE.Vector3(0, -0.08, 0.08),
    fov: 33,
  },
} as const

interface CameraRigProps {
  viewMode: '3d' | '25d'
  resetToken: number
  reducedMotion: boolean
}

function computeDesiredCamPos(viewMode: '3d' | '25d', isPortrait: boolean): THREE.Vector3 {
  const preset = CAMERA_PRESETS[viewMode]
  const scale = isPortrait ? (viewMode === '3d' ? 1.48 : 1.42) : 1.0
  return preset.target
    .clone()
    .addScaledVector(preset.pos.clone().sub(preset.target), scale)
}

function CameraRig({ viewMode, resetToken, reducedMotion }: CameraRigProps) {
  const { camera, size, invalidate } = useThree()
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null)
  const transitioningRef = useRef(false)
  const initializedRef = useRef(false)
  const isPortrait = size.width < size.height

  useEffect(() => {
    const preset = CAMERA_PRESETS[viewMode]
    const desiredPos = computeDesiredCamPos(viewMode, isPortrait)
    if (!initializedRef.current || reducedMotion) {
      initializedRef.current = true
      camera.position.copy(desiredPos)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = preset.fov
        camera.updateProjectionMatrix()
      }
      if (controlsRef.current) {
        controlsRef.current.target.copy(preset.target)
        controlsRef.current.update()
      } else {
        camera.lookAt(preset.target)
      }
      transitioningRef.current = false
      invalidate()
    } else {
      transitioningRef.current = true
      invalidate()
    }
  }, [viewMode, resetToken, reducedMotion, isPortrait, camera, invalidate])

  useFrame((_, delta) => {
    if (!transitioningRef.current) return
    const preset = CAMERA_PRESETS[viewMode]
    const desiredPos = computeDesiredCamPos(viewMode, isPortrait)
    const alpha = 1 - Math.exp(-delta * 6.5)

    camera.position.lerp(desiredPos, alpha)
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, preset.fov, alpha)
      camera.updateProjectionMatrix()
    }

    if (controlsRef.current) {
      controlsRef.current.target.lerp(preset.target, alpha)
      controlsRef.current.update()
    } else {
      camera.lookAt(preset.target)
    }

    const dist = camera.position.distanceTo(desiredPos)
    if (dist < 0.03) {
      camera.position.copy(desiredPos)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = preset.fov
        camera.updateProjectionMatrix()
      }
      if (controlsRef.current) {
        controlsRef.current.target.copy(preset.target)
        controlsRef.current.update()
      } else {
        camera.lookAt(preset.target)
      }
      transitioningRef.current = false
    } else {
      invalidate()
    }
  })

  if (viewMode !== '3d') return null

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.26}
      maxPolarAngle={1.12}
      minDistance={6.2}
      maxDistance={20.0}
      onStart={() => {
        transitioningRef.current = false
      }}
    />
  )
}

function StaticGlbModel({ url }: { url: string }) {
  const gltf = useGLTF(url)
  const { invalidate } = useThree()

  const cloned = useMemo(() => {
    const copy = gltf.scene.clone(true)
    copy.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    return copy
  }, [gltf.scene])

  useEffect(() => {
    invalidate()
  }, [cloned, invalidate])

  return <primitive object={cloned} />
}

function ProceduralBoardFallback() {
  const textures = useTabletopTextures()
  const cells = useMemo(() => {
    const list: Pos[] = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        list.push({ r, c })
      }
    }
    return list
  }, [])

  return (
    <group>
      {/* Dining table fallback */}
      <mesh position={[0, -0.58, 0]} receiveShadow>
        <boxGeometry args={[11.2, 0.36, 9.0]} />
        <meshStandardMaterial map={textures.wood} color="#8D562E" roughness={0.5} />
      </mesh>
      {/* Walnut board frame */}
      <RoundedBox args={[6.66, 0.36, 6.66]} radius={0.06} smoothness={3} position={[0, -0.22, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#3E2012" roughness={0.46} />
      </RoundedBox>
      <mesh position={[0, -0.11, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SPAN + 0.16, 0.08, BOARD_SPAN + 0.16]} />
        <meshStandardMaterial color="#231209" roughness={0.7} />
      </mesh>
      {cells.map(({ r, c }) => (
        <RoundedBox
          key={`fb-cell-${r}-${c}`}
          args={[CELL, 0.14, CELL]}
          radius={0.03}
          smoothness={2}
          position={[gridToWorld(c), -0.07, gridToWorld(r)]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={textures.wood}
            color={(r + c) % 2 === 0 ? '#E6B97D' : '#DBA768'}
            roughness={0.42}
          />
        </RoundedBox>
      ))}
    </group>
  )
}

function ProceduralMouseFallback({ player }: { player: Player }) {
  const fur = player === 1 ? '#E8EDF5' : '#C08460'
  const collar = player === 1 ? '#2563EB' : '#E5484D'
  return (
    <group>
      <mesh castShadow position={[0, 0.14, 0.02]}>
        <sphereGeometry args={[0.16, 16, 14]} />
        <meshStandardMaterial color={fur} roughness={0.55} />
      </mesh>
      <mesh castShadow position={[0, 0.24, -0.12]}>
        <sphereGeometry args={[0.11, 16, 14]} />
        <meshStandardMaterial color={fur} roughness={0.55} />
      </mesh>
      <mesh castShadow position={[0, 0.18, -0.03]} rotation={[0.5, 0, 0]}>
        <torusGeometry args={[0.12, 0.026, 8, 18]} />
        <meshStandardMaterial color={collar} roughness={0.4} />
      </mesh>
    </group>
  )
}

function TintedMouseModel({ player }: { player: Player }) {
  const gltf = useGLTF(MODEL_URLS.fare)
  const { invalidate } = useThree()

  const cloned = useMemo(() => {
    const copy = gltf.scene.clone(true)
    const furColor = player === 1 ? '#EDF2FA' : '#C48462'
    const collarColor = player === 1 ? '#2563EB' : '#E5484D'

    copy.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const mat = m.clone() as THREE.MeshStandardMaterial
          if (mat.name.startsWith('MouseFur')) mat.color.set(furColor)
          if (mat.name.startsWith('MouseCollar')) mat.color.set(collarColor)
          return mat
        })
      } else if (mesh.material) {
        const mat = mesh.material.clone() as THREE.MeshStandardMaterial
        if (mat.name.startsWith('MouseFur')) mat.color.set(furColor)
        if (mat.name.startsWith('MouseCollar')) mat.color.set(collarColor)
        mesh.material = mat
      }
    })
    return copy
  }, [gltf.scene, player])

  useEffect(() => {
    invalidate()
  }, [cloned, invalidate])

  return <primitive object={cloned} />
}

interface MouseActorProps {
  player: Player
  pos: Pos
  isTurn: boolean
  isWinner: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
}

function MouseActor({
  player,
  pos,
  isTurn,
  isWinner,
  reducedMotion,
  colorblindPatterns,
}: MouseActorProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const bodyRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()

  const targetX = gridToWorld(pos.c)
  const targetZ = gridToWorld(pos.r)
  const defaultYaw = player === 1 ? 0 : Math.PI

  const animRef = useRef({
    fromX: targetX,
    fromZ: targetZ,
    toX: targetX,
    toZ: targetZ,
    curX: targetX,
    curZ: targetZ,
    yaw: defaultYaw,
    targetYaw: defaultYaw,
    progress: 1,
    winPhase: 0,
  })

  useEffect(() => {
    const a = animRef.current
    if (a.toX !== targetX || a.toZ !== targetZ) {
      const dx = targetX - a.curX
      const dz = targetZ - a.curZ
      a.fromX = a.curX
      a.fromZ = a.curZ
      a.toX = targetX
      a.toZ = targetZ
      // Facing -Z corresponds to yaw = 0: atan2(-dx, -dz)
      if (Math.hypot(dx, dz) > 0.05) {
        a.targetYaw = Math.atan2(-dx, -dz)
      }
      if (reducedMotion) {
        a.curX = targetX
        a.curZ = targetZ
        a.yaw = a.targetYaw
        a.progress = 1
      } else {
        a.progress = 0
      }
      invalidate()
    }
  }, [targetX, targetZ, reducedMotion, invalidate])

  useEffect(() => {
    if (isWinner && !reducedMotion) {
      invalidate()
    }
  }, [isWinner, reducedMotion, invalidate])

  useFrame((_, delta) => {
    const a = animRef.current
    if (!groupRef.current || !bodyRef.current) return

    let needsNext = false
    if (a.progress < 1) {
      a.progress = Math.min(1, a.progress + delta * 3.8)
      const ease = 1 - Math.pow(1 - a.progress, 3)
      a.curX = THREE.MathUtils.lerp(a.fromX, a.toX, ease)
      a.curZ = THREE.MathUtils.lerp(a.fromZ, a.toZ, ease)

      // Shortest angular interpolation
      let diff = ((a.targetYaw - a.yaw + Math.PI) % (Math.PI * 2)) - Math.PI
      if (diff < -Math.PI) diff += Math.PI * 2
      a.yaw += diff * Math.min(1, delta * 14)

      const hop = Math.sin(a.progress * Math.PI) * 0.42
      const stretch = 1 + Math.sin(a.progress * Math.PI) * 0.12
      groupRef.current.position.set(a.curX, hop, a.curZ)
      bodyRef.current.rotation.y = a.yaw
      bodyRef.current.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch))
      needsNext = true
    } else if (isWinner && !reducedMotion) {
      a.winPhase += delta * 6.0
      const bounce = Math.abs(Math.sin(a.winPhase)) * 0.28
      groupRef.current.position.set(a.toX, bounce, a.toZ)
      bodyRef.current.rotation.y = a.yaw + Math.sin(a.winPhase * 0.5) * 0.35
      bodyRef.current.scale.set(1, 1, 1)
      needsNext = true
    } else {
      groupRef.current.position.set(a.toX, 0, a.toZ)
      bodyRef.current.rotation.y = a.yaw
      bodyRef.current.scale.set(1, 1, 1)
    }

    if (needsNext) invalidate()
  })

  const ringColor = player === 1 ? '#3B82F6' : '#EF4444'

  return (
    <group ref={groupRef} position={[targetX, 0, targetZ]}>
      {/* Base tile pad / turn ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <ringGeometry args={[0.19, isTurn ? 0.255 : 0.225, 28]} />
        <meshStandardMaterial
          color={ringColor}
          emissive={ringColor}
          emissiveIntensity={isTurn ? 0.72 : 0.18}
          roughness={0.3}
        />
      </mesh>

      <group ref={bodyRef} rotation={[0, defaultYaw, 0]}>
        <SceneErrorBoundary fallback={<ProceduralMouseFallback player={player} />}>
          <Suspense fallback={<ProceduralMouseFallback player={player} />}>
            <TintedMouseModel player={player} />
          </Suspense>
        </SceneErrorBoundary>

        {colorblindPatterns && (
          <mesh castShadow position={[0, 0.56, 0]} rotation={player === 1 ? [0, 0, 0] : [Math.PI / 4, Math.PI / 4, 0]}>
            {player === 1 ? (
              <torusGeometry args={[0.06, 0.018, 10, 20]} />
            ) : (
              <boxGeometry args={[0.09, 0.09, 0.09]} />
            )}
            <meshStandardMaterial color={PALETTE_3D.gold} roughness={0.28} metalness={0.35} />
          </mesh>
        )}
      </group>
    </group>
  )
}

interface BarrierMeshProps {
  wall: Wall
  kind: 'placed' | 'valid-preview' | 'invalid-preview' | 'hint'
  reducedMotion: boolean
}

function BarrierMesh({ wall, kind, reducedMotion }: BarrierMeshProps) {
  const meshRef = useRef<THREE.Mesh | null>(null)
  const { invalidate } = useThree()
  const textures = useTabletopTextures()
  const isPlaced = kind === 'placed'
  const dropRef = useRef(isPlaced && !reducedMotion ? 0 : 1)

  const wx = grooveToWorld(wall.c)
  const wz = grooveToWorld(wall.r)
  const len = CELL * 2 + GAP
  const thick = GAP * 0.80
  const height = 0.44
  const w = wall.orientation === 'h' ? len : thick
  const d = wall.orientation === 'h' ? thick : len
  const restY = -0.06 + height / 2

  useFrame((_, delta) => {
    if (!meshRef.current || !isPlaced || dropRef.current >= 1) return
    dropRef.current = Math.min(1, dropRef.current + delta * 6.5)
    const ease = 1 - Math.pow(1 - dropRef.current, 3)
    meshRef.current.position.y = restY + (1 - ease) * 0.55
    meshRef.current.scale.setScalar(0.86 + 0.14 * ease)
    invalidate()
  })

  return (
    <RoundedBox
      ref={meshRef}
      args={[w, height, d]}
      radius={0.028}
      smoothness={3}
      position={[wx, restY, wz]}
      castShadow={isPlaced}
      receiveShadow
    >
      {isPlaced ? (
        <meshStandardMaterial
          map={textures.wood}
          color="#C98A4E"
          roughness={0.40}
          metalness={0.05}
        />
      ) : kind === 'valid-preview' ? (
        <meshStandardMaterial
          color="#FBBF24"
          emissive="#F59E0B"
          emissiveIntensity={0.55}
          transparent
          opacity={0.78}
          roughness={0.3}
        />
      ) : kind === 'hint' ? (
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#0EA5E9"
          emissiveIntensity={0.65}
          transparent
          opacity={0.76}
          roughness={0.28}
        />
      ) : (
        <meshStandardMaterial
          color="#EF4444"
          emissive="#DC2626"
          emissiveIntensity={0.6}
          transparent
          opacity={0.72}
          roughness={0.35}
        />
      )}
    </RoundedBox>
  )
}

export interface PeynirKitchenSceneProps {
  state: PeynirState
  legalPawnMoves: Pos[]
  actionMode: 'auto' | 'wall-h' | 'wall-v'
  stagedWall: Wall | null
  hint: HintSuggestion | null
  viewMode: '3d' | '25d'
  resetToken: number
  isBotTurn: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
  onCellClick: (pos: Pos) => void
  onDirectWallClick: (wall: Wall) => void
  onStageWall: (wall: Wall) => void
  onInvalidWall: (validation: WallValidation) => void
}

function PeynirSvgFallback({
  state,
  legalPawnMoves,
  stagedWall,
  hint,
  isBotTurn,
  onCellClick,
  onDirectWallClick,
}: Pick<
  PeynirKitchenSceneProps,
  'state' | 'legalPawnMoves' | 'stagedWall' | 'hint' | 'isBotTurn' | 'onCellClick' | 'onDirectWallClick'
>) {
  const S_CELL = 34
  const S_GAP = 7
  const S_PAD = 16
  const S_STEP = S_CELL + S_GAP
  const SVG_SIZE = S_PAD * 2 + BOARD_SIZE * S_CELL + (BOARD_SIZE - 1) * S_GAP

  const legalSet = useMemo(() => {
    const s = new Set<string>()
    for (const m of legalPawnMoves) s.add(`${m.r}-${m.c}`)
    return s
  }, [legalPawnMoves])

  return (
    <div className="peynir-fallback-wrap">
      <svg viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="peynir-fallback-svg" role="img" aria-label="Peynir Peşinde 2B tahta">
        <rect x="0" y="0" width={SVG_SIZE} height={SVG_SIZE} rx="18" fill="#4A2511" />
        <rect x="8" y="8" width={SVG_SIZE - 16} height={4} rx="2" fill="#3B82F6" />
        <rect x="8" y={SVG_SIZE - 12} width={SVG_SIZE - 16} height={4} rx="2" fill="#EF4444" />

        {Array.from({ length: BOARD_SIZE }, (_, r) =>
          Array.from({ length: BOARD_SIZE }, (__, c) => {
            const x = S_PAD + c * S_STEP
            const y = S_PAD + r * S_STEP
            const isLegal = legalSet.has(`${r}-${c}`)
            const isHint = hint?.move.type === 'pawn' && hint.move.to.r === r && hint.move.to.c === c
            return (
              <g key={`c-${r}-${c}`} onClick={() => !isBotTurn && onCellClick({ r, c })} style={{ cursor: isLegal ? 'pointer' : 'default' }}>
                <rect
                  x={x}
                  y={y}
                  width={S_CELL}
                  height={S_CELL}
                  rx="6"
                  fill={isHint ? '#BAE6FD' : isLegal ? '#FEF08A' : (r + c) % 2 === 0 ? '#E8BA7E' : '#DDA868'}
                  stroke={isHint ? '#0284C7' : isLegal ? '#D97706' : '#8C5828'}
                  strokeWidth={isLegal || isHint ? 2 : 1}
                />
              </g>
            )
          }),
        )}

        {/* Horizontal & vertical clickable groove slots */}
        {!isBotTurn &&
          state.winner === null &&
          state.wallsLeft[state.turn] > 0 &&
          Array.from({ length: BOARD_SIZE - 1 }, (_, r) =>
            Array.from({ length: BOARD_SIZE - 1 }, (__, c) => {
              const hx = S_PAD + c * S_STEP
              const hy = S_PAD + r * S_STEP + S_CELL
              const vx = S_PAD + c * S_STEP + S_CELL
              const vy = S_PAD + r * S_STEP
              return (
                <g key={`g-${r}-${c}`}>
                  <rect
                    x={hx}
                    y={hy}
                    width={S_CELL * 2 + S_GAP}
                    height={S_GAP}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onDirectWallClick({ r, c, orientation: 'h' })}
                  />
                  <rect
                    x={vx}
                    y={vy}
                    width={S_GAP}
                    height={S_CELL * 2 + S_GAP}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onDirectWallClick({ r, c, orientation: 'v' })}
                  />
                </g>
              )
            }),
          )}

        {/* Walls */}
        {state.walls.map((w, i) => {
          const x = w.orientation === 'h' ? S_PAD + w.c * S_STEP : S_PAD + w.c * S_STEP + S_CELL + 1
          const y = w.orientation === 'h' ? S_PAD + w.r * S_STEP + S_CELL + 1 : S_PAD + w.r * S_STEP
          const width = w.orientation === 'h' ? S_CELL * 2 + S_GAP : S_GAP - 2
          const height = w.orientation === 'h' ? S_GAP - 2 : S_CELL * 2 + S_GAP
          return <rect key={`w-${i}`} x={x} y={y} width={width} height={height} rx="3" fill="#B45309" stroke="#78350F" strokeWidth="1" />
        })}

        {stagedWall && (
          <rect
            x={stagedWall.orientation === 'h' ? S_PAD + stagedWall.c * S_STEP : S_PAD + stagedWall.c * S_STEP + S_CELL + 1}
            y={stagedWall.orientation === 'h' ? S_PAD + stagedWall.r * S_STEP + S_CELL + 1 : S_PAD + stagedWall.r * S_STEP}
            width={stagedWall.orientation === 'h' ? S_CELL * 2 + S_GAP : S_GAP - 2}
            height={stagedWall.orientation === 'h' ? S_GAP - 2 : S_CELL * 2 + S_GAP}
            rx="3"
            fill="#FBBF24"
            opacity="0.85"
          />
        )}

        {/* Mice */}
        {([1, 2] as const).map((p) => {
          const pos = state.pawns[p]
          const cx = S_PAD + pos.c * S_STEP + S_CELL / 2
          const cy = S_PAD + pos.r * S_STEP + S_CELL / 2
          return (
            <g key={`p-${p}`}>
              <circle cx={cx} cy={cy} r={12} fill={p === 1 ? '#F1F5F9' : '#C08460'} stroke={p === 1 ? '#2563EB' : '#E11D48'} strokeWidth="3" />
              <circle cx={cx - 4} cy={cy - 4} r={2} fill="#1E293B" />
              <circle cx={cx + 4} cy={cy - 4} r={2} fill="#1E293B" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function PeynirKitchenScene({
  state,
  legalPawnMoves,
  actionMode,
  stagedWall,
  hint,
  viewMode,
  resetToken,
  isBotTurn,
  reducedMotion,
  colorblindPatterns,
  onCellClick,
  onDirectWallClick,
  onStageWall,
  onInvalidWall,
}: PeynirKitchenSceneProps) {
  const [hoverCell, setHoverCell] = useState<string | null>(null)
  const [hoverWall, setHoverWall] = useState<Wall | null>(null)
  const webglOk = isWebGLAvailable()

  const canInteract = !isBotTurn && state.winner === null
  const canPlaceWalls = canInteract && state.wallsLeft[state.turn] > 0

  const legalSet = useMemo(() => {
    const s = new Set<string>()
    for (const m of legalPawnMoves) s.add(`${m.r}-${m.c}`)
    return s
  }, [legalPawnMoves])

  const hSegments = useMemo(() => {
    const list: Array<{ r: number; c: number; wall: Wall }> = []
    for (let r = 0; r < BOARD_SIZE - 1; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        list.push({
          r,
          c,
          wall: { r, c: Math.min(c, BOARD_SIZE - 2), orientation: 'h' },
        })
      }
    }
    return list
  }, [])

  const vSegments = useMemo(() => {
    const list: Array<{ r: number; c: number; wall: Wall }> = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE - 1; c++) {
        list.push({
          r,
          c,
          wall: { r: Math.min(r, BOARD_SIZE - 2), c, orientation: 'v' },
        })
      }
    }
    return list
  }, [])

  const activePreviewWall = stagedWall ?? (canPlaceWalls ? hoverWall : null)
  const previewCheck = useMemo(() => {
    if (!activePreviewWall) return null
    return validateWallPlacement(state, activePreviewWall, state.turn)
  }, [activePreviewWall, state])

  const lastPointerTypeRef = useRef<string>('mouse')

  if (!webglOk) {
    return (
      <PeynirSvgFallback
        state={state}
        legalPawnMoves={legalPawnMoves}
        stagedWall={stagedWall}
        hint={hint}
        isBotTurn={isBotTurn}
        onCellClick={onCellClick}
        onDirectWallClick={onDirectWallClick}
      />
    )
  }

  const handleGrooveClick = (
    e: ThreeEvent<MouseEvent>,
    rawWall: Wall,
  ) => {
    e.stopPropagation()
    if (!canPlaceWalls) return
    const orientation: WallOrientation =
      actionMode === 'wall-h' ? 'h' : actionMode === 'wall-v' ? 'v' : rawWall.orientation
    const candidate: Wall = { ...rawWall, orientation }

    const native = e.nativeEvent as MouseEvent & { pointerType?: string }
    const coarsePointer =
      typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
    const isTouch =
      native.pointerType === 'touch' ||
      lastPointerTypeRef.current === 'touch' ||
      (!native.pointerType && coarsePointer)
    if (isTouch || actionMode !== 'auto') {
      const check = validateWallPlacement(state, candidate, state.turn)
      if (!check.ok) {
        onInvalidWall(check)
        return
      }
      onStageWall(candidate)
    } else {
      onDirectWallClick(candidate)
    }
  }

  const handleGroovePointerOver = (
    e: ThreeEvent<PointerEvent>,
    rawWall: Wall,
  ) => {
    e.stopPropagation()
    if (!canPlaceWalls || stagedWall || e.nativeEvent.pointerType === 'touch') return
    const orientation: WallOrientation =
      actionMode === 'wall-h' ? 'h' : actionMode === 'wall-v' ? 'v' : rawWall.orientation
    setHoverWall({ ...rawWall, orientation })
  }

  return (
    <div
      className="peynir-canvas-host"
      role="application"
      aria-label="Peynir Peşinde 3B oyun sahnesi"
      onPointerDownCapture={(e) => {
        lastPointerTypeRef.current = e.pointerType
      }}
    >
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        frameloop="demand"
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
        camera={{
          position: [-3.5, 5.5, 8.7],
          fov: 35,
          near: 0.1,
          far: 80,
        }}
        onPointerMissed={() => {
          setHoverCell(null)
          setHoverWall(null)
        }}
      >
        <color attach="background" args={['#F5E6D0']} />
        <fog attach="fog" args={['#F5E6D0', 22, 42]} />

        <OfflineStudioEnv />
        <ContextCleanup />
        <CameraRig
          viewMode={viewMode}
          resetToken={resetToken}
          reducedMotion={reducedMotion}
        />

        {/* Warm sunlit kitchen lighting */}
        <hemisphereLight args={['#FFF7E8', '#C98F5D', 0.85]} position={[0, 12, 0]} />
        <directionalLight
          color="#FFF2D6"
          intensity={1.65}
          position={[5.5, 10.0, -4.5]}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={32}
          shadow-camera-left={-8.5}
          shadow-camera-right={8.5}
          shadow-camera-top={8.5}
          shadow-camera-bottom={-8.5}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <directionalLight color="#FFE6C2" intensity={0.62} position={[-5.5, 6.5, 6.5]} />

        {/* Kitchen Room + Table + Props + 9x9 Wooden Board */}
        <SceneErrorBoundary fallback={<ProceduralBoardFallback />}>
          <Suspense fallback={<ProceduralBoardFallback />}>
            <StaticGlbModel url={MODEL_URLS.kitchen} />
            <StaticGlbModel url={MODEL_URLS.board} />
          </Suspense>
        </SceneErrorBoundary>

        {/* Interactive Tile Targets */}
        {legalPawnMoves.map((pos) => {
          const key = `${pos.r}-${pos.c}`
          const isHov = hoverCell === key
          const isHintCell = hint?.move.type === 'pawn' && hint.move.to.r === pos.r && hint.move.to.c === pos.c
          const wx = gridToWorld(pos.c)
          const wz = gridToWorld(pos.r)
          const color = isHintCell ? '#38BDF8' : isHov ? '#FDE047' : '#60A5FA'

          return (
            <group key={`legal-${key}`} position={[wx, 0.015, wz]}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setHoverCell(key)
                  setHoverWall(null)
                }}
                onPointerOut={() => setHoverCell((prev) => (prev === key ? null : prev))}
                onClick={(e) => {
                  e.stopPropagation()
                  onCellClick(pos)
                }}
              >
                <planeGeometry args={[CELL * 0.92, CELL * 0.92]} />
                <meshStandardMaterial
                  color={color}
                  emissive={color}
                  emissiveIntensity={isHov || isHintCell ? 0.72 : 0.42}
                  transparent
                  opacity={isHov || isHintCell ? 0.56 : 0.34}
                  roughness={0.3}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <ringGeometry args={[0.14, 0.19, 24]} />
                <meshStandardMaterial
                  color={isHintCell ? '#E0F2FE' : '#FEF9C3'}
                  emissive={color}
                  emissiveIntensity={0.6}
                  transparent
                  opacity={0.85}
                />
              </mesh>
            </group>
          )
        })}

        {/* Hint shortest path breadcrumbs (subtle glowing dots) */}
        {hint?.path.slice(1).map((p, idx) => {
          if (legalSet.has(`${p.r}-${p.c}`)) return null
          return (
            <mesh
              key={`hint-dot-${idx}`}
              position={[gridToWorld(p.c), 0.02, gridToWorld(p.r)]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <circleGeometry args={[0.075, 16]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#0EA5E9"
                emissiveIntensity={0.75}
                transparent
                opacity={0.7}
              />
            </mesh>
          )
        })}

        {/* Horizontal & Vertical Groove Hit Strips */}
        {canPlaceWalls &&
          (actionMode === 'auto' || actionMode === 'wall-h') &&
          hSegments.map(({ r, c, wall }) => (
            <mesh
              key={`h-hit-${r}-${c}`}
              position={[gridToWorld(c), 0.015, grooveToWorld(r)]}
              onPointerOver={(e) => handleGroovePointerOver(e, wall)}
              onPointerOut={() => setHoverWall(null)}
              onClick={(e) => handleGrooveClick(e, wall)}
            >
              <boxGeometry args={[CELL * 0.90, 0.08, GAP * 1.35]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}

        {canPlaceWalls &&
          (actionMode === 'auto' || actionMode === 'wall-v') &&
          vSegments.map(({ r, c, wall }) => (
            <mesh
              key={`v-hit-${r}-${c}`}
              position={[grooveToWorld(c), 0.015, gridToWorld(r)]}
              onPointerOver={(e) => handleGroovePointerOver(e, wall)}
              onPointerOut={() => setHoverWall(null)}
              onClick={(e) => handleGrooveClick(e, wall)}
            >
              <boxGeometry args={[GAP * 1.35, 0.08, CELL * 0.90]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}

        {/* Placed 3D Wooden Walls */}
        {state.walls.map((w, idx) => (
          <BarrierMesh
            key={`wall-${w.r}-${w.c}-${w.orientation}-${idx}`}
            wall={w}
            kind="placed"
            reducedMotion={reducedMotion}
          />
        ))}

        {/* Hover / Staged Wall Preview */}
        {activePreviewWall && previewCheck && (
          <BarrierMesh
            wall={activePreviewWall}
            kind={previewCheck.ok ? 'valid-preview' : 'invalid-preview'}
            reducedMotion={true}
          />
        )}

        {/* Hint Wall Preview */}
        {hint?.move.type === 'wall' && !stagedWall && (
          <BarrierMesh
            wall={hint.move.wall}
            kind="hint"
            reducedMotion={true}
          />
        )}

        {/* Animated 3D Mice */}
        <MouseActor
          player={1}
          pos={state.pawns[1]}
          isTurn={state.turn === 1 && state.winner === null}
          isWinner={state.winner === 1}
          reducedMotion={reducedMotion}
          colorblindPatterns={colorblindPatterns}
        />
        <MouseActor
          player={2}
          pos={state.pawns[2]}
          isTurn={state.turn === 2 && state.winner === null}
          isWinner={state.winner === 2}
          reducedMotion={reducedMotion}
          colorblindPatterns={colorblindPatterns}
        />
      </Canvas>
    </div>
  )
}

PeynirKitchenScene.displayName = 'PeynirKitchenScene'
