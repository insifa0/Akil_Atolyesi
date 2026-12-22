import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  BOARD_SIZE,
  applyMove,
  chooseBotMove,
  createInitialState,
  fromIndex,
  isValidMove,
  toIndex,
} from './rules'
import type { GomokuRuleMode, GomokuState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

interface SavedGomoku {
  state: GomokuState
  history: GomokuState[]
  mode: PlayMode
}

const STAR_POINTS: readonly (readonly [number, number])[] = [
  [2, 2],
  [2, 8],
  [8, 2],
  [8, 8],
  [5, 5],
]

const PADDING = 28
const STEP = 36
const SVG_SIZE = PADDING * 2 + STEP * (BOARD_SIZE - 1)

export default function BesliKesisimGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedGomoku>(meta.id), [meta.id])

  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<GomokuState>(
    () => initialSaved?.state ?? createInitialState('atLeastFive'),
  )
  const [history, setHistory] = useState<GomokuState[]>(() => initialSaved?.history ?? [])
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Persist in-progress game
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedGomoku>(meta.id, { state, history: history.slice(-24), mode })
    }
  }, [state, history, mode, meta.id])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  // Record game result once on finish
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
        subtitle: 'Tüm kesişimler doldu, kazanan çıkmadı.',
        winner: 'draw',
      }
    } else if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
        subtitle:
          state.ruleMode === 'exactFive'
            ? 'Tam 5 taşlık hat tamamlandı.'
            : '5 taşlık kesintisiz hat tamamlandı.',
        winner: 'p1',
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
        subtitle:
          mode === 'bot'
            ? 'Bot beşli hattı tamamladı. Tekrar dene!'
            : `${names.p2} beşli hattı tamamladı.`,
        winner: mode === 'bot' ? 'lose' : 'p2',
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, state.ruleMode, mode, recordResult])

  const commitMove = useCallback((index: number) => {
    if (!isValidMove(state, index)) return
    const next = applyMove(state, index)
    setHistory((h) => [...h, state])
    setState(next)
    sfx.place()
  }, [state])

  // Bot turn
  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const move = chooseBotMove(state)
      if (move !== null) {
        commitMove(move)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, settings.reducedMotion, commitMove])

  const handleCellClick = (index: number) => {
    if (isBotTurn || state.winner !== null) return
    if (!isValidMove(state, index)) {
      sfx.invalid()
      showToast('Bu kesişim dolu.', 'error')
      return
    }
    commitMove(index)
  }

  const handleUndo = () => {
    if (isBotTurn) return
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.currentPlayer === 1)
    if (targetIdx < 0) return
    const restored = history[targetIdx]
    setState(restored)
    setHistory(history.slice(0, targetIdx))
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode, nextRule: GomokuRuleMode = state.ruleMode) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState(nextRule))
    setHistory([])
    setResultModal(null)
    setHoverIdx(null)
    recordedRef.current = false
    resetRecord()
  }

  const handleRuleChange = (nextRule: GomokuRuleMode) => {
    if (nextRule === state.ruleMode) return
    sfx.tap()
    if (state.moveCount === 0) {
      setState(createInitialState(nextRule))
      showToast(
        nextRule === 'exactFive'
          ? 'Tam 5 kuralı: 6+ dizilim kazanmaz.'
          : '5 ve Üstü kuralı aktif.',
        'info',
      )
    } else {
      handleRestart(mode, nextRule)
      showToast(
        nextRule === 'exactFive'
          ? 'Tam 5 kuralıyla yeni oyun başladı.'
          : '5 ve Üstü kuralıyla yeni oyun başladı.',
        'info',
      )
    }
  }

  const winSet = useMemo(() => new Set(state.winningLine), [state.winningLine])

  const winLineCoords = useMemo(() => {
    if (state.winningLine.length < 2) return null
    const first = fromIndex(state.winningLine[0])
    const last = fromIndex(state.winningLine[state.winningLine.length - 1])
    return {
      x1: PADDING + first.col * STEP,
      y1: PADDING + first.row * STEP,
      x2: PADDING + last.col * STEP,
      y2: PADDING + last.row * STEP,
    }
  }, [state.winningLine])

  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen (Fildişi)' : names.p1
  const p2Name = mode === 'bot' ? 'Bot (Mercan)' : names.p2

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${BOARD_SIZE}×${BOARD_SIZE} • ${state.ruleMode === 'exactFive' ? 'Tam 5' : '5 ve Üstü'}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart(mode, state.ruleMode)}
      onBack={onBack}
      toast={toast}
      result={resultModal}
      onDismissResult={() => setResultModal(null)}
    >
      {/* Mode & Rule Switch Bar */}
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'bot') {
                sfx.tap()
                handleRestart('bot', state.ruleMode)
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
                handleRestart('pvp', state.ruleMode)
              }
            }}
          >
            2 Kişi
          </button>
        </div>

        <div className="seg-group" role="group" aria-label="Kazanma Kuralı">
          <button
            type="button"
            className={`seg-btn ${state.ruleMode === 'atLeastFive' ? 'active' : ''}`}
            onClick={() => handleRuleChange('atLeastFive')}
          >
            5 ve Üstü
          </button>
          <button
            type="button"
            className={`seg-btn ${state.ruleMode === 'exactFive' ? 'active' : ''}`}
            onClick={() => handleRuleChange('exactFive')}
          >
            Tam 5
          </button>
        </div>
      </div>

      {/* Status Bar */}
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
                    ? 'Bot düşünüyor…'
                    : `Sıra: ${state.currentPlayer === 1 ? p1Name : p2Name}`}
          </span>
        </div>
        <span className="font-mono" style={{ color: 'var(--oak-deep)', fontSize: '0.82rem', fontWeight: 700 }}>
          Hamle #{state.moveCount}
        </span>
      </div>

      {/* Board */}
      <div className="oak-frame">
        <div className="wood-surface board-stage">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block' }}
            role="grid"
            aria-label="Beşli Kesişim 11x11 Tahtası"
            onPointerLeave={() => setHoverIdx(null)}
          >
            <SvgTabletopDefs />

            <rect
              x={PADDING - STEP * 0.4}
              y={PADDING - STEP * 0.4}
              width={SVG_SIZE - 2 * PADDING + STEP * 0.8}
              height={SVG_SIZE - 2 * PADDING + STEP * 0.8}
              rx={STEP * 0.4}
              fill="#f7ead3"
              stroke="#ac8054"
              strokeWidth="1.4"
              pointerEvents="none"
            />
            <rect
              x={PADDING - STEP * 0.4}
              y={PADDING - STEP * 0.4}
              width={SVG_SIZE - 2 * PADDING + STEP * 0.8}
              height={SVG_SIZE - 2 * PADDING + STEP * 0.8}
              rx={STEP * 0.4}
              fill="url(#tex-marble-ivory)"
              opacity=".35"
              pointerEvents="none"
            />

            {/* Engraved grid on the inset stone board */}
            {Array.from({ length: BOARD_SIZE }, (_, i) => {
              const pos = PADDING + i * STEP
              const isEdge = i === 0 || i === BOARD_SIZE - 1
              return (
                <g key={i}>
                  <line
                    x1={PADDING}
                    y1={pos}
                    x2={SVG_SIZE - PADDING}
                    y2={pos}
                    stroke="#37635a"
                    strokeWidth={isEdge ? 2.4 : 1.45}
                    opacity={isEdge ? 0.94 : 0.85}
                  />
                  <line
                    x1={pos}
                    y1={PADDING}
                    x2={pos}
                    y2={SVG_SIZE - PADDING}
                    stroke="#37635a"
                    strokeWidth={isEdge ? 2.4 : 1.45}
                    opacity={isEdge ? 0.94 : 0.85}
                  />
                </g>
              )
            })}

            {/* Star Points (Hoshi) */}
            {STAR_POINTS.map(([r, c]) => (
              <circle
                key={`star-${r}-${c}`}
                cx={PADDING + c * STEP}
                cy={PADDING + r * STEP}
                r={4.2}
                fill="#37635a"
              />
            ))}

            {/* Hover Preview */}
            {hoverIdx !== null &&
              !isBotTurn &&
              state.winner === null &&
              state.board[hoverIdx] === 0 && (
                <circle
                  cx={PADDING + fromIndex(hoverIdx).col * STEP}
                  cy={PADDING + fromIndex(hoverIdx).row * STEP}
                  r={STEP * 0.4}
                  fill={state.currentPlayer === 1 ? 'url(#grad-ivory)' : 'url(#grad-coral)'}
                  opacity={0.48}
                  pointerEvents="none"
                />
              )}

            {/* Winning Line Beam */}
            {winLineCoords && (
              <line
                x1={winLineCoords.x1}
                y1={winLineCoords.y1}
                x2={winLineCoords.x2}
                y2={winLineCoords.y2}
                stroke="#FFB300"
                strokeWidth={8}
                strokeLinecap="round"
                opacity={0.88}
              />
            )}

            {/* Stones */}
            {state.board.map((cell, idx) => {
              if (cell === 0) return null
              const { row, col } = fromIndex(idx)
              const cx = PADDING + col * STEP
              const cy = PADDING + row * STEP
              const isLast = state.lastMove === idx
              const isWin = winSet.has(idx)
              const fillUrl = settings.colorblindPatterns
                ? cell === 1
                  ? 'url(#pat-ivory)'
                  : 'url(#pat-coral)'
                : cell === 1
                  ? 'url(#grad-ivory)'
                  : 'url(#grad-coral)'

              return (
                <g
                  key={`stone-${idx}`}
                  className={isLast ? 'piece-normal anim-pop' : 'piece-normal'}
                  filter="url(#piece-shadow)"
                >
                  {isLast && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={STEP * 0.48}
                      fill="none"
                      stroke="#FFB300"
                      strokeWidth={3}
                      opacity={0.95}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={STEP * 0.42}
                    fill={fillUrl}
                    stroke={isWin ? '#FFB300' : isLast ? '#F59E0B' : cell === 1 ? '#7D6A4E' : '#6E251B'}
                    strokeWidth={isWin ? 3.2 : isLast ? 2.2 : 1.5}
                  />
                  {settings.colorblindPatterns && (
                    <text
                      x={cx}
                      y={cy + 4.5}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={cell === 1 ? '#5A4A32' : '#FFF4EE'}
                      pointerEvents="none"
                    >
                      {cell === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                    </text>
                  )}
                  {isLast && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={STEP * 0.2}
                      fill="none"
                      stroke="#FFB300"
                      strokeWidth={2.5}
                      opacity={0.96}
                    />
                  )}
                </g>
              )
            })}

            {/* Sparkle burst on newly placed stone intersection */}
            {state.lastMove !== null && state.moveCount > 0 && (() => {
              const { row, col } = fromIndex(state.lastMove)
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastMove}`}
                  x={PADDING + col * STEP}
                  y={PADDING + row * STEP}
                  color="#FFB300"
                  radius={22}
                />
              )
            })()}

            {/* Interactive Touch Targets */}
            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (__, c) => {
                const idx = toIndex(r, c)
                return (
                  <rect
                    key={`hit-${idx}`}
                    x={PADDING + c * STEP - STEP / 2}
                    y={PADDING + r * STEP - STEP / 2}
                    width={STEP}
                    height={STEP}
                    fill="transparent"
                    style={{ cursor: state.board[idx] === 0 && !isBotTurn && !state.winner ? 'pointer' : 'default' }}
                    onPointerEnter={() => setHoverIdx(idx)}
                    onClick={() => handleCellClick(idx)}
                  />
                )
              }),
            )}
          </svg>
        </div>
      </div>
    </GameFrame>
  )
}
