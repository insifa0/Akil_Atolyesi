import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import {
  BOARD_SIZE,
  applyMove,
  chooseBotMove,
  countPieces,
  createInitialState,
  getLegalMoves,
} from './rules'
import type { DamaMove, DamaState, DamaVariant, Pos } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

interface SavedData {
  state: DamaState
  history: DamaState[]
  mode: PlayMode
  difficulty: Difficulty
}

const CELL = 44
const PAD = 14
const SVG_SIZE = PAD * 2 + BOARD_SIZE * CELL

function posKey(p: Pos): string {
  return `${p.r},${p.c}`
}

export default function DamaGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])

  const [state, setState] = useState<DamaState>(() => initialSaved?.state ?? createInitialState('turk'))
  const [history, setHistory] = useState<DamaState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialSaved?.difficulty ?? 'orta')
  const [selectedFrom, setSelectedFrom] = useState<Pos | null>(null)
  const [chainSteps, setChainSteps] = useState<Pos[]>([])
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string; key: number } | null>(null)
  const [callout, setCallout] = useState<{ text: string; tone: 'bonus' | 'win' | 'error'; key: number } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const prevStateRef = useRef(state)

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2400)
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

  useEffect(() => {
    const prev = prevStateRef.current
    if (state.moveCount > prev.moveCount && state.lastMove) {
      const move = state.lastMove
      const dest = move.path[move.path.length - 1]
      const cx = PAD + dest.c * CELL + CELL / 2
      const cy = PAD + dest.r * CELL + CELL / 2
      setSparkle({
        x: cx,
        y: cy,
        color: move.captured.length > 0 ? '#FF5E5B' : '#FFB300',
        key: ++fxIdRef.current,
      })

      const prevPiece = prev.board[move.from.r][move.from.c]
      const nextPiece = state.board[dest.r][dest.c]
      if (prevPiece && !prevPiece.king && nextPiece?.king) {
        setCallout({ text: 'DAMA OLDU! 👑', tone: 'bonus', key: ++fxIdRef.current })
      } else if (move.captured.length >= 2) {
        setCallout({ text: 'SÜPER ATLAMA!', tone: 'bonus', key: ++fxIdRef.current })
      }
    }
    prevStateRef.current = state
  }, [state])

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
    return {
      title:
        state.winner === 'draw'
          ? 'Berabere!'
          : mode === 'bot'
            ? state.winner === 1
              ? 'Zafer! Dama Ustası Sensin'
              : 'Bot Oyunu Kazandı'
            : state.winner === 1
              ? `${names.p1} Kazandı!`
              : `${names.p2} Kazandı!`,
      subtitle: `${state.variant === 'turk' ? 'Türk Daması' : 'Çapraz Dama'} • ${state.moveCount} hamle`,
      winner: state.winner === 'draw' ? 'draw' : state.winner === 1 ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.winner, state.variant, state.moveCount, mode, names.p1, names.p2])

  useEffect(() => {
    if (resultPayload && !recordedRef.current) {
      recordedRef.current = true
      if (resultPayload.winner === 'draw') {
        sfx.turn()
      } else if (mode === 'bot') {
        if (resultPayload.winner === 'p1') sfx.win()
        else sfx.lose()
      } else {
        sfx.win()
      }
      recordResult(resultPayload)
    }
  }, [resultPayload, mode, recordResult])

  const isBotTurn = mode === 'bot' && state.turn === 2 && state.winner === null

  const legalMoves = useMemo(
    () => (isBotTurn || state.winner !== null ? [] : getLegalMoves(state)),
    [state, isBotTurn],
  )

  const mustCapture = legalMoves.length > 0 && legalMoves[0].captured.length > 0
  const maxCaptureCount = mustCapture ? legalMoves[0].captured.length : 0

  const movableOrigins = useMemo(() => {
    const s = new Set<string>()
    for (const m of legalMoves) s.add(posKey(m.from))
    return s
  }, [legalMoves])

  // Moves matching selected piece and partial multi-capture steps
  const matchingMoves = useMemo(() => {
    if (!selectedFrom) return []
    return legalMoves.filter((m) => {
      if (m.from.r !== selectedFrom.r || m.from.c !== selectedFrom.c) return false
      if (m.path.length < chainSteps.length) return false
      for (let i = 0; i < chainSteps.length; i++) {
        if (m.path[i].r !== chainSteps[i].r || m.path[i].c !== chainSteps[i].c) return false
      }
      return true
    })
  }, [legalMoves, selectedFrom, chainSteps])

  // Next legal step squares
  const nextStepSquares = useMemo(() => {
    const map = new Map<string, Pos>()
    const stepIdx = chainSteps.length
    for (const m of matchingMoves) {
      if (m.path[stepIdx]) {
        map.set(posKey(m.path[stepIdx]), m.path[stepIdx])
      }
    }
    return map
  }, [matchingMoves, chainSteps.length])

  // Squares already jumped in partial chain (for visual feedback)
  const partialCapturedKeys = useMemo(() => {
    const s = new Set<string>()
    if (matchingMoves.length > 0 && chainSteps.length > 0) {
      const sample = matchingMoves[0]
      for (let i = 0; i < chainSteps.length; i++) {
        if (sample.captured[i]) s.add(posKey(sample.captured[i]))
      }
    }
    return s
  }, [matchingMoves, chainSteps.length])

  const commitMove = useCallback((move: DamaMove) => {
    const next = applyMove(state, move)
    if (next === state) return
    setHistory((h) => [...h.slice(-60), state])
    setState(next)
    setSelectedFrom(null)
    setChainSteps([])
    if (move.captured.length > 0) sfx.capture()
    else sfx.slide()
  }, [state])

  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const move = chooseBotMove(state, difficulty)
      if (move) commitMove(move)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, difficulty, settings.reducedMotion, commitMove])

  const handleSquareClick = (r: number, c: number) => {
    if (isBotTurn || state.winner !== null) return
    const key = `${r},${c}`

    // Clicking a highlighted destination step
    if (selectedFrom && nextStepSquares.has(key)) {
      const nextSteps = [...chainSteps, { r, c }]
      const filtered = matchingMoves.filter(
        (m) =>
          m.path.length >= nextSteps.length &&
          m.path[nextSteps.length - 1].r === r &&
          m.path[nextSteps.length - 1].c === c,
      )
      const exactComplete = filtered.find((m) => m.path.length === nextSteps.length)
      if (exactComplete && filtered.length === 1) {
        commitMove(exactComplete)
      } else if (filtered.length > 0) {
        sfx.capture()
        setChainSteps(nextSteps)
      }
      return
    }

    // If mid-chain, clicking elsewhere cancels partial chain
    const piece = state.board[r][c]
    if (piece && piece.owner === state.turn) {
      if (movableOrigins.has(key)) {
        sfx.tap()
        if (selectedFrom && selectedFrom.r === r && selectedFrom.c === c && chainSteps.length === 0) {
          setSelectedFrom(null)
        } else {
          setSelectedFrom({ r, c })
          setChainSteps([])
        }
      } else {
        sfx.invalid()
        if (mustCapture) {
          setToast({
            text:
              state.variant === 'turk'
                ? `Zorunlu alma! En çok taş yiyen (${maxCaptureCount} taş) hamleyi seçmelisin.`
                : 'Zorunlu alma var! Rakip taşı yiyebilen taşını seç.',
            kind: 'error',
          })
        }
      }
      return
    }

    if (chainSteps.length > 0) {
      setChainSteps([])
    } else {
      setSelectedFrom(null)
    }
  }

  const handleVariantChange = (variant: DamaVariant) => {
    if (variant === state.variant) return
    sfx.tap()
    clearGameState(meta.id)
    setState(createInitialState(variant))
    setHistory([])
    setSelectedFrom(null)
    setChainSteps([])
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialState(state.variant))
    setHistory([])
    setSelectedFrom(null)
    setChainSteps([])
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const handleUndo = () => {
    if (history.length === 0) return
    const stepsBack = mode === 'bot' && state.turn === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelectedFrom(null)
    setChainSteps([])
    setResultDismissed(false)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialState(state.variant))
    setHistory([])
    setSelectedFrom(null)
    setChainSteps([])
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
    setToast(null)
  }

  const p1Counts = countPieces(state.board, 1)
  const p2Counts = countPieces(state.board, 2)
  const activeChainPos = chainSteps.length > 0 ? chainSteps[chainSteps.length - 1] : null

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${state.variant === 'turk' ? 'Türk Daması' : 'Çapraz Dama'} • ${mode === 'bot' ? 'Bot' : '2 Kişi'}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
    >
      {/* Variant + Mode controls */}
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Dama Varyantı">
          <button
            type="button"
            className={`seg-btn ${state.variant === 'turk' ? 'active' : ''}`}
            onClick={() => handleVariantChange('turk')}
          >
            Türk Daması
          </button>
          <button
            type="button"
            className={`seg-btn ${state.variant === 'capraz' ? 'active' : ''}`}
            onClick={() => handleVariantChange('capraz')}
          >
            Çapraz Dama
          </button>
        </div>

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
      </div>

      {mode === 'bot' && (
        <div className="control-bar" style={{ justifyContent: 'flex-end' }}>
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
        </div>
      )}

      {/* Score Row */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 1 && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            <span>
              {mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen' : names.p1} {settings.colorblindPatterns ? TEAM_COLORS[0].symbol : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">{p1Counts.total} taş</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>{p1Counts.kings} Dama</div>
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
            <div className="score-val">{p2Counts.total} taş</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>{p2Counts.kings} Dama</div>
          </div>
        </div>
      </div>

      {/* 8x8 Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 4 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', maxHeight: '56dvh' }}
            role="img"
            aria-label="8x8 Dama tahtası"
          >
            <SvgTabletopDefs />

            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (_, c) => {
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const isDark = (r + c) % 2 === 1
                const key = `${r},${c}`
                const isTarget = nextStepSquares.has(key)
                const isOriginSelected = selectedFrom?.r === r && selectedFrom?.c === c
                const isLastDest =
                  state.lastMove !== null &&
                  state.lastMove.path[state.lastMove.path.length - 1].r === r &&
                  state.lastMove.path[state.lastMove.path.length - 1].c === c
                const isLastFrom =
                  state.lastMove !== null &&
                  state.lastMove.from.r === r &&
                  state.lastMove.from.c === c

                const baseFill =
                  state.variant === 'turk'
                    ? isDark
                      ? '#1C4651'
                      : '#265966'
                    : isDark
                      ? '#173C46'
                      : '#D9BF96'

                return (
                  <g
                    key={`sq-${key}`}
                    onClick={() => handleSquareClick(r, c)}
                    style={{
                      cursor: isTarget || movableOrigins.has(key) ? 'pointer' : 'default',
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={CELL}
                      height={CELL}
                      fill={baseFill}
                      stroke="rgba(16, 41, 48, 0.35)"
                      strokeWidth={0.8}
                    />
                    {(isLastDest || isLastFrom) && (
                      <rect
                        x={x + 1}
                        y={y + 1}
                        width={CELL - 2}
                        height={CELL - 2}
                        fill="#E69F00"
                        opacity={0.22}
                      />
                    )}
                    {isOriginSelected && (
                      <rect
                        x={x + 1.5}
                        y={y + 1.5}
                        width={CELL - 3}
                        height={CELL - 3}
                        fill="none"
                        stroke="#FFF3D1"
                        strokeWidth={2.4}
                        rx={3}
                      />
                    )}
                    {isTarget && (
                      <g>
                        <rect
                          x={x + 2}
                          y={y + 2}
                          width={CELL - 4}
                          height={CELL - 4}
                          fill="rgba(62, 180, 137, 0.25)"
                          stroke="#3EB489"
                          strokeWidth={2}
                          rx={4}
                        />
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={6.5}
                          fill="#5CE0AE"
                          className="anim-pulse-target"
                        />
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Pieces */}
            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (_, c) => {
                const piece = state.board[r][c]
                if (!piece) return null
                const key = `${r},${c}`
                // Hide piece at origin while mid-chain previewing
                if (activeChainPos && selectedFrom && selectedFrom.r === r && selectedFrom.c === c) {
                  return null
                }
                const cx = PAD + c * CELL + CELL / 2
                const cy = PAD + r * CELL + CELL / 2
                const isMovable = movableOrigins.has(key)
                const isSelected = selectedFrom?.r === r && selectedFrom?.c === c
                const isLastDest =
                  state.lastMove !== null &&
                  state.lastMove.path[state.lastMove.path.length - 1].r === r &&
                  state.lastMove.path[state.lastMove.path.length - 1].c === c
                const isFadedCap = partialCapturedKeys.has(key)
                const fill = settings.colorblindPatterns
                  ? piece.owner === 1
                    ? 'url(#pat-ivory)'
                    : 'url(#pat-coral)'
                  : piece.owner === 1
                    ? 'url(#grad-ivory)'
                    : 'url(#grad-coral)'
                const stroke = piece.owner === 1 ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke

                return (
                  <g
                    key={isLastDest ? `p-${key}-${state.moveCount}` : `p-${key}`}
                    opacity={isFadedCap ? 0.35 : 1}
                    className={isSelected ? 'piece-selected' : isLastDest ? 'anim-pop' : undefined}
                    style={{
                      pointerEvents: 'none',
                      transformBox: 'fill-box',
                      transformOrigin: 'center',
                    }}
                  >
                    {mustCapture && isMovable && !selectedFrom && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={19}
                        fill="none"
                        stroke="#FFD066"
                        strokeWidth={2.2}
                        strokeDasharray="4 3"
                        className="anim-pulse-target"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={16}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={2}
                      filter="url(#piece-shadow)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={11.5}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={1}
                      opacity={0.45}
                    />
                    {piece.king ? (
                      <path
                        d={`M ${cx - 8} ${cy + 5} L ${cx - 9} ${cy - 4} L ${cx - 4} ${cy} L ${cx} ${cy - 7} L ${cx + 4} ${cy} L ${cx + 9} ${cy - 4} L ${cx + 8} ${cy + 5} Z`}
                        fill={piece.owner === 1 ? '#8F6B3E' : '#FFF4D8'}
                        stroke={piece.owner === 1 ? '#4E351A' : '#6E251B'}
                        strokeWidth={0.9}
                      />
                    ) : (
                      settings.colorblindPatterns && (
                        <text
                          x={cx}
                          y={cy + 4.5}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill={piece.owner === 1 ? '#5B4021' : '#FFFDF7'}
                        >
                          {piece.owner === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                        </text>
                      )
                    )}
                  </g>
                )
              }),
            )}

            {/* Mid-chain ghost piece */}
            {activeChainPos && selectedFrom && (() => {
              const piece = state.board[selectedFrom.r][selectedFrom.c]
              if (!piece) return null
              const cx = PAD + activeChainPos.c * CELL + CELL / 2
              const cy = PAD + activeChainPos.r * CELL + CELL / 2
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={16}
                  fill={piece.owner === 1 ? 'url(#grad-ivory)' : 'url(#grad-coral)'}
                  stroke="#FFD066"
                  strokeWidth={2.5}
                  opacity={0.9}
                  style={{ pointerEvents: 'none' }}
                />
              )
            })()}

            {sparkle && (
              <SparkleBurst
                key={sparkle.key}
                x={sparkle.x}
                y={sparkle.y}
                color={sparkle.color}
                radius={22}
              />
            )}
          </svg>
        </div>
      </div>

      {callout && <FloatingCallout key={callout.key} text={callout.text} tone={callout.tone} />}

      {/* Status Bar */}
      <div className="status-bar">
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.turn === 1 ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
          />
          {state.winner
            ? state.winner === 'draw'
              ? 'Oyun berabere bitti.'
              : `${state.winner === 1 ? names.p1 : names.p2} kazandı!`
            : isBotTurn
              ? 'Bot hamlesini düşünüyor...'
              : chainSteps.length > 0
                ? 'Zincirleme alma devam ediyor — sıradaki atlama karesine dokun.'
                : mustCapture
                  ? state.variant === 'turk'
                    ? `Zorunlu alma (${maxCaptureCount} taş)! İşaretli taşını seç.`
                    : 'Zorunlu alma! İşaretli taşını seç.'
                  : selectedFrom
                    ? 'Yeşil ile işaretli hedef kareye dokun.'
                    : 'Hareket ettirmek için kendi taşını seç.'}
        </span>
      </div>
    </GameFrame>
  )
}
