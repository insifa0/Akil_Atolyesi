import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lightbulb,
  Lock,
  LockOpen,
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
  KAVSAK_LEVELS,
  applyMove,
  createInitialState,
  getBlockCoords,
  getDailyLevelIndex,
  getHint,
  getValidRange,
  isBarrierOpen,
  isSensorActive,
  isWon,
} from './rules'
import type { KavsakMove, KavsakState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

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

interface DragSession {
  blockIndex: number
  pointerId: number
  startClientX: number
  startClientY: number
  originPos: number
  minPos: number
  maxPos: number
  currentFloatPos: number
  moved: boolean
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

export default function KavsakAcGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialIdx = useMemo(() => {
    if (isDaily && dailySeed !== undefined) {
      return getDailyLevelIndex(dailySeed)
    }
    return 0
  }, [isDaily, dailySeed])

  const [levelIdx, setLevelIdx] = useState(initialIdx)
  const level = KAVSAK_LEVELS[levelIdx]

  const [state, setState] = useState<KavsakState>(() => createInitialState(level))
  const [history, setHistory] = useState<KavsakState[]>([])
  const [selectedIdx, setSelectedIdx] = useState<number>(0)
  const [hintMove, setHintMove] = useState<KavsakMove | null>(null)
  const [solvedIds, setSolvedIds] = useState<Set<number>>(() => new Set())
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [drag, setDrag] = useState<DragSession | null>(null)
  const [sparkles, setSparkles] = useState<SparkleFx[]>([])
  const [callout, setCallout] = useState<CalloutFx | null>(null)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const fxSeqRef = useRef(0)

  const triggerSparkles = useCallback((items: Array<{ x: number; y: number; color: string; radius?: number }>) => {
    const batch = items.map((it) => ({ ...it, id: ++fxSeqRef.current }))
    setSparkles(batch)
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

  const barrierOpen = useMemo(
    () => isBarrierOpen(level, state.positions),
    [level, state.positions],
  )

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const loadLevel = useCallback((idx: number) => {
    resetRecord()
    const nextLevel = KAVSAK_LEVELS[idx]
    setLevelIdx(idx)
    setState(createInitialState(nextLevel))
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
    (move: KavsakMove) => {
      const wasOpen = isBarrierOpen(level, state.positions)
      const next = applyMove(state, level, move)
      if (!next) {
        sfx.invalid()
        return
      }
      setHistory((prev) => [...prev, state])
      setState(next)
      setHintMove(null)
      setSelectedIdx(move.blockIndex)

      const nowOpen = isBarrierOpen(level, next.positions)
      if (!wasOpen && nowOpen) {
        sfx.correct()
        showToast('Sensör tetiklendi! Çıkış bariyeri açıldı.', 'success')
        const sensorBursts = level.sensors.map((s) => ({
          x: PAD + s.x * CELL + CELL / 2,
          y: PAD + s.y * CELL + CELL / 2,
          color: '#FFB300',
          radius: 22,
        }))
        triggerSparkles([
          ...sensorBursts,
          {
            x: PAD + BOARD_PX + 16,
            y: PAD + EXIT_ROW * CELL + CELL / 2,
            color: '#2ECC71',
            radius: 24,
          },
        ])
        triggerCallout('BARİYER AÇILDI! 🔓', 'bonus')
      } else if (wasOpen && !nowOpen) {
        sfx.slide()
        showToast('Anahtar sensörden ayrıldı — bariyer tekrar kilitlendi.', 'info')
      } else {
        sfx.slide()
        setToast(null)
      }

      if (isWon(level, next.positions)) {
        sfx.win()
        triggerSparkles([
          {
            x: PAD + BOARD_PX + 12,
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
        triggerCallout('HARİKA! 🚗', 'win')
        setSolvedIds((prev) => {
          const copy = new Set(prev)
          copy.add(level.id)
          return copy
        })
        const stars = next.moves <= level.par ? 3 : next.moves <= level.par + 3 ? 2 : 1
        const payload: GameResultPayload = {
          title: `Seviye ${level.id} Tamamlandı!`,
          subtitle: `${level.name} • ${next.moves} hamle (Hedef: ${level.par}) • ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
          winner: 'win',
          score: Math.max(100, 1000 - Math.max(0, next.moves - level.par) * 80),
          levelCompleted: level.id,
        }
        setResult(payload)
        recordResult(payload)
      }
    },
    [level, recordResult, showToast, state, triggerCallout, triggerSparkles],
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
    resetRecord()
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
      showToast('Bu durumdan çözüm bulunamadı.', 'error')
      return
    }
    sfx.tap()
    setSelectedIdx(move.blockIndex)
    setHintMove(move)
    const blk = level.blocks[move.blockIndex]
    const label = blk.role === 'target' ? 'Mercan araç' : blk.role === 'key' ? 'Sarı anahtar blok' : `${blk.id} bloğu`
    const dirText =
      blk.axis === 'h'
        ? move.toPos > state.positions[move.blockIndex]
          ? 'sağa'
          : 'sola'
        : move.toPos > state.positions[move.blockIndex]
          ? 'aşağı'
          : 'yukarı'
    showToast(`İpucu: ${label} ${dirText} kaydırılmalı.`, 'info')
  }, [level, showToast, state.positions])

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
      commitMove({ blockIndex: selectedIdx, toPos: targetPos })
    },
    [commitMove, level, result, selectedIdx, state.positions],
  )

  const handleBlockPointerDown = (blockIndex: number, e: ReactPointerEvent<SVGGElement>) => {
    if (result) return
    e.stopPropagation()
    setSelectedIdx(blockIndex)
    const range = getValidRange(level, state.positions, blockIndex)
    const originPos = state.positions[blockIndex]
    ;(e.currentTarget as SVGGElement).setPointerCapture(e.pointerId)
    setDrag({
      blockIndex,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originPos,
      minPos: range.min,
      maxPos: range.max,
      currentFloatPos: originPos,
      moved: false,
    })
  }

  const handleBlockPointerMove = (e: ReactPointerEvent<SVGGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = SVG_W / rect.width
    const scaleY = SVG_H / rect.height
    const blk = level.blocks[drag.blockIndex]
    const deltaCells =
      blk.axis === 'h'
        ? ((e.clientX - drag.startClientX) * scaleX) / CELL
        : ((e.clientY - drag.startClientY) * scaleY) / CELL
    const clamped = Math.max(drag.minPos, Math.min(drag.maxPos, drag.originPos + deltaCells))
    setDrag((prev) =>
      prev
        ? {
            ...prev,
            currentFloatPos: clamped,
            moved: prev.moved || Math.abs(deltaCells) > 0.14,
          }
        : null,
    )
  }

  const handleBlockPointerUp = (e: ReactPointerEvent<SVGGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return
    const snapped = Math.round(drag.currentFloatPos)
    const blockIndex = drag.blockIndex
    const originPos = drag.originPos
    setDrag(null)
    if (snapped !== originPos) {
      commitMove({ blockIndex, toPos: snapped })
    } else {
      sfx.tap()
    }
  }

  const handleTrackCellClick = (cx: number, cy: number) => {
    if (result) return
    const blk = level.blocks[selectedIdx]
    const range = getValidRange(level, state.positions, selectedIdx)
    const cur = state.positions[selectedIdx]

    if (blk.axis === 'h' && cy === blk.y) {
      let targetPos = cur
      if (cx < cur) targetPos = cx
      else if (cx >= cur + blk.len) targetPos = cx - blk.len + 1
      if (targetPos !== cur && targetPos >= range.min && targetPos <= range.max) {
        commitMove({ blockIndex: selectedIdx, toPos: targetPos })
      }
    } else if (blk.axis === 'v' && cx === blk.x) {
      let targetPos = cur
      if (cy < cur) targetPos = cy
      else if (cy >= cur + blk.len) targetPos = cy - blk.len + 1
      if (targetPos !== cur && targetPos >= range.min && targetPos <= range.max) {
        commitMove({ blockIndex: selectedIdx, toPos: targetPos })
      }
    }
  }

  const selectedBlock = level.blocks[selectedIdx]
  const selectedRange = useMemo(
    () => getValidRange(level, state.positions, selectedIdx),
    [level, selectedIdx, state.positions],
  )

  const diffLabel =
    level.difficulty === 'kolay' ? 'Kolay' : level.difficulty === 'orta' ? 'Orta' : 'Zor'

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük Bulmaca • Seviye ${level.id}: ${level.name}`
          : `Seviye ${level.id}/${KAVSAK_LEVELS.length} • ${level.name} (${diffLabel})`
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

      {/* Status & Barrier Indicator */}
      <div className="status-bar">
        <div className="status-pill">
          <span>Hamle:</span>
          <span className="font-mono" style={{ color: '#C86414', fontWeight: 800 }}>
            {state.moves}
          </span>
          <span style={{ color: 'var(--text-soft)', fontSize: '0.78rem' }}>/ Par {level.par}</span>
        </div>

        <div
          className="status-pill"
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            background: barrierOpen ? '#DCFCE7' : '#FEE2E2',
            border: `1.5px solid ${barrierOpen ? '#22C55E' : '#F87171'}`,
            color: barrierOpen ? '#15803D' : '#B91C1C',
            fontSize: '0.78rem',
            fontWeight: 800,
          }}
        >
          {barrierOpen ? <LockOpen size={14} /> : <Lock size={14} />}
          <span>{barrierOpen ? 'Bariyer Açık' : 'Bariyer Kilitli'}</span>
        </div>
      </div>

      {/* Main 6x6 SVG Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 4 }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none' }}
            role="img"
            aria-label={`Kavşak Aç Seviye ${level.id} tahtası`}
          >
            <SvgTabletopDefs />

            {/* Recessed Board Background */}
            <rect
              x={PAD - 4}
              y={PAD - 4}
              width={BOARD_PX + 8}
              height={BOARD_PX + 8}
              rx={12}
              fill="#194f47"
              stroke="#FFD48F"
              strokeWidth={2.2}
              strokeOpacity={0.65}
            />

            {/* Exit Corridor Cutout on Row 2 */}
            <rect
              x={PAD + BOARD_PX - 2}
              y={PAD + EXIT_ROW * CELL + 2}
              width={EXIT_W + 10}
              height={CELL - 4}
              rx={6}
              fill={barrierOpen ? 'rgba(62, 180, 137, 0.28)' : 'rgba(224, 90, 71, 0.18)'}
              stroke={barrierOpen ? '#4ADE80' : '#FF7470'}
              strokeWidth={2}
              strokeDasharray={barrierOpen ? 'none' : '4 3'}
            />

            {/* Exit Row Lane Guide */}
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
                const isReachable =
                  (selectedBlock.axis === 'h' &&
                    cy === selectedBlock.y &&
                    cx >= selectedRange.min &&
                    cx < selectedRange.max + selectedBlock.len) ||
                  (selectedBlock.axis === 'v' &&
                    cx === selectedBlock.x &&
                    cy >= selectedRange.min &&
                    cy < selectedRange.max + selectedBlock.len)

                return (
                  <g key={`${cx}-${cy}`} onClick={() => handleTrackCellClick(cx, cy)}>
                    <rect
                      x={PAD + cx * CELL + 2}
                      y={PAD + cy * CELL + 2}
                      width={CELL - 4}
                      height={CELL - 4}
                      rx={7}
                      fill={isReachable ? 'rgba(255, 212, 143, 0.18)' : 'url(#glazed-board-cell)'}
                      stroke={isReachable ? 'rgba(255, 212, 143, 0.45)' : 'rgba(243, 232, 208, 0.1)'}
                      strokeWidth={1}
                    />
                  </g>
                )
              }),
            )}

            {/* Sensor Squares */}
            {level.sensors.map((sensor, idx) => {
              const active = isSensorActive(level, state.positions, sensor)
              const sx = PAD + sensor.x * CELL
              const sy = PAD + sensor.y * CELL
              return (
                <g key={`sensor-${idx}`} style={{ pointerEvents: 'none' }}>
                  <rect
                    x={sx + 4}
                    y={sy + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={9}
                    fill={active ? 'rgba(62, 180, 137, 0.34)' : 'rgba(255, 179, 0, 0.26)'}
                    stroke={active ? '#4ADE80' : '#FFD066'}
                    strokeWidth={2.2}
                    strokeDasharray="5 3"
                  />
                  <circle
                    cx={sx + CELL / 2}
                    cy={sy + CELL / 2}
                    r={12}
                    fill={active ? '#2ECC71' : '#FFB300'}
                    fillOpacity={0.35}
                  />
                  <text
                    x={sx + CELL / 2}
                    y={sy + CELL / 2 + 5}
                    textAnchor="middle"
                    fontSize={15}
                    fontWeight={800}
                    fill={active ? '#C6FFE9' : '#FFE39E'}
                  >
                    🔑
                  </text>
                </g>
              )
            })}

            {/* Exit Barrier Gate Visual */}
            <g>
              {barrierOpen ? (
                <g className="anim-pulse-target" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                  <path
                    d={`M ${PAD + BOARD_PX + 8} ${PAD + EXIT_ROW * CELL + CELL / 2 - 9} L ${PAD + BOARD_PX + 18} ${PAD + EXIT_ROW * CELL + CELL / 2} L ${PAD + BOARD_PX + 8} ${PAD + EXIT_ROW * CELL + CELL / 2 + 9}`}
                    fill="none"
                    stroke="#6CE5B6"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={`M ${PAD + BOARD_PX + 18} ${PAD + EXIT_ROW * CELL + CELL / 2 - 9} L ${PAD + BOARD_PX + 28} ${PAD + EXIT_ROW * CELL + CELL / 2} L ${PAD + BOARD_PX + 18} ${PAD + EXIT_ROW * CELL + CELL / 2 + 9}`}
                    fill="none"
                    stroke="#6CE5B6"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ) : (
                <>
                  <rect
                    x={PAD + BOARD_PX + 3}
                    y={PAD + EXIT_ROW * CELL + 5}
                    width={10}
                    height={CELL - 10}
                    rx={3}
                    fill="#FF5E5B"
                    stroke="#FFD066"
                    strokeWidth={1.6}
                  />
                  <line
                    x1={PAD + BOARD_PX + 3}
                    y1={PAD + EXIT_ROW * CELL + 15}
                    x2={PAD + BOARD_PX + 13}
                    y2={PAD + EXIT_ROW * CELL + 23}
                    stroke="#142B32"
                    strokeWidth={2.5}
                  />
                  <line
                    x1={PAD + BOARD_PX + 3}
                    y1={PAD + EXIT_ROW * CELL + 30}
                    x2={PAD + BOARD_PX + 13}
                    y2={PAD + EXIT_ROW * CELL + 38}
                    stroke="#142B32"
                    strokeWidth={2.5}
                  />
                  <text
                    x={PAD + BOARD_PX + 24}
                    y={PAD + EXIT_ROW * CELL + CELL / 2 + 5}
                    textAnchor="middle"
                    fontSize={13}
                    fill="#FFB5A8"
                  >
                    🔒
                  </text>
                </>
              )}
            </g>

            {/* Hint Target Ghost Overlay */}
            {hintMove && (() => {
              const blk = level.blocks[hintMove.blockIndex]
              const rect = getBlockCoords(blk, hintMove.toPos)
              return (
                <rect
                  x={PAD + rect.x * CELL + 4}
                  y={PAD + rect.y * CELL + 4}
                  width={rect.w * CELL - 8}
                  height={rect.h * CELL - 8}
                  rx={11}
                  fill="rgba(255, 224, 130, 0.22)"
                  stroke="#FFE082"
                  strokeWidth={2.6}
                  strokeDasharray="6 4"
                  className="anim-pulse-target"
                  style={{ pointerEvents: 'none', transformBox: 'fill-box', transformOrigin: 'center' }}
                />
              )
            })()}

            {/* Sliding Blocks (smooth piece-glide via translate) */}
            {level.blocks.map((blk, i) => {
              const isDragging = drag?.blockIndex === i
              const floatPos = isDragging ? drag.currentFloatPos : state.positions[i]
              const bx = PAD + (blk.axis === 'h' ? floatPos : blk.x) * CELL + 4
              const by = PAD + (blk.axis === 'v' ? floatPos : blk.y) * CELL + 4
              const bw = (blk.axis === 'h' ? blk.len : 1) * CELL - 8
              const bh = (blk.axis === 'v' ? blk.len : 1) * CELL - 8
              const team = TEAM_COLORS[blk.colorIndex % TEAM_COLORS.length]
              const fillUrl = settings.colorblindPatterns
                ? `url(#${team.patternId})`
                : `url(#${GRAD_IDS[blk.colorIndex % GRAD_IDS.length]})`
              const isSelected = selectedIdx === i
              const isHinted = hintMove?.blockIndex === i

              return (
                <g
                  key={blk.id}
                  transform={`translate(${bx}, ${by})`}
                  className={isDragging ? undefined : 'piece-glide'}
                  onPointerDown={(e) => handleBlockPointerDown(i, e)}
                  onPointerMove={handleBlockPointerMove}
                  onPointerUp={handleBlockPointerUp}
                  onPointerCancel={handleBlockPointerUp}
                  style={{
                    transform: `translate(${bx}px, ${by}px)`,
                    cursor: isDragging ? 'grabbing' : 'grab',
                  }}
                >
                  <g
                    className={
                      isSelected && !isDragging
                        ? 'piece-selected'
                        : isHinted
                          ? 'anim-pulse-target'
                          : undefined
                    }
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    filter={isSelected ? undefined : 'url(#piece-shadow)'}
                  >
                    <rect
                      x={0}
                      y={0}
                      width={bw}
                      height={bh}
                      rx={11}
                      fill={fillUrl}
                      stroke={isHinted ? '#FFE082' : isSelected ? '#FFFDF7' : team.stroke}
                      strokeWidth={isSelected || isHinted ? 2.8 : 1.6}
                    />

                    {/* Subtle Top Gloss */}
                    <rect
                      x={3}
                      y={3}
                      width={bw - 6}
                      height={Math.min(12, bh / 3)}
                      rx={6}
                      fill="#FFFFFF"
                      fillOpacity={0.22}
                    />

                    {/* Target Car Details */}
                    {blk.role === 'target' && (
                      <g style={{ pointerEvents: 'none' }}>
                        <rect
                          x={bw - 26}
                          y={9}
                          width={14}
                          height={bh - 18}
                          rx={4}
                          fill="#142B32"
                          fillOpacity={0.48}
                        />
                        <rect
                          x={10}
                          y={10}
                          width={9}
                          height={bh - 20}
                          rx={3}
                          fill="#142B32"
                          fillOpacity={0.28}
                        />
                        <circle cx={bw - 5} cy={11} r={3.2} fill="#FFF2A6" />
                        <circle cx={bw - 5} cy={bh - 11} r={3.2} fill="#FFF2A6" />
                        <text
                          x={bw * 0.42}
                          y={bh / 2 + 5}
                          textAnchor="middle"
                          fontSize={14}
                          fontWeight={800}
                          fill="#FFFDF7"
                        >
                          ◆
                        </text>
                      </g>
                    )}

                    {/* Key Block Details */}
                    {blk.role === 'key' && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={bw / 2}
                          cy={bh / 2}
                          r={13}
                          fill="#142B32"
                          fillOpacity={0.28}
                        />
                        <text
                          x={bw / 2}
                          y={bh / 2 + 5}
                          textAnchor="middle"
                          fontSize={14}
                          fontWeight={800}
                          fill="#FFFDF7"
                        >
                          🔑
                        </text>
                      </g>
                    )}

                    {/* Blocker Axis Direction Cues */}
                    {blk.role === 'blocker' && (
                      <g style={{ pointerEvents: 'none' }}>
                        <text
                          x={bw / 2}
                          y={bh / 2 + 5}
                          textAnchor="middle"
                          fontSize={13}
                          fontWeight={800}
                          fill={blk.colorIndex === 0 ? '#142B32' : '#FFFDF7'}
                          fillOpacity={0.88}
                        >
                          {blk.axis === 'h' ? '◀ ▶' : '▲'}
                        </text>
                        {blk.axis === 'v' && (
                          <text
                            x={bw / 2}
                            y={bh - 10}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={800}
                            fill={blk.colorIndex === 0 ? '#142B32' : '#FFFDF7'}
                            fillOpacity={0.8}
                          >
                            ▼
                          </text>
                        )}
                      </g>
                    )}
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

      {/* Tactile Nudge & Hint Bar */}
      <div className="control-bar">
        <div className="control-group">
          {selectedBlock.axis === 'h' ? (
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

        <button type="button" className="btn btn-sm btn-oak" onClick={handleHint}>
          <Lightbulb size={15} /> İpucu
        </button>
      </div>

      {/* Sensor Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: '0.78rem',
          fontWeight: 700,
          color: 'var(--text-soft)',
          padding: '2px 4px',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <KeyRound size={14} color="#D97706" />
          Sarı anahtar bloğu 🔑 sensöre getir → kapı açılır.
        </span>
        {levelIdx < KAVSAK_LEVELS.length - 1 && solvedIds.has(level.id) && !isDaily && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx + 1)
            }}
          >
            Sonraki Seviye
          </button>
        )}
      </div>

      {/* Level Selector Strip */}
      {!isDaily && (
        <div className="control-bar" style={{ paddingTop: 2 }}>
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
            {KAVSAK_LEVELS.map((lv, idx) => (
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
            disabled={levelIdx === KAVSAK_LEVELS.length - 1}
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
