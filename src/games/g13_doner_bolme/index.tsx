import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  canPlace,
  chooseBotRotation,
  chooseBotTurn,
  createInitialState,
  placeStone,
  rotateQuadrant,
  toIndex,
} from './rules'
import type { PentagoState, Quadrant, RotateDir } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

interface SavedPentago {
  state: PentagoState
  history: PentagoState[]
  mode: PlayMode
}

const CELL = 52
const QUAD_SIZE = CELL * 3
const GAP = 14
const PAD = 14
const SVG_SIZE = PAD * 2 + QUAD_SIZE * 2 + GAP

const QUAD_LABELS: readonly string[] = ['Sol Üst', 'Sağ Üst', 'Sol Alt', 'Sağ Alt']

function quadOrigin(q: Quadrant): { x: number; y: number } {
  const qr = Math.floor(q / 2)
  const qc = q % 2
  return {
    x: PAD + qc * (QUAD_SIZE + GAP),
    y: PAD + qr * (QUAD_SIZE + GAP),
  }
}

export default function DonerBolmeGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedPentago>(meta.id), [meta.id])

  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<PentagoState>(
    () => initialSaved?.state ?? createInitialState(),
  )
  const [history, setHistory] = useState<PentagoState[]>(() => initialSaved?.history ?? [])
  const [selectedQuad, setSelectedQuad] = useState<Quadrant>(0)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)
  const [spinningQuad, setSpinningQuad] = useState<{ quadrant: Quadrant; deg: number } | null>(
    null,
  )

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)
  const spinTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current)
    }
  }, [])

  const triggerRotate = useCallback(
    (quadrant: Quadrant, direction: RotateDir) => {
      if (settings.reducedMotion) {
        const next = rotateQuadrant(state, quadrant, direction)
        if (next !== state) sfx.slide()
        setState(next)
        return
      }
      sfx.slide()
      setSpinningQuad({ quadrant, deg: direction === 'cw' ? 90 : -90 })
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current)
      spinTimerRef.current = window.setTimeout(() => {
        spinTimerRef.current = null
        setSpinningQuad(null)
        setState((prev) => rotateQuadrant(prev, quadrant, direction))
      }, 280)
    },
    [state, settings.reducedMotion],
  )

  // Persist active match
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedPentago>(meta.id, { state, history: history.slice(-24), mode })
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

    let payload: GameResultPayload
    if (state.winner === 'draw') {
      sfx.turn()
      payload = {
        title: 'Berabere!',
        subtitle:
          state.winningCells.length >= 10
            ? 'Dönüşte her iki taraf aynı anda beşli kurdu!'
            : 'Tüm kareler doldu, kazanan çıkmadı.',
        winner: 'draw',
      }
    } else if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
        subtitle: '5 taşlık kesintisiz hat oluşturuldu.',
        winner: 'p1',
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
        subtitle:
          mode === 'bot' ? 'Bot dönen bölmelerle beşli kurdu.' : `${names.p2} beşli kurdu.`,
        winner: mode === 'bot' ? 'lose' : 'p2',
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, state.winningCells.length, mode, names.p1, names.p2, recordResult])

  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2

  // Bot execution: step 1 place, then short beat, step 2 rotate
  const botPlanRef = useRef<{ quadrant: Quadrant; direction: RotateDir } | null>(null)

  useEffect(() => {
    if (!isBotTurn) {
      botPlanRef.current = null
      return
    }
    if (spinningQuad !== null) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850

    if (state.phase === 'place') {
      const timer = window.setTimeout(() => {
        const turn = chooseBotTurn(state)
        if (!turn) return
        botPlanRef.current = { quadrant: turn.quadrant, direction: turn.direction }
        const next = placeStone(state, turn.placeIndex)
        if (next === state) return
        setHistory((h) => [...h, state])
        setState(next)
        sfx.place()
      }, delay)
      return () => window.clearTimeout(timer)
    }

    // Bot rotate phase
    const timer = window.setTimeout(() => {
      const plan = botPlanRef.current ?? chooseBotRotation(state)
      botPlanRef.current = null
      if (!plan) return
      triggerRotate(plan.quadrant, plan.direction)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, settings.reducedMotion, settings.teacherMode, spinningQuad, triggerRotate])

  const handleCellClick = (index: number, quad: Quadrant) => {
    if (isBotTurn || state.winner !== null || spinningQuad !== null) return
    if (state.phase === 'rotate') {
      sfx.tap()
      setSelectedQuad(quad)
      return
    }
    if (!canPlace(state, index)) {
      sfx.invalid()
      showToast('Bu kare dolu, boş bir kare seç.', 'error')
      return
    }
    setHistory((h) => [...h, state])
    const next = placeStone(state, index)
    sfx.place()
    setSelectedQuad(quad)
    setState(next)
  }

  const handleRotate = (quadrant: Quadrant, direction: RotateDir) => {
    if (isBotTurn || state.winner !== null || state.phase !== 'rotate' || spinningQuad !== null)
      return
    triggerRotate(quadrant, direction)
  }

  const handleUndo = () => {
    if (history.length === 0 || isBotTurn || spinningQuad !== null) return
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && !(history[targetIdx].currentPlayer === 1 && history[targetIdx].phase === 'place')) {
        targetIdx--
      }
    }
    setState(history[targetIdx])
    setHistory(history.slice(0, targetIdx))
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode) => {
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current)
      spinTimerRef.current = null
    }
    setSpinningQuad(null)
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState())
    setHistory([])
    setSelectedQuad(0)
    setHoverIdx(null)
    setResultModal(null)
    recordedRef.current = false
    resetRecord()
  }

  const winSet = useMemo(() => new Set(state.winningCells), [state.winningCells])
  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen (Fildişi)' : names.p1
  const p2Name = mode === 'bot' ? 'Bot (Mercan)' : names.p2
  const activeName = state.currentPlayer === 1 ? p1Name : p2Name

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle="6×6 • 4 Döner 3×3 Bölme"
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart(mode)}
      onBack={onBack}
      toast={toast}
      result={resultModal}
      onDismissResult={() => setResultModal(null)}
    >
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

        <span
          className="font-mono"
          style={{
            fontSize: '0.8rem',
            color: state.phase === 'rotate' ? '#B45309' : 'var(--oak-deep)',
            fontWeight: 800,
          }}
        >
          {state.winner
            ? 'Oyun Bitti'
            : state.phase === 'place'
              ? 'Adım 1/2: Taş Koy'
              : 'Adım 2/2: Bölme Döndür'}
        </span>
      </div>

      <div className="status-bar">
        <div className="status-pill">
          <span
            className="turn-dot"
            style={{
              backgroundColor:
                state.winner === 'draw'
                  ? '#CBA675'
                  : (state.winner ?? state.currentPlayer) === 1
                    ? TEAM_COLORS[0].hex
                    : TEAM_COLORS[1].hex,
            }}
          />
          <span>
            {state.winner === 'draw'
              ? 'Berabere'
              : state.winner === 1
                ? `${p1Name} Kazandı`
                : state.winner === 2
                  ? `${p2Name} Kazandı`
                  : isBotTurn
                    ? state.phase === 'place'
                      ? 'Bot taş yerleştiriyor…'
                      : 'Bot bölmeyi döndürüyor…'
                    : state.phase === 'place'
                      ? `${activeName}: Boş kareye taş koy`
                      : `${activeName}: Bir 3×3 bölmeyi 90° döndür`}
          </span>
        </div>
      </div>

      {/* 4x 3x3 Quadrant Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', overflow: 'visible' }}
            role="grid"
            aria-label="Döner Bölme 6x6 Pentago Tahtası"
            onPointerLeave={() => setHoverIdx(null)}
          >
            <SvgTabletopDefs />

            {([0, 1, 2, 3] as const).map((q) => {
              const { x: qx, y: qy } = quadOrigin(q)
              const quadCenterX = qx + QUAD_SIZE / 2
              const quadCenterY = qy + QUAD_SIZE / 2
              const r0 = Math.floor(q / 2) * 3
              const c0 = (q % 2) * 3
              const isRotatePhase =
                state.phase === 'rotate' && !isBotTurn && state.winner === null && spinningQuad === null
              const isSelected = isRotatePhase && selectedQuad === q
              const wasLastRotated =
                state.lastRotation !== null &&
                state.lastRotation.quadrant === q &&
                state.phase === 'place'
              const isSpinning = spinningQuad?.quadrant === q

              return (
                <g
                  key={`quad-${q}`}
                  style={{
                    transformOrigin: `${quadCenterX}px ${quadCenterY}px`,
                    transform: isSpinning ? `rotate(${spinningQuad.deg}deg)` : 'rotate(0deg)',
                    transition: isSpinning
                      ? 'transform 280ms cubic-bezier(0.34, 1.45, 0.64, 1)'
                      : 'none',
                  }}
                >
                  {/* 3x3 Quadrant Tray */}
                  <rect
                    x={qx}
                    y={qy}
                    width={QUAD_SIZE}
                    height={QUAD_SIZE}
                    rx={14}
                    fill="#146357"
                    stroke={
                      isSpinning || isSelected
                        ? '#FFB300'
                        : wasLastRotated
                          ? '#7EE4BD'
                          : isRotatePhase
                            ? '#FFE082'
                            : 'rgba(255, 236, 194, 0.5)'
                    }
                    strokeWidth={isSpinning || isSelected ? 3.5 : 2.2}
                  />

                  {/* 9 Cells inside Quadrant */}
                  {Array.from({ length: 3 }, (_, lr) =>
                    Array.from({ length: 3 }, (__, lc) => {
                      const r = r0 + lr
                      const c = c0 + lc
                      const idx = toIndex(r, c)
                      const cx = qx + lc * CELL + CELL / 2
                      const cy = qy + lr * CELL + CELL / 2
                      const cell = state.board[idx]
                      const isWin = winSet.has(idx)
                      const isLast = state.lastPlaced === idx
                      const isFreshPlace = isLast && state.phase === 'rotate'
                      const canClickCell =
                        !isBotTurn &&
                        state.winner === null &&
                        state.phase === 'place' &&
                        spinningQuad === null &&
                        cell === 0

                      return (
                        <g
                          key={`cell-${idx}`}
                          onPointerEnter={() => setHoverIdx(idx)}
                          onClick={() => handleCellClick(idx, q)}
                          style={{
                            cursor: canClickCell || isRotatePhase ? 'pointer' : 'default',
                          }}
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={19}
                            fill="#0C453C"
                            stroke={
                              canClickCell && hoverIdx === idx
                                ? '#FFB300'
                                : 'rgba(255, 236, 194, 0.28)'
                            }
                            strokeWidth={canClickCell && hoverIdx === idx ? 2.4 : 1.3}
                          />

                          {canClickCell && hoverIdx === idx && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={16}
                              fill={
                                state.currentPlayer === 1 ? 'url(#grad-ivory)' : 'url(#grad-coral)'
                              }
                              opacity={0.48}
                              pointerEvents="none"
                            />
                          )}

                          {cell !== 0 && (
                            <g
                              className={isFreshPlace ? 'piece-normal anim-pop' : 'piece-normal'}
                              filter="url(#piece-shadow)"
                            >
                              <circle
                                cx={cx}
                                cy={cy}
                                r={17.5}
                                fill={
                                  settings.colorblindPatterns
                                    ? cell === 1
                                      ? 'url(#pat-ivory)'
                                      : 'url(#pat-coral)'
                                    : cell === 1
                                      ? 'url(#grad-ivory)'
                                      : 'url(#grad-coral)'
                                }
                                stroke={isWin ? '#FFB300' : cell === 1 ? '#7D6A4E' : '#6E251B'}
                                strokeWidth={isWin ? 3.5 : 1.6}
                              />
                              {settings.colorblindPatterns && (
                                <text
                                  x={cx}
                                  y={cy + 4.5}
                                  textAnchor="middle"
                                  fontSize="13"
                                  fontWeight="700"
                                  fill={cell === 1 ? '#5A4A32' : '#FFF4EE'}
                                  pointerEvents="none"
                                >
                                  {cell === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                                </text>
                              )}
                              {isLast && !isWin && (
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r={8.5}
                                  fill="none"
                                  stroke="#FFB300"
                                  strokeWidth={2.4}
                                />
                              )}
                            </g>
                          )}
                        </g>
                      )
                    }),
                  )}

                  {/* Quick playful on-quadrant rotation overlay buttons during rotate phase */}
                  {isRotatePhase && (
                    <g>
                      {/* CCW button */}
                      <g
                        className="anim-pulse-target"
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRotate(q, 'ccw')
                        }}
                      >
                        <circle
                          cx={qx + 34}
                          cy={qy + QUAD_SIZE / 2}
                          r={21}
                          fill="#FFB300"
                          stroke="#FFFDF7"
                          strokeWidth={3}
                          filter="url(#piece-shadow)"
                        />
                        <text
                          x={qx + 34}
                          y={qy + QUAD_SIZE / 2 + 7}
                          textAnchor="middle"
                          fontSize="22"
                          fontWeight="900"
                          fill="#3D2200"
                          pointerEvents="none"
                        >
                          ↺
                        </text>
                      </g>
                      {/* CW button */}
                      <g
                        className="anim-pulse-target"
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRotate(q, 'cw')
                        }}
                      >
                        <circle
                          cx={qx + QUAD_SIZE - 34}
                          cy={qy + QUAD_SIZE / 2}
                          r={21}
                          fill="#29B6F6"
                          stroke="#FFFDF7"
                          strokeWidth={3}
                          filter="url(#piece-shadow)"
                        />
                        <text
                          x={qx + QUAD_SIZE - 34}
                          y={qy + QUAD_SIZE / 2 + 7}
                          textAnchor="middle"
                          fontSize="22"
                          fontWeight="900"
                          fill="#FFFFFF"
                          pointerEvents="none"
                        >
                          ↻
                        </text>
                      </g>
                    </g>
                  )}
                </g>
              )
            })}

            {/* Sparkle burst on newly placed stone */}
            {state.lastPlaced !== null && state.phase === 'rotate' && spinningQuad === null && (() => {
              const r = Math.floor(state.lastPlaced / 6)
              const c = state.lastPlaced % 6
              const q = (Math.floor(r / 3) * 2 + Math.floor(c / 3)) as Quadrant
              const { x: qx, y: qy } = quadOrigin(q)
              const cx = qx + (c % 3) * CELL + CELL / 2
              const cy = qy + (r % 3) * CELL + CELL / 2
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastPlaced}`}
                  x={cx}
                  y={cy}
                  color="#FFB300"
                  radius={22}
                />
              )
            })()}
          </svg>
        </div>
      </div>

      {/* Tactile Rotation Controls Below Board */}
      {state.phase === 'rotate' && !isBotTurn && state.winner === null && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: '12px 13px',
            borderRadius: '18px',
            background: '#FFFFFF',
            border: '2.5px solid #FFB300',
            boxShadow: '0 6px 14px rgba(130, 82, 24, 0.12)',
          }}
        >
          <div className="control-bar">
            <span style={{ fontSize: '0.86rem', color: 'var(--text-main)', fontWeight: 800 }}>
              Bölme: {QUAD_LABELS[selectedQuad]}
            </span>
            <div className="seg-group" role="group" aria-label="Bölme Seç">
              {([0, 1, 2, 3] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`seg-btn ${selectedQuad === q ? 'active' : ''}`}
                  onClick={() => {
                    sfx.tap()
                    setSelectedQuad(q)
                  }}
                >
                  {q + 1}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-oak"
              disabled={spinningQuad !== null}
              onClick={() => handleRotate(selectedQuad, 'ccw')}
            >
              <RotateCcw size={18} />
              Sola 90°
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={spinningQuad !== null}
              onClick={() => handleRotate(selectedQuad, 'cw')}
            >
              <RotateCw size={18} />
              Sağa 90°
            </button>
          </div>
        </div>
      )}
    </GameFrame>
  )
}
