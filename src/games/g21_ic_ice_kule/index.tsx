import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { scheduleBotMove } from '../../core/geometry'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  BOARD_SIZE,
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalTargetsForSource,
  getTopPiece,
  validateMove,
} from './rules'
import type { GobbletSource, GobbletState, PieceSize, Player } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL_SIZE = 82
const BOARD_PAD = 16

const SIZE_RADIUS: Record<PieceSize, number> = {
  1: 12,
  2: 18,
  3: 24.5,
  4: 31,
}

function sameSource(a: GobbletSource | null, b: GobbletSource | null): boolean {
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === 'reserve' && b.kind === 'reserve') return a.stackIndex === b.stackIndex
  if (a.kind === 'board' && b.kind === 'board') return a.r === b.r && a.c === b.c
  return false
}

export default function IcIceKuleGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [state, setState] = useState<GobbletState>(() => createInitialState())
  const [history, setHistory] = useState<GobbletState[]>([])
  const [selectedSource, setSelectedSource] = useState<GobbletSource | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [callout, setCallout] = useState<{
    id: number
    text: string
    tone: 'bonus' | 'win' | 'error'
  } | null>(null)
  const [moveFx, setMoveFx] = useState<{
    seq: number
    r: number
    c: number
    gobbled: boolean
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const isBotTurn = mode === 'bot' && state.turn === 'p2' && state.winner === null

  const legalTargets = useMemo(() => {
    if (!selectedSource || isBotTurn || state.winner !== null) return new Set<string>()
    return new Set(
      getLegalTargetsForSource(state, selectedSource).map((c) => `${c.r},${c.c}`),
    )
  }, [state, selectedSource, isBotTurn])

  const commitMove = useCallback(
    (from: GobbletSource, r: number, c: number) => {
      const prev = state
      const next = applyMove(prev, { from, to: { r, c } })
      if (next === prev) return

      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setSelectedSource(null)
      setMoveFx({
        seq,
        r,
        c,
        gobbled: Boolean(next.lastMove?.gobbled),
      })

      if (next.revealedWinByLift) {
        sfx.invalid()
        setToast({
          text: 'Taş kalkınca alttan rakibin 4’lüsü açığa çıktı!',
          kind: 'error',
        })
      } else if (next.lastMove?.gobbled) {
        sfx.capture()
        setCallout({ id: seq, text: 'YUTTU! 🪆', tone: 'bonus' })
        setToast({ text: `Boyut ${next.lastMove.size} taş, küçük taşı yuttu!`, kind: 'success' })
      } else {
        sfx.place()
        setToast(null)
      }
    },
    [state],
  )

  useEffect(() => {
    if (!isBotTurn) return
    return scheduleBotMove(() => {
      const m = chooseBotMove(state, difficulty)
      if (m) commitMove(m.from, m.to.r, m.to.c)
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
      const sub = state.revealedWinByLift
        ? 'Taş kaldırıldığında altta 4’lü açığa çıktı!'
        : '4’lü hat tamamlandı!'
      const payload: GameResultPayload =
        state.winner === 'draw'
          ? {
              title: 'Berabere!',
              subtitle: 'Hamle sınırına ulaşıldı.',
              winner: 'draw',
              score: 10,
            }
          : state.winner === 'p1'
            ? {
                title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
                subtitle: sub,
                winner: 'p1',
                score: 25,
              }
            : {
                title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
                subtitle: sub,
                winner: mode === 'bot' ? 'lose' : 'p2',
                score: 5,
              }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state.winner, state.revealedWinByLift, mode, recordResult])

  const handleRestart = (nextMode: PlayMode = mode, nextDiff: Difficulty = difficulty) => {
    recordedRef.current = false
    resetRecord()
    setMode(nextMode)
    setDifficulty(nextDiff)
    setState(createInitialState())
    setHistory([])
    setSelectedSource(null)
    setMoveFx(null)
    setCallout(null)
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
    setState(history[targetIdx])
    setHistory((h) => h.slice(0, targetIdx))
    setSelectedSource(null)
    setMoveFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleSelectReserve = (owner: Player, stackIndex: 0 | 1 | 2) => {
    if (state.winner !== null || isBotTurn) return
    if (owner !== state.turn) {
      sfx.invalid()
      setToast({ text: 'Sadece kendi rezervinden taş seçebilirsin.', kind: 'error' })
      return
    }
    const stack = state.reserves[owner][stackIndex]
    if (stack.length === 0) return
    const src: GobbletSource = { kind: 'reserve', stackIndex }
    if (sameSource(selectedSource, src)) {
      sfx.tap()
      setSelectedSource(null)
      setToast(null)
      return
    }
    sfx.tap()
    setSelectedSource(src)
    setToast({
      text: `Rezervden Boyut ${stack[stack.length - 1]} seçildi — hedef kareye dokun.`,
      kind: 'info',
    })
  }

  const handleBoardClick = (r: number, c: number) => {
    if (state.winner !== null || isBotTurn) return
    const top = getTopPiece(state.board, r, c)

    // If a source is selected, try placing onto (r, c)
    if (selectedSource) {
      if (selectedSource.kind === 'board' && selectedSource.r === r && selectedSource.c === c) {
        sfx.tap()
        setSelectedSource(null)
        setToast(null)
        return
      }
      const check = validateMove(state, { from: selectedSource, to: { r, c } })
      if (check.ok) {
        commitMove(selectedSource, r, c)
        return
      }
      // If user tapped another one of their own visible board pieces that cannot be gobbled, switch selection smoothly
      if (top && top.owner === state.turn) {
        sfx.tap()
        setSelectedSource({ kind: 'board', r, c })
        setToast({
          text: `Boyut ${top.size} taş seçildi (altındaki taş gizli kalır) — hedef kareye dokun.`,
          kind: 'info',
        })
        return
      }
      sfx.invalid()
      setToast({ text: check.reason ?? 'Bu kareye oynanamaz.', kind: 'error' })
      return
    }

    // No source selected yet: select own visible piece on board
    if (top && top.owner === state.turn) {
      sfx.tap()
      setSelectedSource({ kind: 'board', r, c })
      setToast({
        text: `Boyut ${top.size} taş seçildi (altındaki taş gizli kalır) — hedef kareye dokun.`,
        kind: 'info',
      })
    } else {
      sfx.invalid()
      setToast({
        text: 'Önce rezervden veya tahtadaki kendi taşlarından birini seç!',
        kind: 'error',
      })
    }
  }

  const getPieceFill = (owner: Player) =>
    settings.colorblindPatterns
      ? owner === 'p1'
        ? 'url(#pat-ivory)'
        : 'url(#pat-coral)'
      : owner === 'p1'
        ? 'url(#grad-ivory)'
        : 'url(#grad-coral)'

  const renderReserveRow = (owner: Player, label: string) => {
    const isActive = state.turn === owner && state.winner === null && !(mode === 'bot' && owner === 'p2')
    const stacks = state.reserves[owner]
    return (
      <div
        className={`score-box ${state.turn === owner && !state.winner ? 'active' : ''}`}
        style={{ padding: '7px 10px' }}
      >
        <div className="score-label" style={{ fontSize: '0.78rem' }}>
          <span
            className="turn-dot"
            style={{ background: owner === 'p1' ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
          />
          {label}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {stacks.map((stack, idx) => {
            const topSize = stack.length > 0 ? stack[stack.length - 1] : null
            const src: GobbletSource = { kind: 'reserve', stackIndex: idx as 0 | 1 | 2 }
            const isSel = isActive && sameSource(selectedSource, src)
            return (
              <button
                key={idx}
                type="button"
                disabled={!isActive || topSize === null}
                onClick={() => handleSelectReserve(owner, idx as 0 | 1 | 2)}
                aria-label={`${label} Yığın ${idx + 1}: ${topSize ? `Boyut ${topSize}` : 'Boş'}`}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  border: isSel
                    ? '2.5px solid #16A34A'
                    : topSize !== null
                      ? '2px solid #EBD7BA'
                      : '1.5px dashed #DEC7A4',
                  background: isSel
                    ? '#DCFCE7'
                    : topSize !== null
                      ? '#FFF8EA'
                      : '#F7ECD9',
                  boxShadow: isSel
                    ? '0 4px 10px rgba(22, 163, 74, 0.24)'
                    : topSize !== null
                      ? '0 2px 0 #DFC7A4'
                      : 'none',
                  transform: isSel ? 'translateY(-3px) scale(1.06)' : undefined,
                  transition: 'transform 150ms var(--anim-spring), background-color 120ms ease',
                  cursor: isActive && topSize !== null ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  position: 'relative',
                }}
              >
                {topSize !== null ? (
                  <>
                    <span
                      style={{
                        width: 12 + topSize * 4,
                        height: 12 + topSize * 4,
                        borderRadius: '50%',
                        background: owner === 'p1' ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex,
                        border: `2px solid ${owner === 'p1' ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: owner === 'p1' ? '#3A2311' : '#FFFDF7',
                      }}
                    >
                      {topSize}
                    </span>
                    {stack.length > 1 && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 1,
                          right: 2,
                          fontSize: '0.58rem',
                          color: '#5C4630',
                          background: 'rgba(255, 255, 255, 0.88)',
                          borderRadius: 4,
                          padding: '0 2px',
                          fontWeight: 800,
                        }}
                      >
                        ×{stack.length}
                      </span>
                    )}
                  </>
                ) : (
                  <span style={{ fontSize: '0.72rem', color: '#B8A48C', fontWeight: 700 }}>—</span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart()}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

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

      {/* Top Reserve (P2 / Bot) */}
      {renderReserveRow('p2', mode === 'bot' ? 'Bot Rezervi' : `${names.p2} Rezervi`)}

      {/* 4x4 Gobblet Board SVG */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg viewBox="0 0 360 360" width="100%" style={{ display: 'block' }}>
            <SvgTabletopDefs />

            {Array.from({ length: BOARD_SIZE }).map((_, r) =>
              Array.from({ length: BOARD_SIZE }).map((__, c) => {
                const stack = state.board[r][c]
                const top = stack.length > 0 ? stack[stack.length - 1] : null
                const hasHiddenBeneath = stack.length > 1 // Neutral memory cue ONLY — never show buried color!

                const x = BOARD_PAD + c * CELL_SIZE
                const y = BOARD_PAD + r * CELL_SIZE
                const cx = x + CELL_SIZE / 2
                const cy = y + CELL_SIZE / 2

                const isSelected =
                  selectedSource?.kind === 'board' &&
                  selectedSource.r === r &&
                  selectedSource.c === c
                const isTarget = legalTargets.has(`${r},${c}`)
                const isWinCell =
                  state.winLine !== null && state.winLine.some((p) => p.r === r && p.c === c)
                const isLastDest =
                  state.lastMove !== null &&
                  state.lastMove.to.r === r &&
                  state.lastMove.to.c === c
                const isJustMoved = moveFx !== null && moveFx.r === r && moveFx.c === c

                return (
                  <g
                    key={`${r}-${c}`}
                    style={{
                      cursor:
                        !isBotTurn &&
                        state.winner === null &&
                        (isTarget || (top && top.owner === state.turn))
                          ? 'pointer'
                          : 'default',
                    }}
                    onClick={() => handleBoardClick(r, c)}
                  >
                    <rect
                      x={x + 3}
                      y={y + 3}
                      width={CELL_SIZE - 6}
                      height={CELL_SIZE - 6}
                      rx={12}
                      fill={
                        isWinCell
                          ? 'rgba(62, 180, 137, 0.34)'
                          : isTarget
                            ? 'rgba(62, 180, 137, 0.24)'
                            : (r + c) % 2 === 0
                              ? '#163B45'
                              : '#12313A'
                      }
                      stroke={
                        isWinCell
                          ? '#4CE0B3'
                          : isSelected
                            ? '#FFD066'
                            : isTarget
                              ? '#4CE0B3'
                              : isLastDest
                                ? 'rgba(255, 211, 141, 0.8)'
                                : 'rgba(203, 166, 117, 0.24)'
                      }
                      strokeWidth={isWinCell || isSelected || isTarget ? 2.8 : 1.3}
                      strokeDasharray={isTarget ? '5 3' : undefined}
                      className={isTarget ? 'anim-pulse-target' : undefined}
                    />

                    {/* Visible top piece ONLY (never reveal hidden piece colors!) */}
                    {top && (
                      <g
                        key={isJustMoved && moveFx ? `gob-${r}-${c}-${moveFx.seq}` : `gob-${r}-${c}`}
                        filter={isSelected ? undefined : 'url(#piece-shadow)'}
                        className={
                          isSelected
                            ? 'piece-selected'
                            : isJustMoved
                              ? 'anim-pop'
                              : undefined
                        }
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={SIZE_RADIUS[top.size]}
                          fill={getPieceFill(top.owner)}
                          stroke={
                            isSelected
                              ? '#FFD066'
                              : top.owner === 'p1'
                                ? TEAM_COLORS[0].stroke
                                : TEAM_COLORS[1].stroke
                          }
                          strokeWidth={isSelected ? 3.2 : 2}
                        />
                        {/* Concentric goblet rim */}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={Math.max(5, SIZE_RADIUS[top.size] - 5)}
                          fill="none"
                          stroke={
                            top.owner === 'p1'
                              ? 'rgba(125, 106, 78, 0.45)'
                              : 'rgba(255, 253, 247, 0.38)'
                          }
                          strokeWidth="1.2"
                        />
                        <text
                          x={cx}
                          y={cy + 4.5}
                          textAnchor="middle"
                          fill={top.owner === 'p1' ? '#3A2311' : '#FFFDF7'}
                          fontSize={top.size === 1 ? '10' : '12.5'}
                          fontWeight="800"
                          className="font-mono"
                          style={{ pointerEvents: 'none' }}
                        >
                          {settings.colorblindPatterns
                            ? `${top.owner === 'p1' ? '●' : '◆'}${top.size}`
                            : top.size}
                        </text>
                      </g>
                    )}

                    {/* Strictly NEUTRAL "hidden piece underneath" badge (zero color leak!) */}
                    {hasHiddenBeneath && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={x + CELL_SIZE - 14}
                          cy={y + 14}
                          r="7.5"
                          fill="#102930"
                          stroke="#9CB4B9"
                          strokeWidth="1.2"
                        />
                        <circle cx={x + CELL_SIZE - 14} cy={y + 14} r="2.6" fill="#B8CDD1" />
                      </g>
                    )}

                    {/* Empty target dot */}
                    {!top && isTarget && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="7.5"
                        fill="rgba(76, 224, 179, 0.48)"
                        stroke="#4CE0B3"
                        strokeWidth="1.8"
                        className="anim-pulse-target"
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle Burst on placed or gobbled cell */}
            {moveFx && (
              <SparkleBurst
                key={`sp-${moveFx.seq}`}
                x={BOARD_PAD + moveFx.c * CELL_SIZE + CELL_SIZE / 2}
                y={BOARD_PAD + moveFx.r * CELL_SIZE + CELL_SIZE / 2}
                color={moveFx.gobbled ? '#FFB300' : '#4CE0B3'}
                radius={moveFx.gobbled ? 28 : 20}
              />
            )}
          </svg>
        </div>
      </div>

      {/* Bottom Reserve (P1) */}
      {renderReserveRow('p1', `${names.p1} Rezervi`)}

      {/* Neutral Memory Legend */}
      <div className="status-bar" style={{ padding: '7px 12px', fontSize: '0.76rem' }}>
        <span style={{ color: 'var(--text-soft)', fontWeight: 700 }}>
          Boyut: 1 (küçük) → 4 (en büyük) • <strong style={{ color: '#2A2038' }}>◉</strong> Altında gizli taş var
        </span>
        <span style={{ color: '#B45309', fontWeight: 800 }}>
          {state.winner
            ? 'Oyun Bitti'
            : isBotTurn
              ? 'Bot düşünüyor...'
              : state.turn === 'p1'
                ? `Sıra: ${names.p1}`
                : `Sıra: ${names.p2}`}
        </span>
      </div>
    </GameFrame>
  )
}
