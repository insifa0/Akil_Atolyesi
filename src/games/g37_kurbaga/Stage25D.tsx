import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import { PADS, PATHS, padLabel } from './rules'
import type { Frog, Jump, Pond } from './rules'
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
  lily: `${BASE}models/nilufer.glb`,
  greenIdle: `${BASE}models/kurbaga-yesil-idle.glb`,
  greenJump: `${BASE}models/kurbaga-yesil-jump.glb`,
  gold: `${BASE}models/kurbaga-altin.glb`,
} as const

const PAD_STEP = 1.18

function padToWorld(x: number, y: number): [number, number] {
  return [(x - 2) * PAD_STEP, (y - 2) * PAD_STEP]
}

interface RippleRingProps {
  x: number
  z: number
  color: string
  reducedMotion: boolean
}

function RippleRing({ x, z, color, reducedMotion }: RippleRingProps) {
  const meshRef = useRef<THREE.Mesh | null>(null)
  const matRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const { invalidate } = useThree()
  const tRef = useRef(0)

  useFrame((_, delta) => {
    if (reducedMotion || !meshRef.current || !matRef.current) return
    tRef.current = Math.min(1, tRef.current + delta * 2.4)
    const s = 0.4 + tRef.current * 0.9
    meshRef.current.scale.set(s, s, 1)
    matRef.current.opacity = (1 - tRef.current) * 0.72
    if (tRef.current < 1) invalidate()
  })

  if (reducedMotion) return null

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, z]}>
      <ringGeometry args={[0.38, 0.48, 28]} />
      <meshBasicMaterial ref={matRef} color={color} transparent opacity={0.72} />
    </mesh>
  )
}

interface JumpFrogProps {
  from: number
  to: number
  frog: Frog
  reducedMotion: boolean
}

function JumpFrogActor({ from, to, frog, reducedMotion }: JumpFrogProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const { invalidate } = useThree()
  const tRef = useRef(0)

  const [fx, fz] = padToWorld(PADS[from][0], PADS[from][1])
  const [tx, tz] = padToWorld(PADS[to][0], PADS[to][1])
  const yaw = Math.atan2(tx - fx, tz - fz)

  useFrame((_, delta) => {
    if (!groupRef.current) return
    if (reducedMotion) {
      groupRef.current.position.set(tx, 0.1, tz)
      return
    }
    tRef.current = Math.min(1, tRef.current + delta / 0.42)
    const p = tRef.current
    const x = THREE.MathUtils.lerp(fx, tx, p)
    const z = THREE.MathUtils.lerp(fz, tz, p)
    const hop = Math.sin(p * Math.PI) * 1.25
    const pitch = Math.cos(p * Math.PI) * 0.28
    groupRef.current.position.set(x, 0.1 + hop, z)
    groupRef.current.rotation.set(-pitch, yaw, 0)
    if (p < 1) invalidate()
  })

  const isGold = frog === 'gold'
  const url = isGold ? MODEL_URLS.gold : MODEL_URLS.greenJump
  const sc = isGold ? 0.35 : 0.38

  return (
    <group ref={groupRef} position={[fx, 0.1, fz]} rotation={[0, yaw, 0]}>
      <ModelAsset
        url={url}
        scale={[sc, sc, sc]}
        fallback={
          <mesh position={[0, 0.22, 0]} castShadow>
            <sphereGeometry args={[0.24, 16, 14]} />
            <meshStandardMaterial color={isGold ? PALETTE_3D.gold : '#34D399'} roughness={0.3} />
          </mesh>
        }
      />
    </group>
  )
}

export interface KurbagaStage25DProps {
  pond: Pond
  selected: number | null
  legalTargets: number[]
  hint: Jump | null
  landedPad: number | null
  jumpAnim: {
    id: number
    from: number
    to: number
    over: number
    frog: Frog
  } | null
  disabled: boolean
  reducedMotion: boolean
  onSelectPad: (index: number) => void
  fallback: ReactNode
}

export function KurbagaStage25D({
  pond,
  selected,
  legalTargets,
  hint,
  landedPad,
  jumpAnim,
  disabled,
  reducedMotion,
  onSelectPad,
  fallback,
}: KurbagaStage25DProps) {
  const textures = useTabletopTextures()
  const [hoveredPad, setHoveredPad] = useState<number | null>(null)

  const frameWoodTex = useMemo(() => {
    const tex = textures.wood.clone()
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(0.22, 0.22)
    tex.needsUpdate = true
    return tex
  }, [textures.wood])

  useEffect(() => {
    return () => {
      frameWoodTex.dispose()
    }
  }, [frameWoodTex])

  useEffect(() => {
    preloadModels(Object.values(MODEL_URLS))
  }, [])

  const targetSet = useMemo(() => new Set(legalTargets), [legalTargets])

  const pathSegments = useMemo(
    () =>
      PATHS.map(({ from, to }) => {
        const [x1, z1] = padToWorld(PADS[from][0], PADS[from][1])
        const [x2, z2] = padToWorld(PADS[to][0], PADS[to][1])
        const mx = (x1 + x2) / 2
        const mz = (z1 + z2) / 2
        const len = Math.hypot(x2 - x1, z2 - z1)
        const angle = Math.atan2(x2 - x1, z2 - z1)
        return { key: `${from}-${to}`, mx, mz, len, angle }
      }),
    [],
  )

  const cornerRocks: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: string }> = [
    { pos: [-2.85, 0.1, -2.85], scale: [0.36, 0.18, 0.28], color: '#B7AA96' },
    { pos: [-2.45, 0.08, -2.95], scale: [0.22, 0.13, 0.22], color: '#9E9382' },
    { pos: [2.85, 0.1, -2.82], scale: [0.34, 0.18, 0.3], color: '#AEA28E' },
    { pos: [2.88, 0.1, 2.84], scale: [0.38, 0.2, 0.3], color: '#B7AA96' },
    { pos: [-2.84, 0.1, 2.86], scale: [0.32, 0.16, 0.26], color: '#A59985' },
  ]

  return (
    <Stage25D
      ariaLabel="Kurbağa 3D gölet bulmacası"
      aspectRatio="1 / 1"
      cameraPosition={[0, 7.6, 6.4]}
      cameraTarget={[0, 0.15, 0.15]}
      fov={31}
      enableOrbit
      orbitLimits={{
        minPolarAngle: 0.34,
        maxPolarAngle: 1.15,
        minDistance: 6.8,
        maxDistance: 13.5,
      }}
      background="radial-gradient(circle at 50% 24%, #E6FBF6 0%, #B8E8DF 60%, #86CFC5 100%)"
      fallback={fallback}
      badge="3D"
      hint="Sürükle: göleti döndür • Kurbağa ve nilüfere dokun"
    >
      {/* Shadow plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial opacity={0.22} />
      </mesh>

      {/* Carved Oak Pond Frame */}
      <RoundedBox
        args={[6.68, 0.36, 6.68]}
        radius={0.14}
        smoothness={4}
        position={[0, -0.18, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={frameWoodTex}
          color={PALETTE_3D.honeyOak}
          roughness={0.48}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Deep Lagoon Bed */}
      <RoundedBox
        args={[6.12, 0.06, 6.12]}
        radius={0.02}
        smoothness={2}
        position={[0, -0.02, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#0D4E59" roughness={0.78} />
      </RoundedBox>

      {/* Water Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <planeGeometry args={[6.02, 6.02]} />
        <meshStandardMaterial
          color="#1BA89B"
          roughness={0.14}
          metalness={0.16}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Subtle Underwater Connection Paths */}
      {pathSegments.map((seg) => (
        <mesh
          key={seg.key}
          position={[seg.mx, 0.018, seg.mz]}
          rotation={[0, seg.angle, 0]}
        >
          <boxGeometry args={[0.065, 0.008, seg.len]} />
          <meshBasicMaterial color="#9FF5E5" transparent opacity={0.34} />
        </mesh>
      ))}

      {/* Corner Decorative River Pebbles */}
      {cornerRocks.map((rk, idx) => (
        <mesh key={`rock-${idx}`} position={rk.pos} scale={rk.scale} castShadow receiveShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial map={textures.ceramic} color={rk.color} roughness={0.68} />
        </mesh>
      ))}

      {/* 13 Lily Pads & Frogs */}
      {PADS.map(([px, py], index) => {
        const [wx, wz] = padToWorld(px, py)
        const frog = pond[index]
        const isSelected = Boolean(frog && selected === index)
        const isTarget = targetSet.has(index)
        const isHint = hint?.to === index || hint?.from === index
        const isHov = hoveredPad === index && !disabled
        const isLanding = landedPad === index
        const isHiddenDuringJump = jumpAnim?.to === index
        const isSplash = jumpAnim?.over === index
        const padRotY = (index * 1.37) % (Math.PI * 2)
        const padY = isLanding ? -0.025 : isHov && (frog || isTarget) ? 0.045 : 0.02

        return (
          <group key={index} position={[wx, 0, wz]}>
            {/* Hitbox cylinder for easy clicking */}
            <mesh
              position={[0, 0.2, 0]}
              onPointerOver={(e) => {
                if (disabled) return
                e.stopPropagation()
                setHoveredPad(index)
                if (frog || isTarget) document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                if (hoveredPad === index) setHoveredPad(null)
                document.body.style.cursor = 'default'
              }}
              onClick={(e) => {
                if (disabled) return
                e.stopPropagation()
                onSelectPad(index)
              }}
            >
              <cylinderGeometry args={[0.52, 0.52, 0.42, 18]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Target / Hint / Selection Rings on Water */}
            {isTarget && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
                <torusGeometry args={[0.52, 0.035, 10, 28]} />
                <meshStandardMaterial
                  color="#FDE047"
                  emissive="#EAB308"
                  emissiveIntensity={0.65}
                  roughness={0.25}
                />
              </mesh>
            )}

            {isHint && !isTarget && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
                <torusGeometry args={[0.54, 0.04, 10, 28]} />
                <meshStandardMaterial
                  color="#FFB300"
                  emissive="#FF8C00"
                  emissiveIntensity={0.7}
                />
              </mesh>
            )}

            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
                <torusGeometry args={[0.48, 0.036, 10, 28]} />
                <meshStandardMaterial
                  color="#FFFDF7"
                  emissive="#FFB81C"
                  emissiveIntensity={0.65}
                />
              </mesh>
            )}

            {/* Actual .glb Lily Pad */}
            <group position={[0, padY, 0]} rotation={[0, padRotY, 0]}>
              <ModelAsset
                url={MODEL_URLS.lily}
                scale={[0.49, 0.52, 0.49]}
                fallback={
                  <mesh position={[0, 0.02, 0]} receiveShadow>
                    <cylinderGeometry args={[0.46, 0.44, 0.05, 24]} />
                    <meshStandardMaterial color="#3FA66C" roughness={0.55} />
                  </mesh>
                }
              />
            </group>

            {/* Actual .glb Frog on Pad */}
            {frog && !isHiddenDuringJump && (
              <group position={[0, padY + (isSelected ? 0.14 : 0.075), 0]}>
                {frog === 'gold' && (
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
                    <ringGeometry args={[0.25, 0.34, 24]} />
                    <meshBasicMaterial color="#FDE047" transparent opacity={0.45} />
                  </mesh>
                )}
                <ModelAsset
                  url={frog === 'gold' ? MODEL_URLS.gold : MODEL_URLS.greenIdle}
                  scale={frog === 'gold' ? [0.34, 0.34, 0.34] : [0.36, 0.36, 0.36]}
                  fallback={
                    <mesh position={[0, 0.18, 0]} castShadow>
                      <sphereGeometry args={[0.22, 16, 14]} />
                      <meshStandardMaterial
                        color={frog === 'gold' ? PALETTE_3D.gold : '#22C55E'}
                        roughness={0.35}
                      />
                    </mesh>
                  }
                />
              </group>
            )}

            {/* Splash & Landing Ripples */}
            {(isSplash || isLanding) && (
              <RippleRing
                key={`${index}-${isSplash ? jumpAnim?.id : 'land'}`}
                x={0}
                z={0}
                color={isSplash ? '#E0FBF7' : '#FDE047'}
                reducedMotion={reducedMotion}
              />
            )}

            {/* Pad Label Badge (A..M) */}
            <Badge3D
              text={padLabel(index)}
              position={[0, 0.16, 0.48]}
              bg="#142B32"
              border="#B4EFE4"
              color="#FFFDF7"
              scale={0.24}
            />
          </group>
        )
      })}

      {/* Airborne Jumping 3D Frog */}
      {jumpAnim && (
        <JumpFrogActor
          key={jumpAnim.id}
          from={jumpAnim.from}
          to={jumpAnim.to}
          frog={jumpAnim.frog}
          reducedMotion={reducedMotion}
        />
      )}
    </Stage25D>
  )
}

KurbagaStage25D.displayName = 'KurbagaStage25D'
