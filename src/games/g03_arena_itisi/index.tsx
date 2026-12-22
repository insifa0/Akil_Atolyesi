import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  HEX_DIRS,
  axialToPixelPointy,
  hexKey,
  hexPolygonPoints,
  parseHexKey,
  scheduleBotMove,
} from '../../core/geometry'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  ALL_ARENA_HEXES,
  GOLDEN_HEX_KEYS,
  WIN_EJECT_TARGET,
  WIN_POINTS_TARGET,
  applyArenaMove,
  createInitialArenaState,
  getArenaLineAxis,
  getGoldenZoneStrength,
  pickArenaBotMove,
  validateArenaMove,
} from './rules'
import type { ArenaMove, ArenaState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const HEX_SIZE = 22
const DIR_ARROWS = ['→', '↗', '↖', '←', '↙', '↘'] as const
const DIR_LABELS = ['Sağ', 'Sağ-Üst', 'Sol-Üst', 'Sol', 'Sol-Alt', 'Sağ-Alt'] as const

interface SavedArena {
  state: ArenaState
  mode: PlayMode
  difficulty: Difficulty
}

export default function ArenaItisiGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedArena>(meta.id), [meta.id])
  const [state, setState] = useState<ArenaState>(() => initialSaved?.state ?? createInitialArenaState())
  const [history, setHistory] = useState<ArenaState[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved?.difficulty ?? 'orta')
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [fxTick, setFxTick] = useState(0)
  const [movedKeys, setMovedKeys] = useState<Set<string>>(() => new Set())
  const [sparkles, setSparkles] = useState<Array<{ id: number; x: number; y: number; color: string; radius: number }>>([])
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'bonus' | 'win' | 'error' } | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const botThinking = mode === 'bot' && state.currentPlayer === 2 && state.winner === null

  useEffect(() => {
    if (state.winner === null && state.moveCount > 0) {
      saveGameState<SavedArena>(meta.id, { state, mode, difficulty })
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
    if (!callout) return
    const t = window.setTimeout(() => setCallout(null), 1050)
    return () => window.clearTimeout(t)
  }, [callout])

  useEffect(() => {
    if (sparkles.length === 0) return
    const t = window.setTimeout(() => setSparkles([]), 500)
    return () => window.clearTimeout(t)
  }, [sparkles])

  const triggerMoveFx = useCallback((prev: ArenaState, next: ArenaState, move: ArenaMove, gainedPoint: boolean) => {
    const d = HEX_DIRS[move.dirIndex]
    const nextMoved = new Set<string>()
    let leadPt: { x: number; y: number } | null = null
    for (const k of move.cells) {
      const p = parseHexKey(k)
      const nk = hexKey(p.q + d.q, p.r + d.r)
      nextMoved.add(nk)
      leadPt = axialToPixelPointy(p.q + d.q, p.r + d.r, HEX_SIZE)
    }
    for (const k of Object.keys(next.board)) {
      const a = next.board[k]
      const b = prev.board[k]
      if (!b || a.owner !== b.owner || a.weight !== b.weight) {
        nextMoved.add(k)
        const p = parseHexKey(k)
        leadPt = axialToPixelPointy(p.q, p.r, HEX_SIZE)
      }
    }
    fxIdRef.current += 1
    const id = fxIdRef.current
    setFxTick(id)
    setMovedKeys(nextMoved)
    if (leadPt) {
      setSparkles([
        {
          id,
          x: leadPt.x,
          y: leadPt.y,
          color: move.ejected ? '#FF5E5B' : gainedPoint || move.pushedCount > 0 ? '#FFB300' : '#5FE0B0',
          radius: move.ejected || gainedPoint ? 25 : 18,
        },
      ])
    }
    if (move.ejected || gainedPoint) {
      setCallout({ id, text: 'ARENA PUANI! ⭐', tone: 'bonus' })
    }
  }, [])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: ArenaState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      const p1Won = next.winner === 1
      const reasonText =
        next.winReason === 'eject'
          ? '4 rakip taş arenadan düşürüldü!'
          : '10 Altın Arena puanına ulaşıldı!'
      const title =
        mode === 'bot'
          ? p1Won
            ? 'Zafer! Arenanın Hakimi Sensin'
            : 'Bot Kazandı'
          : p1Won
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`
      const payload: GameResultPayload = {
        title,
        subtitle: `${reasonText} (Düşen: ${next.ejected[1]}–${next.ejected[2]} • Puan: ${next.arenaPoints[1]}–${next.arenaPoints[2]})`,
        winner: p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: next.ejected[1] * 120 + next.arenaPoints[1] * 35,
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  const selectionForce = useMemo(
    () => selected.reduce((sum, k) => sum + (state.board[k]?.weight ?? 0), 0),
    [selected, state.board],
  )

  const goldStrength = useMemo(() => getGoldenZoneStrength(state.board), [state.board])

  const selectionMoves = useMemo(() => {
    const map = new Map<number, ArenaMove>()
    if (selected.length === 0 || state.winner !== null) return map
    for (let d = 0; d < 6; d++) {
      const mv = validateArenaMove(state, selected, d)
      if (mv) map.set(d, mv)
    }
    return map
  }, [selected, state])

  const targetCellToDir = useMemo(() => {
    const map = new Map<string, number>()
    if (selected.length === 0) return map
    const selSet = new Set(selected)
    for (const [dirIdx, mv] of selectionMoves.entries()) {
      const d = HEX_DIRS[dirIdx]
      if (mv.kind === 'inline') {
        for (const k of selected) {
          const p = parseHexKey(k)
          const nk = hexKey(p.q + d.q, p.r + d.r)
          if (!selSet.has(nk)) {
            map.set(nk, dirIdx)
            break
          }
        }
      } else {
        for (const k of selected) {
          const p = parseHexKey(k)
          const nk = hexKey(p.q + d.q, p.r + d.r)
          if (!map.has(nk)) map.set(nk, dirIdx)
        }
      }
    }
    return map
  }, [selected, selectionMoves])

  const commitMove = useCallback(
    (move: ArenaMove) => {
      const mover = state.currentPlayer
      setHistory((h) => [...h, state])
      const next = applyArenaMove(state, move)
      setState(next)
      setSelected([])
      const gainedPoint = next.arenaPoints[mover] > state.arenaPoints[mover]
      triggerMoveFx(state, next, move, gainedPoint)
      if (move.ejected) {
        sfx.capture()
        showToast(
          gainedPoint ? 'Rakip taş düştü + Altın Bölge (+1)!' : 'Rakip taş arenadan düşürüldü!',
          'success',
        )
      } else if (gainedPoint) {
        sfx.correct()
        showToast('Altın Bölge kontrolü: +1 Arena Puanı!', 'success')
      } else if (move.pushedCount > 0) {
        sfx.place()
      } else {
        sfx.slide()
      }
      if (next.winner !== null) finishGame(next)
    },
    [state, finishGame, showToast, triggerMoveFx],
  )

  useEffect(() => {
    if (!botThinking) return
    const cancel = scheduleBotMove(() => {
      const mv = pickArenaBotMove(state, difficulty)
      if (mv) {
        const next = applyArenaMove(state, mv)
        const gainedPoint = next.arenaPoints[2] > state.arenaPoints[2]
        setHistory((h) => [...h, state])
        setState(next)
        setSelected([])
        triggerMoveFx(state, next, mv, gainedPoint)
        if (mv.ejected) {
          sfx.capture()
          showToast('Bot bir taşını arenadan düşürdü!', 'error')
        } else if (mv.pushedCount > 0) {
          sfx.place()
        } else {
          sfx.slide()
        }
        if (next.winner !== null) finishGame(next)
      }
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
    return cancel
  }, [botThinking, state, difficulty, finishGame, showToast, triggerMoveFx])

  const handleCellClick = (q: number, r: number) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return

    const key = hexKey(q, r)
    const piece = state.board[key]

    const targetDir = targetCellToDir.get(key)
    if (targetDir !== undefined && piece?.owner !== state.currentPlayer) {
      const mv = selectionMoves.get(targetDir)
      if (mv) {
        commitMove(mv)
        return
      }
    }

    if (piece?.owner === state.currentPlayer) {
      sfx.tap()
      if (selected.includes(key)) {
        const rem = selected.filter((k) => k !== key)
        setSelected(rem.length === 0 || getArenaLineAxis(rem) !== null ? rem : [key])
      } else {
        const cand = [...selected, key]
        if (cand.length <= 3 && getArenaLineAxis(cand) !== null) {
          setSelected(cand)
        } else {
          setSelected([key])
        }
      }
      return
    }

    if (selected.length > 0) setSelected([])
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelected([])
    setMovedKeys(new Set())
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialArenaState())
    setHistory([])
    setSelected([])
    setMovedKeys(new Set())
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialArenaState())
    setHistory([])
    setSelected([])
    setMovedKeys(new Set())
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'} • Altın Güç ${goldStrength[1]}–${goldStrength[2]}`}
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

      {/* Dual Win Trackers: Ejected (0/4) & Arena Points (0/10) */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team1.hex }} />
              {team1.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)', marginTop: 2 }}>
              Düşen: <strong style={{ color: 'var(--ivory)' }}>{state.ejected[1]}/{WIN_EJECT_TARGET}</strong>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val" style={{ color: '#C97A00' }}>
              ★ {state.arenaPoints[1]}/{WIN_POINTS_TARGET}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>Altın: {goldStrength[1]}</div>
          </div>
        </div>

        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team2.hex }} />
              {mode === 'bot' ? 'Bot' : team2.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)', marginTop: 2 }}>
              Düşen: <strong style={{ color: 'var(--ivory)' }}>{state.ejected[2]}/{WIN_EJECT_TARGET}</strong>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val" style={{ color: '#C97A00' }}>
              ★ {state.arenaPoints[2]}/{WIN_POINTS_TARGET}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>Altın: {goldStrength[2]}</div>
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <div className="status-bar">
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.currentPlayer === 1 ? team1.hex : team2.hex }}
          />
          {state.winner
            ? `${state.winner === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name} Kazandı!`
            : botThinking
              ? 'Bot güç hesabı yapıyor...'
              : selected.length > 0
                ? `${selected.length} taş • Toplam Kuvvet: ${selectionForce}`
                : `Sıra: ${state.currentPlayer === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name}`}
        </span>
        {selected.length > 0 && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              sfx.tap()
              setSelected([])
            }}
          >
            Temizle
          </button>
        )}
      </div>

      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Weighted Arena SVG Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox="-210 -195 420 390"
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="Ağırlıklı Arena Tahtası"
          >
            <SvgTabletopDefs />
            <defs>
              <linearGradient id="arena-glaze" x2="18%" y2="100%">
                <stop stopColor="#559986" />
                <stop offset=".18" stopColor="#377f6e" />
                <stop offset="1" stopColor="#225c50" />
              </linearGradient>
              <linearGradient id="arena-amber" x2="18%" y2="100%">
                <stop stopColor="#8c7942" />
                <stop offset="1" stopColor="#5e4d26" />
              </linearGradient>
              <linearGradient id="arena-rim" x2="24%" y2="100%">
                <stop stopColor="#ffdfae" />
                <stop offset=".52" stopColor="#b27b4c" />
                <stop offset="1" stopColor="#e9b782" />
              </linearGradient>
            </defs>

            <polygon
              points={hexPolygonPoints(0, 0, 198, false)}
              fill="#18564a"
              stroke="url(#arena-rim)"
              strokeWidth="5"
            />

            {ALL_ARENA_HEXES.map(({ q, r }) => {
              const key = hexKey(q, r)
              const { x, y } = axialToPixelPointy(q, r, HEX_SIZE)
              const piece = state.board[key]
              const isGold = GOLDEN_HEX_KEYS.has(key)
              const isSelected = selected.includes(key)
              const isMoved = movedKeys.has(key)
              const targetDir = targetCellToDir.get(key)
              const targetMove = targetDir !== undefined ? selectionMoves.get(targetDir) : undefined
              const isTarget = targetMove !== undefined

              const pieceRadius = piece ? (piece.weight === 3 ? 16 : piece.weight === 2 ? 14.2 : 12.2) : 0
              const fillUrl = piece
                ? piece.owner === 1
                  ? settings.colorblindPatterns
                    ? 'url(#pat-ivory)'
                    : 'url(#grad-ivory)'
                  : settings.colorblindPatterns
                    ? 'url(#pat-coral)'
                    : 'url(#grad-coral)'
                : undefined

              return (
                <g
                  key={key}
                  onClick={() => handleCellClick(q, r)}
                  style={{ cursor: piece?.owner === state.currentPlayer || isTarget ? 'pointer' : 'default' }}
                >
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 1.3, true)}
                    fill={
                      isTarget
                        ? targetMove.ejected
                          ? 'rgba(224, 90, 71, 0.38)'
                          : 'rgba(62, 180, 137, 0.30)'
                        : isGold
                          ? 'url(#arena-amber)'
                          : 'url(#arena-glaze)'
                    }
                    stroke={
                      isTarget
                        ? targetMove.ejected
                          ? '#FF8A75'
                          : '#5FE0B0'
                        : isGold
                          ? '#E69F00'
                          : 'rgba(203, 166, 117, 0.24)'
                    }
                    strokeWidth={isTarget ? 2.2 : isGold ? 1.6 : 1}
                  />

                  {!piece && isGold && (
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#FFD066"
                      opacity="0.85"
                      pointerEvents="none"
                    >
                      ★
                    </text>
                  )}

                  {!piece && isTarget && (
                    <circle cx={x} cy={y} r={5.8} fill="#7EE4BD" className="anim-pulse-target" pointerEvents="none" />
                  )}

                  {piece && (
                    <g
                      key={isMoved ? `${key}-pop-${fxTick}` : key}
                      className={isSelected ? 'piece-selected' : isMoved ? 'anim-pop' : undefined}
                      filter={isSelected ? undefined : 'url(#piece-shadow)'}
                      style={isSelected ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                    >
                      {/* Weighted hex-shield token (distinct from Abalone's round marbles!) */}
                      <polygon
                        points={hexPolygonPoints(x, y, pieceRadius + (isSelected ? 1.5 : 0), false)}
                        fill={fillUrl}
                        stroke={
                          isSelected
                            ? '#FFE599'
                            : isTarget
                              ? '#FF8A75'
                              : piece.owner === 1
                                ? team1.stroke
                                : team2.stroke
                        }
                        strokeWidth={isSelected ? 3 : piece.weight === 3 ? 2.4 : 1.6}
                      />
                      <polygon
                        points={hexPolygonPoints(x, y + 0.6, pieceRadius - 2.4, false)}
                        fill="none"
                        stroke="#fff5d9"
                        strokeOpacity=".42"
                        strokeWidth="1"
                        pointerEvents="none"
                      />
                      {/* Inner weight ring for heavy pieces */}
                      {piece.weight >= 2 && (
                        <circle
                          cx={x}
                          cy={y}
                          r={pieceRadius - 4.2}
                          fill="none"
                          stroke={piece.owner === 1 ? 'rgba(91,64,33,0.4)' : 'rgba(255,248,235,0.45)'}
                          strokeWidth={piece.weight === 3 ? 1.6 : 1}
                          strokeDasharray={piece.weight === 2 ? '3 2' : undefined}
                        />
                      )}
                      {/* Bold Force Numeral (1, 2, or 3) */}
                      <text
                        x={x}
                        y={y + 5}
                        textAnchor="middle"
                        fontSize={piece.weight === 3 ? '14' : piece.weight === 2 ? '13' : '11.5'}
                        fontWeight="900"
                        fontFamily="var(--font-mono)"
                        fill={piece.owner === 1 ? '#2A1D0E' : '#FFFDF8'}
                        pointerEvents="none"
                      >
                        {piece.weight}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>

      {/* 6-Direction Force Push Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
        {DIR_ARROWS.map((arrow, idx) => {
          const mv = selectionMoves.get(idx)
          const enabled = Boolean(mv) && !botThinking && state.winner === null
          return (
            <button
              key={idx}
              type="button"
              className={`btn btn-sm ${mv?.ejected ? 'btn-primary' : mv?.pushedCount ? 'btn-oak' : ''} ${enabled ? 'anim-pulse-target' : ''}`}
              disabled={!enabled}
              aria-label={`Yön: ${DIR_LABELS[idx]}`}
              onClick={() => {
                if (mv) commitMove(mv)
              }}
              style={{ padding: 0, flexDirection: 'column', gap: 1, minHeight: 44 }}
            >
              <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>{arrow}</span>
              {mv && (
                <span style={{ fontSize: '0.6rem', opacity: 0.92 }}>
                  {mv.ejected
                    ? 'DÜŞÜR!'
                    : mv.pushedCount > 0
                      ? `${mv.myForce}>${mv.enemyForce}`
                      : mv.kind === 'broadside'
                        ? 'YANA'
                        : 'İLERİ'}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
