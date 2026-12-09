import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from 'lucide-react'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import {
  EXIT_ROW,
  GRID_SIZE,
  RUSH_LEVELS,
  applyMove,
  createInitialState,
  getDailyLevelIndex,
  getHint,
  getValidRange,
  getVehicleRect,
  isWon,
} from './rules'
import type { RushMove, RushState } from './rules'

const CELL = 54
const PAD = 18
const EXIT_W = 34
const BOARD_PX = GRID_SIZE * CELL
const SVG_W = PAD * 2 + BOARD_PX + EXIT_W
const SVG_H = PAD * 2 + BOARD_PX

const GRAD_IDS = [
  'grad-ivory',
  'grad-coral',
  'grad-amber',
  'grad-sky',
  'grad-jade',
  'grad-rose',
] as const

interface DragState {
  vehicleIndex: number
  pointerId: number
  startX: number
  startY: number
  originPos: number
  minPos: number
  maxPos: number
  floatPos: number
}

interface SparkleFx {
  id: number
  x: number
  y: number
  color: string
  radius?: number
}

interface CalloutFx {
  id: number
  text: string
  tone: 'bonus' | 'win' | 'error'
}

export default function CikisYoluGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const startIdx = useMemo(() => {
    if (isDaily && dailySeed !== undefined) {
      return getDailyLevelIndex(dailySeed)
    }
    return 0
  }, [isDaily, dailySeed])

  const [levelIdx, setLevelIdx] = useState(startIdx)
  const level = RUSH_LEVELS[levelIdx]

  const [state, setState] = useState<RushState>(() => createInitialState(level))
  const [history, setHistory] = useState<RushState[]>([])
  const [selectedIdx, setSelectedIdx] = useState<number>(0)
  const [hintMove, setHintMove] = useState<RushMove | null>(null)
  const [solvedIds, setSolvedIds] = useState<Set<number>>(() => new Set())
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [sparkles, setSparkles] = useState<SparkleFx[]>([])
  const [callout, setCallout] = useState<CalloutFx | null>(null)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const fxSeqRef = useRef(0)

  const triggerSparkles = useCallback((items: Array<{ x: number; y: number; color: string; radius?: number }>) => {
    setSparkles(items.map((it) => ({ ...it, id: ++fxSeqRef.current })))
  }, [])

  const triggerCallout = useCallback((text: string, tone: 'bonus' | 'win' | 'error') => {
    setCallout({ id: ++fxSeqRef.current, text, tone })
  }, [])

  useEffect(() => {
    if (sparkles.length === 0) return
    const timer = window.setTimeout(() => setSparkles([]), 480)
    return () => window.clearTimeout(timer)
  }, [sparkles])

  useEffect(() => {
    if (!callout) return
    const timer = window.setTimeout(() => setCallout(null), 1000)
    return () => window.clearTimeout(timer)
  }, [callout])

  const loadLevel = useCallback((idx: number) => {
    const nextLv = RUSH_LEVELS[idx]
    setLevelIdx(idx)
    setState(createInitialState(nextLv))
    setHistory([])
    setSelectedIdx(0)
    setHintMove(null)
    setToast(null)
    setResult(null)
    setDrag(null)
    setSparkles([])
    setCallout(null)
  }, [])

  const commitMove = useCallback(
    (move: RushMove) => {
      const next = applyMove(state, level, move)
      if (!next) {
        sfx.invalid()
        return
      }
      setHistory((prev) => [...prev, state])
      setState(next)
      setSelectedIdx(move.vehicleIndex)
      setHintMove(null)
      setToast(null)
      sfx.slide()

      if (isWon(level, next.positions)) {
        sfx.win()
        triggerSparkles([
          {
            x: PAD + BOARD_PX + 14,
            y: PAD + EXIT_ROW * CELL + CELL / 2,
            color: '#2ECC71',
            radius: 28,
          },
          {
            x: PAD + (GRID_SIZE - 1) * CELL,
            y: PAD + EXIT_ROW * CELL + CELL / 2,
            color: '#FFB300',
            radius: 22,
          },
        ])
        triggerCallout('ÇIKIŞ AÇILDI! 🏁', 'win')
        setSolvedIds((prev) => {
          const copy = new Set(prev)
          copy.add(level.id)
          return copy
        })
        const stars = next.moves <= level.par ? 3 : next.moves <= level.par + 4 ? 2 : 1
        const payload: GameResultPayload = {
          title: `Seviye ${level.id} Çözüldü!`,
          subtitle: `${level.name} • ${next.moves} hamle (En kısa: ${level.par}) • ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
          winner: 'win',
          score: Math.max(100, 1000 - Math.max(0, next.moves - level.par) * 60),
          levelCompleted: level.id,
        }
        setResult(payload)
        onRecordResult(payload)
      }
    },
    [level, onRecordResult, state, triggerCallout, triggerSparkles],
  )

  const handleUndo = useCallback(() => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setState(prev)
    setHintMove(null)
    setResult(null)
    setToast(null)
  }, [history])

  const handleRestart = useCallback(() => {
    setState(createInitialState(level))
    setHistory([])
    setSelectedIdx(0)
    setHintMove(null)
    setResult(null)
    setToast(null)
    setDrag(null)
  }, [level])

  const handleHint = useCallback(() => {
    if (isWon(level, state.positions)) return
    const move = getHint(level, state.positions)
    if (!move) {
      sfx.invalid()
      setToast({ text: 'Bu konumdan çözüm bulunamadı.', kind: 'error' })
      return
    }
    sfx.tap()
    setSelectedIdx(move.vehicleIndex)
    setHintMove(move)
    const v = level.vehicles[move.vehicleIndex]
    const label = v.isTarget ? 'Mercan araç' : `${v.id} aracı`
    const dir =
      v.axis === 'h'
        ? move.toPos > state.positions[move.vehicleIndex]
          ? 'sağa'
          : 'sola'
        : move.toPos > state.positions[move.vehicleIndex]
          ? 'aşağı'
          : 'yukarı'
    setToast({ text: `İpucu: ${label} ${dir} kaydırılmalı.`, kind: 'info' })
  }, [level, state.positions])

  const nudgeSelected = useCallback(
    (delta: number) => {
      if (result) return
      const cur = state.positions[selectedIdx]
      const range = getValidRange(level, state.positions, selectedIdx)
      const targetPos = Math.max(range.min, Math.min(range.max, cur + delta))
      if (targetPos === cur) {
        sfx.invalid()
        return
      }
      commitMove({ vehicleIndex: selectedIdx, toPos: targetPos })
    },
    [commitMove, level, result, selectedIdx, state.positions],
  )

  const handleVehicleDown = (idx: number, e: ReactPointerEvent<SVGGElement>) => {
    if (result) return
    e.stopPropagation()
    setSelectedIdx(idx)
    const range = getValidRange(level, state.positions, idx)
    const originPos = state.positions[idx]
    ;(e.currentTarget as SVGGElement).setPointerCapture(e.pointerId)
    setDrag({
      vehicleIndex: idx,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originPos,
      minPos: range.min,
      maxPos: range.max,
      floatPos: originPos,
    })
  }

  const handleVehicleMove = (e: ReactPointerEvent<SVGGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = SVG_W / rect.width
    const scaleY = SVG_H / rect.height
    const v = level.vehicles[drag.vehicleIndex]
    const delta =
      v.axis === 'h'
        ? ((e.clientX - drag.startX) * scaleX) / CELL
        : ((e.clientY - drag.startY) * scaleY) / CELL
    const clamped = Math.max(drag.minPos, Math.min(drag.maxPos, drag.originPos + delta))
    setDrag((prev) => (prev ? { ...prev, floatPos: clamped } : null))
  }

  const handleVehicleUp = (e: ReactPointerEvent<SVGGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return
    const snapped = Math.round(drag.floatPos)
    const { vehicleIndex, originPos } = drag
    setDrag(null)
    if (snapped !== originPos) {
      commitMove({ vehicleIndex, toPos: snapped })
    } else {
      sfx.tap()
    }
  }

  const handleCellClick = (cx: number, cy: number) => {
    if (result) return
    const v = level.vehicles[selectedIdx]
    const cur = state.positions[selectedIdx]
    const range = getValidRange(level, state.positions, selectedIdx)
    if (v.axis === 'h' && cy === v.y) {
      let target = cur
      if (cx < cur) target = cx
      else if (cx >= cur + v.len) target = cx - v.len + 1
      if (target !== cur && target >= range.min && target <= range.max) {
        commitMove({ vehicleIndex: selectedIdx, toPos: target })
      }
    } else if (v.axis === 'v' && cx === v.x) {
      let target = cur
      if (cy < cur) target = cy
      else if (cy >= cur + v.len) target = cy - v.len + 1
      if (target !== cur && target >= range.min && target <= range.max) {
        commitMove({ vehicleIndex: selectedIdx, toPos: target })
      }
    }
  }

  const selectedVehicle = level.vehicles[selectedIdx]
  const selectedRange = useMemo(
    () => getValidRange(level, state.positions, selectedIdx),
    [level, selectedIdx, state.positions],
  )

  const diffLabel =
    level.difficulty === 'kolay' ? 'Kolay' : level.difficulty === 'orta' ? 'Orta' : 'Zor'
  const diffStyle =
    level.difficulty === 'kolay'
      ? { bg: '#DCFCE7', border: '#22C55E', text: '#15803D' }
      : level.difficulty === 'orta'
        ? { bg: '#FEF3C7', border: '#F59E0B', text: '#B45309' }
        : { bg: '#FEE2E2', border: '#F87171', text: '#B91C1C' }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük Otopark • Seviye ${level.id}: ${level.name}`
          : `Seviye ${level.id}/${RUSH_LEVELS.length} • ${level.name}`
      }
      canUndo={history.length > 0}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Floating Comic Callout */}
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Status Header */}
      <div className="status-bar">
        <div className="status-pill">
          <span>Hamle:</span>
          <span className="font-mono" style={{ color: '#C86414', fontWeight: 800 }}>
            {state.moves}
          </span>
          <span style={{ color: 'var(--text-soft)', fontSize: '0.78rem' }}>/ Par {level.par}</span>
        </div>

        <span
          style={{
            padding: '3px 11px',
            borderRadius: 999,
            fontSize: '0.76rem',
            fontWeight: 800,
            background: diffStyle.bg,
            border: `1.5px solid ${diffStyle.border}`,
            color: diffStyle.text,
          }}
        >
          {diffLabel}
        </span>
      </div>

      {/* 6x6 Parking Lot Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 4 }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none' }}
            role="img"
            aria-label={`Çıkış Yolu Seviye ${level.id} otopark tahtası`}
          >
            <SvgTabletopDefs />

            {/* Outer Parking Lot Curb */}
            <rect
              x={PAD - 5}
              y={PAD - 5}
              width={BOARD_PX + 10}
              height={BOARD_PX + 10}
              rx={12}
              fill="#194f47"
              stroke="#FFD48F"
              strokeWidth={2.2}
              strokeOpacity={0.65}
            />

            {/* Exit Ramp Gate */}
            <rect
              x={PAD + BOARD_PX - 2}
              y={PAD + EXIT_ROW * CELL + 2}
              width={EXIT_W + 10}
              height={CELL - 4}
              rx={6}
              fill="rgba(255, 94, 91, 0.24)"
              stroke="#FF7470"
              strokeWidth={1.8}
            />
            <text
              x={PAD + BOARD_PX + 18}
              y={PAD + EXIT_ROW * CELL + CELL / 2 - 4}
              textAnchor="middle"
              fontSize={9}
              fontWeight={800}
              fill="#FFFDF7"
            >
              ÇIKIŞ
            </text>
            <path
              d={`M ${PAD + BOARD_PX + 11} ${PAD + EXIT_ROW * CELL + CELL / 2 + 4} L ${PAD + BOARD_PX + 23} ${PAD + EXIT_ROW * CELL + CELL / 2 + 9} L ${PAD + BOARD_PX + 11} ${PAD + EXIT_ROW * CELL + CELL / 2 + 14}`}
              fill="none"
              stroke="#FFE082"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Exit Row Asphalt Highlight */}
            <rect
              x={PAD}
              y={PAD + EXIT_ROW * CELL}
              width={BOARD_PX}
              height={CELL}
              fill="rgba(255, 116, 112, 0.1)"
            />

            {/* 6x6 Grid Cells */}
            {Array.from({ length: GRID_SIZE }, (_, cy) =>
              Array.from({ length: GRID_SIZE }, (_, cx) => {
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
                  <rect
                    key={`${cx}-${cy}`}
                    x={PAD + cx * CELL + 2}
                    y={PAD + cy * CELL + 2}
                    width={CELL - 4}
                    height={CELL - 4}
                    rx={6}
                    fill={reachable ? 'rgba(255, 212, 143, 0.18)' : 'url(#glazed-board-cell)'}
                    stroke={reachable ? 'rgba(255, 212, 143, 0.45)' : 'rgba(243, 232, 208, 0.1)'}
                    strokeWidth={1}
                    onClick={() => handleCellClick(cx, cy)}
                  />
                )
              }),
            )}

            {/* Hint Target Ghost */}
            {hintMove && (() => {
              const v = level.vehicles[hintMove.vehicleIndex]
              const r = getVehicleRect(v, hintMove.toPos)
              return (
                <rect
                  x={PAD + r.x * CELL + 4}
                  y={PAD + r.y * CELL + 4}
                  width={r.w * CELL - 8}
                  height={r.h * CELL - 8}
                  rx={12}
                  fill="rgba(255, 224, 130, 0.24)"
                  stroke="#FFE082"
                  strokeWidth={2.6}
                  strokeDasharray="6 4"
                  className="anim-pulse-target"
                  style={{ pointerEvents: 'none', transformBox: 'fill-box', transformOrigin: 'center' }}
                />
              )
            })()}

            {/* Vehicles (smooth piece-glide via translate + cute toy car details) */}
            {level.vehicles.map((v, i) => {
              const isDragging = drag?.vehicleIndex === i
              const pos = isDragging ? drag.floatPos : state.positions[i]
              const x = PAD + (v.axis === 'h' ? pos : v.x) * CELL + 4
              const y = PAD + (v.axis === 'v' ? pos : v.y) * CELL + 4
              const w = (v.axis === 'h' ? v.len : 1) * CELL - 8
              const h = (v.axis === 'v' ? v.len : 1) * CELL - 8
              const team = TEAM_COLORS[v.colorIndex % TEAM_COLORS.length]
              const fillUrl = settings.colorblindPatterns
                ? `url(#${team.patternId})`
                : `url(#${GRAD_IDS[v.colorIndex % GRAD_IDS.length]})`
              const isSelected = selectedIdx === i
              const isHinted = hintMove?.vehicleIndex === i

              return (
                <g
                  key={v.id}
                  transform={`translate(${x}, ${y})`}
                  className={isDragging ? undefined : 'piece-glide'}
                  onPointerDown={(e) => handleVehicleDown(i, e)}
                  onPointerMove={handleVehicleMove}
                  onPointerUp={handleVehicleUp}
                  onPointerCancel={handleVehicleUp}
                  style={{
                    transform: `translate(${x}px, ${y}px)`,
                    cursor: isDragging ? 'grabbing' : 'grab',
                  }}
                >
                  <g
                    className={
                      isHinted
                        ? 'anim-pulse-target'
                        : isSelected && !isDragging
                          ? 'piece-selected'
                          : undefined
                    }
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    filter={isSelected && !isHinted ? undefined : 'url(#piece-shadow)'}
                  >
                    {/* Chassis */}
                    <rect
                      x={0}
                      y={0}
                      width={w}
                      height={h}
                      rx={13}
                      fill={fillUrl}
                      stroke={isHinted ? '#FFE082' : isSelected ? '#FFFDF7' : team.stroke}
                      strokeWidth={isSelected || isHinted ? 2.8 : 1.7}
                    />

                    {/* Cute Toy Car Roof Gloss */}
                    <rect
                      x={4}
                      y={3.5}
                      width={w - 8}
                      height={Math.min(11, h * 0.26)}
                      rx={6}
                      fill="#FFFFFF"
                      fillOpacity={0.24}
                      style={{ pointerEvents: 'none' }}
                    />

                    {/* Windshield, Cabin, Headlights & Taillights */}
                    {v.axis === 'h' ? (
                      <g style={{ pointerEvents: 'none' }}>
                        {/* Front Windshield */}
                        <rect
                          x={w - 25}
                          y={7}
                          width={14}
                          height={h - 14}
                          rx={5}
                          fill="#102930"
                          fillOpacity={0.5}
                        />
                        {/* Windshield Sky Reflection */}
                        <line
                          x1={w - 21}
                          y1={11}
                          x2={w - 15}
                          y2={17}
                          stroke="#FFFFFF"
                          strokeOpacity={0.45}
                          strokeWidth={1.8}
                          strokeLinecap="round"
                        />
                        {/* Rear Window or Truck Cargo Split */}
                        {v.len === 3 ? (
                          <>
                            <line
                              x1={w - 34}
                              y1={5}
                              x2={w - 34}
                              y2={h - 5}
                              stroke={team.stroke}
                              strokeWidth={2.2}
                              strokeOpacity={0.6}
                            />
                            <rect
                              x={10}
                              y={9}
                              width={w - 50}
                              height={h - 18}
                              rx={5}
                              fill="#FFFFFF"
                              fillOpacity={0.14}
                            />
                          </>
                        ) : (
                          <rect
                            x={10}
                            y={9}
                            width={9}
                            height={h - 18}
                            rx={3.5}
                            fill="#102930"
                            fillOpacity={0.32}
                          />
                        )}
                        {/* Headlights (Front Right) */}
                        <circle cx={w - 4.5} cy={11} r={3.2} fill="#FFF4B3" />
                        <circle cx={w - 4.5} cy={h - 11} r={3.2} fill="#FFF4B3" />
                        {/* Taillights (Rear Left) */}
                        <rect x={2} y={9} width={3} height={7} rx={1.5} fill="#FF5E5B" fillOpacity={0.85} />
                        <rect x={2} y={h - 16} width={3} height={7} rx={1.5} fill="#FF5E5B" fillOpacity={0.85} />
                      </g>
                    ) : (
                      <g style={{ pointerEvents: 'none' }}>
                        {/* Top Windshield */}
                        <rect
                          x={7}
                          y={11}
                          width={w - 14}
                          height={14}
                          rx={5}
                          fill="#102930"
                          fillOpacity={0.5}
                        />
                        {/* Windshield Reflection */}
                        <line
                          x1={11}
                          y1={15}
                          x2={17}
                          y2={21}
                          stroke="#FFFFFF"
                          strokeOpacity={0.45}
                          strokeWidth={1.8}
                          strokeLinecap="round"
                        />
                        {v.len === 3 ? (
                          <>
                            <line
                              x1={5}
                              y1={34}
                              x2={w - 5}
                              y2={34}
                              stroke={team.stroke}
                              strokeWidth={2.2}
                              strokeOpacity={0.6}
                            />
                            <rect
                              x={9}
                              y={40}
                              width={w - 18}
                              height={h - 50}
                              rx={5}
                              fill="#FFFFFF"
                              fillOpacity={0.14}
                            />
                          </>
                        ) : (
                          <rect
                            x={9}
                            y={h - 19}
                            width={w - 18}
                            height={9}
                            rx={3.5}
                            fill="#102930"
                            fillOpacity={0.32}
                          />
                        )}
                        {/* Headlights (Front Top) */}
                        <circle cx={11} cy={4.5} r={3.2} fill="#FFF4B3" />
                        <circle cx={w - 11} cy={4.5} r={3.2} fill="#FFF4B3" />
                        {/* Taillights (Rear Bottom) */}
                        <rect x={9} y={h - 5} width={7} height={3} rx={1.5} fill="#FF5E5B" fillOpacity={0.85} />
                        <rect x={w - 16} y={h - 5} width={7} height={3} rx={1.5} fill="#FF5E5B" fillOpacity={0.85} />
                      </g>
                    )}

                    {/* Emblem / Letter for Colorblind Accessibility */}
                    <text
                      x={w / 2}
                      y={h / 2 + 5}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={800}
                      fill={v.colorIndex === 0 ? '#142B32' : '#FFFDF7'}
                      style={{ pointerEvents: 'none' }}
                    >
                      {v.isTarget ? '★' : v.id}
                    </text>
                  </g>
                </g>
              )
            })}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>

      {/* Tactile Nudge & Hint Controls */}
      <div className="control-bar">
        <div className="control-group">
          {selectedVehicle.axis === 'h' ? (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.positions[selectedIdx] <= selectedRange.min}
                onClick={() => nudgeSelected(-1)}
                aria-label="Sola Kaydır"
              >
                <ArrowLeft size={16} /> Sola
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.positions[selectedIdx] >= selectedRange.max}
                onClick={() => nudgeSelected(1)}
                aria-label="Sağa Kaydır"
              >
                Sağa <ArrowRight size={16} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.positions[selectedIdx] <= selectedRange.min}
                onClick={() => nudgeSelected(-1)}
                aria-label="Yukarı Kaydır"
              >
                <ArrowUp size={16} /> Yukarı
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.positions[selectedIdx] >= selectedRange.max}
                onClick={() => nudgeSelected(1)}
                aria-label="Aşağı Kaydır"
              >
                Aşağı <ArrowDown size={16} />
              </button>
            </>
          )}
        </div>

        <div className="control-group">
          <button type="button" className="btn btn-sm btn-oak" onClick={handleHint}>
            <Lightbulb size={15} /> İpucu
          </button>
          {levelIdx < RUSH_LEVELS.length - 1 && solvedIds.has(level.id) && !isDaily && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                sfx.tap()
                loadLevel(levelIdx + 1)
              }}
            >
              Sonraki
            </button>
          )}
        </div>
      </div>

      {/* Level Selector Strip */}
      {!isDaily && (
        <div className="control-bar">
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === 0}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx - 1)
            }}
            aria-label="Önceki Seviye"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="filter-row" style={{ flex: 1 }}>
            {RUSH_LEVELS.map((lv, idx) => (
              <button
                key={lv.id}
                type="button"
                className={`filter-chip ${idx === levelIdx ? 'active' : ''}`}
                style={{
                  minHeight: 32,
                  padding: '0 10px',
                  fontSize: '0.76rem',
                  borderColor: solvedIds.has(lv.id) ? 'var(--ok)' : undefined,
                }}
                onClick={() => {
                  sfx.tap()
                  loadLevel(idx)
                }}
              >
                {lv.id}
                {solvedIds.has(lv.id) ? ' ✓' : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === RUSH_LEVELS.length - 1}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx + 1)
            }}
            aria-label="Sonraki Seviye"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </GameFrame>
  )
}
