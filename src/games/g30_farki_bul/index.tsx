import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ZoomIn, ZoomOut, Move, ArrowRight } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  DIFFERENCES_PER_SCENE,
  SCENES,
  SCENE_H,
  SCENE_W,
  checkSpotTap,
  clampPan,
  generateSpotPuzzle,
  type ActiveDifference,
  type SceneProp,
  type SceneTemplate,
} from './rules'

const PENALTY_SEC = 5

function ScenePropSvg({ prop }: { prop: SceneProp }) {
  const s = prop.scale ?? 1
  const sx = prop.flipX ? -s : s
  const c = prop.color
  const a = prop.accent ?? '#2C241B'

  const renderShape = () => {
    switch (prop.kind) {
      case 'sun':
        return (
          <g>
            <circle r="15" fill={c} stroke={a} strokeWidth="2" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line key={deg} x1="0" y1="-19" x2="0" y2="-24" stroke={c} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${deg})`} />
            ))}
          </g>
        )
      case 'moon':
        return <path d="M8 -16 A16 16 0 1 0 8 16 A11 11 0 1 1 8 -16 Z" fill={c} stroke={a} strokeWidth="1.8" />
      case 'cloud':
        return (
          <path
            d="M-22 8 C-28 8, -28 -4, -18 -5 C-16 -16, -2 -18, 4 -10 C12 -16, 26 -10, 24 2 C29 4, 27 10, 19 10 L-22 10 Z"
            fill={c}
            stroke={a}
            strokeWidth="1.8"
          />
        )
      case 'mountain':
        return (
          <g>
            <polygon points="-44,24 0,-36 44,24" fill={c} stroke="#1B2E38" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="-13,-18 0,-36 13,-18 4,-14 -4,-20" fill={a} />
          </g>
        )
      case 'pine':
        return (
          <g>
            <rect x="-4" y="10" width="8" height="12" fill="#5B4021" />
            <polygon points="0,-24 16,-4 8,-4 20,12 -20,12 -8,-4 -16,-4" fill={c} stroke={a} strokeWidth="1.8" strokeLinejoin="round" />
          </g>
        )
      case 'house':
        return (
          <g>
            <rect x="-18" y="-4" width="36" height="24" fill={c} stroke="#2C241B" strokeWidth="1.8" />
            <polygon points="-22,-4 0,-22 22,-4" fill={a} stroke="#2C241B" strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="-5" y="6" width="10" height="14" fill="#5B4021" />
            <rect x="8" y="2" width="7" height="7" fill="#56B4E9" stroke="#2C241B" strokeWidth="1.2" />
          </g>
        )
      case 'boat':
        return (
          <g>
            <polygon points="-22,4 22,4 15,15 -15,15" fill={c} stroke="#2C241B" strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="0" y1="4" x2="0" y2="-22" stroke="#5B4021" strokeWidth="2.4" />
            <polygon points="0,-21 17,1 0,1" fill={a} stroke="#2C241B" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
        )
      case 'lighthouse':
        return (
          <g>
            <polygon points="-12,26 12,26 8,-14 -8,-14" fill={a} stroke="#2C241B" strokeWidth="1.8" />
            <polygon points="-10,12 10,12 9,2 -9,2" fill={c} />
            <polygon points="-9,-4 9,-4 8,-12 -8,-12" fill={c} />
            <rect x="-7" y="-22" width="14" height="8" fill="#FFF2B2" stroke="#2C241B" strokeWidth="1.5" />
            <path d="M-9 -22 Q0 -31 9 -22 Z" fill={c} stroke="#2C241B" strokeWidth="1.5" />
          </g>
        )
      case 'bird':
        return <path d="M-14 2 Q-7 -8 0 0 Q7 -8 14 2" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
      case 'star':
        return <polygon points="0,-13 3.5,-4 13,-4 5.5,2 8,11 0,6 -8,11 -5.5,2 -13,-4 -3.5,-4" fill={c} stroke="#6E4E00" strokeWidth="1.2" />
      case 'tent':
        return (
          <g>
            <polygon points="0,-20 26,16 -26,16" fill={c} stroke="#2C241B" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="0,-2 8,16 -8,16" fill={a} />
          </g>
        )
      case 'campfire':
        return (
          <g>
            <line x1="-14" y1="10" x2="14" y2="14" stroke="#5B4021" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="14" y1="10" x2="-14" y2="14" stroke="#5B4021" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M0 -14 C10 -4, 12 6, 0 11 C-12 6, -10 -4, 0 -14 Z" fill={a} />
            <path d="M0 -5 C5 1, 6 7, 0 10 C-6 7, -5 1, 0 -5 Z" fill={c} />
          </g>
        )
      case 'lamp':
        return (
          <g>
            <rect x="-12" y="14" width="24" height="5" rx="2" fill={a} />
            <path d="M0 14 L-8 -4 L8 -16" fill="none" stroke={a} strokeWidth="3.5" strokeLinecap="round" />
            <polygon points="2,-20 18,-10 10,-2 0,-12" fill={c} stroke="#2C241B" strokeWidth="1.6" />
          </g>
        )
      case 'book':
        return (
          <g>
            <rect x="-14" y="-12" width="28" height="24" rx="3" fill={c} stroke={a} strokeWidth="2" />
            <line x1="-8" y1="-12" x2="-8" y2="12" stroke="#FAF3E4" strokeWidth="2.5" />
            <line x1="-2" y1="-4" x2="9" y2="-4" stroke="#FAF3E4" strokeWidth="2" />
          </g>
        )
      case 'cup':
        return (
          <g>
            <path d="M-11 -10 L10 -10 L8 8 C7 12, -8 12, -9 8 Z" fill={c} stroke={a} strokeWidth="2" />
            <path d="M10 -6 C17 -6, 17 5, 8 5" fill="none" stroke={a} strokeWidth="2.5" />
          </g>
        )
      case 'clock':
        return (
          <g>
            <circle r="18" fill={c} stroke={a} strokeWidth="3" />
            <line x1="0" y1="0" x2="0" y2="-10" stroke={a} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="0" y1="0" x2="8" y2="4" stroke={a} strokeWidth="2" strokeLinecap="round" />
            <circle r="2.2" fill={a} />
          </g>
        )
      case 'cactus':
        return (
          <g>
            <rect x="-10" y="6" width="20" height="14" rx="2" fill={a} stroke="#2C241B" strokeWidth="1.6" />
            <path d="M0 6 L0 -18 M-10 -8 L-10 -2 L0 -2 M10 -12 L10 -5 L0 -5" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )
      case 'flower':
        return (
          <g>
            <line x1="0" y1="0" x2="0" y2="20" stroke="#00664A" strokeWidth="3" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <circle key={deg} cx="0" cy="-9" r="6" fill={c} stroke="#2C241B" strokeWidth="1.2" transform={`rotate(${deg})`} />
            ))}
            <circle r="5.5" fill={a} stroke="#2C241B" strokeWidth="1.2" />
          </g>
        )
      case 'balloon':
        return (
          <g>
            <ellipse cx="0" cy="-6" rx="16" ry="20" fill={c} stroke="#2C241B" strokeWidth="1.8" />
            <path d="M-6 -25 Q0 -6 -4 13 M6 -25 Q0 -6 4 13" fill="none" stroke={a} strokeWidth="3" />
            <rect x="-6" y="18" width="12" height="9" rx="2" fill="#8F6B3E" stroke="#2C241B" strokeWidth="1.4" />
          </g>
        )
      case 'windmill':
        return (
          <g>
            <polygon points="-12,24 12,24 7,-8 -7,-8" fill={c} stroke="#2C241B" strokeWidth="1.8" />
            <g stroke={a} strokeWidth="4" strokeLinecap="round">
              <line x1="-18" y1="-22" x2="18" y2="6" />
              <line x1="18" y1="-22" x2="-18" y2="6" />
            </g>
            <circle cx="0" cy="-8" r="4" fill="#2C241B" />
          </g>
        )
      case 'fish':
        return (
          <g>
            <ellipse cx="-2" cy="0" rx="14" ry="9" fill={c} stroke={a} strokeWidth="1.8" />
            <polygon points="10,0 20,-9 20,9" fill={c} stroke={a} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="-8" cy="-2" r="2.2" fill="#FFFDF7" />
          </g>
        )
      case 'submarine':
        return (
          <g>
            <rect x="-8" y="-20" width="14" height="10" rx="3" fill={c} stroke={a} strokeWidth="1.8" />
            <ellipse cx="0" cy="0" rx="28" ry="13" fill={c} stroke={a} strokeWidth="2" />
            <circle cx="-10" cy="0" r="4.5" fill="#9ED7F7" stroke={a} strokeWidth="1.6" />
            <circle cx="4" cy="0" r="4.5" fill="#9ED7F7" stroke={a} strokeWidth="1.6" />
            <rect x="26" y="-6" width="6" height="12" rx="2" fill={a} />
          </g>
        )
      case 'starfish':
        return <polygon points="0,-15 4,-4 15,-4 6,3 9,14 0,7 -9,14 -6,3 -15,-4 -4,-4" fill={c} stroke={a} strokeWidth="1.8" strokeLinejoin="round" />
      case 'chest':
        return (
          <g>
            <rect x="-18" y="-10" width="36" height="22" rx="4" fill={c} stroke="#2C241B" strokeWidth="2" />
            <line x1="-18" y1="-1" x2="18" y2="-1" stroke={a} strokeWidth="3.5" />
            <rect x="-4" y="-5" width="8" height="9" rx="1.5" fill={a} stroke="#2C241B" strokeWidth="1.2" />
          </g>
        )
      case 'cat':
        return (
          <g>
            <ellipse cx="0" cy="10" rx="12" ry="9" fill={c} stroke={a} strokeWidth="1.8" />
            <circle cx="0" cy="-4" r="9.5" fill={c} stroke={a} strokeWidth="1.8" />
            <polygon points="-8,-10 -9,-19 -2,-13" fill={c} stroke={a} strokeWidth="1.6" />
            <polygon points="8,-10 9,-19 2,-13" fill={c} stroke={a} strokeWidth="1.6" />
            <path d="M11 10 Q20 4 16 -5" fill="none" stroke={a} strokeWidth="3" strokeLinecap="round" />
          </g>
        )
      case 'globe':
        return (
          <g>
            <circle cx="0" cy="-4" r="14" fill={c} stroke="#2C241B" strokeWidth="1.8" />
            <path d="M-8 -10 Q0 -4 -4 4 M4 -12 Q10 -4 4 6" fill="none" stroke="#009E73" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M-10 14 L10 14 M0 10 L0 14" stroke={a} strokeWidth="3" strokeLinecap="round" />
          </g>
        )
      case 'trainCar':
        return (
          <g>
            <rect x="-32" y="-14" width="64" height="26" rx="5" fill={c} stroke={a} strokeWidth="2" />
            <rect x="-22" y="-8" width="16" height="10" rx="2" fill="#FFFDF7" stroke={a} strokeWidth="1.4" />
            <rect x="6" y="-8" width="16" height="10" rx="2" fill="#FFFDF7" stroke={a} strokeWidth="1.4" />
            <circle cx="-18" cy="15" r="6" fill={a} />
            <circle cx="18" cy="15" r="6" fill={a} />
          </g>
        )
      case 'flag':
        return (
          <g>
            <line x1="-10" y1="18" x2="-10" y2="-20" stroke={a} strokeWidth="3" strokeLinecap="round" />
            <polygon points="-10,-19 18,-11 -10,-3" fill={c} stroke="#2C241B" strokeWidth="1.6" strokeLinejoin="round" />
          </g>
        )
      case 'lantern':
        return (
          <g>
            <line x1="0" y1="-22" x2="0" y2="-10" stroke={a} strokeWidth="2.5" />
            <rect x="-10" y="-10" width="20" height="22" rx="7" fill={c} stroke={a} strokeWidth="2" />
            <circle cx="0" cy="1" r="4.5" fill="#FFF4C2" />
          </g>
        )
      case 'butterfly':
        return (
          <g>
            <ellipse cx="-9" cy="-4" rx="9" ry="7" fill={c} stroke={a} strokeWidth="1.6" />
            <ellipse cx="9" cy="-4" rx="9" ry="7" fill={c} stroke={a} strokeWidth="1.6" />
            <ellipse cx="-7" cy="7" rx="6.5" ry="5.5" fill={c} stroke={a} strokeWidth="1.6" />
            <ellipse cx="7" cy="7" rx="6.5" ry="5.5" fill={c} stroke={a} strokeWidth="1.6" />
            <rect x="-2" y="-11" width="4" height="22" rx="2" fill={a} />
          </g>
        )
      case 'pot':
        return (
          <g>
            <polygon points="-14,-2 14,-2 10,16 -10,16" fill={c} stroke="#2C241B" strokeWidth="1.8" />
            <circle cx="-8" cy="-10" r="8" fill={a} stroke="#2C241B" strokeWidth="1.5" />
            <circle cx="8" cy="-10" r="8" fill={a} stroke="#2C241B" strokeWidth="1.5" />
            <circle cx="0" cy="-17" r="9" fill={a} stroke="#2C241B" strokeWidth="1.5" />
          </g>
        )
      case 'bubble':
        return (
          <g>
            <circle r="11" fill={c} fillOpacity="0.35" stroke={c} strokeWidth="2" />
            <circle cx="-3.5" cy="-3.5" r="2.5" fill="#FFFFFF" fillOpacity="0.8" />
          </g>
        )
    }
  }

  return <g transform={`translate(${prop.x}, ${prop.y}) scale(${sx}, ${s})`}>{renderShape()}</g>
}

function SceneViewport({
  label,
  panelKey,
  scene,
  props,
  differences,
  foundIds,
  recentFound,
  wrongTap,
  zoom,
  pan,
  onPanChange,
  onTapScene,
}: {
  label: string
  panelKey: 'top' | 'bottom'
  scene: SceneTemplate
  props: readonly SceneProp[]
  differences: readonly ActiveDifference[]
  foundIds: ReadonlySet<string>
  recentFound: { id: string; x: number; y: number; seq: number } | null
  wrongTap: { x: number; y: number } | null
  zoom: number
  pan: { panX: number; panY: number }
  onPanChange: (next: { panX: number; panY: number }) => void
  onTapScene: (svgX: number, svgY: number) => void
}) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startClientX: number
    startClientY: number
    startPanX: number
    startPanY: number
    moved: boolean
  } | null>(null)

  const vbW = SCENE_W / zoom
  const vbH = SCENE_H / zoom
  const vbX = (SCENE_W - vbW) / 2 - pan.panX
  const vbY = (SCENE_H - vbH) / 2 - pan.panY

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.panX,
      startPanY: pan.panY,
      moved: false,
    }
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId || zoom <= 1) return
    const rect = e.currentTarget.getBoundingClientRect()
    const dxClient = e.clientX - drag.startClientX
    const dyClient = e.clientY - drag.startClientY
    if (Math.hypot(dxClient, dyClient) > 6) {
      drag.moved = true
    }
    if (drag.moved && rect.width > 0 && rect.height > 0) {
      const dxSvg = (dxClient / rect.width) * vbW
      const dySvg = (dyClient / rect.height) * vbH
      onPanChange(clampPan(drag.startPanX + dxSvg, drag.startPanY + dySvg, zoom))
    }
  }

  const handlePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag || drag.moved) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const svgX = vbX + ((e.clientX - rect.left) / rect.width) * vbW
    const svgY = vbY + ((e.clientY - rect.top) / rect.height) * vbH
    onTapScene(svgX, svgY)
  }

  const gradId = `sky-${scene.id}-${panelKey}`

  return (
    <div style={{ position: 'relative' }}>
      <span
        style={{
          position: 'absolute',
          top: 6,
          left: 8,
          zIndex: 2,
          padding: '2px 8px',
          borderRadius: 999,
          background: 'rgba(255, 253, 248, 0.92)',
          border: '1.5px solid #F2B866',
          color: '#2A2038',
          fontSize: '0.7rem',
          fontWeight: 800,
          pointerEvents: 'none',
          boxShadow: '0 2px 6px rgba(42, 32, 56, 0.16)',
        }}
      >
        {label}
      </span>
      <svg
        ref={svgRef}
        viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current = null
        }}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: 12,
          touchAction: 'none',
          cursor: zoom > 1 ? 'grab' : 'crosshair',
          userSelect: 'none',
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={scene.skyTop} />
            <stop offset="100%" stopColor={scene.skyBottom} />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width={SCENE_W} height={SCENE_H} fill={`url(#${gradId})`} />
        <rect x="0" y={scene.horizonY} width={SCENE_W} height={SCENE_H - scene.horizonY} fill={scene.groundColor} />
        <line x1="0" y1={scene.horizonY} x2={SCENE_W} y2={scene.horizonY} stroke="rgba(20,43,50,0.22)" strokeWidth="2" />

        {props.map((p) => (
          <ScenePropSvg key={p.id} prop={p} />
        ))}

        {/* Circled Found Differences (shown identically on BOTH scenes) */}
        {differences
          .filter((d) => foundIds.has(d.id))
          .map((d) => (
            <g key={d.id} className="anim-pop" pointerEvents="none">
              <circle
                cx={d.x}
                cy={d.y}
                r={d.radius}
                fill="rgba(34, 197, 94, 0.2)"
                stroke="#22C55E"
                strokeWidth="3.8"
              />
              <circle cx={d.x} cy={d.y} r={d.radius + 3.5} fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray="4 3" />
            </g>
          ))}

        {/* SparkleBurst on both scenes for the most recently found difference */}
        {recentFound && (
          <SparkleBurst
            key={recentFound.seq}
            x={recentFound.x}
            y={recentFound.y}
            color="#FFB300"
            radius={26}
          />
        )}

        {/* Brief Wrong Tap Marker */}
        {wrongTap && (
          <g transform={`translate(${wrongTap.x}, ${wrongTap.y})`} pointerEvents="none">
            <circle r="13" fill="rgba(239, 68, 68, 0.28)" stroke="#EF4444" strokeWidth="2.8" />
            <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#EF4444" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </div>
  )
}

export default function FarkiBulGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [sceneIndex, setSceneIndex] = useState(0)
  const [foundIds, setFoundIds] = useState<string[]>([])
  const [elapsedSec, setElapsedSec] = useState(0)
  const [penaltySec, setPenaltySec] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [zoom, setZoom] = useState<1 | 1.6>(1)
  const [pan, setPan] = useState({ panX: 0, panY: 0 })
  const [wrongTap, setWrongTap] = useState<{ x: number; y: number } | null>(null)
  const [recentFound, setRecentFound] = useState<{
    id: string
    x: number
    y: number
    seq: number
  } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [paused, setPaused] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const fxSeqRef = useRef(0)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll } = useSafeTimeout()

  const puzzle = useMemo(() => generateSpotPuzzle(seed, sceneIndex), [seed, sceneIndex])
  const foundSet = useMemo(() => new Set(foundIds), [foundIds])

  const loadScene = useCallback(
    (nextSeed: number, nextIndex: number) => {
      clearAll()
      resetRecord()
      setSeed(nextSeed)
      setSceneIndex(nextIndex)
      setFoundIds([])
      setElapsedSec(0)
      setPenaltySec(0)
      setMistakes(0)
      setZoom(1)
      setPan({ panX: 0, panY: 0 })
      setWrongTap(null)
      setRecentFound(null)
      setCallout(null)
      setPaused(false)
      setToast(null)
      setResult(null)
    },
    [clearAll, resetRecord],
  )

  const relaxedTimer = settings.teacherMode && settings.teacherRelaxedTimer
  useEffect(() => {
    if (paused || result || relaxedTimer) return
    const id = window.setInterval(() => {
      setElapsedSec((t) => t + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [paused, result, relaxedTimer])

  const handleToggleZoom = () => {
    sfx.tap()
    if (zoom === 1) {
      setZoom(1.6)
      setToast({ text: '1.6× Senkronize Yakınlaştırma açık — sürükleyerek gezinebilirsin', kind: 'info' })
    } else {
      setZoom(1)
      setPan({ panX: 0, panY: 0 })
      setToast(null)
    }
  }

  const handleTapScene = (svgX: number, svgY: number) => {
    if (paused || result) return
    const outcome = checkSpotTap(svgX, svgY, puzzle.differences, foundSet)
    if (outcome.status === 'already_found') {
      sfx.tap()
      setToast({ text: `"${outcome.diff.label}" zaten bulundu!`, kind: 'info' })
      return
    }
    if (outcome.status === 'found') {
      sfx.correct()
      const nextFound = [...foundIds, outcome.diff.id]
      setFoundIds(nextFound)
      fxSeqRef.current += 1
      setRecentFound({
        id: outcome.diff.id,
        x: outcome.diff.x,
        y: outcome.diff.y,
        seq: fxSeqRef.current,
      })
      setCallout({ id: fxSeqRef.current, text: 'FARK BULUNDU! 🔎' })
      setToast({
        text: `Fark bulundu (${nextFound.length}/${DIFFERENCES_PER_SCENE}): ${outcome.diff.label}`,
        kind: 'success',
      })

      if (nextFound.length === DIFFERENCES_PER_SCENE) {
        const totalTime = elapsedSec + penaltySec
        const score = Math.max(50, 300 - totalTime * 2 - mistakes * 15)
        const payload: GameResultPayload = {
          title: `${puzzle.scene.name} Tamamlandı!`,
          subtitle: `5/5 fark • Süre: ${totalTime}s (${mistakes} hata)`,
          winner: 'win',
          score,
          timeSec: totalTime,
          levelCompleted: sceneIndex + 1,
        }
        sfx.win()
        setResult(payload)
        recordResult(payload)
      }
      return
    }

    // Wrong tap => time penalty (skip penalty in teacher relaxed mode)
    sfx.invalid()
    setMistakes((m) => m + 1)
    if (!relaxedTimer) {
      setPenaltySec((p) => p + PENALTY_SEC)
    }
    setWrongTap({ x: svgX, y: svgY })
    setToast({
      text: relaxedTimer
        ? 'Burada fark yok! Tekrar incele.'
        : `Burada fark yok! (+${PENALTY_SEC} sn ceza)`,
      kind: 'error',
    })
    schedule(() => setWrongTap(null), 460)
  }

  const totalTime = elapsedSec + penaltySec

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${isDaily ? 'Günlük • ' : ''}Sahne ${(sceneIndex % SCENES.length) + 1}/${SCENES.length}: ${puzzle.scene.name}`}
      onRestart={() => loadScene(seed, sceneIndex)}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      {/* Stats & Zoom Bar */}
      <div className="score-row">
        <div className="score-box active">
          <span className="score-label">🔎 Bulunan Fark</span>
          <span className="score-val">
            {foundIds.length}/{DIFFERENCES_PER_SCENE}
          </span>
        </div>
        <div className="score-box">
          <span className="score-label">⏱️ Toplam Süre</span>
          <span className="score-val">
            {relaxedTimer ? '∞' : `${totalTime}s${penaltySec > 0 ? ` (+${penaltySec})` : ''}`}
          </span>
        </div>
      </div>

      <div className="control-bar">
        <button
          type="button"
          className={`btn btn-sm ${zoom > 1 ? 'btn-oak' : ''}`}
          onClick={handleToggleZoom}
        >
          {zoom > 1 ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
          {zoom > 1 ? '1.6× Aktif (1× Dön)' : 'Yakınlaştır 1.6×'}
        </button>

        {zoom > 1 && (
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#B45309', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Move size={14} /> İki sahne senkron kayar
          </span>
        )}

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            sfx.tap()
            loadScene(seed, sceneIndex + 1)
          }}
        >
          Sonraki Sahne <ArrowRight size={15} />
        </button>
      </div>

      {/* Stacked Top (Original) & Bottom (Modified) Synchronized Scenes */}
      <div
        className={`oak-frame ${wrongTap ? 'anim-shake' : ''}`}
        style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 6 }}
      >
        <SceneViewport
          label="Üst Sahne (Orijinal)"
          panelKey="top"
          scene={puzzle.scene}
          props={puzzle.topProps}
          differences={puzzle.differences}
          foundIds={foundSet}
          recentFound={recentFound}
          wrongTap={wrongTap}
          zoom={zoom}
          pan={pan}
          onPanChange={setPan}
          onTapScene={handleTapScene}
        />

        <SceneViewport
          label="Alt Sahne (5 Farklı)"
          panelKey="bottom"
          scene={puzzle.scene}
          props={puzzle.bottomProps}
          differences={puzzle.differences}
          foundIds={foundSet}
          recentFound={recentFound}
          wrongTap={wrongTap}
          zoom={zoom}
          pan={pan}
          onPanChange={setPan}
          onTapScene={handleTapScene}
        />
      </div>

      {/* Found Difference Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {puzzle.differences.map((d, idx) => {
          const found = foundSet.has(d.id)
          return (
            <span
              key={d.id}
              className={found ? 'anim-pop' : ''}
              style={{
                fontSize: '0.74rem',
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: 999,
                background: found ? '#DCFCE7' : '#FFFFFF',
                border: found ? '2px solid #22C55E' : '2px solid #EBD7BA',
                color: found ? '#166534' : '#655875',
              }}
            >
              {found ? `✓ ${d.label}` : `Fark #${idx + 1}`}
            </span>
          )
        })}
      </div>
    </GameFrame>
  )
}
