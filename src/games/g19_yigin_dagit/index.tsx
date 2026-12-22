import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Undo, X } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { SparkleBurst } from '../../core/fx'
import { scheduleBotMove } from '../../core/geometry'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  BOARD_SIZE,
  applyMove,
  chooseBotMove,
  createInitialState,
  getValidNextSteps,
  samePos,
} from './rules'
import type { Pebble, Pos, QawaleState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

interface DraftSowing {
  origin: Pos
  hand: Pebble[] // bottom -> top
  path: Pos[]
}

const CELL_SIZE = 82
const BOARD_PAD = 16

function cellCenter(pos: Pos): { x: number; y: number } {
  return {
    x: BOARD_PAD + pos.c * CELL_SIZE + CELL_SIZE / 2,
    y: BOARD_PAD + pos.r * CELL_SIZE + CELL_SIZE / 2,
  }
}

export default function YiginDagitGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [state, setState] = useState<QawaleState>(() => createInitialState())
  const [history, setHistory] = useState<QawaleState[]>([])
  const [draft, setDraft] = useState<DraftSowing | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )

  // Toasts fade out on their own (they used to stay until the next move).
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])
  const [dropFx, setDropFx] = useState<{
    seq: number
    cells: Pos[]
    staggered: boolean
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const isBotTurn = mode === 'bot' && state.turn === 'p2' && state.winner === null

  // Compute live board preview while the player is drawing their sowing route step-by-step
  const displayBoard = useMemo<Pebble[][][]>(() => {
    if (!draft) return state.board
    const b: Pebble[][][] = state.board.map((row) => row.map((stack) => [...stack]))
    b[draft.origin.r][draft.origin.c] = []
    for (let i = 0; i < draft.path.length; i++) {
      const step = draft.path[i]
      b[step.r][step.c].push(draft.hand[i])
    }
    return b
  }, [state.board, draft])

  const validNextSteps = useMemo<Pos[]>(() => {
    if (!draft || isBotTurn || state.winner !== null) return []
    return getValidNextSteps(draft.origin, draft.path)
  }, [draft, isBotTurn, state.winner])

  const commitMove = useCallback(
    (origin: Pos, path: Pos[], fromBot = false) => {
      const prev = state
      const next = applyMove(prev, origin, path)
      if (next === prev) return
      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setDraft(null)
      setDropFx({
        seq,
        cells: fromBot ? path : path.length > 0 ? [path[path.length - 1]] : [],
        staggered: fromBot,
      })
      sfx.place()
      setToast(null)
    },
    [state],
  )

  useEffect(() => {
    if (!isBotTurn) return
    return scheduleBotMove(() => {
      const m = chooseBotMove(state, difficulty)
      if (m) commitMove(m.origin, m.path, true)
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
  }, [isBotTurn, state, difficulty, commitMove, settings.reducedMotion, settings.teacherMode])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })

  useEffect(() => {
    if (state.winner && !recordedRef.current) {
      recordedRef.current = true
      const payload: GameResultPayload =
        state.winner === 'draw'
          ? {
              title: 'Berabere!',
              subtitle: 'Tüm çakıllar dağıtıldı, üstten 4’lü oluşmadı.',
              winner: 'draw',
              score: 10,
            }
          : state.winner === 'p1'
            ? {
                title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
                subtitle: 'Üstten bakıldığında 4’lü hat tamamlandı!',
                winner: 'p1',
                score: 20 + state.reserves.p1,
              }
            : {
                title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
                subtitle: 'Üstten bakıldığında 4’lü hat tamamlandı!',
                winner: mode === 'bot' ? 'lose' : 'p2',
                score: 5,
              }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state.winner, state.reserves.p1, mode, recordResult])

  const handleRestart = (nextMode: PlayMode = mode, nextDiff: Difficulty = difficulty) => {
    recordedRef.current = false
    resetRecord()
    setMode(nextMode)
    setDifficulty(nextDiff)
    setState(createInitialState())
    setHistory([])
    setDraft(null)
    setDropFx(null)
    setToast(null)
    setResult(null)
  }

  const handleUndo = () => {
    if (draft) {
      handleStepBack()
      return
    }
    if (history.length === 0) return
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && history[targetIdx].turn === 'p2') {
        targetIdx--
      }
    }
    setState(history[targetIdx])
    setHistory((h) => h.slice(0, targetIdx))
    setDraft(null)
    setDropFx(null)
    setToast(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleStepBack = () => {
    if (!draft) return
    sfx.tap()
    setDropFx(null)
    if (draft.path.length === 0) {
      setDraft(null)
      setToast(null)
    } else {
      setDraft({ ...draft, path: draft.path.slice(0, -1) })
    }
  }

  const handleCellClick = (r: number, c: number) => {
    if (state.winner !== null || isBotTurn) return
    const pos: Pos = { r, c }

    // Phase 1: Select a non-empty stack to add own pebble & pick up
    if (!draft) {
      if (state.board[r][c].length === 0) {
        sfx.invalid()
        setToast({ text: 'Önce dolu bir yığına kendi taşını eklemelisin!', kind: 'error' })
        return
      }
      sfx.tap()
      const hand: Pebble[] = [...state.board[r][c], state.turn]
      setDraft({ origin: pos, hand, path: [] })
      setDropFx(null)
      setToast({
        text: `${hand.length} taş elde! Komşu karelere anında geri dönmeden tek tek dağıt.`,
        kind: 'info',
      })
      return
    }

    // Phase 2: Sowing step-by-step
    const allowed = validNextSteps.some((p) => samePos(p, pos))
    if (!allowed) {
      sfx.invalid()
      setToast({
        text: 'Sadece dikey/yatay komşu kareye gidebilirsin ve anında geri dönemezsin!',
        kind: 'error',
      })
      return
    }

    const nextPath = [...draft.path, pos]
    if (nextPath.length === draft.hand.length) {
      commitMove(draft.origin, nextPath, false)
    } else {
      sfx.slide()
      setDraft({ ...draft, path: nextPath })
      setDropFx({ seq: ++fxSeqRef.current, cells: [pos], staggered: false })
    }
  }

  const pebbleFill = (p: Pebble): string => {
    if (p === 'neutral') return 'url(#grad-amber)'
    if (settings.colorblindPatterns) {
      return p === 'p1' ? 'url(#pat-ivory)' : 'url(#pat-coral)'
    }
    return p === 'p1' ? 'url(#grad-ivory)' : 'url(#grad-coral)'
  }

  const pebbleStroke = (p: Pebble): string => {
    if (p === 'neutral') return TEAM_COLORS[2].stroke
    return p === 'p1' ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke
  }

  const pebbleSymbol = (p: Pebble): string => {
    if (p === 'neutral') return '▲'
    return p === 'p1' ? '●' : '◆'
  }

  const activeRoute = draft
    ? { origin: draft.origin, path: draft.path }
    : state.lastMove
      ? { origin: state.lastMove.origin, path: state.lastMove.path }
      : null

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'}
      canUndo={(history.length > 0 || draft !== null) && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart()}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Mode & Difficulty */}
      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('bot', difficulty)
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('pvp', difficulty)
            }}
          >
            2 Kişi
          </button>
        </div>

        {mode === 'bot' && (
          <div className="seg-group">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  handleRestart('bot', d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reserves */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'p1' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            {names.p1} Taşları
          </span>
          <span className="score-val">
            {draft && state.turn === 'p1' ? state.reserves.p1 - 1 : state.reserves.p1}
          </span>
        </div>
        <div className={`score-box ${state.turn === 'p2' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            {mode === 'bot' ? 'Bot' : names.p2} Taşları
          </span>
          <span className="score-val">
            {draft && state.turn === 'p2' ? state.reserves.p2 - 1 : state.reserves.p2}
          </span>
        </div>
      </div>

      {/* Hand Strip while Sowing */}
      {draft && (
        <div
          className="status-bar"
          style={{
            background: '#ECFDF5',
            borderColor: '#34D399',
            borderBottomColor: '#10B981',
            padding: '8px 12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', color: '#065F46', fontWeight: 800 }}>
              Sıra (Alt→Üst):
            </span>
            {draft.hand.map((p, idx) => {
              const dropped = idx < draft.path.length
              const isNext = idx === draft.path.length
              return (
                <span
                  key={idx}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    background:
                      p === 'neutral'
                        ? TEAM_COLORS[2].hex
                        : p === 'p1'
                          ? TEAM_COLORS[0].hex
                          : TEAM_COLORS[1].hex,
                    border: `1.5px solid ${pebbleStroke(p)}`,
                    color: p === 'p2' ? '#FFFFFF' : '#2A2038',
                    opacity: dropped ? 0.3 : 1,
                    outline: isNext ? '2.5px solid #16A34A' : 'none',
                    outlineOffset: 1,
                    transform: isNext ? 'scale(1.12)' : undefined,
                    transition: 'transform 140ms var(--anim-spring), opacity 140ms ease',
                  }}
                >
                  {pebbleSymbol(p)}
                </span>
              )
            })}
          </div>
          <div className="control-group">
            <button type="button" className="btn btn-sm" onClick={handleStepBack} title="Son adımı geri al">
              <Undo size={14} />
              Adım
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                sfx.tap()
                setDraft(null)
                setDropFx(null)
                setToast(null)
              }}
              title="İptal"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 4x4 Wooden Qawale Board */}
      <div className="oak-frame">
        <div className="wood-surface board-stage" style={{ padding: 6 }}>
          <svg viewBox="0 0 360 360" width="100%" style={{ display: 'block' }}>
            <SvgTabletopDefs />
            <defs>
              <marker
                id="qawale-arrow"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#4CE0B3" />
              </marker>
            </defs>

            {/* 4x4 Carved Grid */}
            {Array.from({ length: BOARD_SIZE }).map((_, r) =>
              Array.from({ length: BOARD_SIZE }).map((__, c) => {
                const stack = displayBoard[r][c]
                const x = BOARD_PAD + c * CELL_SIZE
                const y = BOARD_PAD + r * CELL_SIZE
                const cx = x + CELL_SIZE / 2
                const cy = y + CELL_SIZE / 2

                const isOrigin = draft !== null && draft.origin.r === r && draft.origin.c === c
                const isNextAllowed =
                  draft !== null && validNextSteps.some((p) => p.r === r && p.c === c)
                const isPickable =
                  draft === null && !isBotTurn && state.winner === null && stack.length > 0
                const isWinCell =
                  state.winLine !== null && state.winLine.some((p) => p.r === r && p.c === c)
                const dropStepIdx = dropFx
                  ? dropFx.cells.findLastIndex((p) => p.r === r && p.c === c)
                  : -1
                const isJustDropped = dropStepIdx >= 0

                return (
                  <g
                    key={`${r}-${c}`}
                    style={{ cursor: isNextAllowed || isPickable ? 'pointer' : 'default' }}
                    onClick={() => handleCellClick(r, c)}
                  >
                    <rect
                      x={x + 3}
                      y={y + 3}
                      width={CELL_SIZE - 6}
                      height={CELL_SIZE - 6}
                      rx={12}
                      fill={
                        isWinCell
                          ? 'rgba(62, 180, 137, 0.35)'
                          : isNextAllowed
                            ? 'rgba(52, 211, 153, 0.28)'
                            : isOrigin
                              ? 'rgba(255, 179, 0, 0.28)'
                              : '#6F4C28'
                      }
                      stroke={
                        isWinCell
                          ? '#4CE0B3'
                          : isNextAllowed
                            ? '#4CE0B3'
                            : isOrigin
                              ? '#FFD066'
                              : isPickable
                                ? 'rgba(255, 244, 224, 0.48)'
                                : '#4E341A'
                      }
                      strokeWidth={isWinCell || isNextAllowed || isOrigin ? 3 : 1.5}
                      strokeDasharray={isNextAllowed ? '5 3' : undefined}
                      className={isNextAllowed ? 'anim-pulse-target' : undefined}
                    />

                    {/* Subtle pulsing target dot when cell is empty & next legal step */}
                    {isNextAllowed && stack.length === 0 && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="8"
                        fill="rgba(76, 224, 179, 0.4)"
                        stroke="#4CE0B3"
                        strokeWidth="1.8"
                        className="anim-pulse-target"
                        style={{ pointerEvents: 'none' }}
                      />
                    )}

                    {/* Stacked Pebbles (2.5D vertical stack so buried pebbles show along edge) */}
                    {stack.map((pebble, idx) => {
                      const offsetY = Math.min(idx, 6) * -5.2
                      const isTop = idx === stack.length - 1
                      const shouldPop = isTop && isJustDropped && dropFx !== null
                      return (
                        <g
                          key={shouldPop ? `${idx}-${dropFx.seq}` : idx}
                          filter={isTop ? 'url(#piece-shadow)' : undefined}
                          className={shouldPop ? 'anim-pop' : undefined}
                          style={
                            shouldPop && dropFx.staggered
                              ? { animationDelay: `${Math.min(dropStepIdx, 8) * 60}ms` }
                              : undefined
                          }
                        >
                          <ellipse
                            cx={cx}
                            cy={cy + 12 + offsetY}
                            rx={24}
                            ry={17}
                            fill={pebbleFill(pebble)}
                            stroke={pebbleStroke(pebble)}
                            strokeWidth={1.6}
                          />
                          {isTop && (
                            <text
                              x={cx}
                              y={cy + 16 + offsetY}
                              textAnchor="middle"
                              fill={pebble === 'p2' ? '#FFFDF7' : '#3A2311'}
                              fontSize="12"
                              fontWeight="800"
                              style={{ pointerEvents: 'none' }}
                            >
                              {pebbleSymbol(pebble)}
                            </text>
                          )}
                        </g>
                      )
                    })}

                    {/* Stack height counter */}
                    {stack.length > 0 && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={x + CELL_SIZE - 14}
                          cy={y + CELL_SIZE - 14}
                          r="9.5"
                          fill="#3B2314"
                          stroke="#FFD38D"
                          strokeWidth="1.3"
                        />
                        <text
                          x={x + CELL_SIZE - 14}
                          y={y + CELL_SIZE - 10.6}
                          textAnchor="middle"
                          fill="#FFF8EA"
                          fontSize="10"
                          fontWeight="800"
                          className="font-mono"
                        >
                          {stack.length}
                        </text>
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle Bursts on each dropped cell */}
            {dropFx &&
              dropFx.cells.map((cell, idx) => {
                const center = cellCenter(cell)
                return (
                  <SparkleBurst
                    key={`sp-${dropFx.seq}-${idx}`}
                    x={center.x}
                    y={center.y}
                    color={idx === dropFx.cells.length - 1 ? '#FFB300' : '#4CE0B3'}
                    radius={20}
                  />
                )
              })}

            {/* Route Trail Arrows (live during sowing, subtle for last move) */}
            {activeRoute &&
              activeRoute.path.map((step, i) => {
                const fromPos = i === 0 ? activeRoute.origin : activeRoute.path[i - 1]
                const a = cellCenter(fromPos)
                const b = cellCenter(step)
                return (
                  <g key={i} style={{ pointerEvents: 'none' }} opacity={draft ? 0.95 : 0.48}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#4CE0B3"
                      strokeWidth={draft ? 3 : 2}
                      markerEnd="url(#qawale-arrow)"
                    />
                    {draft && (
                      <g>
                        <circle cx={b.x - 22} cy={b.y - 22} r="9" fill="#3EB489" stroke="#0A1B20" strokeWidth="1.2" />
                        <text
                          x={b.x - 22}
                          y={b.y - 18.6}
                          textAnchor="middle"
                          fill="#0A1B20"
                          fontSize="9.5"
                          fontWeight="800"
                        >
                          {i + 1}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}
          </svg>
        </div>
      </div>

      {/* Legend & Turn Status */}
      <div className="status-bar">
        <div className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.turn === 'p1' ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
          />
          <span>
            {state.winner
              ? 'Oyun Bitti'
              : isBotTurn
                ? 'Bot rota çiziyor...'
                : draft
                  ? `Kalan taş: ${draft.hand.length - draft.path.length}`
                  : state.turn === 'p1'
                    ? `${names.p1}: Dolu yığın seç`
                    : `${names.p2}: Dolu yığın seç`}
          </span>
        </div>
        <span style={{ fontSize: '0.74rem', color: 'var(--text-soft)' }}>
          ▲ Nötr • Geri dönüş yasak
        </span>
      </div>
    </GameFrame>
  )
}
