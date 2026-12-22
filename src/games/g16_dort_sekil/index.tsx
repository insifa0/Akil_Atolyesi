import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  BOARD_SIZE,
  SHAPES,
  SHAPE_LABELS,
  applyMove,
  chooseBotMove,
  createInitialState,
  fromIndex,
  getConflictingOpponentCells,
  isValidMove,
  toIndex,
} from './rules'
import type { Player, QuantikShape, QuantikState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

interface SavedQuantik {
  state: QuantikState
  history: QuantikState[]
  mode: PlayMode
}

const CELL = 76
const ZONE_GAP = 10
const PAD = 16
const SVG_SIZE = PAD * 2 + CELL * BOARD_SIZE + ZONE_GAP

function cellPos(row: number, col: number): { x: number; y: number } {
  return {
    x: PAD + col * CELL + (col >= 2 ? ZONE_GAP : 0),
    y: PAD + row * CELL + (row >= 2 ? ZONE_GAP : 0),
  }
}

interface ShapeGlyphProps {
  shape: QuantikShape
  owner: Player
  cx: number
  cy: number
  scale?: number
  colorblind: boolean
  highlighted?: boolean
  conflict?: boolean
}

function QuantikShapeGlyph({
  shape,
  owner,
  cx,
  cy,
  scale = 1,
  colorblind,
  highlighted = false,
  conflict = false,
}: ShapeGlyphProps) {
  const fill = colorblind
    ? owner === 1
      ? 'url(#pat-ivory)'
      : 'url(#pat-coral)'
    : owner === 1
      ? 'url(#grad-ivory)'
      : 'url(#grad-coral)'
  const stroke = conflict
    ? '#FF5C4D'
    : highlighted
      ? '#FFD166'
      : owner === 1
        ? '#6D5A3F'
        : '#5E1E15'
  const sw = conflict || highlighted ? 3.2 * scale : 2 * scale
  const detailStroke = owner === 1 ? '#6D5A3F' : '#FFD9D2'

  return (
    <g filter="url(#piece-shadow)">
      {shape === 'sphere' && (
        <g>
          <circle cx={cx} cy={cy} r={24 * scale} fill={fill} stroke={stroke} strokeWidth={sw} />
          <ellipse
            cx={cx - 6 * scale}
            cy={cy - 7 * scale}
            rx={7 * scale}
            ry={4.5 * scale}
            transform={`rotate(-25 ${cx - 6 * scale} ${cy - 7 * scale})`}
            fill="#FFFFFF"
            opacity={owner === 1 ? 0.55 : 0.34}
          />
        </g>
      )}

      {shape === 'cylinder' && (
        <g>
          {/* Octagonal / stepped cylinder silhouette with distinct inner ring */}
          <circle cx={cx} cy={cy} r={23 * scale} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle
            cx={cx}
            cy={cy}
            r={13.5 * scale}
            fill="none"
            stroke={detailStroke}
            strokeWidth={2.4 * scale}
          />
          <circle cx={cx} cy={cy} r={4.5 * scale} fill={detailStroke} opacity={0.75} />
        </g>
      )}

      {shape === 'cube' && (
        <g>
          <rect
            x={cx - 21 * scale}
            y={cy - 21 * scale}
            width={42 * scale}
            height={42 * scale}
            rx={6 * scale}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={cx - 12 * scale}
            y={cy - 12 * scale}
            width={24 * scale}
            height={24 * scale}
            rx={3 * scale}
            fill="none"
            stroke={detailStroke}
            strokeWidth={1.6 * scale}
            opacity={0.7}
          />
        </g>
      )}

      {shape === 'cone' && (
        <g>
          <polygon
            points={`${cx},${cy - 25 * scale} ${cx + 24 * scale},${cy + 19 * scale} ${cx - 24 * scale},${cy + 19 * scale}`}
            strokeLinejoin="round"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <circle cx={cx} cy={cy + 3 * scale} r={4.2 * scale} fill={detailStroke} opacity={0.85} />
        </g>
      )}
    </g>
  )
}

export default function DortSekilGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedQuantik>(meta.id), [meta.id])

  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<QuantikState>(
    () => initialSaved?.state ?? createInitialState(),
  )
  const [history, setHistory] = useState<QuantikState[]>(() => initialSaved?.history ?? [])
  const [selectedShape, setSelectedShape] = useState<QuantikShape>('sphere')
  const [hoverCell, setHoverCell] = useState<number | null>(null)
  const [conflictCells, setConflictCells] = useState<number[]>([])
  const [conflictSeq, setConflictSeq] = useState(0)
  const [callout, setCallout] = useState<{ key: number; text: string } | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)
  const conflictTimerRef = useRef<number | null>(null)
  const calloutTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  const showErrorCallout = useCallback((text: string) => {
    setCallout({ key: Date.now() + Math.random(), text })
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current)
    calloutTimerRef.current = window.setTimeout(() => setCallout(null), 1050)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (conflictTimerRef.current !== null) window.clearTimeout(conflictTimerRef.current)
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current)
    }
  }, [])

  const activeInv = state.inventory[state.currentPlayer]
  const effectiveShape: QuantikShape =
    activeInv[selectedShape] > 0
      ? selectedShape
      : (SHAPES.find((s) => activeInv[s] > 0) ?? selectedShape)

  // Persist active game
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedQuantik>(meta.id, { state, history: history.slice(-24), mode })
    }
  }, [state, history, mode, meta.id])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  // Record finish
  useEffect(() => {
    if (state.winner === null) {
      recordedRef.current = false
      return
    }
    if (recordedRef.current) return
    recordedRef.current = true

    const reasonText =
      state.winReason === 'noMoves'
        ? 'Rakibin oynayacak hiçbir yasal hamlesi kalmadı!'
        : '4 farklı şekil (Küre, Silindir, Küp, Koni) tamamlandı!'

    let payload: GameResultPayload
    if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
        subtitle: reasonText,
        winner: 'p1',
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
        subtitle: reasonText,
        winner: mode === 'bot' ? 'lose' : 'p2',
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, state.winReason, mode, names.p1, names.p2, recordResult])

  const commitMove = useCallback((index: number, shape: QuantikShape) => {
    if (!isValidMove(state, index, shape)) return
    const next = applyMove(state, index, shape)
    setHistory((h) => [...h, state])
    setState(next)
    sfx.place()
    setConflictCells([])
  }, [state])

  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const move = chooseBotMove(state)
      if (move) {
        commitMove(move.index, move.shape)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, settings.reducedMotion, commitMove])

  const handleCellClick = (index: number) => {
    if (isBotTurn || state.winner !== null) return
    if (state.board[index] !== null) {
      sfx.invalid()
      showToast('Bu kare zaten dolu.', 'error')
      return
    }
    if (state.inventory[state.currentPlayer][effectiveShape] <= 0) {
      sfx.invalid()
      showToast(`Elinde ${SHAPE_LABELS[effectiveShape]} kalmadı.`, 'error')
      return
    }

    const conflicts = getConflictingOpponentCells(
      state.board,
      index,
      state.currentPlayer,
      effectiveShape,
    )
    if (conflicts.length > 0) {
      sfx.invalid()
      setConflictCells(conflicts)
      setConflictSeq((s) => s + 1)
      showErrorCallout('Aynı şekil var!')
      if (conflictTimerRef.current !== null) window.clearTimeout(conflictTimerRef.current)
      conflictTimerRef.current = window.setTimeout(() => setConflictCells([]), 1500)
      showToast(
        `Yasaklı kare! Rakibin ${SHAPE_LABELS[effectiveShape]} taşı aynı satır, sütun veya 2×2 bölgede.`,
        'error',
      )
      return
    }

    commitMove(index, effectiveShape)
  }

  const handleUndo = () => {
    if (isBotTurn) return
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.currentPlayer === 1)
    if (targetIdx < 0) return
    setState(history[targetIdx])
    setHistory(history.slice(0, targetIdx))
    setConflictCells([])
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState())
    setHistory([])
    setSelectedShape('sphere')
    setHoverCell(null)
    setConflictCells([])
    setResultModal(null)
    recordedRef.current = false
    resetRecord()
  }

  const winSet = useMemo(() => new Set(state.winningGroup), [state.winningGroup])
  const conflictSet = useMemo(() => new Set(conflictCells), [conflictCells])

  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen (Fildişi)' : names.p1
  const p2Name = mode === 'bot' ? 'Bot (Mercan)' : names.p2

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle="4×4 • 4 Bölge • 4 Farklı Şekil"
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart(mode)}
      onBack={onBack}
      toast={toast}
      result={resultModal}
      onDismissResult={() => setResultModal(null)}
    >
      {callout && <FloatingCallout key={callout.key} text={callout.text} tone="error" />}

      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'bot') {
                sfx.tap()
                handleRestart('bot')
              }
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'pvp') {
                sfx.tap()
                handleRestart('pvp')
              }
            }}
          >
            2 Kişi
          </button>
        </div>

        <span className="font-mono" style={{ fontSize: '0.82rem', color: 'var(--oak-deep)', fontWeight: 800 }}>
          Seçili: {SHAPE_LABELS[effectiveShape]}
        </span>
      </div>

      <div className="status-bar">
        <div className="status-pill">
          <span
            className="turn-dot"
            style={{
              backgroundColor:
                (state.winner ?? state.currentPlayer) === 1
                  ? TEAM_COLORS[0].hex
                  : TEAM_COLORS[1].hex,
            }}
          />
          <span>
            {state.winner === 1
              ? `${p1Name} Kazandı`
              : state.winner === 2
                ? `${p2Name} Kazandı`
                : isBotTurn
                  ? 'Bot düşünüyor…'
                  : `Sıra: ${state.currentPlayer === 1 ? p1Name : p2Name}`}
          </span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-soft)', fontWeight: 700 }}>
          Hamle #{state.moveCount}
        </span>
      </div>

      {/* 4x4 Board with 4 clear 2x2 Zones */}
      <div className="oak-frame">
        <div className="felt-surface board-stage">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block' }}
            role="grid"
            aria-label="Dört Şekil 4x4 Quantik Tahtası"
            onPointerLeave={() => setHoverCell(null)}
          >
            <SvgTabletopDefs />

            {/* 4 Zone Backdrop Cards */}
            {[0, 1, 2, 3].map((z) => {
              const zr = Math.floor(z / 2)
              const zc = z % 2
              const zx = PAD + zc * (CELL * 2 + ZONE_GAP) - 3
              const zy = PAD + zr * (CELL * 2 + ZONE_GAP) - 3
              return (
                <rect
                  key={`zone-${z}`}
                  x={zx}
                  y={zy}
                  width={CELL * 2 + 6}
                  height={CELL * 2 + 6}
                  rx={14}
                  fill="rgba(14, 78, 69, 0.56)"
                  stroke="rgba(255, 232, 179, 0.55)"
                  strokeWidth={2}
                />
              )
            })}

            {/* 16 Cells */}
            {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, idx) => {
              const { row, col } = fromIndex(idx)
              const { x, y } = cellPos(row, col)
              const cx = x + CELL / 2
              const cy = y + CELL / 2
              const piece = state.board[idx]
              const isWin = winSet.has(idx)
              const isConflict = conflictSet.has(idx)
              const isLast = state.lastMove === idx
              const isEmpty = piece === null

              const forbiddenForSelected =
                !isBotTurn &&
                state.winner === null &&
                isEmpty &&
                activeInv[effectiveShape] > 0 &&
                getConflictingOpponentCells(state.board, idx, state.currentPlayer, effectiveShape)
                  .length > 0

              const canPlaceHere =
                !isBotTurn &&
                state.winner === null &&
                isEmpty &&
                activeInv[effectiveShape] > 0 &&
                !forbiddenForSelected

              return (
                <g
                  key={`cell-${toIndex(row, col)}`}
                  onPointerEnter={() => setHoverCell(idx)}
                  onClick={() => handleCellClick(idx)}
                  style={{
                    cursor:
                      !isBotTurn && state.winner === null && isEmpty ? 'pointer' : 'default',
                  }}
                >
                  <rect
                    x={x + 4}
                    y={y + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={11}
                    fill={
                      isConflict
                        ? 'rgba(239, 68, 68, 0.36)'
                        : isWin
                          ? 'rgba(255, 209, 102, 0.34)'
                          : forbiddenForSelected
                            ? 'rgba(239, 68, 68, 0.16)'
                            : canPlaceHere && hoverCell === idx
                              ? 'rgba(255, 243, 209, 0.34)'
                              : 'rgba(255, 252, 244, 0.12)'
                    }
                    stroke={
                      isConflict
                        ? '#FF5E5B'
                        : isWin
                          ? '#FFB300'
                          : isLast
                            ? '#FFE082'
                            : forbiddenForSelected
                              ? 'rgba(255, 138, 128, 0.65)'
                              : canPlaceHere
                                ? 'rgba(255, 232, 179, 0.68)'
                                : 'rgba(255, 236, 194, 0.28)'
                    }
                    strokeWidth={isConflict || isWin ? 2.8 : isLast ? 2.2 : 1.4}
                    strokeDasharray={forbiddenForSelected ? '4 3' : undefined}
                  />

                  {/* Pulsing legal target dot */}
                  {canPlaceHere && hoverCell !== idx && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={7}
                      fill="#FFE082"
                      opacity={0.7}
                      className="anim-pulse-target"
                      pointerEvents="none"
                    />
                  )}

                  {/* Subtle forbidden X mark */}
                  {forbiddenForSelected && (
                    <text
                      x={cx}
                      y={cy + 6}
                      textAnchor="middle"
                      fontSize="16"
                      fontWeight="800"
                      fill="#FFD2CC"
                      opacity={0.78}
                      pointerEvents="none"
                    >
                      ✕
                    </text>
                  )}

                  {/* Hover ghost */}
                  {canPlaceHere && hoverCell === idx && (
                    <g opacity={0.5} pointerEvents="none">
                      <QuantikShapeGlyph
                        shape={effectiveShape}
                        owner={state.currentPlayer}
                        cx={cx}
                        cy={cy}
                        scale={0.94}
                        colorblind={settings.colorblindPatterns}
                      />
                    </g>
                  )}

                  {/* Placed Piece */}
                  {piece !== null && (
                    <g
                      key={isConflict ? `piece-${idx}-shake-${conflictSeq}` : `piece-${idx}`}
                      className={
                        isConflict
                          ? 'anim-shake'
                          : isLast
                            ? 'piece-normal anim-pop'
                            : 'piece-normal'
                      }
                    >
                      <QuantikShapeGlyph
                        shape={piece.shape}
                        owner={piece.owner}
                        cx={cx}
                        cy={cy}
                        scale={0.96}
                        colorblind={settings.colorblindPatterns}
                        highlighted={isWin}
                        conflict={isConflict}
                      />
                      {isConflict && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={30}
                          fill="none"
                          stroke="#FF5E5B"
                          strokeWidth={3.2}
                          strokeDasharray="6 4"
                        />
                      )}
                    </g>
                  )}
                </g>
              )
            })}

            {/* Sparkle burst on newly placed piece */}
            {state.lastMove !== null && state.moveCount > 0 && (() => {
              const { row, col } = fromIndex(state.lastMove)
              const { x, y } = cellPos(row, col)
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastMove}`}
                  x={x + CELL / 2}
                  y={y + CELL / 2}
                  color="#FFB300"
                  radius={25}
                />
              )
            })()}
          </svg>
        </div>
      </div>

      {/* Shape Reserve Selector */}
      <div
        style={{
          padding: '12px',
          borderRadius: 18,
          background: '#FFFFFF',
          border: '2px solid #EFE0C9',
          boxShadow: '0 6px 14px rgba(130, 82, 24, 0.1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
            fontSize: '0.8rem',
            fontWeight: 700,
            color: 'var(--text-main)',
          }}
        >
          <span>
            {state.currentPlayer === 1 ? p1Name : p2Name} — Şekil Seç:
          </span>
          <span className="font-mono" style={{ color: 'var(--oak-deep)', fontWeight: 800 }}>
            Rakip kalan:{' '}
            {SHAPES.reduce((acc, s) => acc + state.inventory[state.currentPlayer === 1 ? 2 : 1][s], 0)}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {SHAPES.map((shape) => {
            const count = activeInv[shape]
            const isSelected = effectiveShape === shape && count > 0
            const disabled = count <= 0 || isBotTurn || state.winner !== null

            return (
              <button
                key={shape}
                type="button"
                disabled={disabled}
                onClick={() => {
                  sfx.tap()
                  setSelectedShape(shape)
                  setConflictCells([])
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: '8px 4px',
                  borderRadius: 14,
                  border: isSelected
                    ? '2.5px solid #FFB300'
                    : '2px solid #EBD7BA',
                  background: isSelected ? '#FFF3D1' : '#FFFDF8',
                  boxShadow: isSelected
                    ? '0 3px 0 #D98A00'
                    : '0 2px 0 #DFC7A4',
                  color: 'var(--text-main)',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: count > 0 ? 1 : 0.35,
                }}
              >
                <svg viewBox="0 0 64 64" width={38} height={38} style={{ overflow: 'visible' }}>
                  <SvgTabletopDefs />
                  <g className={isSelected ? 'piece-selected' : undefined}>
                    <QuantikShapeGlyph
                      shape={shape}
                      owner={state.currentPlayer}
                      cx={32}
                      cy={32}
                      scale={0.92}
                      colorblind={settings.colorblindPatterns}
                    />
                  </g>
                </svg>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {SHAPE_LABELS[shape]}
                </span>
                <span
                  className="font-mono"
                  style={{ fontSize: '0.74rem', color: 'var(--oak-deep)', fontWeight: 800 }}
                >
                  ×{count}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </GameFrame>
  )
}
