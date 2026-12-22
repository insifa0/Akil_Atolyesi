import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  FlipHorizontal2,
  RotateCw,
} from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { getPlayerNames } from '../../core/playerNames'
import { sfx } from '../../core/audio'
import { SparkleBurst } from '../../core/fx'
import { flipCellsX, rotateCells90, scheduleBotMove } from '../../core/geometry'
import type { Cell2D } from '../../core/geometry'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  POLYOMINOES,
  POLYOMINO_MAP,
  applyMove,
  chooseBotMove,
  createInitialState,
  getCornerAnchors,
  getFinalScore,
  getStartAnchor,
  validatePlacement,
} from './rules'
import type { BlokusState, BoardSize } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

function getBounds(cells: readonly Cell2D[]): { w: number; h: number } {
  const maxX = Math.max(...cells.map((c) => c.x))
  const maxY = Math.max(...cells.map((c) => c.y))
  return { w: maxX + 1, h: maxY + 1 }
}

function clampOrigin(ox: number, oy: number, cells: readonly Cell2D[], size: number): Cell2D {
  const { w, h } = getBounds(cells)
  return {
    x: Math.max(0, Math.min(size - w, ox)),
    y: Math.max(0, Math.min(size - h, oy)),
  }
}

export default function KoseBloklariGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [boardSize, setBoardSize] = useState<BoardSize>(14)
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [state, setState] = useState<BlokusState>(() => createInitialState(14))
  const [history, setHistory] = useState<BlokusState[]>([])

  const [selectedPieceId, setSelectedPieceId] = useState<string | null>('L5')
  const [shapeCells, setShapeCells] = useState<Cell2D[]>(() => [...POLYOMINO_MAP['L5'].cells])
  const [anchor, setAnchor] = useState<Cell2D | null>({ x: 4, y: 2 })
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )

  // Toasts fade out on their own (they used to stay until the next move).
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])
  const [placedFx, setPlacedFx] = useState<{
    seq: number
    cells: Cell2D[]
    player: 'p1' | 'p2'
  } | null>(null)
  const [transformFx, setTransformFx] = useState<{
    seq: number
    kind: 'rotate' | 'flip'
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const isBotTurn = mode === 'bot' && state.turn === 'p2' && state.winner === null
  const activePlayer = state.turn
  const remainingIds = state.remaining[activePlayer]

  const selectDefaultPieceForState = useCallback((targetState: BlokusState) => {
    const nextRem = targetState.remaining[targetState.turn]
    const nextId = nextRem[0] ?? null
    setSelectedPieceId(nextId)
    if (nextId) {
      const nextShape = [...POLYOMINO_MAP[nextId].cells]
      setShapeCells(nextShape)
      const nextCorners = getCornerAnchors(targetState, targetState.turn)
      if (nextCorners.length > 0) {
        setAnchor(clampOrigin(nextCorners[0].x, nextCorners[0].y, nextShape, targetState.size))
      } else {
        setAnchor(null)
      }
    } else {
      setAnchor(null)
    }
  }, [])

  const cornerAnchors = useMemo(
    () => (state.winner === null && !isBotTurn ? getCornerAnchors(state, activePlayer) : []),
    [state, activePlayer, isBotTurn],
  )

  const cornerKeySet = useMemo(
    () => new Set(cornerAnchors.map((c) => `${c.x},${c.y}`)),
    [cornerAnchors],
  )

  const placementCheck = useMemo(() => {
    if (!selectedPieceId || !anchor || isBotTurn || state.winner !== null) return null
    return validatePlacement(state, activePlayer, selectedPieceId, shapeCells, anchor.x, anchor.y)
  }, [state, activePlayer, selectedPieceId, shapeCells, anchor, isBotTurn])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  const commitMove = useCallback(
    (pieceId: string, cells: readonly Cell2D[], ox: number, oy: number) => {
      const prev = state
      const next = applyMove(prev, { pieceId, cells, ox, oy })
      if (next === prev) return

      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setPlacedFx({
        seq,
        cells: cells.map((c) => ({ x: ox + c.x, y: oy + c.y })),
        player: prev.turn,
      })
      sfx.place()

      // Notify auto-pass if opponent couldn't move
      const opp = prev.turn === 'p1' ? 'p2' : 'p1'
      if (next.winner === null && next.passed[opp] && !prev.passed[opp]) {
        const oppLabel = opp === 'p1' ? names.p1 : mode === 'bot' ? 'Bot' : names.p2
        setToast({ text: `${oppLabel} hamle bulamadı — otomatik pas!`, kind: 'info' })
      } else {
        setToast(null)
      }

      // If next player is human, pre-pick next remaining piece smoothly
      if (next.winner === null && !(mode === 'bot' && next.turn === 'p2')) {
        selectDefaultPieceForState(next)
      }
    },
    [state, mode, selectDefaultPieceForState],
  )

  useEffect(() => {
    if (!isBotTurn) return
    return scheduleBotMove(() => {
      const m = chooseBotMove(state, difficulty)
      if (m) {
        commitMove(m.pieceId, m.cells, m.ox, m.oy)
      }
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
  }, [isBotTurn, state, difficulty, commitMove, settings.reducedMotion, settings.teacherMode])

  useEffect(() => {
    if (state.winner && !recordedRef.current) {
      recordedRef.current = true
      const s1 = getFinalScore(state, 'p1')
      const s2 = getFinalScore(state, 'p2')
      const payload: GameResultPayload =
        state.winner === 'draw'
          ? {
              title: 'Berabere!',
              subtitle: `İki taraf da ${s1} puan topladı.`,
              winner: 'draw',
              score: s1,
            }
          : state.winner === 'p1'
            ? {
                title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
                subtitle: `Skor: ${s1} – ${s2} kare`,
                winner: 'p1',
                score: s1,
              }
            : {
                title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
                subtitle: `Skor: ${s2} – ${s1} kare`,
                winner: mode === 'bot' ? 'lose' : 'p2',
                score: s1,
              }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state, mode, recordResult])

  const handleRestart = (
    nextSize: BoardSize = boardSize,
    nextMode: PlayMode = mode,
    nextDiff: Difficulty = difficulty,
  ) => {
    recordedRef.current = false
    resetRecord()
    setBoardSize(nextSize)
    setMode(nextMode)
    setDifficulty(nextDiff)
    const fresh = createInitialState(nextSize)
    setState(fresh)
    setHistory([])
    setSelectedPieceId('L5')
    const initShape = [...POLYOMINO_MAP['L5'].cells]
    setShapeCells(initShape)
    const start = getStartAnchor(nextSize, 'p1')
    setAnchor(clampOrigin(start.x, start.y, initShape, nextSize))
    setPlacedFx(null)
    setTransformFx(null)
    setToast(null)
    setResult(null)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && history[targetIdx].turn === 'p2') {
        targetIdx--
      }
    }
    const restored = history[targetIdx]
    setState(restored)
    setHistory((h) => h.slice(0, targetIdx))
    selectDefaultPieceForState(restored)
    setPlacedFx(null)
    setTransformFx(null)
    setToast(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleSelectPiece = (pieceId: string) => {
    if (isBotTurn || state.winner !== null) return
    if (!remainingIds.includes(pieceId)) return
    sfx.tap()
    const cells = [...POLYOMINO_MAP[pieceId].cells]
    setSelectedPieceId(pieceId)
    setShapeCells(cells)
    if (anchor) {
      setAnchor(clampOrigin(anchor.x, anchor.y, cells, state.size))
    } else if (cornerAnchors.length > 0) {
      setAnchor(clampOrigin(cornerAnchors[0].x, cornerAnchors[0].y, cells, state.size))
    }
  }

  const handleRotate = () => {
    if (!selectedPieceId || isBotTurn || state.winner !== null) return
    sfx.tap()
    const next = rotateCells90(shapeCells)
    setShapeCells(next)
    setTransformFx({ seq: ++fxSeqRef.current, kind: 'rotate' })
    if (anchor) setAnchor(clampOrigin(anchor.x, anchor.y, next, state.size))
  }

  const handleFlip = () => {
    if (!selectedPieceId || isBotTurn || state.winner !== null) return
    sfx.tap()
    const next = flipCellsX(shapeCells)
    setShapeCells(next)
    setTransformFx({ seq: ++fxSeqRef.current, kind: 'flip' })
    if (anchor) setAnchor(clampOrigin(anchor.x, anchor.y, next, state.size))
  }

  const handleNudge = (dx: number, dy: number) => {
    if (!selectedPieceId || !anchor || isBotTurn || state.winner !== null) return
    sfx.tap()
    setAnchor(clampOrigin(anchor.x + dx, anchor.y + dy, shapeCells, state.size))
  }

  const handleBoardCellClick = (x: number, y: number) => {
    if (!selectedPieceId || isBotTurn || state.winner !== null) return
    sfx.tap()
    const { w, h } = getBounds(shapeCells)
    const centeredOx = x - Math.floor(w / 2)
    const centeredOy = y - Math.floor(h / 2)
    setAnchor(clampOrigin(centeredOx, centeredOy, shapeCells, state.size))
  }

  const handleConfirmPlace = () => {
    if (!selectedPieceId || !anchor || !placementCheck) return
    if (!placementCheck.ok) {
      sfx.invalid()
      setToast({ text: placementCheck.reason ?? 'Geçersiz konum.', kind: 'error' })
      return
    }
    commitMove(selectedPieceId, shapeCells, anchor.x, anchor.y)
  }

  const cellPx = 360 / state.size
  const p1Start = getStartAnchor(state.size, 'p1')
  const p2Start = getStartAnchor(state.size, 'p2')

  const ghostCells = useMemo(() => {
    if (!anchor || !selectedPieceId || isBotTurn || state.winner !== null) return []
    return shapeCells.map((c) => ({ x: anchor.x + c.x, y: anchor.y + c.y }))
  }, [anchor, selectedPieceId, shapeCells, isBotTurn, state.winner])

  const p1Fill = settings.colorblindPatterns ? 'url(#pat-ivory)' : TEAM_COLORS[0].hex
  const p2Fill = settings.colorblindPatterns ? 'url(#pat-coral)' : TEAM_COLORS[1].hex

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${state.size}×${state.size} • ${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart()}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Top Options */}
      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${boardSize === 14 ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(14, mode, difficulty)
            }}
          >
            14×14 Duo
          </button>
          <button
            type="button"
            className={`seg-btn ${boardSize === 20 ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(20, mode, difficulty)
            }}
          >
            20×20
          </button>
        </div>

        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(boardSize, 'bot', difficulty)
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(boardSize, 'pvp', difficulty)
            }}
          >
            2 Kişi
          </button>
        </div>
      </div>

      {mode === 'bot' && (
        <div className="control-bar" style={{ justifyContent: 'center' }}>
          <div className="seg-group">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  handleRestart(boardSize, 'bot', d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scores */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'p1' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            {names.p1} ({state.remaining.p1.length} parça)
          </span>
          <span className="score-val">{state.placedSquares.p1}</span>
        </div>
        <div className={`score-box ${state.turn === 'p2' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            {mode === 'bot' ? 'Bot' : names.p2} ({state.remaining.p2.length})
          </span>
          <span className="score-val">{state.placedSquares.p2}</span>
        </div>
      </div>

      {/* Board SVG */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 5 }}>
          <svg viewBox="0 0 360 360" width="100%" style={{ display: 'block' }}>
            <SvgTabletopDefs />

            {/* Grid cells */}
            {state.board.map((row, y) =>
              row.map((cell, x) => {
                const isCornerHint = cornerKeySet.has(`${x},${y}`)
                const isP1Start = x === p1Start.x && y === p1Start.y
                const isP2Start = x === p2Start.x && y === p2Start.y
                const rx = x * cellPx
                const ry = y * cellPx
                const placedIdx =
                  placedFx && cell !== null
                    ? placedFx.cells.findIndex((pc) => pc.x === x && pc.y === y)
                    : -1
                const isJustPlaced = placedIdx >= 0

                return (
                  <g
                    key={`${x}-${y}`}
                    style={{ cursor: !isBotTurn && !state.winner ? 'pointer' : 'default' }}
                    onClick={() => handleBoardCellClick(x, y)}
                  >
                    <rect
                      key={isJustPlaced && placedFx ? `cell-${x}-${y}-${placedFx.seq}` : `cell-${x}-${y}`}
                      x={rx + 0.6}
                      y={ry + 0.6}
                      width={cellPx - 1.2}
                      height={cellPx - 1.2}
                      rx={2.5}
                      fill={
                        cell === 'p1'
                          ? p1Fill
                          : cell === 'p2'
                            ? p2Fill
                            : (x + y) % 2 === 0
                              ? '#153640'
                              : '#123039'
                      }
                      stroke={
                        cell === 'p1'
                          ? TEAM_COLORS[0].stroke
                          : cell === 'p2'
                            ? TEAM_COLORS[1].stroke
                            : 'rgba(203, 166, 117, 0.16)'
                      }
                      strokeWidth={cell ? 1.1 : 0.7}
                      className={isJustPlaced ? 'anim-pop' : undefined}
                      style={
                        isJustPlaced
                          ? { animationDelay: `${placedIdx * 35}ms` }
                          : undefined
                      }
                    />

                    {/* Start stars */}
                    {!cell && (isP1Start || isP2Start) && (
                      <circle
                        cx={rx + cellPx / 2}
                        cy={ry + cellPx / 2}
                        r={cellPx * 0.24}
                        fill="none"
                        stroke={isP1Start ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex}
                        strokeWidth={1.6}
                        opacity={0.85}
                      />
                    )}

                    {/* Open corner anchor dot with gentle pulse */}
                    {!cell && isCornerHint && (
                      <circle
                        cx={rx + cellPx / 2}
                        cy={ry + cellPx / 2}
                        r={Math.max(2.4, cellPx * 0.16)}
                        fill={activePlayer === 'p1' ? '#FFF3D1' : '#FF7470'}
                        stroke="#FFFFFF"
                        strokeWidth={0.9}
                        className="anim-pulse-target"
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle Burst at newly placed polyomino centroid */}
            {placedFx && placedFx.cells.length > 0 && (() => {
              const avgX =
                placedFx.cells.reduce((acc, c) => acc + (c.x + 0.5) * cellPx, 0) /
                placedFx.cells.length
              const avgY =
                placedFx.cells.reduce((acc, c) => acc + (c.y + 0.5) * cellPx, 0) /
                placedFx.cells.length
              return (
                <SparkleBurst
                  key={`sp-${placedFx.seq}`}
                  x={avgX}
                  y={avgY}
                  color={placedFx.player === 'p1' ? '#FFB300' : '#FF7470'}
                  radius={22}
                />
              )
            })()}

            {/* Transparent Ghost Preview */}
            <g
              key={transformFx ? `ghost-${transformFx.seq}` : 'ghost'}
              className={transformFx ? 'anim-pop' : undefined}
              style={{ pointerEvents: 'none' }}
            >
              {ghostCells.map((gc, i) => {
                const valid = placementCheck?.ok ?? false
                return (
                  <rect
                    key={i}
                    x={gc.x * cellPx + 1.2}
                    y={gc.y * cellPx + 1.2}
                    width={cellPx - 2.4}
                    height={cellPx - 2.4}
                    rx={3}
                    fill={
                      valid
                        ? activePlayer === 'p1'
                          ? 'rgba(255, 243, 209, 0.78)'
                          : 'rgba(255, 94, 91, 0.75)'
                        : 'rgba(239, 68, 68, 0.48)'
                    }
                    stroke={valid ? '#4CE0B3' : '#FF7B6B'}
                    strokeWidth={2}
                    strokeDasharray={valid ? undefined : '3 2'}
                  />
                )
              })}
            </g>
          </svg>
        </div>
      </div>

      {/* Mobile-Friendly Transform + 1-Square Nudge Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        {/* Rotate & Flip */}
        <div className="control-group">
          <button
            type="button"
            className="btn btn-oak btn-sm"
            disabled={!selectedPieceId || isBotTurn || state.winner !== null}
            onClick={handleRotate}
            title="90° Döndür"
          >
            <span
              key={transformFx?.kind === 'rotate' ? `rot-${transformFx.seq}` : 'rot'}
              className={transformFx?.kind === 'rotate' ? 'anim-pop' : undefined}
              style={{ display: 'inline-flex' }}
            >
              <RotateCw size={15} />
            </span>
            Döndür
          </button>
          <button
            type="button"
            className="btn btn-oak btn-sm"
            disabled={!selectedPieceId || isBotTurn || state.winner !== null}
            onClick={handleFlip}
            title="Aynala"
          >
            <span
              key={transformFx?.kind === 'flip' ? `flip-${transformFx.seq}` : 'flip'}
              className={transformFx?.kind === 'flip' ? 'anim-pop' : undefined}
              style={{ display: 'inline-flex' }}
            >
              <FlipHorizontal2 size={15} />
            </span>
            Aynala
          </button>
        </div>

        {/* 1-Square Fine Nudge Arrows */}
        <div className="control-group" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '0 8px' }}
            aria-label="Sola 1 kare"
            disabled={!anchor || isBotTurn || state.winner !== null}
            onClick={() => handleNudge(-1, 0)}
          >
            <ArrowLeft size={15} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '0 8px' }}
            aria-label="Yukarı 1 kare"
            disabled={!anchor || isBotTurn || state.winner !== null}
            onClick={() => handleNudge(0, -1)}
          >
            <ArrowUp size={15} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '0 8px' }}
            aria-label="Aşağı 1 kare"
            disabled={!anchor || isBotTurn || state.winner !== null}
            onClick={() => handleNudge(0, 1)}
          >
            <ArrowDown size={15} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '0 8px' }}
            aria-label="Sağa 1 kare"
            disabled={!anchor || isBotTurn || state.winner !== null}
            onClick={() => handleNudge(1, 0)}
          >
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Confirm Place */}
        <button
          type="button"
          className={`btn btn-sm ${placementCheck?.ok ? 'btn-primary' : ''}`}
          disabled={!selectedPieceId || !anchor || isBotTurn || state.winner !== null}
          onClick={handleConfirmPlace}
          style={{
            background: placementCheck?.ok
              ? 'linear-gradient(180deg, #34D399 0%, #16A34A 100%)'
              : undefined,
            borderColor: placementCheck?.ok ? '#6EE7B7' : undefined,
            borderBottomColor: placementCheck?.ok ? '#15803D' : undefined,
            color: placementCheck?.ok ? '#FFFFFF' : undefined,
          }}
        >
          <Check size={16} />
          Yerleştir
        </button>
      </div>

      {/* Placement status hint */}
      {placementCheck && !placementCheck.ok && (
        <div
          style={{
            fontSize: '0.78rem',
            color: '#B91C1C',
            background: '#FEE2E2',
            border: '1.5px solid #FCA5A5',
            borderRadius: 10,
            padding: '5px 10px',
            textAlign: 'center',
            fontWeight: 700,
          }}
        >
          {placementCheck.reason}
        </div>
      )}

      {/* 21-Piece Scrollable Tray */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 6,
          padding: 9,
          borderRadius: 16,
          background: '#FFF4DF',
          border: '2px solid #EBD7BA',
          boxShadow: 'inset 0 2px 6px rgba(130, 82, 24, 0.08)',
        }}
      >
        {POLYOMINOES.map((p) => {
          const available = remainingIds.includes(p.id)
          const selected = selectedPieceId === p.id && available && !isBotTurn
          const { w, h } = getBounds(p.cells)
          const cellSize = 7.5
          const padX = (40 - w * cellSize) / 2
          const padY = (40 - h * cellSize) / 2
          const pieceFill = activePlayer === 'p1' ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex
          const pieceStroke = activePlayer === 'p1' ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke
          return (
            <button
              key={p.id}
              type="button"
              disabled={!available || isBotTurn || state.winner !== null}
              onClick={() => handleSelectPiece(p.id)}
              title={`${p.name} (${p.size} kare)`}
              style={{
                aspectRatio: '1',
                padding: 2,
                borderRadius: 10,
                border: selected
                  ? '2.5px solid #16A34A'
                  : available
                    ? '1.5px solid #DEC7A4'
                    : '1px dashed #DFCBB0',
                background: selected
                  ? '#DCFCE7'
                  : available
                    ? '#FFFFFF'
                    : '#F7ECD9',
                boxShadow: selected
                  ? '0 3px 0 #86EFAC'
                  : available
                    ? '0 2px 0 #EBD7BA'
                    : 'none',
                transform: selected ? 'translateY(-1px) scale(1.04)' : undefined,
                transition: 'transform 140ms var(--anim-spring), background-color 120ms ease',
                opacity: available ? 1 : 0.3,
                cursor: available && !isBotTurn ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg viewBox="0 0 40 40" width="100%" height="100%">
                {p.cells.map((c, idx) => (
                  <rect
                    key={idx}
                    x={padX + c.x * cellSize}
                    y={padY + c.y * cellSize}
                    width={cellSize - 1}
                    height={cellSize - 1}
                    rx={1.5}
                    fill={pieceFill}
                    stroke={pieceStroke}
                    strokeWidth={0.85}
                  />
                ))}
              </svg>
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
