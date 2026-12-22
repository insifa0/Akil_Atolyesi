import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Line, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import type {
  Dir,
  GravityPlacement,
  PathPoint,
  PlacedTower,
  SimResult,
  TowerKind,
} from './rules'
import { BOARD_SIZE, TOWER_DEFS, getWorldPassages } from './rules'
import { Badge3D, PALETTE_3D, Stage25D, useTabletopTextures } from '../../components/stage3d'

const CELL_STEP = 1.15
const TOWER_W = 0.86
const FLOOR_H = 0.72
const BOARD_SPAN = BOARD_SIZE * CELL_STEP + 0.34

function gridToWorld(coord: number): number {
  return (coord - (BOARD_SIZE - 1) / 2) * CELL_STEP
}

function pathPointToVec3(p: PathPoint): [number, number, number] {
  return [gridToWorld(p.x), (p.z + 0.5) * FLOOR_H, gridToWorld(p.y)]
}

interface TowerMeshProps {
  kind: TowerKind
  x: number
  y: number
  rot: Dir
  fixed: boolean
  isSelected: boolean
  isGhost?: boolean
  isHint?: boolean
  popSeq?: number
  reducedMotion: boolean
  onClick?: () => void
}

function TowerMesh({
  kind,
  x,
  y,
  rot,
  fixed,
  isSelected,
  isGhost = false,
  isHint = false,
  popSeq = 0,
  reducedMotion,
  onClick,
}: TowerMeshProps) {
  const def = TOWER_DEFS[kind]
  const h = def.height
  const totalH = h * FLOOR_H
  const wx = gridToWorld(x)
  const wz = gridToWorld(y)

  const groupRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()
  const animRef = useRef({ seq: popSeq, t: 1 })

  if (popSeq > 0 && popSeq !== animRef.current.seq) {
    animRef.current.seq = popSeq
    animRef.current.t = reducedMotion ? 1 : 0
    if (!reducedMotion) invalidate()
  }

  useFrame((_, delta) => {
    if (!groupRef.current || animRef.current.t >= 1) return
    animRef.current.t = Math.min(1, animRef.current.t + delta * 5)
    const p = animRef.current.t
    const s = 1 + Math.sin(p * Math.PI) * 0.08
    groupRef.current.scale.set(s, 1 + Math.sin(p * Math.PI) * 0.12, s)
    invalidate()
  })

  const { portsByDir, hasTopOpening, topExitDir } = useMemo(() => {
    const worldPassages = getWorldPassages(kind, rot)
    const map: Record<Dir, Set<number>> = {
      0: new Set<number>(),
      1: new Set<number>(),
      2: new Set<number>(),
      3: new Set<number>(),
    }
    let topOpen = false
    let topExit: Dir | null = null

    for (const wp of worldPassages) {
      if (wp.enterSide === 'TOP') topOpen = true
      if (typeof wp.enterSide === 'number') map[wp.enterSide].add(wp.enterZ)
      if (typeof wp.exitSide === 'number') map[wp.exitSide].add(wp.exitZ)
      if (wp.enterZ === h - 1 && typeof wp.exitSide === 'number' && topExit === null) {
        topExit = wp.exitSide
      }
    }
    return { portsByDir: map, hasTopOpening: topOpen, topExitDir: topExit }
  }, [kind, rot, h])

  const halfW = TOWER_W / 2
  const portOffset = halfW + 0.008

  const renderFacePorts = (dir: Dir) => {
    const floors = [...portsByDir[dir]]
    if (floors.length === 0) return null

    const rotY = dir === 0 ? Math.PI : dir === 1 ? Math.PI / 2 : dir === 2 ? 0 : -Math.PI / 2
    const dx = dir === 1 ? portOffset : dir === 3 ? -portOffset : 0
    const dz = dir === 2 ? portOffset : dir === 0 ? -portOffset : 0

    return floors.map((fz) => {
      const py = (fz + 0.5) * FLOOR_H
      return (
        <group key={`port-${dir}-${fz}`} position={[dx, py, dz]} rotation={[0, rotY, 0]}>
          {/* Port rim */}
          <mesh>
            <torusGeometry args={[0.17, 0.028, 10, 20]} />
            <meshStandardMaterial color={def.topColor} roughness={0.35} />
          </mesh>
          {/* Dark tunnel opening */}
          <mesh position={[0, 0, -0.004]}>
            <circleGeometry args={[0.155, 20]} />
            <meshStandardMaterial color="#0C1C22" roughness={0.9} />
          </mesh>
        </group>
      )
    })
  }

  const arrowAngle =
    topExitDir === 0
      ? Math.PI / 2
      : topExitDir === 1
        ? 0
        : topExitDir === 2
          ? -Math.PI / 2
          : Math.PI

  return (
    <group
      ref={groupRef}
      position={[wx, 0.01, wz]}
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
    >
      {/* Main Tower Body */}
      <RoundedBox
        args={[TOWER_W, totalH, TOWER_W]}
        radius={0.055}
        smoothness={3}
        position={[0, totalH / 2, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      >
        <meshStandardMaterial
          color={isHint ? PALETTE_3D.gold : def.color}
          emissive={isSelected ? def.topColor : isHint ? PALETTE_3D.amber : '#000000'}
          emissiveIntensity={isSelected ? 0.22 : isHint ? 0.4 : 0}
          roughness={0.34}
          metalness={0.06}
          transparent={isGhost || isHint}
          opacity={isGhost ? 0.48 : isHint ? 0.68 : 1}
        />
      </RoundedBox>

      {/* Floor Divider Bands */}
      {!isGhost &&
        Array.from({ length: h - 1 }, (_, fl) => (
          <mesh key={`band-${fl}`} position={[0, (fl + 1) * FLOOR_H, 0]}>
            <boxGeometry args={[TOWER_W + 0.012, 0.028, TOWER_W + 0.012]} />
            <meshStandardMaterial color={def.accent} roughness={0.55} />
          </mesh>
        ))}

      {/* Tunnel Arches on all 4 cardinal faces */}
      {!isGhost && (
        <>
          {renderFacePorts(0)}
          {renderFacePorts(1)}
          {renderFacePorts(2)}
          {renderFacePorts(3)}
        </>
      )}

      {/* Top Funnel Opening */}
      {hasTopOpening && (
        <group position={[0, totalH + 0.008, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.24, 24]} />
            <meshStandardMaterial color="#0D232A" roughness={0.85} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
            <ringGeometry args={[0.22, 0.27, 24]} />
            <meshStandardMaterial color={def.accent} roughness={0.45} />
          </mesh>
        </group>
      )}

      {/* Top Exit Direction Pointer */}
      {topExitDir !== null && !isGhost && (
        <group position={[0, totalH + 0.022, 0]} rotation={[0, arrowAngle, 0]}>
          <mesh position={[0.16, 0, 0]}>
            <boxGeometry args={[0.28, 0.026, 0.075]} />
            <meshStandardMaterial color="#102930" roughness={0.4} />
          </mesh>
          <mesh position={[0.32, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.085, 0.14, 12]} />
            <meshStandardMaterial color="#102930" roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Goal Star Ring */}
      {kind === 'goal' && !isGhost && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, totalH + 0.015, 0]}>
          <torusGeometry args={[0.28, 0.036, 10, 24]} />
          <meshStandardMaterial
            color={PALETTE_3D.gold}
            emissive={PALETTE_3D.amber}
            emissiveIntensity={0.45}
            roughness={0.25}
          />
        </mesh>
      )}

      {/* Fixed Brass Pin */}
      {fixed && !isGhost && (
        <mesh position={[-halfW + 0.12, totalH + 0.04, -halfW + 0.12]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.06, 12]} />
          <meshStandardMaterial color="#D4A43A" metalness={0.75} roughness={0.25} />
        </mesh>
      )}

      {/* Selection Ring around Base */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.51, 0.58, 4]} />
          <meshStandardMaterial
            color="#FFFDF7"
            emissive="#FFB81C"
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>
      )}

      {/* Top crisp badge */}
      {!isGhost && !isHint && (
        <Badge3D
          text={kind === 'goal' ? '★ HEDEF' : `${h}K`}
          position={[0, totalH + 0.24, 0]}
          bg="rgba(16, 41, 48, 0.92)"
          border="rgba(255, 245, 221, 0.65)"
          color="#FFFDF7"
          scale={0.34}
          depthTest
        />
      )}
    </group>
  )
}

interface RollingMarbleProps {
  points: [number, number, number][]
  reducedMotion: boolean
}

function RollingMarble({ points, reducedMotion }: RollingMarbleProps) {
  const meshRef = useRef<THREE.Mesh | null>(null)
  const { invalidate } = useThree()
  const latest = points[points.length - 1]
  const posRef = useRef(new THREE.Vector3(latest[0], latest[1], latest[2]))

  useFrame((_, delta) => {
    if (!meshRef.current) return
    const target = new THREE.Vector3(latest[0], latest[1], latest[2])
    if (reducedMotion) {
      posRef.current.copy(target)
      meshRef.current.position.copy(target)
      return
    }
    const dist = posRef.current.distanceTo(target)
    if (dist > 0.01) {
      posRef.current.lerp(target, Math.min(1, delta * 14))
      meshRef.current.position.copy(posRef.current)
      invalidate()
    } else {
      posRef.current.copy(target)
      meshRef.current.position.copy(target)
    }
  })

  return (
    <mesh ref={meshRef} position={latest} castShadow>
      <sphereGeometry args={[0.19, 24, 18]} />
      <meshStandardMaterial
        color="#FFF9E6"
        emissive="#FFE082"
        emissiveIntensity={0.45}
        roughness={0.12}
        metalness={0.22}
      />
    </mesh>
  )
}

export interface DusenBilyeStage3DProps {
  levelId: number
  towers: PlacedTower[]
  selectedBoardId: string | null
  selectedInvKind: TowerKind | null
  pendingRot: Dir
  hint: GravityPlacement | null
  simResult: SimResult | null
  animStep: number
  isAnimating: boolean
  popTower: { id: string; seq: number } | null
  reducedMotion: boolean
  onCellClick: (x: number, y: number) => void
  fallback: ReactNode
}

export function DusenBilyeStage3D({
  levelId,
  towers,
  selectedBoardId,
  selectedInvKind,
  pendingRot,
  hint,
  simResult,
  animStep,
  isAnimating,
  popTower,
  reducedMotion,
  onCellClick,
  fallback,
}: DusenBilyeStage3DProps) {
  const textures = useTabletopTextures()
  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null)

  const towerByPos = useMemo(() => {
    const map = new Map<string, PlacedTower>()
    for (const t of towers) map.set(`${t.x},${t.y}`, t)
    return map
  }, [towers])

  const cells = useMemo(() => {
    const list: Array<{ x: number; y: number }> = []
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        list.push({ x, y })
      }
    }
    return list
  }, [])

  const visiblePath3D = useMemo<[number, number, number][]>(() => {
    if (!simResult || simResult.path.length === 0) return []
    const slice = simResult.path.slice(0, Math.min(animStep + 1, simResult.path.length))
    return slice.map(pathPointToVec3)
  }, [simResult, animStep])

  const showStopWarning = Boolean(simResult && !isAnimating && simResult.status !== 'goal')
  const stopPos3D =
    showStopWarning && simResult ? pathPointToVec3(simResult.stopPoint) : null

  return (
    <Stage25D
      ariaLabel={`Düşen Bilye Seviye ${levelId} 3D kule tahtası`}
      aspectRatio="1 / 1"
      cameraPosition={[5.9, 7.2, 6.4]}
      cameraTarget={[0, 0.78, 0.28]}
      fov={34}
      enableOrbit
      orbitLimits={{
        minPolarAngle: 0.3,
        maxPolarAngle: 1.24,
        minDistance: 5.8,
        maxDistance: 13.0,
      }}
      fallback={fallback}
      badge="3D"
      hint="Sürükle: 3D döndür • Kuleye veya boş kareye dokun"
    >
      {/* Ground shadow catcher */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.32, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial opacity={0.24} />
      </mesh>

      {/* 4x4 Carved Oak Base */}
      <RoundedBox
        args={[BOARD_SPAN, 0.3, BOARD_SPAN]}
        radius={0.14}
        smoothness={4}
        position={[0, -0.15, 0]}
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

      {/* 4x4 Grid Socket Tiles */}
      {cells.map(({ x, y }) => {
        const key = `${x},${y}`
        const isOccupied = towerByPos.has(key)
        const isHint = hint !== null && hint.x === x && hint.y === y
        const isHov = hoveredCell?.x === x && hoveredCell?.y === y
        const wx = gridToWorld(x)
        const wz = gridToWorld(y)

        return (
          <group key={key} position={[wx, 0.008, wz]}>
            <RoundedBox
              args={[0.98, 0.04, 0.98]}
              radius={0.015}
              smoothness={2}
              receiveShadow
              onPointerOver={(e) => {
                if (isAnimating) return
                e.stopPropagation()
                setHoveredCell({ x, y })
                document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                if (hoveredCell?.x === x && hoveredCell?.y === y) setHoveredCell(null)
                document.body.style.cursor = 'default'
              }}
              onClick={(e) => {
                e.stopPropagation()
                onCellClick(x, y)
              }}
            >
              <meshStandardMaterial
                map={textures.ceramic}
                color={isHint ? '#F5C451' : isHov && !isOccupied ? '#3D9884' : PALETTE_3D.lagoonDeep}
                roughness={0.55}
              />
            </RoundedBox>
          </group>
        )
      })}

      {/* Compass Edge Labels matching rules.ts N=-Z, E=+X, S=+Z, W=-X */}
      <Badge3D
        text="K · Kuzey"
        position={[0, 0.24, -BOARD_SPAN / 2 - 0.18]}
        bg="rgba(59, 35, 20, 0.9)"
        border="#FFD48F"
        color="#FFD48F"
        scale={0.35}
      />
      <Badge3D
        text="D · Doğu"
        position={[BOARD_SPAN / 2 + 0.18, 0.24, 0]}
        bg="rgba(59, 35, 20, 0.9)"
        border="#FFD48F"
        color="#FFD48F"
        scale={0.35}
      />
      <Badge3D
        text="G · Güney"
        position={[0, 0.24, BOARD_SPAN / 2 + 0.18]}
        bg="rgba(59, 35, 20, 0.9)"
        border="#FFD48F"
        color="#FFD48F"
        scale={0.35}
      />
      <Badge3D
        text="B · Batı"
        position={[-BOARD_SPAN / 2 - 0.18, 0.24, 0]}
        bg="rgba(59, 35, 20, 0.9)"
        border="#FFD48F"
        color="#FFD48F"
        scale={0.35}
      />

      {/* Placed 3D Towers */}
      {towers.map((tower) => (
        <TowerMesh
          key={tower.id}
          kind={tower.kind}
          x={tower.x}
          y={tower.y}
          rot={tower.rot}
          fixed={tower.fixed}
          isSelected={selectedBoardId === tower.id}
          popSeq={popTower?.id === tower.id ? popTower.seq : 0}
          reducedMotion={reducedMotion}
          onClick={() => onCellClick(tower.x, tower.y)}
        />
      ))}

      {/* Ghost Preview of Selected Inventory Tower on Hover */}
      {!isAnimating &&
        selectedInvKind &&
        hoveredCell &&
        !towerByPos.has(`${hoveredCell.x},${hoveredCell.y}`) && (
          <TowerMesh
            kind={selectedInvKind}
            x={hoveredCell.x}
            y={hoveredCell.y}
            rot={pendingRot}
            fixed={false}
            isSelected={false}
            isGhost
            reducedMotion={reducedMotion}
          />
        )}

      {/* Hint Ghost Tower */}
      {hint && !towerByPos.has(`${hint.x},${hint.y}`) && (
        <TowerMesh
          kind={hint.kind}
          x={hint.x}
          y={hint.y}
          rot={hint.rot}
          fixed={false}
          isSelected={false}
          isHint
          reducedMotion={reducedMotion}
        />
      )}

      {/* Glowing Marble Trail */}
      {visiblePath3D.length > 1 && (
        <Line
          points={visiblePath3D}
          color="#FFE999"
          lineWidth={4}
          dashed
          dashSize={0.18}
          gapSize={0.1}
        />
      )}

      {/* Rolling Marble Sphere */}
      {visiblePath3D.length > 0 && (
        <RollingMarble points={visiblePath3D} reducedMotion={reducedMotion} />
      )}

      {/* Stop-Point Warning Ring */}
      {stopPos3D && (
        <mesh position={stopPos3D}>
          <sphereGeometry args={[0.25, 16, 12]} />
          <meshStandardMaterial
            color="#FF5E5B"
            emissive="#FF3B30"
            emissiveIntensity={0.65}
            transparent
            opacity={0.55}
          />
        </mesh>
      )}
    </Stage25D>
  )
}

DusenBilyeStage3D.displayName = 'DusenBilyeStage3D'
