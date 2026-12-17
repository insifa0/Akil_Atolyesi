import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import type { PlayMode } from '../../core/types'
import type { MangalaMovePreview, MangalaState } from './rules'
import { P1_STORE, P2_STORE } from './rules'
import { Badge3D, PALETTE_3D, Stage25D, useTabletopTextures } from '../../components/stage3d'

interface SlotPos3D {
  x: number
  z: number
}

function getSlotPos3D(index: number): SlotPos3D {
  if (index === P2_STORE) return { x: -3.88, z: 0 }
  if (index === P1_STORE) return { x: 3.88, z: 0 }
  if (index >= 0 && index <= 5) {
    return { x: (index - 2.5) * 1.12, z: 1.02 }
  }
  const col = 12 - index
  return { x: (col - 2.5) * 1.12, z: -1.02 }
}

const PEBBLE_COLORS = [
  PALETTE_3D.ivory,
  PALETTE_3D.coral,
  '#38BDF8',
  '#34D399',
  '#FBBF24',
] as const

function pebbleOffsets3D(
  count: number,
  maxVisible: number,
  rx: number,
  rz: number,
): Array<{ dx: number; dy: number; dz: number }> {
  const n = Math.min(count, maxVisible)
  const pts: Array<{ dx: number; dy: number; dz: number }> = []
  const perLayer = Math.max(7, Math.ceil(maxVisible * 0.6))
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / perLayer)
    const idxInLayer = i % perLayer
    const angle = i * 2.399963
    const radiusScale = Math.sqrt((idxInLayer + 0.45) / perLayer)
    const shrink = layer === 0 ? 1 : 0.65
    pts.push({
      dx: Math.cos(angle) * radiusScale * rx * shrink,
      dy: 0.055 + layer * 0.09,
      dz: Math.sin(angle) * radiusScale * rz * shrink,
    })
  }
  return pts
}

interface PitStonesProps {
  pitIdx: number
  count: number
  isStore: boolean
  isP1Side: boolean
  sownDelayMs: number | null
  sownSeq: number
  reducedMotion: boolean
}

function PitStones({
  pitIdx,
  count,
  isStore,
  isP1Side,
  sownDelayMs,
  sownSeq,
  reducedMotion,
}: PitStonesProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()
  const animStateRef = useRef({ seq: -1, elapsed: 0, active: false })

  if (sownDelayMs !== null && sownSeq !== animStateRef.current.seq) {
    animStateRef.current.seq = sownSeq
    animStateRef.current.elapsed = -sownDelayMs / 1000
    animStateRef.current.active = !reducedMotion
    if (!reducedMotion) invalidate()
  }

  useFrame((_, delta) => {
    const st = animStateRef.current
    if (!st.active || !groupRef.current) return
    st.elapsed += delta
    if (st.elapsed < 0) {
      invalidate()
      return
    }
    const dur = 0.38
    if (st.elapsed >= dur) {
      st.active = false
      groupRef.current.position.y = 0
      groupRef.current.scale.set(1, 1, 1)
      return
    }
    const p = st.elapsed / dur
    const hop = Math.sin(p * Math.PI) * 0.16
    const squash = 1 + Math.sin(p * Math.PI) * 0.12
    groupRef.current.position.y = hop
    groupRef.current.scale.set(squash, 1, squash)
    invalidate()
  })

  const maxVis = isStore ? 24 : 14
  const rx = isStore ? 0.34 : 0.25
  const rz = isStore ? 1.05 : 0.25
  const stones = useMemo(() => pebbleOffsets3D(count, maxVis, rx, rz), [count, maxVis, rx, rz])

  return (
    <group ref={groupRef}>
      {stones.map((s, i) => {
        const colorIdx = (i + pitIdx + (isP1Side ? 0 : 1)) % PEBBLE_COLORS.length
        return (
          <mesh
            key={i}
            position={[s.dx, s.dy, s.dz]}
            scale={[1, 0.66, 1]}
            castShadow
            receiveShadow
          >
            <sphereGeometry args={[0.095, 14, 10]} />
            <meshStandardMaterial
              color={PEBBLE_COLORS[colorIdx]}
              roughness={0.18}
              metalness={0.08}
            />
          </mesh>
        )
      })}
    </group>
  )
}

export interface MangalaStage25DProps {
  state: MangalaState
  legalMoves: number[]
  selectedPit: number | null
  preview: MangalaMovePreview | null
  isBotTurn: boolean
  mode: PlayMode
  sownFx: {
    seq: number
    path: number[]
    landingPit: number
    captured: number
    extraTurn: boolean
    storeIndex: number
  } | null
  reducedMotion: boolean
  onPitClick: (pitIdx: number) => void
  fallback: ReactNode
}

export function MangalaStage25D({
  state,
  legalMoves,
  selectedPit,
  preview,
  isBotTurn,
  mode,
  sownFx,
  reducedMotion,
  onPitClick,
  fallback,
}: MangalaStage25DProps) {
  const textures = useTabletopTextures()
  const [hoveredPit, setHoveredPit] = useState<number | null>(null)

  const previewArcDots = useMemo(() => {
    if (!preview) return []
    const dots: Array<{ x: number; y: number; z: number; isLast: boolean }> = []
    const path = preview.path
    const start = getSlotPos3D(preview.pitIndex)
    const maxSteps = Math.min(path.length, 12)
    for (let i = 0; i < maxSteps; i++) {
      const from = i === 0 ? start : getSlotPos3D(path[i - 1])
      const to = getSlotPos3D(path[i])
      if (from.x === to.x && from.z === to.z) continue
      const isLast = i === path.length - 1
      for (let s = 1; s <= 3; s++) {
        const t = s / 3
        dots.push({
          x: THREE.MathUtils.lerp(from.x, to.x, t),
          y: 0.24 + Math.sin(t * Math.PI) * 0.22,
          z: THREE.MathUtils.lerp(from.z, to.z, t),
          isLast: isLast && s === 3,
        })
      }
    }
    return dots
  }, [preview])

  const renderStore = (storeIdx: number) => {
    const isP1 = storeIdx === P1_STORE
    const pos = getSlotPos3D(storeIdx)
    const count = state.pits[storeIdx]
    const isLanding = preview?.landingPit === storeIdx
    const isTurn = (isP1 && state.turn === 'p1' && !state.winner) || (!isP1 && state.turn === 'p2' && !state.winner)
    const storeAffected =
      sownFx !== null &&
      (sownFx.path.includes(storeIdx) || (sownFx.captured > 0 && sownFx.storeIndex === storeIdx))

    const rimColor = isLanding
      ? PALETTE_3D.jade
      : isTurn
        ? isP1
          ? PALETTE_3D.ivory
          : PALETTE_3D.coral
        : PALETTE_3D.darkOak

    return (
      <group key={`store-${storeIdx}`} position={[pos.x, 0.01, pos.z]}>
        {/* Oval carved well */}
        <mesh position={[0, 0.004, 0]} scale={[0.58, 1, 1.56]} receiveShadow>
          <cylinderGeometry args={[1, 0.88, 0.03, 32]} />
          <meshStandardMaterial color="#19453B" roughness={0.72} />
        </mesh>
        {/* Rim */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} scale={[0.58, 1.56, 1]}>
          <torusGeometry args={[1, 0.05, 12, 36]} />
          <meshStandardMaterial
            color={rimColor}
            emissive={isLanding ? PALETTE_3D.jade : '#000000'}
            emissiveIntensity={isLanding ? 0.35 : 0}
            roughness={0.4}
          />
        </mesh>

        <PitStones
          pitIdx={storeIdx}
          count={count}
          isStore
          isP1Side={isP1}
          sownDelayMs={storeAffected ? 120 : null}
          sownSeq={sownFx?.seq ?? -1}
          reducedMotion={reducedMotion}
        />

        {/* Store Count & Team Badges */}
        <Badge3D
          text={String(count)}
          position={[0, 0.22, isP1 ? 1.82 : -1.82]}
          bg="#3B2314"
          border={isP1 ? '#FFD38D' : '#FF8E8B'}
          color="#FFF8EA"
          scale={0.44}
        />
        <Badge3D
          text={isP1 ? 'FİLDİŞİ' : mode === 'bot' ? 'BOT' : 'MERCAN'}
          position={[0, 0.22, isP1 ? -1.82 : 1.82]}
          bg={isP1 ? '#5B4021' : '#7A2721'}
          border={isP1 ? '#FFD38D' : '#FF8E8B'}
          color="#FFF8EA"
          scale={0.34}
        />
      </group>
    )
  }

  return (
    <Stage25D
      ariaLabel="Mangala 2.5D ahşap oyun tahtası"
      aspectRatio="16 / 10"
      minHeight={260}
      cameraPosition={[0, 13.4, 6.8]}
      cameraTarget={[0, 0, 0.08]}
      fov={31}
      enableOrbit={false}
      fallback={fallback}
      badge="2.5D"
    >
      {/* Shadow plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.44, 0]} receiveShadow>
        <planeGeometry args={[16, 10]} />
        <shadowMaterial opacity={0.22} />
      </mesh>

      {/* Main Carved Oak Slab */}
      <RoundedBox
        args={[9.5, 0.42, 4.45]}
        radius={0.24}
        smoothness={4}
        position={[0, -0.21, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.wood}
          color={PALETTE_3D.honeyOak}
          roughness={0.44}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Subtle center oak inlay strip */}
      <RoundedBox
        args={[6.1, 0.03, 0.24]}
        radius={0.02}
        smoothness={2}
        position={[0, 0.005, 0]}
        receiveShadow
      >
        <meshStandardMaterial map={textures.wood} color="#A66D38" roughness={0.55} />
      </RoundedBox>

      {/* Stores */}
      {renderStore(P2_STORE)}
      {renderStore(P1_STORE)}

      {/* 12 Circular Pits */}
      {[12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5].map((pitIdx) => {
        const pos = getSlotPos3D(pitIdx)
        const count = state.pits[pitIdx]
        const isP1Pit = pitIdx <= 5
        const playable = !isBotTurn && legalMoves.includes(pitIdx)
        const isSelected = selectedPit === pitIdx
        const isHov = hoveredPit === pitIdx && playable
        const isLanding = preview?.landingPit === pitIdx
        const isLastPlayed = !preview && state.lastMove?.pitIndex === pitIdx
        const isLastLanded = !preview && state.lastMove?.landingPit === pitIdx
        const sownStepIdx = sownFx ? sownFx.path.lastIndexOf(pitIdx) : -1

        const rimColor = isSelected
          ? '#FFFDF7'
          : isLanding
            ? preview?.captureType
              ? PALETTE_3D.jade
              : PALETTE_3D.gold
            : isLastLanded
              ? PALETTE_3D.gold
              : isHov
                ? '#FFE08A'
                : isLastPlayed
                  ? '#F7E7C4'
                  : playable
                    ? '#D9B989'
                    : PALETTE_3D.darkOak

        return (
          <group key={pitIdx} position={[pos.x, 0.01, pos.z]}>
            {/* Pit well */}
            <mesh position={[0, 0.004, 0]} receiveShadow>
              <cylinderGeometry args={[0.46, 0.4, 0.03, 28]} />
              <meshStandardMaterial color="#19453B" roughness={0.72} />
            </mesh>

            {/* Carved rim ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
              <torusGeometry args={[0.46, isSelected || isLanding ? 0.048 : 0.034, 10, 28]} />
              <meshStandardMaterial
                color={rimColor}
                emissive={isSelected || isLanding || isHov ? rimColor : '#000000'}
                emissiveIntensity={isSelected || isLanding ? 0.4 : isHov ? 0.25 : 0}
                roughness={0.35}
              />
            </mesh>

            {/* Invisible clickable target */}
            <mesh
              position={[0, 0.08, 0]}
              onPointerOver={(e) => {
                if (!playable) return
                e.stopPropagation()
                setHoveredPit(pitIdx)
                document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                if (hoveredPit === pitIdx) setHoveredPit(null)
                document.body.style.cursor = 'default'
              }}
              onClick={(e) => {
                e.stopPropagation()
                onPitClick(pitIdx)
              }}
            >
              <cylinderGeometry args={[0.5, 0.5, 0.16, 20]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Stones */}
            <PitStones
              pitIdx={pitIdx}
              count={count}
              isStore={false}
              isP1Side={isP1Pit}
              sownDelayMs={sownStepIdx >= 0 ? Math.min(sownStepIdx, 9) * 45 : null}
              sownSeq={sownFx?.seq ?? -1}
              reducedMotion={reducedMotion}
            />

            {/* Count badge */}
            <Badge3D
              text={String(count)}
              position={[0, 0.22, isP1Pit ? 0.68 : -0.68]}
              bg={isSelected ? '#FFB300' : '#3B2314'}
              border={isP1Pit ? '#FFD38D' : '#FF8E8B'}
              color={isSelected ? '#3B2314' : '#FFF8EA'}
              scale={0.38}
            />
          </group>
        )
      })}

      {/* Preview Path Arc Dots */}
      {previewArcDots.map((d, i) => (
        <mesh key={`arc-${i}`} position={[d.x, d.y, d.z]}>
          <sphereGeometry args={[d.isLast ? 0.085 : 0.042, 10, 8]} />
          <meshStandardMaterial
            color={d.isLast ? '#4CE0B3' : '#FFFDF7'}
            emissive={d.isLast ? '#22C55E' : '#FFB81C'}
            emissiveIntensity={0.6}
          />
        </mesh>
      ))}
    </Stage25D>
  )
}

MangalaStage25D.displayName = 'MangalaStage25D'
