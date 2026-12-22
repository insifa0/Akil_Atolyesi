import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import {
  BOARD_SIZE,
  HOSHI_POINTS,
  KOMI,
  applyPass,
  applyPlaceStone,
  calculateChineseScore,
  chooseBotMove,
  createInitialState,
  finalizeScoring,
  fromIdx,
  isGoLogEntry,
  replayGoLog,
  resumeFromScoring,
  toIdx,
  toggleDeadGroup,
  validatePlaceStone,
} from './rules'
import type { GoLogEntry, GoState } from './rules'
import { useBotTurn } from '../../core/useBotTurn'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'

interface CompactGoSave {
  v: 2
  moves: GoLogEntry[]
  deadIndices?: number[]
  mode: PlayMode
  difficulty: Difficulty
}

interface LegacySavedData {
  state: GoState
  history: GoState[]
  mode: PlayMode
  difficulty: Difficulty
}

interface GoHistoryItem {
  state: GoState
  logLen: number
}

function isCompactGoSave(raw: unknown): raw is CompactGoSave {
  if (!raw || typeof raw !== 'object') return false
  const v = raw as Partial<CompactGoSave>
  return (
    v.v === 2 &&
    Array.isArray(v.moves) &&
    v.moves.every(isGoLogEntry) &&
    (v.mode === 'bot' || v.mode === 'pvp') &&
    (v.difficulty === 'kolay' || v.difficulty === 'orta' || v.difficulty === 'zor')
  )
}

function isLegacyGoSave(raw: unknown): raw is LegacySavedData {
  if (!raw || typeof raw !== 'object') return false
  const v = raw as Partial<LegacySavedData>
  return Boolean(v.state && Array.isArray(v.state.board) && (v.mode === 'bot' || v.mode === 'pvp'))
}

const SVG_SIZE = 380
const PAD = 28
const STEP = (SVG_SIZE - PAD * 2) / (BOARD_SIZE - 1)

function coord(i: number): number {
  return PAD + i * STEP
}

export default function Go9x9Game({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialHydrated = useMemo(() => {
    const saved = loadGameState<CompactGoSave | LegacySavedData>(meta.id, {
      version: [2, 1],
      validate: (raw): raw is CompactGoSave | LegacySavedData =>
        isCompactGoSave(raw) || isLegacyGoSave(raw),
    })
    if (!saved) return null
    if (isCompactGoSave(saved)) {
      const replayed = replayGoLog(saved.moves, saved.deadIndices)
      return {
        state: replayed.state,
        history: replayed.history,
        moveLog: saved.moves,
        mode: saved.mode,
        difficulty: saved.difficulty,
      }
    }
    return {
      state: saved.state,
      history: (saved.history ?? []).map((st) => ({ state: st, logLen: 0 })),
      moveLog: [] as GoLogEntry[],
      mode: saved.mode,
      difficulty: saved.difficulty,
    }
  }, [meta.id])

  const [state, setState] = useState<GoState>(() => initialHydrated?.state ?? createInitialState())
  const [history, setHistory] = useState<GoHistoryItem[]>(() => initialHydrated?.history ?? [])
  const [moveLog, setMoveLog] = useState<GoLogEntry[]>(() => initialHydrated?.moveLog ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialHydrated?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialHydrated?.difficulty ?? 'orta')
  const [pendingIdx, setPendingIdx] = useState<number | null>(null)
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

  useEffect(() => {
    const prev = prevStateRef.current
    if (state.moveCount > prev.moveCount && typeof state.lastMove === 'number') {
      const { r, c } = fromIdx(state.lastMove)
      const capDiff =
        (state.captures[1] - prev.captures[1]) +
        (state.captures[2] - prev.captures[2])
      setSparkle({
        x: coord(c),
        y: coord(r),
        color: capDiff > 0 ? '#FF5E5B' : '#FFB300',
        key: ++fxIdRef.current,
      })
      if (capDiff > 0) {
        setCallout({
          text: `YAKALANDI! +${capDiff}`,
          tone: 'bonus',
          key: ++fxIdRef.current,
        })
      }
    }
    prevStateRef.current = state
  }, [state])

  useEffect(() => {
    if (state.phase === 'finished') {
      clearGameState(meta.id)
    } else if (moveLog.length > 0) {
      saveGameState<CompactGoSave>(
        meta.id,
        {
          v: 2,
          moves: moveLog,
          deadIndices: state.phase === 'scoring' ? state.deadIndices : undefined,
          mode,
          difficulty,
        },
        2,
      )
    }
  }, [state.phase, state.deadIndices, moveLog, mode, difficulty, meta.id])

  const liveScore = useMemo(
    () => calculateChineseScore(state.board, state.deadIndices, KOMI),
    [state.board, state.deadIndices],
  )

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Siyah',
    p2: 'Beyaz',
    bot: 'Bot',
  })

  const resultPayload = useMemo<GameResultPayload | null>(() => {
    if (state.phase !== 'finished' || state.winner === null) return null
    const isP1 = state.winner === 1
    return {
      title:
        mode === 'bot'
          ? isP1
            ? `Zafer! ${names.p1} Alan Üstünlüğüyle Kazandı`
            : 'Beyaz (Bot) Komi ile Kazandı'
          : isP1
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`,
      subtitle: `Çin Alan Puanı — ${names.p1}: ${liveScore.blackTotal.toFixed(1)} • ${names.p2}: ${liveScore.whiteTotal.toFixed(1)} (Komi +${KOMI})`,
      winner: isP1 ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.phase, state.winner, mode, liveScore, names.p1, names.p2])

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

  const isBotTurn = mode === 'bot' && state.turn === 2 && state.phase === 'playing'
  const deadSet = useMemo(() => new Set(state.deadIndices), [state.deadIndices])

  const commitPlace = useCallback((idx: number) => {
    const prev = state
    const next = applyPlaceStone(prev, idx)
    if (next === prev) return
    setHistory((h) => [...h.slice(-80), { state: prev, logLen: moveLog.length }])
    setMoveLog((log) => [...log, idx])
    setState(next)
    const capDiff = next.captures[prev.turn] - prev.captures[prev.turn]
    if (capDiff > 0) sfx.capture()
    else sfx.place()
    setPendingIdx(null)
  }, [state, moveLog.length])

  const commitPass = useCallback(() => {
    const next = applyPass(state)
    if (next === state) return
    setHistory((h) => [...h.slice(-80), { state, logLen: moveLog.length }])
    setMoveLog((log) => [...log, 'pass'])
    setState(next)
    setPendingIdx(null)
    sfx.turn()
  }, [state, moveLog.length])

  useBotTurn({
    active: isBotTurn,
    reducedMotion: settings.reducedMotion,
    teacherMode: settings.teacherMode,
    turnKey: state.moveCount,
    onTurn: () => {
      const move = chooseBotMove(state, difficulty)
      if (move === 'pass') {
        setToast({ text: 'Bot pas geçti.', kind: 'info' })
        commitPass()
      } else {
        commitPlace(move)
      }
    },
  })

  const handleIntersectionClick = (idx: number) => {
    if (state.phase === 'finished') return

    // In scoring phase: toggle dead group
    if (state.phase === 'scoring') {
      if (state.board[idx] !== 0) {
        sfx.tap()
        setState((prev) => toggleDeadGroup(prev, idx))
      }
      return
    }

    if (isBotTurn) return

    // 2-stage tap-confirm: tapping the already pending intersection confirms!
    if (pendingIdx === idx) {
      commitPlace(idx)
      return
    }

    const check = validatePlaceStone(state, idx)
    if (!check.ok) {
      sfx.invalid()
      setToast({ text: check.message ?? 'Geçersiz hamle.', kind: 'error' })
      return
    }

    sfx.tap()
    setPendingIdx(idx)
  }

  const handleUndo = () => {
    // Bot mode: return to the last position where the human was to play.
    // (After two passes the turn is not switched, so the old step heuristic looped.)
    const idx = findUndoIndex(
      history,
      mode === 'bot',
      (item) => item.state.turn === 1 && item.state.phase === 'playing',
    )
    if (idx < 0) return
    const target = history[idx]
    setState(target.state)
    setHistory((h) => h.slice(0, idx))
    setMoveLog((log) => log.slice(0, target.logLen))
    setPendingIdx(null)
    setResultDismissed(false)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setMoveLog([])
    setPendingIdx(null)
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
    setMoveLog([])
    setPendingIdx(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const pendingCoords = pendingIdx !== null ? fromIdx(pendingIdx) : null

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`Go 9×9 • Komi ${KOMI} • ${mode === 'bot' ? 'Bot' : '2 Kişi'}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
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

      {/* Captures / Live Score Row */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 1 && state.phase === 'playing' ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#1D2226' }} />
            <span>
              {mode === 'bot' ? `${names.p1} (Sen)` : names.p1} {settings.colorblindPatterns ? '●' : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">
              {state.phase === 'playing' ? `${state.captures[1]} esir` : `${liveScore.blackTotal.toFixed(1)} p`}
            </div>
            {state.phase !== 'playing' && (
              <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>
                {liveScore.blackStones} taş + {liveScore.blackTerritory} alan
              </div>
            )}
          </div>
        </div>

        <div className={`score-box ${state.turn === 2 && state.phase === 'playing' ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#F3E8D0' }} />
            <span>
              {mode === 'bot' ? `Beyaz (${names.p2})` : names.p2} {settings.colorblindPatterns ? '○' : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">
              {state.phase === 'playing' ? `${state.captures[2]} esir` : `${liveScore.whiteTotal.toFixed(1)} p`}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>
              {state.phase === 'playing'
                ? `Komi +${KOMI}`
                : `${liveScore.whiteStones} taş + ${liveScore.whiteTerritory} + ${KOMI}`}
            </div>
          </div>
        </div>
      </div>

      {/* 9x9 Go Board */}
      <div className="oak-frame">
        <div className="wood-surface board-stage" style={{ padding: 4 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', maxHeight: '56dvh' }}
            role="img"
            aria-label="Go 9x9 tahtası"
          >
            <SvgTabletopDefs />

            <defs>
              <radialGradient id="go-black-stone" cx="32%" cy="28%" r="70%">
                <stop offset="0%" stopColor="#4F5861" />
                <stop offset="55%" stopColor="#1D2228" />
                <stop offset="100%" stopColor="#090C0F" />
              </radialGradient>
            </defs>

            {/* Grid Lines */}
            {Array.from({ length: BOARD_SIZE }, (_, i) => {
              const p = coord(i)
              return (
                <g key={`grid-${i}`}>
                  <line
                    x1={coord(0)}
                    y1={p}
                    x2={coord(BOARD_SIZE - 1)}
                    y2={p}
                    stroke="#4C3318"
                    strokeWidth={1.35}
                    opacity={0.85}
                  />
                  <line
                    x1={p}
                    y1={coord(0)}
                    x2={p}
                    y2={coord(BOARD_SIZE - 1)}
                    stroke="#4C3318"
                    strokeWidth={1.35}
                    opacity={0.85}
                  />
                </g>
              )
            })}

            {/* Hoshi (Star Points) */}
            {HOSHI_POINTS.map(([r, c]) => (
              <circle
                key={`hoshi-${r}-${c}`}
                cx={coord(c)}
                cy={coord(r)}
                r={3.6}
                fill="#4C3318"
              />
            ))}

            {/* Territory Markers during Scoring / Finished */}
            {state.phase !== 'playing' &&
              liveScore.territoryMap.map((owner, idx) => {
                if (owner === 0) return null
                const { r, c } = fromIdx(idx)
                const cx = coord(c)
                const cy = coord(r)
                return (
                  <rect
                    key={`terr-${idx}`}
                    x={cx - 5}
                    y={cy - 5}
                    width={10}
                    height={10}
                    rx={2}
                    fill={owner === 1 ? '#11161A' : '#FFFDF7'}
                    stroke={owner === 1 ? '#F3E8D0' : '#4C3318'}
                    strokeWidth={1}
                    opacity={0.85}
                    style={{ pointerEvents: 'none' }}
                  />
                )
              })}

            {/* Intersections & Stones */}
            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (_, c) => {
                const idx = toIdx(r, c)
                const cx = coord(c)
                const cy = coord(r)
                const stone = state.board[idx]
                const isLast = state.lastMove === idx
                const isDead = deadSet.has(idx)
                const isPending = pendingIdx === idx

                return (
                  <g
                    key={`pt-${idx}`}
                    onClick={() => handleIntersectionClick(idx)}
                    style={{
                      cursor:
                        state.phase === 'scoring'
                          ? stone !== 0
                            ? 'pointer'
                            : 'default'
                          : !isBotTurn && stone === 0 && state.phase === 'playing'
                            ? 'pointer'
                            : 'default',
                    }}
                  >
                    {/* Generous touch target */}
                    <circle cx={cx} cy={cy} r={STEP * 0.48} fill="transparent" />

                    {/* Placed Stone */}
                    {stone !== 0 && (
                      <g
                        key={isLast && !isDead ? `stone-${idx}-${state.moveCount}` : `stone-${idx}`}
                        opacity={isDead ? 0.36 : 1}
                        className={isLast && !isDead ? 'anim-pop' : undefined}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={STEP * 0.43}
                          fill={
                            stone === 1
                              ? 'url(#go-black-stone)'
                              : settings.colorblindPatterns
                                ? 'url(#pat-ivory)'
                                : 'url(#grad-ivory)'
                          }
                          stroke={stone === 1 ? '#090C0F' : '#8C7759'}
                          strokeWidth={1.5}
                          filter="url(#piece-shadow)"
                        />
                        {settings.colorblindPatterns && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={stone === 1 ? 3.5 : 5.5}
                            fill={stone === 1 ? '#F3E8D0' : 'none'}
                            stroke={stone === 1 ? 'none' : '#5B4021'}
                            strokeWidth={1.6}
                            opacity={0.75}
                          />
                        )}
                        {isLast && !isDead && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={6.2}
                            fill="none"
                            stroke={stone === 1 ? '#FFD066' : '#DB6858'}
                            strokeWidth={2.2}
                          />
                        )}
                        {isDead && (
                          <g stroke="#E05A47" strokeWidth={2.6} strokeLinecap="round">
                            <line x1={cx - 7} y1={cy - 7} x2={cx + 7} y2={cy + 7} />
                            <line x1={cx + 7} y1={cy - 7} x2={cx - 7} y2={cy + 7} />
                          </g>
                        )}
                      </g>
                    )}

                    {/* 2-Stage Tap-Confirm Enlarged Ring & Ghost Stone */}
                    {isPending && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={STEP * 0.62}
                          fill="rgba(230, 159, 0, 0.22)"
                          stroke="#E69F00"
                          strokeWidth={3}
                          className="anim-pulse-target"
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={STEP * 0.43}
                          fill={state.turn === 1 ? 'url(#go-black-stone)' : 'url(#grad-ivory)'}
                          stroke="#FFF5D6"
                          strokeWidth={2}
                          opacity={0.72}
                        />
                      </g>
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
                radius={20}
              />
            )}
          </svg>
        </div>
      </div>

      {callout && <FloatingCallout key={callout.key} text={callout.text} tone={callout.tone} />}

      {/* 2-Stage Confirm Bar OR Pass / Scoring Controls */}
      {state.phase === 'playing' && pendingIdx !== null && pendingCoords && (
        <div className="status-bar" style={{ borderColor: 'var(--oak)' }}>
          <span style={{ fontSize: '0.84rem' }}>
            Kesişim ({pendingCoords.r + 1}, {pendingCoords.c + 1}) seçildi
          </span>
          <div className="control-group">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                sfx.tap()
                setPendingIdx(null)
              }}
            >
              İptal
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => commitPlace(pendingIdx)}
            >
              Taşı Koy
            </button>
          </div>
        </div>
      )}

      {state.phase === 'playing' && pendingIdx === null && (
        <div className="status-bar">
          <span className="status-pill">
            <span
              className="turn-dot"
              style={{ background: state.turn === 1 ? '#1D2226' : '#F3E8D0' }}
            />
            {isBotTurn
              ? 'Bot düşünüyor...'
              : state.consecutivePasses === 1
                ? 'Rakip pas geçti. Hamle yap veya Pas geçerek puanlamaya geç.'
                : 'Bir kesişime dokun, büyütülmüş halka ile onayla.'}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isBotTurn}
            onClick={commitPass}
          >
            Pas Geç
          </button>
        </div>
      )}

      {state.phase === 'scoring' && (
        <div className="status-bar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
          <div style={{ fontSize: '0.84rem', textAlign: 'center' }}>
            <strong>Puanlama Aşaması (Çin Alanı + {KOMI} Komi)</strong> — Ölü olduğunu düşündüğün taş gruplarına dokunarak işaretle, ardından skoru onayla.
          </div>
          <div className="control-group" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                sfx.tap()
                setState((prev) => resumeFromScoring(prev))
                setMoveLog((log) => [...log, 'resume'])
              }}
            >
              Oyuna Devam Et
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                sfx.tap()
                setState((prev) => finalizeScoring(prev))
              }}
            >
              Skoru Onayla ({liveScore.blackTotal.toFixed(1)} – {liveScore.whiteTotal.toFixed(1)})
            </button>
          </div>
        </div>
      )}
    </GameFrame>
  )
}
