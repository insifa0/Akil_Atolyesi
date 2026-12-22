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
  applyMove,
  chooseBotMove,
  countDiscs,
  createInitialState,
  getFlips,
  getValidMoves,
  toIndex,
} from './rules'
import type { ReversiState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

interface SavedReversi {
  state: ReversiState
  history: ReversiState[]
  mode: PlayMode
}

const CELL = 46
const PAD = 16
const SVG_SIZE = PAD * 2 + CELL * BOARD_SIZE

export default function CiftYuzGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedReversi>(meta.id), [meta.id])

  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<ReversiState>(
    () => initialSaved?.state ?? createInitialState(),
  )
  const [history, setHistory] = useState<ReversiState[]>(() => initialSaved?.history ?? [])
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)
  const [callout, setCallout] = useState<{ key: number; text: string } | null>(null)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)
  const calloutTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  const showCallout = useCallback((text: string) => {
    setCallout({ key: Date.now() + Math.random(), text })
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current)
    calloutTimerRef.current = window.setTimeout(() => setCallout(null), 1050)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current)
    }
  }, [])

  // Persist game state
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedReversi>(meta.id, { state, history: history.slice(-24), mode })
    }
  }, [state, history, mode, meta.id])

  const counts = useMemo(() => countDiscs(state.board), [state.board])
  const validMoves = useMemo(
    () => (state.winner === null ? getValidMoves(state.board, state.currentPlayer) : []),
    [state.board, state.currentPlayer, state.winner],
  )
  const validMoveSet = useMemo(() => new Set(validMoves), [validMoves])
  const flippedOrderMap = useMemo(() => {
    const map = new Map<number, number>()
    if (state.lastFlipped.length === 0) return map
    const originRow = state.lastMove !== null ? Math.floor(state.lastMove / BOARD_SIZE) : 0
    const originCol = state.lastMove !== null ? state.lastMove % BOARD_SIZE : 0
    const sorted = [...state.lastFlipped].sort((a, b) => {
      const da = Math.abs(Math.floor(a / BOARD_SIZE) - originRow) + Math.abs((a % BOARD_SIZE) - originCol)
      const db = Math.abs(Math.floor(b / BOARD_SIZE) - originRow) + Math.abs((b % BOARD_SIZE) - originCol)
      return da - db
    })
    sorted.forEach((idx, order) => map.set(idx, order))
    return map
  }, [state.lastFlipped, state.lastMove])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })
  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen (Fildişi)' : names.p1
  const p2Name = mode === 'bot' ? 'Bot (Mercan)' : names.p2

  // Record game result
  useEffect(() => {
    if (state.winner === null) {
      recordedRef.current = false
      return
    }
    if (recordedRef.current) return
    recordedRef.current = true

    const scoreSummary = `${names.p1} ${counts.p1} – ${counts.p2} ${names.p2}`
    let payload: GameResultPayload
    if (state.winner === 'draw') {
      sfx.turn()
      payload = {
        title: 'Berabere!',
        subtitle: scoreSummary,
        winner: 'draw',
        score: counts.p1,
      }
    } else if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
        subtitle: scoreSummary,
        winner: 'p1',
        score: counts.p1,
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
        subtitle: scoreSummary,
        winner: mode === 'bot' ? 'lose' : 'p2',
        score: counts.p1,
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, counts.p1, counts.p2, mode, recordResult])

  const commitMove = useCallback(
    (index: number) => {
      const next = applyMove(state, index)
      if (next === state) return
      setHistory((h) => [...h, state])
      setState(next)
      if (next.lastFlipped.length >= 3) {
        sfx.capture()
        showCallout(`SÜPER ÇEVİRME! +${next.lastFlipped.length}`)
      } else {
        sfx.place()
      }
      if (next.lastPassBy !== null && next.winner === null) {
        const skippedName = next.lastPassBy === 1 ? p1Name : p2Name
        sfx.turn()
        showToast(`${skippedName} hamle yapamadı — sıra otomatik pas geçti!`, 'info')
      }
    },
    [state, p1Name, p2Name, showToast, showCallout],
  )

  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const move = chooseBotMove(state, 4)
      if (move !== null) {
        commitMove(move)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, settings.reducedMotion, commitMove])

  const handleCellClick = (index: number) => {
    if (isBotTurn || state.winner !== null) return
    if (!validMoveSet.has(index)) {
      sfx.invalid()
      showToast('Yalnızca rakip diskleri kıstırabileceğin noktalı karelere oynayabilirsin.', 'error')
      return
    }
    commitMove(index)
  }

  const handleUndo = () => {
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.currentPlayer === 1)
    if (targetIdx < 0 || isBotTurn) return
    setState(history[targetIdx])
    setHistory(history.slice(0, targetIdx))
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState())
    setHistory([])
    setHoverIdx(null)
    setResultModal(null)
    recordedRef.current = false
    resetRecord()
  }

  const hoverFlips = useMemo(() => {
    if (hoverIdx === null || isBotTurn || state.winner !== null) return new Set<number>()
    return new Set(getFlips(state.board, hoverIdx, state.currentPlayer))
  }, [hoverIdx, isBotTurn, state.board, state.currentPlayer, state.winner])

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle="8×8 Çevirme Stratejisi"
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

        <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
          {state.winner ? 'Maç Bitti' : `${validMoves.length} yasal hamle`}
        </span>
      </div>

      {/* Live Score Counter */}
      <div className="score-row">
        <div className={`score-box ${state.winner === null && state.currentPlayer === 1 ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ backgroundColor: TEAM_COLORS[0].hex }} />
            {p1Name}
          </span>
          <span className="score-val">{counts.p1}</span>
        </div>
        <div className={`score-box ${state.winner === null && state.currentPlayer === 2 ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ backgroundColor: TEAM_COLORS[1].hex }} />
            {p2Name}
          </span>
          <span className="score-val">{counts.p2}</span>
        </div>
      </div>

      {callout && <FloatingCallout key={callout.key} text={callout.text} tone="bonus" />}

      {/* 8x8 Felt Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block' }}
            role="grid"
            aria-label="Çift Yüz 8x8 Reversi Tahtası"
            onPointerLeave={() => setHoverIdx(null)}
          >
            <SvgTabletopDefs />

            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (__, c) => {
                const idx = toIndex(r, c)
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const cx = x + CELL / 2
                const cy = y + CELL / 2
                const cell = state.board[idx]
                const isLegal = !isBotTurn && validMoveSet.has(idx)
                const isLast = state.lastMove === idx
                const flipOrder = flippedOrderMap.get(idx)
                const wasFlipped = flipOrder !== undefined
                const willFlip = hoverFlips.has(idx)
                const isCorner =
                  (r === 0 || r === BOARD_SIZE - 1) && (c === 0 || c === BOARD_SIZE - 1)

                return (
                  <g
                    key={`cell-${idx}`}
                    onPointerEnter={() => setHoverIdx(idx)}
                    onClick={() => handleCellClick(idx)}
                    style={{ cursor: isLegal ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={CELL - 2}
                      height={CELL - 2}
                      rx={5}
                      fill={
                        isLegal && hoverIdx === idx
                          ? 'rgba(255, 209, 102, 0.32)'
                          : isCorner
                            ? 'rgba(255, 232, 179, 0.16)'
                            : 'url(#glazed-board-cell)'
                      }
                      stroke="rgba(255, 236, 194, 0.34)"
                      strokeWidth={1.1}
                    />

                    {/* Legal move pulsing target */}
                    {isLegal && (
                      <g className="anim-pulse-target" pointerEvents="none">
                        <circle
                          cx={cx}
                          cy={cy}
                          r={hoverIdx === idx ? 12 : 9}
                          fill="none"
                          stroke="#FFD166"
                          strokeWidth={hoverIdx === idx ? 2.4 : 1.8}
                          opacity={hoverIdx === idx ? 0.95 : 0.7}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={hoverIdx === idx ? 9.5 : 5.5}
                          fill={state.currentPlayer === 1 ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex}
                          opacity={hoverIdx === idx ? 0.92 : 0.72}
                        />
                        {hoverIdx === idx && hoverFlips.size > 0 && (
                          <text
                            x={cx}
                            y={cy + 3.5}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="800"
                            fill={state.currentPlayer === 1 ? '#2A2038' : '#FFFDF7'}
                          >
                            +{hoverFlips.size}
                          </text>
                        )}
                      </g>
                    )}

                    {/* Placed Disc */}
                    {cell !== 0 && (
                      <g
                        key={wasFlipped ? `disc-${idx}-flip-${state.moveCount}` : `disc-${idx}`}
                        className={
                          isLast
                            ? 'piece-normal anim-pop'
                            : wasFlipped
                              ? 'piece-normal anim-flip'
                              : 'piece-normal'
                        }
                        style={
                          wasFlipped
                            ? { animationDelay: `${flipOrder * 55}ms` }
                            : undefined
                        }
                        filter="url(#piece-shadow)"
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.39}
                          fill={
                            settings.colorblindPatterns
                              ? cell === 1
                                ? 'url(#pat-ivory)'
                                : 'url(#pat-coral)'
                              : cell === 1
                                ? 'url(#grad-ivory)'
                                : 'url(#grad-coral)'
                          }
                          stroke={
                            willFlip
                              ? '#FFB300'
                              : isLast
                                ? '#FFB300'
                                : wasFlipped
                                  ? '#7EE4BD'
                                  : cell === 1
                                    ? '#7D6A4E'
                                    : '#6E251B'
                          }
                          strokeWidth={willFlip || isLast ? 3 : wasFlipped ? 2.4 : 1.5}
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
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle burst on newly placed disc */}
            {state.lastMove !== null && state.moveCount > 0 && (() => {
              const r = Math.floor(state.lastMove / BOARD_SIZE)
              const c = state.lastMove % BOARD_SIZE
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastMove}`}
                  x={PAD + c * CELL + CELL / 2}
                  y={PAD + r * CELL + CELL / 2}
                  color="#FFB300"
                  radius={22}
                />
              )
            })()}
          </svg>
        </div>
      </div>
    </GameFrame>
  )
}
