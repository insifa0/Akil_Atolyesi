import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { SparkleBurst } from '../../core/fx'
import { axialToPixelPointy, hexPolygonPoints, scheduleBotMove } from '../../core/geometry'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  HEX_BOARD_SIZE,
  applyHexAction,
  canSwap,
  createInitialHexState,
  pickHexBotAction,
} from './rules'
import type { HexAction, HexState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL_SIZE = 18.5

interface SavedHex {
  state: HexState
  mode: PlayMode
  difficulty: Difficulty
}

function cellCenter(r: number, c: number): { x: number; y: number } {
  // Center the 9x9 rhombus around (0, 0) using axialToPixelPointy(q=c, r=r)
  const raw = axialToPixelPointy(c, r, CELL_SIZE)
  const mid = axialToPixelPointy(4, 4, CELL_SIZE)
  return { x: raw.x - mid.x, y: raw.y - mid.y }
}

export default function AltigenKopruGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedHex>(meta.id), [meta.id])
  const [state, setState] = useState<HexState>(() => initialSaved?.state ?? createInitialHexState())
  const [history, setHistory] = useState<HexState[]>([])
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved?.difficulty ?? 'orta')
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [fxTick, setFxTick] = useState(0)
  const [sparkle, setSparkle] = useState<{ id: number; x: number; y: number; color: string } | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const botThinking = mode === 'bot' && state.currentPlayer === 2 && state.winner === null

  useEffect(() => {
    if (state.winner === null && state.moveCount > 0) {
      saveGameState<SavedHex>(meta.id, { state, mode, difficulty })
    } else if (state.winner !== null) {
      clearGameState(meta.id)
    }
  }, [state, mode, difficulty, meta.id])

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!sparkle) return
    const t = window.setTimeout(() => setSparkle(null), 500)
    return () => window.clearTimeout(t)
  }, [sparkle])

  const triggerPlaceFx = useCallback((next: HexState, mover: 1 | 2) => {
    if (!next.lastMove) return
    const pt = cellCenter(next.lastMove.r, next.lastMove.c)
    fxIdRef.current += 1
    const id = fxIdRef.current
    setFxTick(id)
    setSparkle({
      id,
      x: pt.x,
      y: pt.y,
      color: next.winner ? '#FFB300' : mover === 1 ? '#FFB300' : '#FF5E5B',
    })
  }, [])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: HexState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      const p1Won = next.winner === 1
      const title =
        mode === 'bot'
          ? p1Won
            ? `Zafer! ${names.p1} Köprüsü Kuruldu`
            : 'Bot Köprüyü Tamamladı'
          : p1Won
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`
      const payload: GameResultPayload = {
        title,
        subtitle: `${p1Won ? 'Üst–Alt' : 'Sol–Sağ'} kesintisiz bağlantı ${next.winningPath.length} taşla tamamlandı!`,
        winner: p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: Math.max(100, 1000 - next.moveCount * 12),
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  const commitAction = useCallback(
    (action: HexAction) => {
      const mover = state.currentPlayer
      const next = applyHexAction(state, action)
      if (next === state) return
      setHistory((h) => [...h, state])
      setState(next)
      triggerPlaceFx(next, mover)
      if (action.type === 'swap') {
        sfx.slide()
        showToast('Takas (Swap) uygulandı! İlk taş aynalanıp Mercan oldu.', 'info')
      } else {
        sfx.place()
      }
      if (next.winner !== null) finishGame(next)
    },
    [state, finishGame, showToast, triggerPlaceFx],
  )

  // Bot turn
  useEffect(() => {
    if (!botThinking) return
    const cancel = scheduleBotMove(() => {
      const action = pickHexBotAction(state, difficulty)
      if (action) {
        const next = applyHexAction(state, action)
        setHistory((h) => [...h, state])
        setState(next)
        triggerPlaceFx(next, 2)
        if (action.type === 'swap') {
          sfx.slide()
          showToast('Bot Takas (Swap) kuralını kullandı!', 'info')
        } else {
          sfx.place()
        }
        if (next.winner !== null) finishGame(next)
      }
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
    return cancel
  }, [botThinking, state, difficulty, finishGame, showToast, triggerPlaceFx])

  const handleCellClick = (r: number, c: number) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return
    if (state.board[r][c] !== 0) {
      sfx.invalid()
      return
    }
    commitAction({ type: 'place', r, c })
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialHexState())
    setHistory([])
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialHexState())
    setHistory([])
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const winningSet = useMemo(() => {
    const s = new Set<string>()
    for (const p of state.winningPath) s.add(`${p.r},${p.c}`)
    return s
  }, [state.winningPath])

  // Compute outer edge guide rails for Top/Bottom (Ivory) and Left/Right (Coral)
  const edgeRails = useMemo(() => {
    const last = HEX_BOARD_SIZE - 1
    const tl = cellCenter(0, 0)
    const tr = cellCenter(0, last)
    const bl = cellCenter(last, 0)
    const br = cellCenter(last, last)
    const padY = CELL_SIZE + 8
    const padX = CELL_SIZE + 10
    return {
      top: { x1: tl.x - 8, y1: tl.y - padY, x2: tr.x + 8, y2: tr.y - padY },
      bottom: { x1: bl.x - 8, y1: bl.y + padY, x2: br.x + 8, y2: br.y + padY },
      left: { x1: tl.x - padX, y1: tl.y - 6, x2: bl.x - padX, y2: bl.y + 6 },
      right: { x1: tr.x + padX, y1: tr.y - 6, x2: br.x + padX, y2: br.y + 6 },
    }
  }, [])

  const winningPolyline = useMemo(() => {
    if (state.winningPath.length < 2) return ''
    return state.winningPath
      .map((p) => {
        const pt = cellCenter(p.r, p.c)
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`
      })
      .join(' ')
  }, [state.winningPath])

  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }
  const swapAvailable = canSwap(state) && !(mode === 'bot' && state.currentPlayer === 2)

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'} • 9×9 • Hamle ${state.moveCount}`}
      canUndo={history.length > 0 && !botThinking}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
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
          <div className="seg-group" role="group" aria-label="Bot Zorluğu">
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

      {/* Edge Goal Legend */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team1.hex }} />
            {team1.name}
          </span>
          <span className="score-val" style={{ fontSize: '0.84rem' }}>
            ÜST ↕ ALT
          </span>
        </div>
        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team2.hex }} />
            {mode === 'bot' ? 'Bot' : team2.name}
          </span>
          <span className="score-val" style={{ fontSize: '0.84rem', color: 'var(--coral-dark)' }}>
            SOL ↔ SAĞ
          </span>
        </div>
      </div>

      {/* Turn Status + Pie Rule Swap Button */}
      <div className="status-bar">
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.currentPlayer === 1 ? team1.hex : team2.hex }}
          />
          {state.winner
            ? `${state.winner === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name} Köprüyü Tamamladı!`
            : botThinking
              ? 'Bot köprü yolu hesaplıyor...'
              : `Sıra: ${state.currentPlayer === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name}`}
        </span>
        {swapAvailable && (
          <button
            type="button"
            className="btn btn-sm btn-oak"
            onClick={() => commitAction({ type: 'swap' })}
          >
            ⇄ Takas (Swap)
          </button>
        )}
      </div>

      {/* 9x9 Rhombus Hex Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox="-235 -165 470 330"
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="9x9 Altıgen Köprü Tahtası"
          >
            <SvgTabletopDefs />

            {/* Top & Bottom Edge Rails (Ivory - Solid + Dotted Pattern) */}
            <line
              x1={edgeRails.top.x1}
              y1={edgeRails.top.y1}
              x2={edgeRails.top.x2}
              y2={edgeRails.top.y2}
              stroke="#F3E8D0"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={edgeRails.top.x1}
              y1={edgeRails.top.y1}
              x2={edgeRails.top.x2}
              y2={edgeRails.top.y2}
              stroke="#7D6A4E"
              strokeWidth="2.5"
              strokeDasharray="2 7"
              strokeLinecap="round"
            />
            <line
              x1={edgeRails.bottom.x1}
              y1={edgeRails.bottom.y1}
              x2={edgeRails.bottom.x2}
              y2={edgeRails.bottom.y2}
              stroke="#F3E8D0"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={edgeRails.bottom.x1}
              y1={edgeRails.bottom.y1}
              x2={edgeRails.bottom.x2}
              y2={edgeRails.bottom.y2}
              stroke="#7D6A4E"
              strokeWidth="2.5"
              strokeDasharray="2 7"
              strokeLinecap="round"
            />

            {/* Left & Right Edge Rails (Coral - Hatched Dash Pattern) */}
            <line
              x1={edgeRails.left.x1}
              y1={edgeRails.left.y1}
              x2={edgeRails.left.x2}
              y2={edgeRails.left.y2}
              stroke="#DB6858"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={edgeRails.left.x1}
              y1={edgeRails.left.y1}
              x2={edgeRails.left.x2}
              y2={edgeRails.left.y2}
              stroke="#5A1A12"
              strokeWidth="3"
              strokeDasharray="6 5"
            />
            <line
              x1={edgeRails.right.x1}
              y1={edgeRails.right.y1}
              x2={edgeRails.right.x2}
              y2={edgeRails.right.y2}
              stroke="#DB6858"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={edgeRails.right.x1}
              y1={edgeRails.right.y1}
              x2={edgeRails.right.x2}
              y2={edgeRails.right.y2}
              stroke="#5A1A12"
              strokeWidth="3"
              strokeDasharray="6 5"
            />

            {/* Edge Text Labels */}
            <text
              x={(edgeRails.top.x1 + edgeRails.top.x2) / 2}
              y={edgeRails.top.y1 - 10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#F3E8D0"
            >
              ● FİLDİŞİ (ÜST KENAR)
            </text>
            <text
              x={(edgeRails.bottom.x1 + edgeRails.bottom.x2) / 2}
              y={edgeRails.bottom.y1 + 17}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#F3E8D0"
            >
              ● FİLDİŞİ (ALT KENAR)
            </text>

            {/* 81 Hex Cells */}
            {state.board.map((row, r) =>
              row.map((cell, c) => {
                const { x, y } = cellCenter(r, c)
                const isLast = state.lastMove?.r === r && state.lastMove?.c === c
                const isWinCell = winningSet.has(`${r},${c}`)
                const fillStone =
                  cell === 1
                    ? settings.colorblindPatterns
                      ? 'url(#pat-ivory)'
                      : 'url(#grad-ivory)'
                    : cell === 2
                      ? settings.colorblindPatterns
                        ? 'url(#pat-coral)'
                        : 'url(#grad-coral)'
                      : undefined

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    style={{ cursor: cell === 0 && !state.winner && !botThinking ? 'pointer' : 'default' }}
                  >
                    <polygon
                      points={hexPolygonPoints(x, y, CELL_SIZE - 0.8, true)}
                      fill={isWinCell ? 'rgba(255, 214, 70, 0.42)' : 'url(#glazed-board-cell)'}
                      stroke={isWinCell ? '#FFE066' : 'rgba(203, 166, 117, 0.35)'}
                      strokeWidth={isWinCell ? 2.4 : 1.1}
                    />
                    {cell !== 0 && (
                      <g
                        key={isLast ? `stone-${r}-${c}-${fxTick}` : `stone-${r}-${c}`}
                        className={isWinCell ? 'anim-pulse-target' : isLast ? 'anim-pop' : undefined}
                        filter="url(#piece-shadow)"
                      >
                        {isWinCell && (
                          <circle
                            cx={x}
                            cy={y}
                            r={15.2}
                            fill="rgba(255, 224, 102, 0.36)"
                            stroke="#FFE066"
                            strokeWidth="2.2"
                            pointerEvents="none"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={12.4}
                          fill={fillStone}
                          stroke={
                            isWinCell
                              ? '#FFE066'
                              : isLast
                                ? '#7EE4BD'
                                : cell === 1
                                  ? team1.stroke
                                  : team2.stroke
                          }
                          strokeWidth={isWinCell ? 3.2 : isLast ? 2.2 : 1.4}
                        />
                        {settings.colorblindPatterns && (
                          <text
                            x={x}
                            y={y + 3.8}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="800"
                            fill={cell === 1 ? '#5B4021' : '#FFFDF8'}
                            pointerEvents="none"
                          >
                            {cell === 1 ? '●' : '◆'}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Illuminated Winning Path Polyline */}
            {winningPolyline && (
              <g pointerEvents="none">
                <polyline
                  points={winningPolyline}
                  fill="none"
                  stroke="#FFB300"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.38"
                />
                <polyline
                  points={winningPolyline}
                  fill="none"
                  stroke="#FFE066"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.95"
                />
              </g>
            )}

            {/* Sparkle Burst on Newly Placed Stone */}
            {sparkle && <SparkleBurst key={sparkle.id} x={sparkle.x} y={sparkle.y} color={sparkle.color} radius={18} />}
          </svg>
        </div>
      </div>

      {/* Pie Rule Tip */}
      {swapAvailable && (
        <div
          style={{
            fontSize: '0.8rem',
            fontWeight: 700,
            color: '#7A4B00',
            background: '#FFF3D1',
            border: '1.5px solid #F2C97D',
            borderRadius: 12,
            textAlign: 'center',
            padding: '7px 10px',
          }}
        >
          İlk hamle avantajını dengelemek için <strong>Takas (Swap)</strong> yapabilir ya da boş bir altıgene taş koyabilirsin.
        </div>
      )}
    </GameFrame>
  )
}
