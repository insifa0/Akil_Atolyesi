import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Lightbulb,
} from 'lucide-react'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { isWebGLAvailable } from '../../core/webgl'
import { useAutoClear } from '../../core/useAutoClear'
import { CikisYoluStage25D } from './Stage25D'
import aracKirmiziImg from './assets/arac-kirmizi.webp'
import aracSariImg from './assets/arac-sari.webp'
import aracMaviImg from './assets/arac-mavi.webp'
import aracKamyonImg from './assets/arac-kamyon.webp'
import bariyerImg from './assets/bariyer.webp'
import otoparkTahtaImg from './assets/otopark-tahta.webp'
import dubaImg from './assets/duba.webp'
import trafikIsigiImg from './assets/trafik-isigi.webp'
import otoparkBgImg from './assets/otopark-bg.webp'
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
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL = 54
const PAD = 30
const EXIT_W = 48
const BOARD_PX = GRID_SIZE * CELL
const SVG_W = PAD + BOARD_PX + EXIT_W
const SVG_H = PAD * 2 + BOARD_PX

function getVehicleSprite(isTarget: boolean, len: 2 | 3, colorIndex: number): string {
  if (isTarget) return aracKirmiziImg
  if (len === 3) return aracKamyonImg
  return colorIndex % 2 === 0 ? aracMaviImg : aracSariImg
}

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
  const [viewMode, setViewMode] = useState<'25d' | '2d'>(() => (isWebGLAvailable() ? '25d' : '2d'))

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
  const [exitAnim, setExitAnim] = useState(false)
  const [bumpIdx, setBumpIdx] = useState<number | null>(null)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const fxSeqRef = useRef(0)
  const winTimerRef = useRef<number | null>(null)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)

  const triggerSparkles = useCallback((items: Array<{ x: number; y: number; color: string; radius?: number }>) => {
    setSparkles(items.map((it) => ({ ...it, id: ++fxSeqRef.current })))
  }, [])

  const triggerCallout = useCallback((text: string, tone: 'bonus' | 'win' | 'error') => {
    setCallout({ id: ++fxSeqRef.current, text, tone })
  }, [])

  useAutoClear(sparkles, () => setSparkles([]), 480)
  useAutoClear(callout, () => setCallout(null), 1000)

  const loadLevel = useCallback((idx: number) => {
    if (winTimerRef.current) {
      window.clearTimeout(winTimerRef.current)
      winTimerRef.current = null
    }
    const nextLv = RUSH_LEVELS[idx]
    resetRecord()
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
    setExitAnim(false)
    setBumpIdx(null)
  }, [resetRecord])

  useEffect(() => {
    return () => {
      if (winTimerRef.current) window.clearTimeout(winTimerRef.current)
    }
  }, [])

  const commitMove = useCallback(
    (move: RushMove) => {
      // Level already solved (exit animation / result pending): ignore further
      // moves, otherwise a second win timer was scheduled and recorded twice.
      if (exitAnim || result || isWon(level, state.positions)) return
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
        setExitAnim(true)
        const showDelay = settings.reducedMotion ? 50 : 480
        winTimerRef.current = window.setTimeout(() => {
          winTimerRef.current = null
          setResult(payload)
          recordResult(payload)
        }, showDelay)
      }
    },
    [exitAnim, level, recordResult, result, settings.reducedMotion, state, triggerCallout, triggerSparkles],
  )

  const handleUndo = useCallback(() => {
    if (history.length === 0) return
    if (winTimerRef.current) {
      window.clearTimeout(winTimerRef.current)
      winTimerRef.current = null
    }
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setState(prev)
    setHintMove(null)
    setResult(null)
    setExitAnim(false)
    setToast(null)
  }, [history])

  const handleRestart = useCallback(() => {
    if (winTimerRef.current) {
      window.clearTimeout(winTimerRef.current)
      winTimerRef.current = null
    }
    resetRecord()
    setState(createInitialState(level))
    setHistory([])
    setSelectedIdx(0)
    setHintMove(null)
    setResult(null)
    setExitAnim(false)
    setToast(null)
    setDrag(null)
  }, [level, resetRecord])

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
        setBumpIdx(selectedIdx)
        window.setTimeout(() => setBumpIdx((c) => (c === selectedIdx ? null : c)), 300)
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

    // 6x6 Parking Lot Board (2.5D GLB or 2D SVG Fallback)
  const boardElement = (() => {
        const svgBoard = (
          <div
            className="board-stage"
            style={{
              width: 'min(100%, 580px)',
              filter: 'drop-shadow(0 14px 28px rgba(16, 41, 48, 0.34))',
            }}
          >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none', overflow: 'visible' }}
          role="img"
          aria-label={`Çıkış Yolu Seviye ${level.id} otopark tahtası`}
        >
          <SvgTabletopDefs />

          {/* Asphalt Parking Lot Board Image */}
          <image
            href={otoparkTahtaImg}
            x={0}
            y={0}
            width={SVG_W}
            height={SVG_H - 1}
            preserveAspectRatio="none"
            style={{ pointerEvents: 'none' }}
          />

          {/* Exit Label Badge on Asphalt Exit */}
          <g style={{ pointerEvents: 'none' }}>
            <rect
              x={PAD + BOARD_PX + 10}
              y={PAD + EXIT_ROW * CELL + 10}
              width={32}
              height={CELL - 20}
              rx={6}
              fill="rgba(20, 43, 50, 0.86)"
              stroke="#FFE082"
              strokeWidth={1.6}
            />
            <text
              x={PAD + BOARD_PX + 26}
              y={PAD + EXIT_ROW * CELL + CELL / 2 - 2}
              textAnchor="middle"
              fontSize={7.8}
              fontWeight={800}
              fill="#FFFDF7"
            >
              ÇIKIŞ
            </text>
            <path
              d={`M ${PAD + BOARD_PX + 21} ${PAD + EXIT_ROW * CELL + CELL / 2 + 4} L ${PAD + BOARD_PX + 31} ${PAD + EXIT_ROW * CELL + CELL / 2 + 9} L ${PAD + BOARD_PX + 21} ${PAD + EXIT_ROW * CELL + CELL / 2 + 14}`}
              fill="none"
              stroke="#FFE082"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Animated Exit Barrier */}
          <g
            transform={`translate(${PAD + BOARD_PX + 6}, ${PAD + EXIT_ROW * CELL + 3}) rotate(${exitAnim ? -25 : 88})`}
            style={{
              transformOrigin: '0px 0px',
              transition: settings.reducedMotion ? 'none' : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              pointerEvents: 'none',
            }}
          >
            <image
              href={bariyerImg}
              x={-2}
              y={-7}
              width={CELL}
              height={14}
              preserveAspectRatio="xMidYMid meet"
            />
          </g>

          {/* Exit Row Subtle Guide Highlight */}
          <rect
            x={PAD}
            y={PAD + EXIT_ROW * CELL}
            width={BOARD_PX}
            height={CELL}
            fill="rgba(255, 224, 130, 0.06)"
            style={{ pointerEvents: 'none' }}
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
                    fill={reachable ? 'rgba(255, 224, 130, 0.24)' : 'transparent'}
                    stroke={reachable ? 'rgba(255, 224, 130, 0.65)' : 'transparent'}
                    strokeWidth={1.4}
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

            {/* Vehicles (AI toy sprites + smooth glide, headlights & exit drive) */}
            {level.vehicles.map((v, i) => {
              const isDragging = drag?.vehicleIndex === i
              const pos = isDragging ? drag.floatPos : state.positions[i]
              const exitOffset = exitAnim && v.isTarget ? 32 : 0
              const x = PAD + (v.axis === 'h' ? pos : v.x) * CELL + 4 + exitOffset
              const y = PAD + (v.axis === 'v' ? pos : v.y) * CELL + 4
              const w = (v.axis === 'h' ? v.len : 1) * CELL - 8
              const h = (v.axis === 'v' ? v.len : 1) * CELL - 8
              const spriteSrc = getVehicleSprite(Boolean(v.isTarget), v.len, v.colorIndex)
              const isSelected = selectedIdx === i
              const isHinted = hintMove?.vehicleIndex === i
              const isBumping = bumpIdx === i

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
                      isBumping
                        ? 'anim-shake'
                        : isHinted
                          ? 'anim-pulse-target'
                          : isSelected && !isDragging
                            ? 'piece-selected'
                            : undefined
                    }
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    filter={isSelected && !isHinted ? undefined : 'url(#piece-shadow)'}
                  >
                    {/* Hitbox so the entire vehicle rectangle is clickable/draggable */}
                    <rect
                      x={0}
                      y={0}
                      width={w}
                      height={h}
                      rx={12}
                      fill="rgba(0, 0, 0, 0.001)"
                    />

                    {/* Selection / Hint Halo */}
                    {(isSelected || isHinted) && (
                      <rect
                        x={-2}
                        y={-2}
                        width={w + 4}
                        height={h + 4}
                        rx={14}
                        fill="none"
                        stroke={isHinted ? '#FFE082' : '#FFFDF7'}
                        strokeWidth={2.5}
                        strokeDasharray={isHinted ? '5 3' : undefined}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}

                    {/* Subtle Headlight Beam for Selected Vehicle */}
                    {isSelected && !isDragging && (
                      v.axis === 'h' ? (
                        <polygon
                          points={`${w - 2},${h * 0.25} ${w + 18},${h * 0.04} ${w + 18},${h * 0.96} ${w - 2},${h * 0.75}`}
                          fill="rgba(255, 244, 179, 0.34)"
                          style={{ pointerEvents: 'none' }}
                        />
                      ) : (
                        <polygon
                          points={`${w * 0.25},2 ${w * 0.04},-18 ${w * 0.96},-18 ${w * 0.75},2`}
                          fill="rgba(255, 244, 179, 0.34)"
                          style={{ pointerEvents: 'none' }}
                        />
                      )
                    )}

                    {/* Top-Down Toy Vehicle Sprite */}
                    {v.axis === 'h' ? (
                      <image
                        href={spriteSrc}
                        x={0}
                        y={0}
                        width={w}
                        height={h}
                        preserveAspectRatio="xMidYMid meet"
                        style={{ pointerEvents: 'none' }}
                      />
                    ) : (
                      <g
                        transform={`translate(${w / 2}, ${h / 2}) rotate(-90) translate(${-h / 2}, ${-w / 2})`}
                        style={{ pointerEvents: 'none' }}
                      >
                        <image
                          href={spriteSrc}
                          x={0}
                          y={0}
                          width={h}
                          height={w}
                          preserveAspectRatio="xMidYMid meet"
                        />
                      </g>
                    )}

                    {/* Colorblind / Accessibility Badge */}
                    {(settings.colorblindPatterns || !v.isTarget) && (
                      <g transform={`translate(${w / 2}, ${h / 2})`} style={{ pointerEvents: 'none' }}>
                        <circle
                          r={8.5}
                          fill="rgba(20, 43, 50, 0.62)"
                          stroke="rgba(255, 253, 247, 0.75)"
                          strokeWidth={1.2}
                        />
                        <text
                          y={3.6}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={800}
                          fill="#FFFDF7"
                        >
                          {v.isTarget ? '★' : v.id}
                        </text>
                      </g>
                    )}
                  </g>
                </g>
              )
            })}

            {/* Decorative Traffic Cones & Exit Control Post */}
            <g style={{ pointerEvents: 'none' }}>
              {[
                [4, 4],
                [PAD + BOARD_PX - 2, 4],
                [4, SVG_H - 26],
                [PAD + BOARD_PX - 2, SVG_H - 26],
                [PAD + BOARD_PX + 2, PAD + EXIT_ROW * CELL - 24],
                [PAD + BOARD_PX + 2, PAD + (EXIT_ROW + 1) * CELL + 2],
              ].map(([cx, cy], idx) => (
                <image
                  key={idx}
                  href={dubaImg}
                  x={cx}
                  y={cy}
                  width={22}
                  height={22}
                  preserveAspectRatio="xMidYMid meet"
                />
              ))}

              <image
                href={trafikIsigiImg}
                x={PAD + BOARD_PX + 4}
                y={PAD + EXIT_ROW * CELL - 2}
                width={16}
                height={32}
                preserveAspectRatio="xMidYMid meet"
              />
              {exitAnim && (
                <circle
                  cx={PAD + BOARD_PX + 12}
                  cy={PAD + EXIT_ROW * CELL + 4}
                  r={6}
                  fill="#22C55E"
                  opacity={0.75}
                />
              )}
            </g>

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
          </div>
        )

        if (viewMode === '25d') {
          return (
            <CikisYoluStage25D
              level={level}
              state={state}
              selectedIdx={selectedIdx}
              hintMove={hintMove}
              bumpIdx={bumpIdx}
              exitAnim={exitAnim}
              isFinished={Boolean(result)}
              reducedMotion={settings.reducedMotion}
              colorblindPatterns={settings.colorblindPatterns}
              onSelectVehicle={(idx) => {
                setSelectedIdx(idx)
                sfx.tap()
              }}
              onCommitMove={commitMove}
              onCellClick={handleCellClick}
              fallback={svgBoard}
            />
          )
        }

        return svgBoard
      })()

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
      backdropUrl={otoparkBgImg}
      board={boardElement}
    >
      {/* Floating Comic Callout */}
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Status Header */}
      <div className="status-bar" style={{ flexWrap: 'wrap' }}>
        <div className="status-pill" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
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
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: diffStyle.bg,
            border: `1.5px solid ${diffStyle.border}`,
            color: diffStyle.text,
          }}
        >
          {diffLabel}
        </span>
      </div>

      {/* View Mode Bar */}
      <div className="control-bar" style={{ justifyContent: 'center' }}>
        <div className="seg-group" role="group" aria-label="Görünüm Modu">
          <button
            type="button"
            className={`seg-btn ${viewMode === '25d' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('25d')
            }}
          >
            <Box size={14} /> 2.5D
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === '2d' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('2d')
            }}
          >
            <Grid2x2 size={14} /> 2D
          </button>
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
