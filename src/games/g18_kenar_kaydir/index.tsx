import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { SparkleBurst } from '../../core/fx'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  QUIXO_MAX_MOVES,
  QUIXO_SIZE,
  applyQuixoMove,
  canSelectCube,
  createInitialQuixoState,
  getLegalPushTargets,
  isBorderCell,
  pickQuixoBotMove,
} from './rules'
import type { GridCoord, PushSide, QuixoMove, QuixoState } from './rules'
import { useBotTurn } from '../../core/useBotTurn'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL = 64
const GAP = 8
const PAD = 28

interface SavedQuixo {
  state: QuixoState
  mode: PlayMode
  difficulty: Difficulty
}

function sideArrow(side: PushSide): string {
  switch (side) {
    case 'top':
      return '↓'
    case 'bottom':
      return '↑'
    case 'left':
      return '→'
    case 'right':
      return '←'
  }
}

export default function KenarKaydirGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedQuixo>(meta.id), [meta.id])
  const [state, setState] = useState<QuixoState>(() => initialSaved?.state ?? createInitialQuixoState())
  const [history, setHistory] = useState<QuixoState[]>([])
  const [selected, setSelected] = useState<GridCoord | null>(null)
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved?.difficulty ?? 'orta')
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [fxTick, setFxTick] = useState(0)
  const [shiftedKeys, setShiftedKeys] = useState<Set<string>>(() => new Set())
  const [sparkle, setSparkle] = useState<{ id: number; x: number; y: number; color: string } | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const botThinking = mode === 'bot' && state.currentPlayer === 2 && state.winner === null

  useEffect(() => {
    if (state.winner === null && state.moveCount > 0) {
      saveGameState<SavedQuixo>(meta.id, { state, mode, difficulty })
    } else if (state.winner !== null) {
      clearGameState(meta.id)
    }
  }, [state, mode, difficulty, meta.id])

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2300)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!sparkle) return
    const t = window.setTimeout(() => setSparkle(null), 500)
    return () => window.clearTimeout(t)
  }, [sparkle])

  const triggerSlideFx = useCallback((mv: QuixoMove, mover: 1 | 2) => {
    const keys = new Set<string>()
    if (mv.from.r === mv.to.r) {
      const cMin = Math.min(mv.from.c, mv.to.c)
      const cMax = Math.max(mv.from.c, mv.to.c)
      for (let c = cMin; c <= cMax; c++) keys.add(`${mv.from.r},${c}`)
    } else {
      const rMin = Math.min(mv.from.r, mv.to.r)
      const rMax = Math.max(mv.from.r, mv.to.r)
      for (let r = rMin; r <= rMax; r++) keys.add(`${r},${mv.from.c}`)
    }
    fxIdRef.current += 1
    const id = fxIdRef.current
    setFxTick(id)
    setShiftedKeys(keys)
    setSparkle({
      id,
      x: PAD + mv.to.c * (CELL + GAP) + CELL / 2,
      y: PAD + mv.to.r * (CELL + GAP) + CELL / 2,
      color: mover === 1 ? '#FFB300' : '#FF5E5B',
    })
  }, [])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: QuixoState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      if (next.winner === 'draw') {
        const payload: GameResultPayload = {
          title: 'Berabere!',
          subtitle:
            next.drawReason === 'repetition'
              ? 'Aynı konum 3 kez tekrarlandı.'
              : `${QUIXO_MAX_MOVES} hamle sınırına ulaşıldı.`,
          winner: 'draw',
        }
        sfx.turn()
        setResult(payload)
        recordResult(payload)
        return
      }
      const p1Won = next.winner === 1
      const title =
        mode === 'bot'
          ? p1Won
            ? 'Zafer! 5’li Hattı Kurdun'
            : 'Bot Kazandı'
          : p1Won
            ? `${names.p1} (○) Kazandı!`
            : `${names.p2} (✕) Kazandı!`
      const subtitle = next.selfLoss
        ? 'Kaydırma hamlesi rakibin 5’li hattını tamamladı — Quixo kuralı gereği rakip kazandı!'
        : `5’li sıra ${next.moveCount} hamlede tamamlandı!`
      const payload: GameResultPayload = {
        title,
        subtitle,
        winner: p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: Math.max(100, 900 - next.moveCount * 15),
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  const legalTargets = useMemo<QuixoMove[]>(() => {
    if (!selected || state.winner !== null) return []
    return getLegalPushTargets(selected)
  }, [selected, state.winner])

  const targetByCoord = useMemo(() => {
    const map = new Map<string, QuixoMove>()
    for (const mv of legalTargets) {
      map.set(`${mv.to.r},${mv.to.c}`, mv)
    }
    return map
  }, [legalTargets])

  const commitMove = useCallback(
    (mv: QuixoMove) => {
      const mover = state.currentPlayer
      const next = applyQuixoMove(state, mv)
      if (next === state) return
      setHistory((h) => [...h, state])
      setState(next)
      setSelected(null)
      triggerSlideFx(mv, mover)
      sfx.slide()
      if (next.winner !== null) finishGame(next)
    },
    [state, finishGame, triggerSlideFx],
  )

  useBotTurn({
    active: botThinking,
    reducedMotion: settings.reducedMotion,
    teacherMode: settings.teacherMode,
    turnKey: state.moveCount,
    onTurn: () => {
      const mv = pickQuixoBotMove(state, difficulty)
      if (mv) {
        const next = applyQuixoMove(state, mv)
        setHistory((h) => [...h, state])
        setState(next)
        setSelected(null)
        triggerSlideFx(mv, 2)
        sfx.slide()
        if (next.winner !== null) finishGame(next)
      }
    },
  })

  const handleCubeClick = (r: number, c: number) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return

    // If a cube is selected and user taps one of the legal opposite-end push targets -> execute!
    const pushMove = targetByCoord.get(`${r},${c}`)
    if (pushMove) {
      commitMove(pushMove)
      return
    }

    // Deselect if clicking the same cube
    if (selected && selected.r === r && selected.c === c) {
      sfx.tap()
      setSelected(null)
      return
    }

    if (canSelectCube(state, r, c)) {
      sfx.tap()
      setSelected({ r, c })
      return
    }

    sfx.invalid()
    if (!isBorderCell(r, c)) {
      showToast('Yalnızca dış kenardaki küpler seçilebilir.', 'error')
    } else {
      showToast('Rakibin işaretli küpünü seçemezsin.', 'error')
    }
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelected(null)
    setShiftedKeys(new Set())
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialQuixoState())
    setHistory([])
    setSelected(null)
    setShiftedKeys(new Set())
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
    setState(createInitialQuixoState())
    setHistory([])
    setSelected(null)
    setShiftedKeys(new Set())
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const winningSet = useMemo(() => {
    const s = new Set<string>()
    for (const p of state.winningLine) s.add(`${p.r},${p.c}`)
    return s
  }, [state.winningLine])

  const counts = useMemo(() => {
    let p1 = 0
    let p2 = 0
    for (const row of state.board) {
      for (const cell of row) {
        if (cell === 1) p1++
        else if (cell === 2) p2++
      }
    }
    return { p1, p2 }
  }, [state.board])

  const boardPx = QUIXO_SIZE * CELL + (QUIXO_SIZE - 1) * GAP + PAD * 2
  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'} • Hamle ${state.moveCount}`}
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

      {/* Team Cube Counts */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team1.hex }} />
            {team1.name} (○)
          </span>
          <span className="score-val">{counts.p1}</span>
        </div>
        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team2.hex }} />
            {mode === 'bot' ? 'Bot (✕)' : `${team2.name} (✕)`}
          </span>
          <span className="score-val">{counts.p2}</span>
        </div>
      </div>

      {/* Turn Status */}
      <div className="status-bar">
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.currentPlayer === 1 ? team1.hex : team2.hex }}
          />
          {state.winner
            ? state.winner === 'draw'
              ? 'Berabere!'
              : `${state.winner === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name} Kazandı!`
            : botThinking
              ? 'Bot kaydırma düşünüyor...'
              : selected
                ? 'Yeşil ok uçlarından birine dokunup sırayı kaydır'
                : `Sıra: ${state.currentPlayer === 1 ? `${team1.name} (○)` : mode === 'bot' ? 'Bot (✕)' : `${team2.name} (✕)`}`}
        </span>
        {selected && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              sfx.tap()
              setSelected(null)
            }}
          >
            İptal
          </button>
        )}
      </div>

      {/* 5x5 Wooden Cube Tray */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={`0 0 ${boardPx} ${boardPx}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="5x5 Kenar Kaydır Tahtası"
          >
            <SvgTabletopDefs />

            {/* Recessed Tray Backdrop */}
            <rect
              x={16}
              y={16}
              width={boardPx - 32}
              height={boardPx - 32}
              rx={16}
              fill="#0E242B"
              stroke="rgba(203, 166, 117, 0.35)"
              strokeWidth="2"
            />

            {/* 5x5 Cubes */}
            {state.board.map((row, r) =>
              row.map((cell, c) => {
                const x = PAD + c * (CELL + GAP)
                const y = PAD + r * (CELL + GAP)
                const border = isBorderCell(r, c)
                const isSel = selected?.r === r && selected?.c === c
                const isShifted = shiftedKeys.has(`${r},${c}`)
                const pushMove = targetByCoord.get(`${r},${c}`)
                const isWin = winningSet.has(`${r},${c}`)
                const isLastEntry = state.lastMove?.to.r === r && state.lastMove?.to.c === c
                const selectable =
                  !state.winner &&
                  !botThinking &&
                  !(mode === 'bot' && state.currentPlayer === 2) &&
                  (Boolean(pushMove) || canSelectCube(state, r, c))

                const cubeFill =
                  cell === 1
                    ? settings.colorblindPatterns
                      ? 'url(#pat-ivory)'
                      : 'url(#grad-ivory)'
                    : cell === 2
                      ? settings.colorblindPatterns
                        ? 'url(#pat-coral)'
                        : 'url(#grad-coral)'
                      : border
                        ? '#C9A472'
                        : '#9E7D52'

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => handleCubeClick(r, c)}
                    style={{ cursor: selectable ? 'pointer' : 'default' }}
                  >
                    <g
                      key={isShifted ? `cube-${r}-${c}-${fxTick}` : `cube-${r}-${c}`}
                      className={isSel ? 'piece-selected' : isShifted ? 'anim-pop' : undefined}
                      style={isSel ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={CELL}
                        height={CELL}
                        rx={11}
                        fill={cubeFill}
                        stroke={
                          isWin
                            ? '#FFE066'
                            : isSel
                              ? '#FFE599'
                              : pushMove
                                ? '#5FE0B0'
                                : isLastEntry
                                  ? '#7EE4BD'
                                  : border
                                    ? 'rgba(255, 245, 224, 0.36)'
                                    : 'rgba(16, 41, 48, 0.45)'
                        }
                        strokeWidth={isWin || isSel ? 3.5 : pushMove ? 3 : 1.5}
                        opacity={isSel ? 0.94 : 1}
                        filter={isSel ? undefined : cell !== 0 || border ? 'url(#piece-shadow)' : undefined}
                      />

                      {/* Subtle inner bevel */}
                      <rect
                        x={x + 4}
                        y={y + 4}
                        width={CELL - 8}
                        height={CELL - 8}
                        rx={8}
                        fill="none"
                        stroke={cell === 2 ? 'rgba(255,255,255,0.2)' : 'rgba(91,64,33,0.2)'}
                        strokeWidth="1"
                        pointerEvents="none"
                      />

                      {/* Engraved Symbol: O for Ivory (P1), X for Coral (P2) */}
                      {cell === 1 && (
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={17}
                          fill="none"
                          stroke="#4E381E"
                          strokeWidth="6"
                          pointerEvents="none"
                        />
                      )}
                      {cell === 2 && (
                        <g stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" pointerEvents="none">
                          <line x1={x + 17} y1={y + 17} x2={x + CELL - 17} y2={y + CELL - 17} />
                          <line x1={x + CELL - 17} y1={y + 17} x2={x + 17} y2={y + CELL - 17} />
                        </g>
                      )}

                      {/* Interior non-selectable marker dot for empty inner cubes */}
                      {cell === 0 && !border && (
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={3}
                          fill="rgba(68, 43, 18, 0.35)"
                          pointerEvents="none"
                        />
                      )}
                    </g>

                    {/* Push-In Directional Arrow Badge on Valid Opposite Ends */}
                    {pushMove && (
                      <g className="anim-pulse-target" pointerEvents="none">
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={20}
                          fill="rgba(16, 41, 48, 0.88)"
                          stroke="#5FE0B0"
                          strokeWidth="2.5"
                        />
                        <text
                          x={x + CELL / 2}
                          y={y + CELL / 2 + 7}
                          textAnchor="middle"
                          fontSize="22"
                          fontWeight="900"
                          fill="#7EE4BD"
                        >
                          {sideArrow(pushMove.side)}
                        </text>
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle Burst on Inserted Cube */}
            {sparkle && <SparkleBurst key={sparkle.id} x={sparkle.x} y={sparkle.y} color={sparkle.color} radius={26} />}
          </svg>
        </div>
      </div>

      {/* Explicit Push Direction Buttons when a cube is selected (great for accessibility & fat fingers) */}
      {selected && legalTargets.length > 0 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          {legalTargets.map((mv) => (
            <button
              key={mv.side}
              type="button"
              className="btn btn-sm btn-oak anim-pulse-target"
              onClick={() => commitMove(mv)}
            >
              {sideArrow(mv.side)}{' '}
              {mv.side === 'top'
                ? 'Üstten İt'
                : mv.side === 'bottom'
                  ? 'Alttan İt'
                  : mv.side === 'left'
                    ? 'Soldan İt'
                    : 'Sağdan İt'}
            </button>
          ))}
        </div>
      )}
    </GameFrame>
  )
}
