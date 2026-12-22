import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Grid2x2 } from 'lucide-react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { isWebGLAvailable } from '../../core/webgl'
import { KopruStage25D } from './Stage25D'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import {
  BOARD_SIZE,
  applyMove,
  bfsShortestDistance,
  chooseBotMove,
  createInitialState,
  getLegalPawnMoves,
  goalRowFor,
  validateWallPlacement,
} from './rules'
import type { Pos, QuoridorMove, QuoridorState, Wall, WallOrientation } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

type ActionMode = 'pawn' | 'wall-h' | 'wall-v'

interface SavedData {
  state: QuoridorState
  history: QuoridorState[]
  mode: PlayMode
  difficulty: Difficulty
}

const CELL = 34
const GAP = 7
const PAD = 16
const STEP = CELL + GAP
const SVG_SIZE = PAD * 2 + BOARD_SIZE * CELL + (BOARD_SIZE - 1) * GAP

function cellX(c: number): number {
  return PAD + c * STEP
}

function cellY(r: number): number {
  return PAD + r * STEP
}

export default function KopruYarisiGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])

  const [state, setState] = useState<QuoridorState>(() => initialSaved?.state ?? createInitialState())
  const [history, setHistory] = useState<QuoridorState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialSaved?.difficulty ?? 'orta')
  const [viewMode, setViewMode] = useState<'25d' | '2d'>(() => (isWebGLAvailable() ? '25d' : '2d'))
  const [actionMode, setActionMode] = useState<ActionMode>('pawn')
  const [previewWall, setPreviewWall] = useState<Wall | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string; key: number } | null>(null)
  const [callout, setCallout] = useState<{ text: string; tone: 'bonus' | 'win' | 'error'; key: number } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  const triggerSparkle = useCallback((x: number, y: number, color = '#FFB300') => {
    setSparkle({ x, y, color, key: ++fxIdRef.current })
  }, [])

  const triggerCallout = useCallback((text: string, tone: 'bonus' | 'win' | 'error' = 'bonus') => {
    setCallout({ text, tone, key: ++fxIdRef.current })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(id)
  }, [toast])

  useEffect(() => {
    if (!sparkle) return
    const id = window.setTimeout(() => setSparkle(null), 460)
    return () => window.clearTimeout(id)
  }, [sparkle])

  useEffect(() => {
    if (!callout) return
    const id = window.setTimeout(() => setCallout(null), 1000)
    return () => window.clearTimeout(id)
  }, [callout])

  // Auto-save active match
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedData>(meta.id, { state, history, mode, difficulty })
    }
  }, [state, history, mode, difficulty, meta.id])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: '1. Oyuncu',
    p2: '2. Oyuncu',
    bot: 'Bot',
  })

  const resultPayload = useMemo<GameResultPayload | null>(() => {
    if (state.winner === null) return null
    const isP1Win = state.winner === 1
    return {
      title:
        mode === 'bot'
          ? isP1Win
            ? 'Zafer! Karşı Kenara Ulaştın'
            : 'Bot Karşı Kenara Ulaştı'
          : isP1Win
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`,
      subtitle: `${state.moveCount} hamlede tamamlandı • Kalan duvarlar: ${state.wallsLeft[1]} / ${state.wallsLeft[2]}`,
      winner: isP1Win ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.winner, state.moveCount, state.wallsLeft, mode, names.p1, names.p2])

  useEffect(() => {
    if (resultPayload && !recordedRef.current) {
      recordedRef.current = true
      if (mode === 'bot') {
        if (resultPayload.winner === 'p1') sfx.win()
        else sfx.lose()
      } else {
        sfx.win()
      }
      recordResult(resultPayload)
    }
  }, [resultPayload, mode, recordResult])

  const isBotTurn = mode === 'bot' && state.turn === 2 && state.winner === null

  const commitMove = useCallback((move: QuoridorMove) => {
    const next = applyMove(state, move)
    if (next === state) return
    setHistory((h) => [...h.slice(-60), state])
    setState(next)
    setPreviewWall(null)
    if (move.type === 'wall') {
      sfx.place()
      const w = move.wall
      const wx = w.orientation === 'h' ? cellX(w.c) : cellX(w.c) + CELL + 1
      const wy = w.orientation === 'h' ? cellY(w.r) + CELL + 1 : cellY(w.r)
      const ww = w.orientation === 'h' ? CELL * 2 + GAP : GAP - 2
      const wh = w.orientation === 'h' ? GAP - 2 : CELL * 2 + GAP
      triggerSparkle(wx + ww / 2, wy + wh / 2, '#FFB300')
    } else {
      sfx.slide()
    }
  }, [state, triggerSparkle])

  // Bot turn execution
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const botMove = chooseBotMove(state, difficulty)
      if (botMove) {
        commitMove(botMove)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, difficulty, settings.reducedMotion, commitMove])

  const legalPawnMoves = useMemo(
    () => (isBotTurn || state.winner !== null ? [] : getLegalPawnMoves(state)),
    [state, isBotTurn],
  )

  const p1Dist = useMemo(
    () => bfsShortestDistance(state.pawns[1], goalRowFor(1), state.walls) ?? 0,
    [state.pawns, state.walls],
  )
  const p2Dist = useMemo(
    () => bfsShortestDistance(state.pawns[2], goalRowFor(2), state.walls) ?? 0,
    [state.pawns, state.walls],
  )

  const handleCellClick = (pos: Pos) => {
    if (isBotTurn || state.winner !== null) return
    if (actionMode !== 'pawn') {
      // Allow quick switch or ignore if tapping cell in wall mode
      const isLegal = legalPawnMoves.some((m) => m.r === pos.r && m.c === pos.c)
      if (isLegal) {
        setActionMode('pawn')
        setPreviewWall(null)
        commitMove({ type: 'pawn', to: pos })
      }
      return
    }
    const isLegal = legalPawnMoves.some((m) => m.r === pos.r && m.c === pos.c)
    if (!isLegal) {
      sfx.invalid()
      return
    }
    commitMove({ type: 'pawn', to: pos })
  }

  const handleWallSlotClick = (r: number, c: number, orientation: WallOrientation) => {
    if (isBotTurn || state.winner !== null) return
    const candidate: Wall = { r, c, orientation }
    const check = validateWallPlacement(state, candidate)
    if (!check.ok) {
      sfx.invalid()
      showToast(check.message ?? 'Geçersiz duvar konumu.', 'error')
      if (check.reason === 'blocks_path') {
        triggerCallout('Yol Kapanamaz!', 'error')
      }
      return
    }
    sfx.tap()
    setPreviewWall(candidate)
  }

  const handleConfirmWall = () => {
    if (!previewWall || isBotTurn || state.winner !== null) return
    const check = validateWallPlacement(state, previewWall)
    if (!check.ok) {
      sfx.invalid()
      showToast(check.message ?? 'Geçersiz duvar konumu.', 'error')
      if (check.reason === 'blocks_path') {
        triggerCallout('Yol Kapanamaz!', 'error')
      }
      setPreviewWall(null)
      return
    }
    commitMove({ type: 'wall', wall: previewWall })
    setActionMode('pawn')
  }

  const handleUndo = () => {
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.turn === 1)
    if (targetIdx < 0) return
    const prevState = history[targetIdx]
    setState(prevState)
    setHistory((h) => h.slice(0, targetIdx))
    setPreviewWall(null)
    setResultDismissed(false)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setActionMode('pawn')
    setPreviewWall(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
    setToast(null)
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setActionMode('pawn')
    setPreviewWall(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const wallOrientation: WallOrientation | null =
    actionMode === 'wall-h' ? 'h' : actionMode === 'wall-v' ? 'v' : null
  const currentWallsLeft = state.wallsLeft[state.turn]

  const renderWallRect = (w: Wall, isPreview = false, key?: string) => {
    const x =
      w.orientation === 'h'
        ? cellX(w.c)
        : cellX(w.c) + CELL + 1
    const y =
      w.orientation === 'h'
        ? cellY(w.r) + CELL + 1
        : cellY(w.r)
    const width = w.orientation === 'h' ? CELL * 2 + GAP : GAP - 2
    const height = w.orientation === 'h' ? GAP - 2 : CELL * 2 + GAP

    return (
      <rect
        key={key}
        x={x}
        y={y}
        width={width}
        height={height}
        rx={2.5}
        fill={isPreview ? '#E69F00' : `url(#bridge-wood-${w.orientation})`}
        stroke={isPreview ? '#FFF5D6' : '#5B4021'}
        strokeWidth={isPreview ? 1.5 : 1.1}
        opacity={isPreview ? 0.85 : 1}
        className={isPreview ? 'piece-preview' : 'anim-pop'}
        filter={isPreview ? undefined : 'url(#piece-shadow)'}
        style={{ pointerEvents: 'none' }}
      />
    )
  }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={mode === 'bot' ? `Bot (${difficulty.toUpperCase()}) • 9×9` : '2 Kişi • 9×9'}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
    >
      {/* Mode, Difficulty & View Bar */}
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => handleModeChange('bot')}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => handleModeChange('pvp')}
          >
            2 Kişi
          </button>
        </div>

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

        {mode === 'bot' && (
          <div className="seg-group" role="group" aria-label="Zorluk">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  setDifficulty(d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Score & Walls HUD */}
      <div className="score-row bridge-score">
        <div className={`score-box ${state.turn === 1 && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            <span>
              {mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen' : names.p1} {settings.colorblindPatterns ? TEAM_COLORS[0].symbol : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">{state.wallsLeft[1]} duvar</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>Hedef: {p1Dist} adım</div>
          </div>
        </div>

        <div className={`score-box ${state.turn === 2 && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            <span>
              {mode === 'bot' ? 'Bot' : names.p2} {settings.colorblindPatterns ? TEAM_COLORS[1].symbol : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">{state.wallsLeft[2]} duvar</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>Hedef: {p2Dist} adım</div>
          </div>
        </div>
      </div>

      {/* Board (2.5D or 2D SVG fallback) */}
      {(() => {
        const svgBoard = (
          <div className="oak-frame">
            <div className="felt-surface board-stage" style={{ padding: 4 }}>
              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                width="100%"
                style={{ display: 'block', maxHeight: '58dvh' }}
                role="img"
                aria-label="Köprü Yarışı 9x9 oyun tahtası"
              >
            <SvgTabletopDefs />
            <defs>
              <linearGradient id="bridge-glaze" x2="18%" y2="100%">
                <stop stopColor="#468d79" />
                <stop offset=".24" stopColor="#347b6c" />
                <stop offset="1" stopColor="#245b50" />
              </linearGradient>
              <linearGradient id="bridge-wood-h" x2="0%" y2="100%">
                <stop stopColor="#fff0c8" />
                <stop offset=".45" stopColor="#e3c391" />
                <stop offset="1" stopColor="#ab7040" />
              </linearGradient>
              <linearGradient id="bridge-wood-v" href="#bridge-wood-h" x2="100%" y2="0%" />
            </defs>

            {/* Goal row edge highlights */}
            <rect
              x={PAD - 4}
              y={4}
              width={SVG_SIZE - (PAD - 4) * 2}
              height={7}
              rx={3.5}
              fill="#F3E8D0"
              opacity={0.35}
            />
            <rect
              x={PAD - 4}
              y={SVG_SIZE - 11}
              width={SVG_SIZE - (PAD - 4) * 2}
              height={7}
              rx={3.5}
              fill="#DB6858"
              opacity={0.38}
            />

            {/* 9x9 Cells */}
            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (_, c) => {
                const isLegal = legalPawnMoves.some((m) => m.r === r && m.c === c)
                const isLastPawn =
                  state.lastMove?.type === 'pawn' &&
                  state.lastMove.to.r === r &&
                  state.lastMove.to.c === c
                const x = cellX(c)
                const y = cellY(r)

                return (
                  <g
                    key={`cell-${r}-${c}`}
                    onClick={() => handleCellClick({ r, c })}
                    style={{ cursor: isLegal ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={CELL}
                      height={CELL}
                      rx={5}
                      fill={
                        isLastPawn
                          ? '#3E9380'
                          : r === 0
                            ? '#36766a'
                            : r === 8
                              ? '#397568'
                              : 'url(#bridge-glaze)'
                      }
                      stroke={
                        isLegal && actionMode === 'pawn'
                          ? '#E6C285'
                          : 'rgba(243, 232, 208, 0.14)'
                      }
                      strokeWidth={isLegal && actionMode === 'pawn' ? 1.8 : 1}
                    />
                    {isLegal && actionMode === 'pawn' && (
                      <circle
                        cx={x + CELL / 2}
                        cy={y + CELL / 2}
                        r={6.5}
                        fill="#E6C285"
                        opacity={0.78}
                        className="anim-pulse-target"
                      />
                    )}
                  </g>
                )
              }),
            )}

            {/* Existing Walls */}
            {state.walls.map((w) => renderWallRect(w, false, `wall-${w.r}-${w.c}-${w.orientation}`))}

            {/* Preview Wall */}
            {previewWall && renderWallRect(previewWall, true, 'wall-preview')}

            {/* Interactive Wall Slots in Wall Mode */}
            {wallOrientation && !isBotTurn && state.winner === null && (
              <g>
                {Array.from({ length: BOARD_SIZE - 1 }, (_, r) =>
                  Array.from({ length: BOARD_SIZE - 1 }, (_, c) => {
                    const cx = cellX(c) + CELL + GAP / 2
                    const cy = cellY(r) + CELL + GAP / 2
                    const isSelected =
                      previewWall !== null &&
                      previewWall.r === r &&
                      previewWall.c === c &&
                      previewWall.orientation === wallOrientation

                    return (
                      <g
                        key={`slot-${r}-${c}`}
                        onClick={() => handleWallSlotClick(r, c, wallOrientation)}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={11}
                          fill="transparent"
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 5.2 : 3.2}
                          fill={isSelected ? '#FFD066' : 'rgba(227, 195, 145, 0.55)'}
                          stroke={isSelected ? '#5B4021' : 'none'}
                          strokeWidth={1.2}
                        />
                      </g>
                    )
                  }),
                )}
              </g>
            )}

            {/* Pawns */}
            {([1, 2] as const).map((player) => {
              const pos = state.pawns[player]
              const cx = cellX(pos.c) + CELL / 2
              const cy = cellY(pos.r) + CELL / 2
              const isTurn = state.turn === player && state.winner === null
              const fillId = settings.colorblindPatterns
                ? player === 1
                  ? 'url(#pat-ivory)'
                  : 'url(#pat-coral)'
                : player === 1
                  ? 'url(#grad-ivory)'
                  : 'url(#grad-coral)'
              const strokeColor = player === 1 ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke

              return (
                <g
                  key={`pawn-${player}`}
                  className="piece-glide"
                  transform={`translate(${cx}, ${cy})`}
                  style={{
                    transform: `translate(${cx}px, ${cy}px)`,
                    pointerEvents: 'none',
                  }}
                >
                  {isTurn && (
                    <circle
                      cx={0}
                      cy={0}
                      r={14.5}
                      fill="none"
                      stroke="#E6C285"
                      strokeWidth={2}
                      opacity={0.85}
                    />
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={11.5}
                    fill={fillId}
                    stroke={strokeColor}
                    strokeWidth={1.8}
                    filter="url(#piece-shadow)"
                  />
                  {settings.colorblindPatterns && (
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={player === 1 ? '#5B4021' : '#FFFDF7'}
                    >
                      {player === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                    </text>
                  )}
                </g>
              )
            })}

            {sparkle && (
              <SparkleBurst
                key={sparkle.key}
                x={sparkle.x}
                y={sparkle.y}
                color={sparkle.color}
                radius={20}
              />
            )}
          </svg>
        </div>
      </div>
        )

        if (viewMode === '25d') {
          return (
            <KopruStage25D
              state={state}
              legalPawnMoves={legalPawnMoves}
              actionMode={actionMode}
              wallOrientation={wallOrientation}
              previewWall={previewWall}
              isBotTurn={isBotTurn}
              reducedMotion={settings.reducedMotion}
              colorblindPatterns={settings.colorblindPatterns}
              onCellClick={handleCellClick}
              onWallSlotClick={handleWallSlotClick}
              fallback={svgBoard}
            />
          )
        }

        return svgBoard
      })()}

      {callout && <FloatingCallout key={callout.key} text={callout.text} tone={callout.tone} />}

      {/* Action Mode & Wall Confirm Bar */}
      <div className="control-bar" style={{ justifyContent: 'center' }}>
        <div className="seg-group" role="group" aria-label="Hamle Türü">
          <button
            type="button"
            className={`seg-btn ${actionMode === 'pawn' ? 'active' : ''}`}
            disabled={isBotTurn || state.winner !== null}
            onClick={() => {
              sfx.tap()
              setActionMode('pawn')
              setPreviewWall(null)
            }}
          >
            Piyon Yürüt
          </button>
          <button
            type="button"
            className={`seg-btn ${actionMode === 'wall-h' ? 'active' : ''}`}
            disabled={isBotTurn || state.winner !== null || currentWallsLeft <= 0}
            onClick={() => {
              sfx.tap()
              setActionMode('wall-h')
              setPreviewWall(null)
            }}
          >
            Yatay Duvar
          </button>
          <button
            type="button"
            className={`seg-btn ${actionMode === 'wall-v' ? 'active' : ''}`}
            disabled={isBotTurn || state.winner !== null || currentWallsLeft <= 0}
            onClick={() => {
              sfx.tap()
              setActionMode('wall-v')
              setPreviewWall(null)
            }}
          >
            Dikey Duvar
          </button>
        </div>
      </div>

      {previewWall && (
        <div className="status-bar" style={{ borderColor: 'var(--oak)' }}>
          <span style={{ fontSize: '0.82rem' }}>
            {previewWall.orientation === 'h' ? 'Yatay' : 'Dikey'} duvar önizlemesi hazır
          </span>
          <div className="control-group">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                sfx.tap()
                setPreviewWall(null)
              }}
            >
              İptal
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleConfirmWall}
            >
              Duvarı Onayla
            </button>
          </div>
        </div>
      )}

      {!previewWall && (
        <div className="status-bar">
          <span className="status-pill">
            <span
              className="turn-dot"
              style={{ background: state.turn === 1 ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
            />
            {state.winner
              ? state.winner === 1
                ? `${names.p1} kazandı!`
                : `${names.p2} kazandı!`
              : isBotTurn
                ? 'Bot düşünüyor...'
                : actionMode === 'pawn'
                  ? 'Piyonu ilerletmek için parlayan bir kareye dokun.'
                  : 'Tahtadaki bir kesişim noktasına dokunup duvarı onayla.'}
          </span>
        </div>
      )}
    </GameFrame>
  )
}
