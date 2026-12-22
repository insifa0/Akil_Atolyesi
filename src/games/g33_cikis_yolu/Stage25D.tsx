import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import {
  EXIT_ROW,
  GRID_SIZE,
  getValidRange,
  getVehicleRect,
} from './rules'
import type { RushLevel, RushMove, RushState, VehicleDef } from './rules'
import {
  Badge3D,
  ModelAsset,
  PALETTE_3D,
  Stage25D,
  preloadModels,
  useTabletopTextures,
} from '../../components/stage3d'

const BASE = import.meta.env.BASE_URL
const MODEL_URLS = {
  red: `${BASE}models/arac-kirmizi.glb`,
  blue: `${BASE}models/arac-mavi.glb`,
  yellow: `${BASE}models/arac-sari.glb`,
  truck: `${BASE}models/arac-kamyon.glb`,
  barrier: `${BASE}models/bariyer.glb`,
  cone: `${BASE}models/duba.glb`,
} as const

const CELL = 1.0
const HALF_BOARD = (GRID_SIZE * CELL) / 2 // 3.0

function gridToWorld(coord: number): number {
  return (coord - (GRID_SIZE - 1) / 2) * CELL
}

function getVehicleModelUrl(v: VehicleDef): string {
  if (v.isTarget) return MODEL_URLS.red
  if (v.len === 3) return MODEL_URLS.truck
  return v.colorIndex % 2 === 0 ? MODEL_URLS.blue : MODEL_URLS.yellow
}

interface VehicleActorProps {
  vehicle: VehicleDef
  pos: number
  isSelected: boolean
  isHinted: boolean
  isBumping: boolean
  isDragging: boolean
  exitAnim: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void
}

function VehicleActor({
  vehicle,
  pos,
  isSelected,
  isHinted,
  isBumping,
  isDragging,
  exitAnim,
  reducedMotion,
  colorblindPatterns,
  onPointerDown,
}: VehicleActorProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()

  const exitOffset = exitAnim && vehicle.isTarget ? 1.8 : 0
  const targetX =
    vehicle.axis === 'h'
      ? gridToWorld(pos + (vehicle.len - 1) / 2) + exitOffset
      : gridToWorld(vehicle.x)
  const targetZ =
    vehicle.axis === 'v'
      ? gridToWorld(pos + (vehicle.len - 1) / 2)
      : gridToWorld(vehicle.y)

  const curPosRef = useRef({ x: targetX, z: targetZ, bumpT: 0 })

  if (isDragging || reducedMotion) {
    curPosRef.current.x = targetX
    curPosRef.current.z = targetZ
  } else if (
    Math.abs(curPosRef.current.x - targetX) > 0.005 ||
    Math.abs(curPosRef.current.z - targetZ) > 0.005
  ) {
    invalidate()
  }

  if (isBumping && curPosRef.current.bumpT === 0 && !reducedMotion) {
    curPosRef.current.bumpT = 0.001
    invalidate()
  }

  useFrame((_, delta) => {
    if (!groupRef.current) return
    const cur = curPosRef.current
    let needsMore = false

    if (!isDragging && !reducedMotion) {
      const dx = targetX - cur.x
      const dz = targetZ - cur.z
      if (Math.abs(dx) > 0.004 || Math.abs(dz) > 0.004) {
        const alpha = Math.min(1, delta * 14)
        cur.x += dx * alpha
        cur.z += dz * alpha
        needsMore = true
      } else {
        cur.x = targetX
        cur.z = targetZ
      }
    }

    let shakeOffset = 0
    if (cur.bumpT > 0) {
      cur.bumpT += delta * 5
      if (cur.bumpT >= 1) {
        cur.bumpT = 0
      } else {
        shakeOffset = Math.sin(cur.bumpT * Math.PI * 4) * 0.07
        needsMore = true
      }
    }

    groupRef.current.position.set(
      cur.x + (vehicle.axis === 'h' ? shakeOffset : 0),
      0.02,
      cur.z + (vehicle.axis === 'v' ? shakeOffset : 0),
    )

    if (needsMore) invalidate()
  })

  const modelUrl = getVehicleModelUrl(vehicle)
  const isTruck = vehicle.len === 3 && !vehicle.isTarget
  const modelScale: [number, number, number] = isTruck
    ? [1.28, 1.32, 1.38]
    : [0.88, 0.88, 0.88]

  const rotY = vehicle.axis === 'h' ? Math.PI / 2 : 0
  const hitW = vehicle.axis === 'h' ? vehicle.len * CELL * 0.92 : CELL * 0.86
  const hitD = vehicle.axis === 'v' ? vehicle.len * CELL * 0.92 : CELL * 0.86

  const fallbackColor = vehicle.isTarget
    ? PALETTE_3D.coral
    : isTruck
      ? PALETTE_3D.amber
      : vehicle.colorIndex % 2 === 0
        ? PALETTE_3D.sky
        : '#FBBF24'

  const proceduralFallback = (
    <RoundedBox
      args={[0.78, 0.48, vehicle.len * 0.88]}
      radius={0.1}
      smoothness={3}
      position={[0, 0.24, 0]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={fallbackColor} roughness={0.35} />
    </RoundedBox>
  )

  return (
    <group ref={groupRef} position={[targetX, 0.02, targetZ]}>
      {/* Invisible hitbox for easy dragging & tapping */}
      <mesh
        position={[0, 0.32, 0]}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = isDragging ? 'grabbing' : 'grab'
        }}
        onPointerOut={() => {
          if (!isDragging) document.body.style.cursor = 'default'
        }}
        onPointerDown={onPointerDown}
      >
        <boxGeometry args={[hitW, 0.68, hitD]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Selection / Hint Ground Outline */}
      {(isSelected || isHinted) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <planeGeometry args={[hitW + 0.06, hitD + 0.06]} />
          <meshBasicMaterial
            color={isHinted ? '#FFE082' : '#FFFDF7'}
            transparent
            opacity={0.34}
          />
        </mesh>
      )}

      {/* Selected Vehicle Subtle Headlight Cone */}
      {isSelected && !isDragging && (
        <mesh
          rotation={[-Math.PI / 2, 0, vehicle.axis === 'h' ? 0 : Math.PI / 2]}
          position={[
            vehicle.axis === 'h' ? hitW / 2 + 0.38 : 0,
            0.012,
            vehicle.axis === 'v' ? -(hitD / 2 + 0.38) : 0,
          ]}
        >
          <circleGeometry args={[0.42, 3]} />
          <meshBasicMaterial color="#FFF4B3" transparent opacity={0.28} />
        </mesh>
      )}

      {/* Actual .glb Toy Vehicle */}
      <group rotation={[0, rotY, 0]}>
        <ModelAsset
          url={modelUrl}
          scale={modelScale}
          fallback={proceduralFallback}
        />
      </group>

      {/* Accessibility / Vehicle ID Badge */}
      {(colorblindPatterns || !vehicle.isTarget) && (
        <Badge3D
          text={vehicle.isTarget ? '★' : vehicle.id}
          position={[0, isTruck ? 0.88 : 0.78, 0]}
          bg="rgba(20, 43, 50, 0.84)"
          border="rgba(255, 253, 247, 0.72)"
          color="#FFFDF7"
          scale={0.26}
          depthTest
        />
      )}
    </group>
  )
}

interface ExitBarrierProps {
  exitAnim: boolean
  reducedMotion: boolean
}

function ExitBarrier({ exitAnim, reducedMotion }: ExitBarrierProps) {
  const pivotRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()
  const angleRef = useRef(exitAnim ? -1.15 : 0)

  const targetAngle = exitAnim ? -1.15 : 0
  if (reducedMotion) {
    angleRef.current = targetAngle
  } else if (Math.abs(angleRef.current - targetAngle) > 0.01) {
    invalidate()
  }

  useFrame((_, delta) => {
    if (!pivotRef.current || reducedMotion) return
    const diff = targetAngle - angleRef.current
    if (Math.abs(diff) > 0.008) {
      angleRef.current += diff * Math.min(1, delta * 9)
      pivotRef.current.rotation.x = angleRef.current
      invalidate()
    } else {
      angleRef.current = targetAngle
      pivotRef.current.rotation.x = targetAngle
    }
  })

  const exitZ = gridToWorld(EXIT_ROW)

  return (
    <group>
      {/* Barrier Post */}
      <mesh position={[HALF_BOARD + 0.16, 0.24, exitZ - 0.56]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.48, 14]} />
        <meshStandardMaterial color="#374151" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Hinged Barrier Arm */}
      <group
        ref={pivotRef}
        position={[HALF_BOARD + 0.16, 0.36, exitZ - 0.54]}
        rotation={[targetAngle, 0, 0]}
      >
        <group position={[0, -0.06, 0.54]}>
          <ModelAsset
            url={MODEL_URLS.barrier}
            scale={[0.54, 0.54, 0.54]}
            fallback={
              <RoundedBox args={[0.08, 0.08, 1.04]} radius={0.02} castShadow>
                <meshStandardMaterial color={PALETTE_3D.coral} roughness={0.4} />
              </RoundedBox>
            }
          />
        </group>
      </group>

      {/* Traffic Signal Post */}
      <group position={[HALF_BOARD + 0.22, 0, exitZ + 0.58]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.06, 0.64, 12]} />
          <meshStandardMaterial color="#1F2937" roughness={0.5} />
        </mesh>
        <RoundedBox args={[0.16, 0.28, 0.16]} radius={0.03} position={[0, 0.68, 0]} castShadow>
          <meshStandardMaterial color="#111827" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0.74, 0.085]}>
          <sphereGeometry args={[0.042, 12, 10]} />
          <meshStandardMaterial
            color={exitAnim ? '#451A1A' : '#EF4444'}
            emissive={exitAnim ? '#000000' : '#EF4444'}
            emissiveIntensity={exitAnim ? 0 : 0.9}
          />
        </mesh>
        <mesh position={[0, 0.62, 0.085]}>
          <sphereGeometry args={[0.042, 12, 10]} />
          <meshStandardMaterial
            color={exitAnim ? '#22C55E' : '#143320'}
            emissive={exitAnim ? '#22C55E' : '#000000'}
            emissiveIntensity={exitAnim ? 0.95 : 0}
          />
        </mesh>
      </group>
    </group>
  )
}

interface Drag3DState {
  vehicleIndex: number
  startWorld: number
  originPos: number
  minPos: number
  maxPos: number
  floatPos: number
}

export interface CikisYoluStage25DProps {
  level: RushLevel
  state: RushState
  selectedIdx: number
  hintMove: RushMove | null
  bumpIdx: number | null
  exitAnim: boolean
  isFinished: boolean
  reducedMotion: boolean
  colorblindPatterns: boolean
  onSelectVehicle: (idx: number) => void
  onCommitMove: (move: RushMove) => void
  onCellClick: (cx: number, cy: number) => void
  fallback: ReactNode
}

export function CikisYoluStage25D({
  level,
  state,
  selectedIdx,
  hintMove,
  bumpIdx,
  exitAnim,
  isFinished,
  reducedMotion,
  colorblindPatterns,
  onSelectVehicle,
  onCommitMove,
  onCellClick,
  fallback,
}: CikisYoluStage25DProps) {
  const textures = useTabletopTextures()
  const [drag, setDrag] = useState<Drag3DState | null>(null)

  useEffect(() => {
    preloadModels(Object.values(MODEL_URLS))
  }, [])

  const selectedVehicle = level.vehicles[selectedIdx]
  const selectedRange = useMemo(
    () => getValidRange(level, state.positions, selectedIdx),
    [level, selectedIdx, state.positions],
  )

  const cells = useMemo(() => {
    const arr: Array<{ cx: number; cy: number }> = []
    for (let cy = 0; cy < GRID_SIZE; cy++) {
      for (let cx = 0; cx < GRID_SIZE; cx++) {
        arr.push({ cx, cy })
      }
    }
    return arr
  }, [])

  const exitZ = gridToWorld(EXIT_ROW)

  const handleVehiclePointerDown = (idx: number, e: ThreeEvent<PointerEvent>) => {
    if (isFinished || exitAnim) return
    e.stopPropagation()
    onSelectVehicle(idx)
    const v = level.vehicles[idx]
    const range = getValidRange(level, state.positions, idx)
    const originPos = state.positions[idx]
    setDrag({
      vehicleIndex: idx,
      startWorld: v.axis === 'h' ? e.point.x : e.point.z,
      originPos,
      minPos: range.min,
      maxPos: range.max,
      floatPos: originPos,
    })
  }

  const handleDragMove = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return
    e.stopPropagation()
    const v = level.vehicles[drag.vehicleIndex]
    const curWorld = v.axis === 'h' ? e.point.x : e.point.z
    const delta = curWorld - drag.startWorld
    const clamped = Math.max(drag.minPos, Math.min(drag.maxPos, drag.originPos + delta))
    setDrag((prev) => (prev ? { ...prev, floatPos: clamped } : null))
  }

  const finishDrag = () => {
    if (!drag) return
    const snapped = Math.round(drag.floatPos)
    const { vehicleIndex, originPos } = drag
    setDrag(null)
    document.body.style.cursor = 'default'
    if (snapped !== originPos) {
      onCommitMove({ vehicleIndex, toPos: snapped })
    }
  }

  const conePositions: Array<[number, number]> = [
    [-HALF_BOARD - 0.16, -HALF_BOARD - 0.16],
    [HALF_BOARD + 0.16, -HALF_BOARD - 0.16],
    [-HALF_BOARD - 0.16, HALF_BOARD + 0.16],
    [HALF_BOARD + 0.16, HALF_BOARD + 0.16],
    [HALF_BOARD + 0.72, exitZ - 0.62],
    [HALF_BOARD + 0.72, exitZ + 0.62],
  ]

  const hintRect = hintMove
    ? getVehicleRect(level.vehicles[hintMove.vehicleIndex], hintMove.toPos)
    : null

  return (
    <Stage25D
      ariaLabel={`Çıkış Yolu Seviye ${level.id} 2.5D otopark tahtası`}
      aspectRatio="1 / 1"
      cameraPosition={[0.35, 10.2, 6.4]}
      cameraTarget={[0.25, 0, 0.1]}
      fov={31}
      enableOrbit={false}
      background="radial-gradient(circle at 50% 24%, #FFF6E5 0%, #DFCFAF 64%, #C2AB84 100%)"
      fallback={fallback}
      badge="2.5D"
      hint="Aracı sürükle veya boş kareye dokun"
    >
      {/* Shadow plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <shadowMaterial opacity={0.24} />
      </mesh>

      {/* Main Stone Curb Base */}
      <RoundedBox
        args={[6.72, 0.28, 6.72]}
        radius={0.14}
        smoothness={4}
        position={[0, -0.14, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.ceramic}
          color="#DFD3BC"
          roughness={0.62}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Asphalt 6x6 Surface */}
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[6.06, 0.02, 6.06]} />
        <meshStandardMaterial
          map={textures.slate}
          color="#3A4556"
          roughness={0.82}
        />
      </mesh>

      {/* Exit Ramp Asphalt Extension (+X at EXIT_ROW) */}
      <mesh position={[HALF_BOARD + 0.68, 0.004, exitZ]} receiveShadow>
        <boxGeometry args={[1.38, 0.02, 1.06]} />
        <meshStandardMaterial map={textures.slate} color="#3A4556" roughness={0.82} />
      </mesh>

      {/* Subtle Golden Exit Lane Guide */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.45, 0.017, exitZ]}>
        <planeGeometry args={[6.9, 0.92]} />
        <meshBasicMaterial color="#FFE082" transparent opacity={0.09} />
      </mesh>

      {/* Parking Grid Lines */}
      {Array.from({ length: GRID_SIZE - 1 }, (_, i) => {
        const offset = (i - 2) * CELL
        return (
          <group key={`lines-${i}`}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[offset, 0.018, 0]}>
              <planeGeometry args={[0.03, 5.96]} />
              <meshBasicMaterial color="#E5E7EB" transparent opacity={0.28} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, offset]}>
              <planeGeometry args={[5.96, 0.03]} />
              <meshBasicMaterial color="#E5E7EB" transparent opacity={0.28} />
            </mesh>
          </group>
        )
      })}

      {/* Outer Raised Curbs (leaving open exit gap at EXIT_ROW) */}
      {/* Top curb */}
      <RoundedBox args={[6.68, 0.2, 0.32]} radius={0.06} position={[0, 0.09, -HALF_BOARD - 0.16]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.ceramic} color="#CFC1A6" roughness={0.55} />
      </RoundedBox>
      {/* Bottom curb */}
      <RoundedBox args={[6.68, 0.2, 0.32]} radius={0.06} position={[0, 0.09, HALF_BOARD + 0.16]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.ceramic} color="#CFC1A6" roughness={0.55} />
      </RoundedBox>
      {/* Left curb */}
      <RoundedBox args={[0.32, 0.2, 6.08]} radius={0.06} position={[-HALF_BOARD - 0.16, 0.09, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.ceramic} color="#CFC1A6" roughness={0.55} />
      </RoundedBox>
      {/* Right curb top segment (rows 0..1) */}
      <RoundedBox args={[0.32, 0.2, 2.02]} radius={0.06} position={[HALF_BOARD + 0.16, 0.09, -2.0]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.ceramic} color="#CFC1A6" roughness={0.55} />
      </RoundedBox>
      {/* Right curb bottom segment (rows 3..5) */}
      <RoundedBox args={[0.32, 0.2, 3.02]} radius={0.06} position={[HALF_BOARD + 0.16, 0.09, 1.5]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.ceramic} color="#CFC1A6" roughness={0.55} />
      </RoundedBox>

      {/* Exit Label Badge */}
      <Badge3D
        text="ÇIKIŞ ➜"
        position={[HALF_BOARD + 0.92, 0.24, exitZ]}
        bg="rgba(20, 43, 50, 0.9)"
        border="#FFE082"
        color="#FFFDF7"
        scale={0.34}
      />

      {/* Interactive Reachable Grid Cells */}
      {cells.map(({ cx, cy }) => {
        const reachable =
          (selectedVehicle.axis === 'h' &&
            cy === selectedVehicle.y &&
            cx >= selectedRange.min &&
            cx < selectedRange.max + selectedVehicle.len) ||
          (selectedVehicle.axis === 'v' &&
            cx === selectedVehicle.x &&
            cy >= selectedRange.min &&
            cy < selectedRange.max + selectedVehicle.len)

        return (
          <mesh
            key={`cell-${cx}-${cy}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[gridToWorld(cx), 0.019, gridToWorld(cy)]}
            onClick={(e) => {
              e.stopPropagation()
              onCellClick(cx, cy)
            }}
          >
            <planeGeometry args={[0.9, 0.9]} />
            <meshBasicMaterial
              color="#FFE082"
              transparent
              opacity={reachable ? 0.28 : 0}
              depthWrite={false}
            />
          </mesh>
        )
      })}

      {/* Hint Target Outline */}
      {hintRect && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[
            gridToWorld(hintRect.x + (hintRect.w - 1) / 2),
            0.022,
            gridToWorld(hintRect.y + (hintRect.h - 1) / 2),
          ]}
        >
          <planeGeometry args={[hintRect.w * CELL - 0.1, hintRect.h * CELL - 0.1]} />
          <meshBasicMaterial color="#FFE082" transparent opacity={0.42} />
        </mesh>
      )}

      {/* Vehicles */}
      {level.vehicles.map((v, i) => {
        const isDragging = drag?.vehicleIndex === i
        const pos = isDragging ? drag.floatPos : state.positions[i]
        return (
          <VehicleActor
            key={v.id}
            vehicle={v}
            pos={pos}
            isSelected={selectedIdx === i}
            isHinted={hintMove?.vehicleIndex === i}
            isBumping={bumpIdx === i}
            isDragging={isDragging}
            exitAnim={exitAnim}
            reducedMotion={reducedMotion}
            colorblindPatterns={colorblindPatterns}
            onPointerDown={(e) => handleVehiclePointerDown(i, e)}
          />
        )
      })}

      {/* Traffic Cones */}
      {conePositions.map(([cx, cz], idx) => (
        <group key={`cone-${idx}`} position={[cx, 0.19, cz]}>
          <ModelAsset
            url={MODEL_URLS.cone}
            scale={[0.2, 0.2, 0.2]}
            fallback={
              <mesh position={[0, 0.16, 0]} castShadow>
                <coneGeometry args={[0.12, 0.32, 12]} />
                <meshStandardMaterial color="#FF7A1A" roughness={0.45} />
              </mesh>
            }
          />
        </group>
      ))}

      {/* Exit Barrier & Signal Post */}
      <ExitBarrier exitAnim={exitAnim} reducedMotion={reducedMotion} />

      {/* Full-stage invisible drag plane when actively dragging a vehicle */}
      {drag && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.35, 0]}
          onPointerMove={handleDragMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onPointerLeave={finishDrag}
        >
          <planeGeometry args={[24, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </Stage25D>
  )
}

CikisYoluStage25D.displayName = 'CikisYoluStage25D'
