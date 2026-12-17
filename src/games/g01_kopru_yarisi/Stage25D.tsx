import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import type { Pos, QuoridorState, Wall, WallOrientation } from './rules'
import { BOARD_SIZE } from './rules'
import { PALETTE_3D, Stage25D, useTabletopTextures } from '../../components/stage3d'

const STEP = 0.72
const CELL = 0.57
const GAP = STEP - CELL
const BOARD_SPAN = (BOARD_SIZE - 1) * STEP + CELL
const FRAME_SIZE = BOARD_SPAN + 0.58

function gridToWorld(rc: number): number {
  return (rc - (BOARD_SIZE - 1) / 2) * STEP
}

function grooveToWorld(rc: number): number {
  return (rc + 0.5 - (BOARD_SIZE - 1) / 2) * STEP
}

interface PawnMeshProps {
  player: 1 | 2
  pos: Pos
  isTurn: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
}

function PawnMesh({ player, pos, isTurn, reducedMotion, colorblindPatterns }: PawnMeshProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()
  const textures = useTabletopTextures()

  const targetX = gridToWorld(pos.c)
  const targetZ = gridToWorld(pos.r)

  const animRef = useRef({
    fromX: targetX,
    fromZ: targetZ,
    toX: targetX,
    toZ: targetZ,
    curX: targetX,
    curZ: targetZ,
    progress: 1,
  })

  if (animRef.current.toX !== targetX || animRef.current.toZ !== targetZ) {
    animRef.current.fromX = animRef.current.curX
    animRef.current.fromZ = animRef.current.curZ
    animRef.current.toX = targetX
    animRef.current.toZ = targetZ
    animRef.current.progress = reducedMotion ? 1 : 0
    if (reducedMotion) {
      animRef.current.curX = targetX
      animRef.current.curZ = targetZ
    } else {
      invalidate()
    }
  }

  useFrame((_, delta) => {
    const a = animRef.current
    if (!groupRef.current) return
    if (a.progress < 1) {
      a.progress = Math.min(1, a.progress + delta * 4.5)
      const ease = 1 - Math.pow(1 - a.progress, 3)
      a.curX = THREE.MathUtils.lerp(a.fromX, a.toX, ease)
      a.curZ = THREE.MathUtils.lerp(a.fromZ, a.toZ, ease)
      const hop = Math.sin(a.progress * Math.PI) * 0.38
      groupRef.current.position.set(a.curX, 0.13 + hop, a.curZ)
      invalidate()
    } else {
      groupRef.current.position.set(a.toX, 0.13, a.toZ)
    }
  })

  const mainColor = player === 1 ? PALETTE_3D.ivory : PALETTE_3D.coral
  const mapTex = player === 1 ? textures.ivory : textures.coral
  const collarColor = player === 1 ? PALETTE_3D.ivoryStroke : PALETTE_3D.coralDeep

  return (
    <group ref={groupRef} position={[targetX, 0.13, targetZ]}>
      {isTurn && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.21, 0.265, 28]} />
          <meshStandardMaterial
            color={PALETTE_3D.gold}
            emissive={PALETTE_3D.amber}
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
      )}
      {/* Base */}
      <mesh castShadow receiveShadow position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.19, 0.21, 0.08, 24]} />
        <meshStandardMaterial map={mapTex} color={mainColor} roughness={0.28} metalness={0.05} />
      </mesh>
      {/* Collar */}
      <mesh castShadow position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.155, 0.17, 0.04, 24]} />
        <meshStandardMaterial color={collarColor} roughness={0.42} metalness={0.08} />
      </mesh>
      {/* Tapered body */}
      <mesh castShadow receiveShadow position={[0, 0.23, 0]}>
        <cylinderGeometry args={[0.095, 0.155, 0.24, 24]} />
        <meshStandardMaterial map={mapTex} color={mainColor} roughness={0.25} metalness={0.05} />
      </mesh>
      {/* Head */}
      <mesh castShadow receiveShadow position={[0, 0.41, 0]}>
        <sphereGeometry args={[0.13, 24, 18]} />
        <meshStandardMaterial map={mapTex} color={mainColor} roughness={0.22} metalness={0.06} />
      </mesh>
      {/* Distinct top marker for colorblind/tactile clarity */}
      {colorblindPatterns && (
        <mesh castShadow position={[0, 0.55, 0]} rotation={player === 1 ? [0, 0, 0] : [Math.PI / 4, Math.PI / 4, 0]}>
          {player === 1 ? (
            <torusGeometry args={[0.055, 0.018, 10, 20]} />
          ) : (
            <boxGeometry args={[0.085, 0.085, 0.085]} />
          )}
          <meshStandardMaterial color={PALETTE_3D.gold} roughness={0.3} metalness={0.35} />
        </mesh>
      )}
    </group>
  )
}

interface WallMeshProps {
  wall: Wall
  isPreview: boolean
  reducedMotion: boolean
}

function WallMesh({ wall, isPreview, reducedMotion }: WallMeshProps) {
  const meshRef = useRef<THREE.Mesh | null>(null)
  const { invalidate } = useThree()
  const textures = useTabletopTextures()
  const dropProgressRef = useRef(isPreview || reducedMotion ? 1 : 0)

  const wx = grooveToWorld(wall.c)
  const wz = grooveToWorld(wall.r)
  const len = CELL * 2 + GAP
  const thick = GAP * 0.78
  const height = 0.48
  const w = wall.orientation === 'h' ? len : thick
  const d = wall.orientation === 'h' ? thick : len
  const restY = 0.08 + height / 2

  useFrame((_, delta) => {
    if (!meshRef.current || isPreview || dropProgressRef.current >= 1) return
    dropProgressRef.current = Math.min(1, dropProgressRef.current + delta * 6)
    const t = dropProgressRef.current
    const ease = 1 - Math.pow(1 - t, 3)
    meshRef.current.position.y = restY + (1 - ease) * 0.65
    meshRef.current.scale.setScalar(0.85 + 0.15 * ease)
    invalidate()
  })

  return (
    <RoundedBox
      ref={meshRef}
      args={[w, height, d]}
      radius={0.032}
      smoothness={3}
      position={[wx, restY, wz]}
      castShadow={!isPreview}
      receiveShadow
    >
      {isPreview ? (
        <meshStandardMaterial
          color={PALETTE_3D.gold}
          emissive={PALETTE_3D.amber}
          emissiveIntensity={0.45}
          transparent
          opacity={0.78}
          roughness={0.35}
        />
      ) : (
        <meshStandardMaterial
          map={textures.wood}
          color="#E5B77E"
          roughness={0.42}
          metalness={0.04}
        />
      )}
    </RoundedBox>
  )
}

export interface KopruStage25DProps {
  state: QuoridorState
  legalPawnMoves: Pos[]
  actionMode: 'pawn' | 'wall-h' | 'wall-v'
  wallOrientation: WallOrientation | null
  previewWall: Wall | null
  isBotTurn: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
  onCellClick: (pos: Pos) => void
  onWallSlotClick: (r: number, c: number, orientation: WallOrientation) => void
  fallback: ReactNode
}

export function KopruStage25D({
  state,
  legalPawnMoves,
  actionMode,
  wallOrientation,
  previewWall,
  isBotTurn,
  reducedMotion,
  colorblindPatterns,
  onCellClick,
  onWallSlotClick,
  fallback,
}: KopruStage25DProps) {
  const textures = useTabletopTextures()
  const [hoveredCell, setHoveredCell] = useState<string | null>(null)
  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null)

  const legalSet = useMemo(() => {
    const s = new Set<string>()
    for (const m of legalPawnMoves) s.add(`${m.r}-${m.c}`)
    return s
  }, [legalPawnMoves])

  const cells = useMemo(() => {
    const list: Pos[] = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        list.push({ r, c })
      }
    }
    return list
  }, [])

  const slots = useMemo(() => {
    const list: Array<{ r: number; c: number }> = []
    for (let r = 0; r < BOARD_SIZE - 1; r++) {
      for (let c = 0; c < BOARD_SIZE - 1; c++) {
        list.push({ r, c })
      }
    }
    return list
  }, [])

  const goalStripZ = BOARD_SPAN / 2 + 0.14

  return (
    <Stage25D
      ariaLabel="Köprü Yarışı 2.5D oyun tahtası"
      aspectRatio="1 / 1"
      cameraPosition={[0, 11.4, 7.2]}
      cameraTarget={[0, 0, 0.2]}
      fov={28}
      enableOrbit={false}
      fallback={fallback}
      badge="2.5D"
    >
      {/* Ground shadow catcher */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial opacity={0.22} />
      </mesh>

      {/* Carved oak board base */}
      <RoundedBox
        args={[FRAME_SIZE, 0.34, FRAME_SIZE]}
        radius={0.14}
        smoothness={4}
        position={[0, -0.17, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.wood}
          color={PALETTE_3D.honeyOak}
          roughness={0.46}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Dark groove channel beneath tiles */}
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SPAN + 0.06, 0.02, BOARD_SPAN + 0.06]} />
        <meshStandardMaterial color="#173831" roughness={0.78} />
      </mesh>

      {/* P1 (top, r=0, Ivory) & P2 (bottom, r=8, Coral) goal edge strips */}
      <RoundedBox
        args={[BOARD_SPAN - 0.1, 0.07, 0.12]}
        radius={0.03}
        smoothness={3}
        position={[0, 0.035, -goalStripZ]}
        receiveShadow
      >
        <meshStandardMaterial color={PALETTE_3D.ivory} roughness={0.35} />
      </RoundedBox>
      <RoundedBox
        args={[BOARD_SPAN - 0.1, 0.07, 0.12]}
        radius={0.03}
        smoothness={3}
        position={[0, 0.035, goalStripZ]}
        receiveShadow
      >
        <meshStandardMaterial color={PALETTE_3D.coral} roughness={0.35} />
      </RoundedBox>

      {/* 9x9 Ceramic Lagoon Tiles */}
      {cells.map(({ r, c }) => {
        const key = `${r}-${c}`
        const isLegal = legalSet.has(key)
        const isHovered = hoveredCell === key && isLegal
        const isLastPawn =
          state.lastMove?.type === 'pawn' &&
          state.lastMove.to.r === r &&
          state.lastMove.to.c === c
        const wx = gridToWorld(c)
        const wz = gridToWorld(r)
        const tileY = isHovered ? 0.085 : 0.06

        const tileColor = isLastPawn
          ? '#3F9B86'
          : r === 0
            ? '#387D6E'
            : r === 8
              ? '#367569'
              : PALETTE_3D.lagoonTeal

        return (
          <group key={key} position={[wx, tileY, wz]}>
            <RoundedBox
              args={[CELL, 0.12, CELL]}
              radius={0.055}
              smoothness={3}
              castShadow
              receiveShadow
              onPointerOver={(e) => {
                if (!isLegal) return
                e.stopPropagation()
                setHoveredCell(key)
                document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                if (hoveredCell === key) setHoveredCell(null)
                document.body.style.cursor = 'default'
              }}
              onClick={(e) => {
                e.stopPropagation()
                onCellClick({ r, c })
              }}
            >
              <meshStandardMaterial
                map={textures.ceramic}
                color={isHovered ? '#4BB39B' : tileColor}
                roughness={0.36}
                metalness={0.05}
              />
            </RoundedBox>

            {isLegal && actionMode === 'pawn' && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.064, 0]}>
                <ringGeometry args={[0.075, 0.13, 24]} />
                <meshStandardMaterial
                  color={PALETTE_3D.gold}
                  emissive={PALETTE_3D.amber}
                  emissiveIntensity={0.5}
                  roughness={0.25}
                />
              </mesh>
            )}
          </group>
        )
      })}

      {/* Placed Walls */}
      {state.walls.map((w) => (
        <WallMesh
          key={`wall-${w.r}-${w.c}-${w.orientation}`}
          wall={w}
          isPreview={false}
          reducedMotion={reducedMotion}
        />
      ))}

      {/* Preview Wall */}
      {previewWall && (
        <WallMesh
          key={`preview-${previewWall.r}-${previewWall.c}-${previewWall.orientation}`}
          wall={previewWall}
          isPreview
          reducedMotion={reducedMotion}
        />
      )}

      {/* Interactive Wall Intersection Nodes */}
      {wallOrientation && !isBotTurn && state.winner === null &&
        slots.map(({ r, c }) => {
          const key = `slot-${r}-${c}`
          const wx = grooveToWorld(c)
          const wz = grooveToWorld(r)
          const isSelected =
            previewWall !== null &&
            previewWall.r === r &&
            previewWall.c === c &&
            previewWall.orientation === wallOrientation
          const isHov = hoveredSlot === key

          return (
            <group key={key} position={[wx, 0.14, wz]}>
              {/* Generous invisible hit cylinder */}
              <mesh
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setHoveredSlot(key)
                  document.body.style.cursor = 'pointer'
                }}
                onPointerOut={() => {
                  if (hoveredSlot === key) setHoveredSlot(null)
                  document.body.style.cursor = 'default'
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  onWallSlotClick(r, c, wallOrientation)
                }}
              >
                <cylinderGeometry args={[0.21, 0.21, 0.18, 12]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Visible peg */}
              <mesh>
                <sphereGeometry args={[isSelected || isHov ? 0.088 : 0.056, 14, 12]} />
                <meshStandardMaterial
                  color={isSelected ? PALETTE_3D.gold : '#F6D99C'}
                  emissive={isSelected || isHov ? PALETTE_3D.amber : '#A6722E'}
                  emissiveIntensity={isSelected ? 0.65 : isHov ? 0.45 : 0.2}
                  roughness={0.3}
                />
              </mesh>
            </group>
          )
        })}

      {/* Pawns */}
      {([1, 2] as const).map((player) => (
        <PawnMesh
          key={`pawn-${player}`}
          player={player}
          pos={state.pawns[player]}
          isTurn={state.turn === player && state.winner === null}
          reducedMotion={reducedMotion}
          colorblindPatterns={colorblindPatterns}
        />
      ))}
    </Stage25D>
  )
}

KopruStage25D.displayName = 'KopruStage25D'
