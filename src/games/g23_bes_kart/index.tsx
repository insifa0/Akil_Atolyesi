import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { findUndoIndex } from '../../core/undo'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import {
  BOARD_SIZE,
  TEMPLES,
  applyMove,
  chooseBotMove,
  createInitialState,
  getCardById,
  getCardOffsetsForPlayer,
  getLegalMoves,
  getLegalMovesForCard,
} from './rules'
import type { OnitamaMove, OnitamaState, Player, Pos } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

interface SavedData {
  state: OnitamaState
  history: OnitamaState[]
  mode: PlayMode
  difficulty: Difficulty
}

const CELL = 58
const PAD = 16
const SVG_SIZE = PAD * 2 + BOARD_SIZE * CELL

function MiniCard({
  cardId,
  perspective,
  selected,
  disabled,
  badge,
  onClick,
}: {
  cardId: string
  perspective: Player
  selected?: boolean
  disabled?: boolean
  badge?: string
  onClick?: () => void
}) {
  const card = getCardById(cardId)
  const offsets = getCardOffsetsForPlayer(cardId, perspective)
  const offsetSet = new Set(offsets.map((o) => `${2 + o.dr},${2 + o.dc}`))

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 10px',
        borderRadius: 15,
        border: selected ? '2px solid #FF9E1B' : '2px solid #EBD7BA',
        borderBottom: selected ? '4px solid #D97706' : '4px solid #D5BC96',
        background: selected
          ? 'linear-gradient(180deg, #FFF9DF 0%, #FFE49E 100%)'
          : 'linear-gradient(180deg, #FFFFFF 0%, #FFF6E5 100%)',
        color: '#2A2038',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.8 : 1,
        flex: 1,
        minWidth: 0,
        transform: selected ? 'translateY(-2px)' : 'none',
        transition: 'transform 150ms var(--anim-spring), box-shadow 150ms ease, border-color 140ms ease',
        boxShadow: selected
          ? '0 6px 14px rgba(255, 158, 27, 0.28)'
          : '0 4px 10px rgba(130, 82, 24, 0.12)',
      }}
    >
      <svg viewBox="0 0 55 55" width={46} height={46} style={{ flexShrink: 0 }}>
        {Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => {
            const isCenter = r === 2 && c === 2
            const isOffset = offsetSet.has(`${r},${c}`)
            return (
              <rect
                key={`${r}-${c}`}
                x={2 + c * 10.5}
                y={2 + r * 10.5}
                width={8.8}
                height={8.8}
                rx={2.2}
                fill={
                  isCenter
                    ? perspective === 1
                      ? '#FFB300'
                      : '#FF5E5B'
                    : isOffset
                      ? '#2ECC71'
                      : '#EFE3CE'
                }
                stroke={
                  isCenter
                    ? perspective === 1
                      ? '#8C5314'
                      : '#9B1F1E'
                    : isOffset
                      ? '#15803D'
                      : '#DFCEB2'
                }
                strokeWidth={isCenter || isOffset ? 0.9 : 0.6}
              />
            )
          }),
        )}
      </svg>
      <div style={{ textAlign: 'left', minWidth: 0 }}>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '0.86rem',
            fontWeight: 700,
            color: '#2A2038',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {card.name}
        </div>
        {badge && (
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              color: selected ? '#B45309' : '#7C6A8C',
            }}
          >
            {badge}
          </div>
        )}
      </div>
    </button>
  )
}

export default function BesKartGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])

  const [state, setState] = useState<OnitamaState>(() => initialSaved?.state ?? createInitialState())
  const [history, setHistory] = useState<OnitamaState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialSaved?.difficulty ?? 'orta')
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [selectedPiece, setSelectedPiece] = useState<Pos | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string; key: number } | null>(null)
  const [callout, setCallout] = useState<{ text: string; tone: 'bonus' | 'win' | 'error'; key: number } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const prevStateRef = useRef(state)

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
    if (state.moveCount > prev.moveCount && state.lastMove?.type === 'move') {
      const to = state.lastMove.to
      const wasCap = prev.board[to.r][to.c] !== null
      setSparkle({
        x: PAD + to.c * CELL + CELL / 2,
        y: PAD + to.r * CELL + CELL / 2,
        color: wasCap ? '#FF5E5B' : '#FFB300',
        key: ++fxIdRef.current,
      })
      if (wasCap) {
        setCallout({ text: 'YAKALANDI!', tone: 'bonus', key: ++fxIdRef.current })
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
    const isP1 = state.winner === 1
    const reasonText =
      state.winReason === 'stream'
        ? 'Akarsu Yolu: Usta rakip Tapınağa ulaştı!'
        : 'Taş Yolu: Rakip Usta ele geçirildi!'
    return {
      title:
        mode === 'bot'
          ? isP1
            ? 'Zafer! Dojo Ustası Sensin'
            : 'Bot Düelloyu Kazandı'
          : isP1
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`,
      subtitle: `${reasonText} (${state.moveCount} hamle)`,
      winner: isP1 ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.winner, state.winReason, state.moveCount, mode, names.p1, names.p2])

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

  // Default to first card of current player when nothing is selected
  const activeCardId =
    selectedCardId && state.hands[state.turn].includes(selectedCardId)
      ? selectedCardId
      : state.hands[state.turn][0]

  const allLegalMoves = useMemo(
    () => (isBotTurn || state.winner !== null ? [] : getLegalMoves(state)),
    [state, isBotTurn],
  )
  const isPassOnly = allLegalMoves.length > 0 && allLegalMoves[0].type === 'pass'

  const cardMoves = useMemo(
    () => (isBotTurn || state.winner !== null ? [] : getLegalMovesForCard(state, activeCardId)),
    [state, activeCardId, isBotTurn],
  )

  const highlightedDestinations = useMemo(() => {
    const map = new Map<string, Extract<OnitamaMove, { type: 'move' }>>()
    if (!selectedPiece) return map
    for (const m of cardMoves) {
      if (m.from.r === selectedPiece.r && m.from.c === selectedPiece.c) {
        map.set(`${m.to.r},${m.to.c}`, m)
      }
    }
    return map
  }, [cardMoves, selectedPiece])

  const movablePiecesForCard = useMemo(() => {
    const s = new Set<string>()
    for (const m of cardMoves) s.add(`${m.from.r},${m.from.c}`)
    return s
  }, [cardMoves])

  const commitMove = useCallback((move: OnitamaMove) => {
    const isCap = move.type === 'move' && state.board[move.to.r][move.to.c] !== null
    const next = applyMove(state, move)
    if (next === state) return
    setHistory((h) => [...h.slice(-60), state])
    setState(next)
    if (isCap) sfx.capture()
    else sfx.slide()
    setSelectedPiece(null)
    setSelectedCardId(null)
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
    const targetMove = highlightedDestinations.get(key)
    if (targetMove) {
      commitMove(targetMove)
      return
    }
    const piece = state.board[r][c]
    if (piece && piece.owner === state.turn) {
      sfx.tap()
      setSelectedPiece((prev) => (prev && prev.r === r && prev.c === c ? null : { r, c }))
      return
    }
    setSelectedPiece(null)
  }

  const handleUndo = () => {
    const idx = findUndoIndex(history, mode === 'bot', (s) => s.turn === 1)
    if (idx < 0) return
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelectedPiece(null)
    setSelectedCardId(null)
    setResultDismissed(false)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setSelectedPiece(null)
    setSelectedCardId(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setSelectedPiece(null)
    setSelectedCardId(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? 'Bot' : '2 Kişi'} • 5×5 Beş Kart`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
    >
      {/* Mode & Difficulty */}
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

      {/* Player 2 Cards (Top) */}
      <div style={{ display: 'flex', gap: 8 }}>
        {state.hands[2].map((cardId) => (
          <MiniCard
            key={`p2-${cardId}`}
            cardId={cardId}
            perspective={2}
            badge={mode === 'bot' ? 'Bot (180°)' : names.p2}
            selected={state.turn === 2 && !isBotTurn && activeCardId === cardId}
            disabled={state.turn !== 2 || isBotTurn || state.winner !== null}
            onClick={() => {
              sfx.tap()
              setSelectedCardId(cardId)
            }}
          />
        ))}
      </div>

      {/* 5x5 Board + Center Card Strip */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', maxHeight: '44dvh' }}
            role="img"
            aria-label="Beş Kart Düellosu 5x5 tahtası"
          >
            <SvgTabletopDefs />

            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (_, c) => {
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const key = `${r},${c}`
                const isP1Temple = r === TEMPLES[1].r && c === TEMPLES[1].c
                const isP2Temple = r === TEMPLES[2].r && c === TEMPLES[2].c
                const isSelected = selectedPiece?.r === r && selectedPiece?.c === c
                const isDest = highlightedDestinations.has(key)
                const isLast =
                  state.lastMove?.type === 'move' &&
                  ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
                    (state.lastMove.to.r === r && state.lastMove.to.c === c))

                return (
                  <g
                    key={`sq-${key}`}
                    onClick={() => handleSquareClick(r, c)}
                    style={{
                      cursor: isDest || state.board[r][c]?.owner === state.turn ? 'pointer' : 'default',
                    }}
                  >
                    <rect
                      x={x + 2}
                      y={y + 2}
                      width={CELL - 4}
                      height={CELL - 4}
                      rx={8}
                      fill={
                        isP1Temple
                          ? '#2B5B66'
                          : isP2Temple
                            ? '#3B4250'
                            : (r + c) % 2 === 0
                              ? '#1E4C58'
                              : '#183F49'
                      }
                      stroke={
                        isSelected
                          ? '#FFD066'
                          : isDest
                            ? '#3EB489'
                            : isP1Temple
                              ? 'rgba(243, 232, 208, 0.5)'
                              : isP2Temple
                                ? 'rgba(219, 104, 88, 0.55)'
                                : 'rgba(243, 232, 208, 0.16)'
                      }
                      strokeWidth={isSelected || isDest ? 2.6 : 1.2}
                    />
                    {isLast && (
                      <rect
                        x={x + 3}
                        y={y + 3}
                        width={CELL - 6}
                        height={CELL - 6}
                        rx={7}
                        fill="#E69F00"
                        opacity={0.18}
                      />
                    )}
                    {/* Temple Arch Emblem */}
                    {(isP1Temple || isP2Temple) && (
                      <path
                        d={`M ${x + 15} ${y + 16} H ${x + CELL - 15} M ${x + 18} ${y + 20} H ${x + CELL - 18} M ${x + 21} ${y + 16} V ${y + 28} M ${x + CELL - 21} ${y + 16} V ${y + 28}`}
                        stroke={isP1Temple ? '#F3E8D0' : '#DB6858'}
                        strokeWidth={2}
                        strokeLinecap="round"
                        opacity={0.35}
                      />
                    )}
                    {/* Legal destination indicator */}
                    {isDest && (
                      <circle
                        cx={x + CELL / 2}
                        cy={y + CELL / 2}
                        r={state.board[r][c] ? 23 : 8}
                        fill={state.board[r][c] ? 'rgba(62, 180, 137, 0.22)' : '#5CE0AE'}
                        stroke={state.board[r][c] ? '#5CE0AE' : 'none'}
                        strokeWidth={2.5}
                        className="anim-pulse-target"
                      />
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
                const cx = PAD + c * CELL + CELL / 2
                const cy = PAD + r * CELL + CELL / 2
                const isMaster = piece.role === 'master'
                const canMove = movablePiecesForCard.has(`${r},${c}`)
                const isSelected = selectedPiece?.r === r && selectedPiece?.c === c
                const isLastDest =
                  state.lastMove?.type === 'move' &&
                  state.lastMove.to.r === r &&
                  state.lastMove.to.c === c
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
                    key={isLastDest ? `p-${r}-${c}-${state.moveCount}` : `p-${r}-${c}`}
                    className={isSelected ? 'piece-selected' : isLastDest ? 'anim-pop' : undefined}
                    style={{
                      pointerEvents: 'none',
                      transformBox: 'fill-box',
                      transformOrigin: 'center',
                    }}
                  >
                    {canMove && !selectedPiece && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isMaster ? 23 : 19}
                        fill="none"
                        stroke="#E6C285"
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                        opacity={0.7}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isMaster ? 20 : 15}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isMaster ? 2.6 : 2}
                      filter="url(#piece-shadow)"
                    />
                    {isMaster ? (
                      <path
                        d={`M ${cx - 8} ${cy + 6} L ${cx - 10} ${cy - 4} L ${cx - 4} ${cy} L ${cx} ${cy - 8} L ${cx + 4} ${cy} L ${cx + 10} ${cy - 4} L ${cx + 8} ${cy + 6} Z`}
                        fill={piece.owner === 1 ? '#8F6B3E' : '#FFF4D8'}
                        stroke={piece.owner === 1 ? '#4E351A' : '#6E251B'}
                        strokeWidth={1}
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

            {sparkle && (
              <SparkleBurst
                key={sparkle.key}
                x={sparkle.x}
                y={sparkle.y}
                color={sparkle.color}
                radius={24}
              />
            )}
          </svg>
        </div>
      </div>

      {callout && <FloatingCallout key={callout.key} text={callout.text} tone={callout.tone} />}

      {/* Player 1 Cards (Bottom) */}
      <div style={{ display: 'flex', gap: 8 }}>
        {state.hands[1].map((cardId) => (
          <MiniCard
            key={`p1-${cardId}`}
            cardId={cardId}
            perspective={1}
            badge={mode === 'bot' ? 'Senin Kartın' : names.p1}
            selected={state.turn === 1 && !isBotTurn && activeCardId === cardId}
            disabled={state.turn !== 1 || isBotTurn || state.winner !== null}
            onClick={() => {
              sfx.tap()
              setSelectedCardId(cardId)
            }}
          />
        ))}
      </div>

      {/* Center Rotating Card & Status */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div style={{ flex: '0 0 46%' }}>
          <MiniCard
            cardId={state.centerCard}
            perspective={state.turn}
            badge="Orta Kart (Sıradaki)"
            disabled
          />
        </div>
        <div className="status-bar" style={{ flex: 1, minHeight: 60 }}>
          <span className="status-pill" style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
            <span
              className="turn-dot"
              style={{ background: state.turn === 1 ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
            />
            {state.winner
              ? state.winner === 1
                ? `${names.p1} kazandı!`
                : `${names.p2} kazandı!`
              : isBotTurn
                ? 'Bot kart seçiyor...'
                : isPassOnly
                  ? 'Hamle yok — kart değiştir.'
                  : selectedPiece
                    ? 'Yeşil kareye dokun.'
                    : 'Kartını ve taşını seç.'}
          </span>
          {isPassOnly && !isBotTurn && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => commitMove({ type: 'pass', cardId: activeCardId })}
            >
              Kart Değiş
            </button>
          )}
        </div>
      </div>
    </GameFrame>
  )
}
