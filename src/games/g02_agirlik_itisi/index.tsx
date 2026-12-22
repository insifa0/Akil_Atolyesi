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
  ALL_HEXES,
  WIN_PUSH_TARGET,
  applyAbaloneMove,
  createInitialAbaloneState,
  getLineAxis,
  pickAbaloneBotMove,
  validateMove,
} from './rules'
import type { AbaloneMove, AbaloneState, Player } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const HEX_SIZE = 22
const DIR_ARROWS = ['→', '↗', '↖', '←', '↙', '↘'] as const
const DIR_LABELS = ['Sağ', 'Sağ-Üst', 'Sol-Üst', 'Sol', 'Sol-Alt', 'Sağ-Alt'] as const

interface SavedAbalone {
  state: AbaloneState
  mode: PlayMode
  difficulty: Difficulty
}

export default function AgirlikItisiGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedAbalone>(meta.id), [meta.id])
  const [state, setState] = useState<AbaloneState>(() => initialSaved?.state ?? createInitialAbaloneState())
  const [history, setHistory] = useState<AbaloneState[]>([])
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
      saveGameState<SavedAbalone>(meta.id, { state, mode, difficulty })
    } else if (state.winner !== null) {
      clearGameState(meta.id)
    }
  }, [state, mode, difficulty, meta.id])

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2200)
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

  const triggerMoveFx = useCallback((prev: AbaloneState, next: AbaloneState, move: AbaloneMove) => {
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
      if (next.board[k] !== prev.board[k]) {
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
          color: move.ejected ? '#FF5E5B' : move.pushedCount > 0 ? '#FFB300' : '#5FE0B0',
          radius: move.ejected ? 26 : 18,
        },
      ])
    }
    if (move.ejected) {
      setCallout({ id, text: 'DIŞARI İTİLDİ! 💥', tone: 'bonus' })
    }
  }, [])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: AbaloneState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      const p1Won = next.winner === 1
      const title =
        mode === 'bot'
          ? p1Won
            ? `Zafer! ${names.p1} Kazandı`
            : 'Bot Kazandı'
          : p1Won
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`
      const payload: GameResultPayload = {
        title,
        subtitle: `Dışarı itilen toplar: ${names.p1} ${next.pushedOut[1]} – ${next.pushedOut[2]} ${names.p2}`,
        winner: p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: next.pushedOut[1] * 100 - next.pushedOut[2] * 30,
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  // Valid moves for current selection indexed by direction 0..5
  const selectionMoves = useMemo(() => {
    const map = new Map<number, AbaloneMove>()
    if (selected.length === 0 || state.winner !== null) return map
    for (let d = 0; d < 6; d++) {
      const mv = validateMove(state, selected, d)
      if (mv) map.set(d, mv)
    }
    return map
  }, [selected, state])

  // Map clickable destination hexes to direction index (for direct board tap-to-move)
  const targetCellToDir = useMemo(() => {
    const map = new Map<string, number>()
    if (selected.length === 0) return map
    const selSet = new Set(selected)
    for (const [dirIdx, mv] of selectionMoves.entries()) {
      const d = HEX_DIRS[dirIdx]
      if (mv.kind === 'inline') {
        // Front marble + dir
        for (const k of selected) {
          const p = parseHexKey(k)
          const nk = hexKey(p.q + d.q, p.r + d.r)
          if (!selSet.has(nk)) {
            map.set(nk, dirIdx)
            break
          }
        }
      } else {
        // Broadside: any shifted target cell maps to this dir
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
    (move: AbaloneMove) => {
      setHistory((h) => [...h, state])
      const next = applyAbaloneMove(state, move)
      setState(next)
      setSelected([])
      triggerMoveFx(state, next, move)
      if (move.ejected) {
        sfx.capture()
        showToast('Rakip top tahtadan düşürüldü! (+1)', 'success')
      } else if (move.pushedCount > 0) {
        sfx.place()
      } else {
        sfx.slide()
      }
      if (next.winner !== null) {
        finishGame(next)
      }
    },
    [state, finishGame, showToast, triggerMoveFx],
  )

  // Bot turn effect
  useEffect(() => {
    if (!botThinking) return
    const cancel = scheduleBotMove(() => {
      const mv = pickAbaloneBotMove(state, difficulty)
      if (mv) {
        const next = applyAbaloneMove(state, mv)
        setHistory((h) => [...h, state])
        setState(next)
        setSelected([])
        triggerMoveFx(state, next, mv)
        if (mv.ejected) {
          sfx.capture()
          showToast('Bot bir topunu dışarı itti!', 'error')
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
    const occupant = state.board[key]

    // 1. If tapping a valid target destination for current selection, execute move!
    const targetDir = targetCellToDir.get(key)
    if (targetDir !== undefined && occupant !== state.currentPlayer) {
      const mv = selectionMoves.get(targetDir)
      if (mv) {
        commitMove(mv)
        return
      }
    }

    // 2. If tapping own marble, toggle / extend group selection
    if (occupant === state.currentPlayer) {
      sfx.tap()
      if (selected.includes(key)) {
        const remaining = selected.filter((k) => k !== key)
        if (remaining.length === 0 || getLineAxis(remaining) !== null) {
          setSelected(remaining)
        } else {
          // Removing middle marble of 3 -> keep just the clicked marble
          setSelected([key])
        }
      } else {
        const candidate = [...selected, key]
        if (candidate.length <= 3 && getLineAxis(candidate) !== null) {
          setSelected(candidate)
        } else {
          // Start a fresh group with this marble
          setSelected([key])
        }
      }
      return
    }

    // 3. Otherwise clear selection
    if (selected.length > 0) {
      setSelected([])
    }
  }

  const handleDirectionClick = (dirIndex: number) => {
    if (botThinking || state.winner !== null) return
    const mv = selectionMoves.get(dirIndex)
    if (!mv) {
      sfx.invalid()
      showToast('Bu yönde yasal hamle yok.', 'error')
      return
    }
    commitMove(mv)
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const targetIdx = Math.max(0, history.length - stepsBack)
    const prev = history[targetIdx]
    setHistory((h) => h.slice(0, targetIdx))
    setState(prev)
    setSelected([])
    setMovedKeys(new Set())
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialAbaloneState())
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
    setState(createInitialAbaloneState())
    setHistory([])
    setSelected([])
    setMovedKeys(new Set())
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  // Compute centroid of selected marbles for subtle direction guide
  const selCenter = useMemo(() => {
    if (selected.length === 0) return null
    let sx = 0
    let sy = 0
    for (const k of selected) {
      const p = parseHexKey(k)
      const px = axialToPixelPointy(p.q, p.r, HEX_SIZE)
      sx += px.x
      sy += px.y
    }
    return { x: sx / selected.length, y: sy / selected.length }
  }, [selected])

  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }
  const currentTeam = state.currentPlayer === 1 ? team1 : team2

  const renderPips = (count: number, ejectedColor: string) => (
    <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: WIN_PUSH_TARGET }, (_, i) => (
        <span
          key={i}
          style={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            background: i < count ? ejectedColor : '#F0E4CE',
            border: i < count ? '1.5px solid #2A2038' : '1.5px solid #D5BE9A',
          }}
        />
      ))}
    </span>
  )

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
      {/* Mode & Difficulty Controls */}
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

      {/* Score & Ejected Counter */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team1.hex }} />
              {team1.name}
            </div>
            <div style={{ marginTop: 4 }}>{renderPips(state.pushedOut[1], team2.hex)}</div>
          </div>
          <span className="score-val">
            {state.pushedOut[1]}/{WIN_PUSH_TARGET}
          </span>
        </div>

        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team2.hex }} />
              {mode === 'bot' ? 'Bot' : team2.name}
            </div>
            <div style={{ marginTop: 4 }}>{renderPips(state.pushedOut[2], team1.hex)}</div>
          </div>
          <span className="score-val">
            {state.pushedOut[2]}/{WIN_PUSH_TARGET}
          </span>
        </div>
      </div>

      {/* Turn Status */}
      <div className="status-bar">
        <span className="status-pill">
          <span className="turn-dot" style={{ background: currentTeam.hex }} />
          {state.winner
            ? `${state.winner === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name} Kazandı!`
            : botThinking
              ? 'Bot hamle düşünüyor...'
              : selected.length > 0
                ? `${selected.length} top seçili — yön veya hedef seç`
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

      {/* Hexagonal Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox="-210 -195 420 390"
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="Altıgen İtiş Tahtası"
          >
            <SvgTabletopDefs />

            {/* Outer recessed wooden hex rim */}
            <polygon
              points={hexPolygonPoints(0, 0, 198, false)}
              fill="#194f47"
              stroke="#CBA675"
              strokeWidth="4"
              opacity="0.92"
            />

            {/* 61 Hex Slots */}
            {ALL_HEXES.map(({ q, r }) => {
              const key = hexKey(q, r)
              const { x, y } = axialToPixelPointy(q, r, HEX_SIZE)
              const occupant: Player | undefined = state.board[key]
              const isSelected = selected.includes(key)
              const isMoved = movedKeys.has(key)
              const targetDir = targetCellToDir.get(key)
              const targetMove = targetDir !== undefined ? selectionMoves.get(targetDir) : undefined
              const isTarget = targetMove !== undefined

              const fillStyle =
                occupant === 1
                  ? settings.colorblindPatterns
                    ? 'url(#pat-ivory)'
                    : 'url(#grad-ivory)'
                  : occupant === 2
                    ? settings.colorblindPatterns
                      ? 'url(#pat-coral)'
                      : 'url(#grad-coral)'
                    : undefined

              return (
                <g
                  key={key}
                  onClick={() => handleCellClick(q, r)}
                  style={{ cursor: occupant === state.currentPlayer || isTarget ? 'pointer' : 'default' }}
                >
                  {/* Recessed hex cell */}
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 1.4, true)}
                    fill={
                      isTarget
                        ? targetMove.ejected
                          ? 'rgba(224, 90, 71, 0.34)'
                          : 'rgba(62, 180, 137, 0.28)'
                        : 'url(#glazed-board-cell)'
                    }
                    stroke={
                      isTarget
                        ? targetMove.ejected
                          ? '#FF8A75'
                          : '#5FE0B0'
                        : 'rgba(203, 166, 117, 0.25)'
                    }
                    strokeWidth={isTarget ? 2 : 1}
                  />

                  {/* Subtle marble socket dimple */}
                  {!occupant && (
                    <circle
                      cx={x}
                      cy={y}
                      r={isTarget ? 6.5 : 3.2}
                      fill={isTarget ? '#7EE4BD' : 'rgba(6, 17, 20, 0.36)'}
                      className={isTarget ? 'anim-pulse-target' : undefined}
                    />
                  )}

                  {/* Marble */}
                  {occupant && (
                    <g
                      key={isMoved ? `${key}-pop-${fxTick}` : key}
                      className={isSelected ? 'piece-selected' : isMoved ? 'anim-pop' : undefined}
                      filter={isSelected ? undefined : 'url(#piece-shadow)'}
                      style={isSelected ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 15.8 : 14.5}
                        fill={fillStyle}
                        stroke={
                          isSelected
                            ? '#FFE599'
                            : isTarget
                              ? '#FF8A75'
                              : occupant === 1
                                ? team1.stroke
                                : team2.stroke
                        }
                        strokeWidth={isSelected ? 3 : isTarget ? 2.5 : 1.5}
                      />
                      {/* Specular ceramic highlight */}
                      <ellipse
                        cx={x - 4.5}
                        cy={y - 5}
                        rx={4.5}
                        ry={2.8}
                        fill="#FFFFFF"
                        opacity={occupant === 1 ? 0.52 : 0.28}
                        transform={`rotate(-28 ${x - 4.5} ${y - 5})`}
                      />
                      {/* High-contrast symbol for colorblind/grayscale clarity */}
                      {settings.colorblindPatterns && (
                        <text
                          x={x}
                          y={y + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="800"
                          fill={occupant === 1 ? '#5B4021' : '#FFFDF8'}
                          pointerEvents="none"
                        >
                          {occupant === 1 ? '●' : '◆'}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              )
            })}

            {/* Floating direction indicator ring on selection centroid */}
            {selCenter && (
              <g pointerEvents="none">
                <circle
                  cx={selCenter.x}
                  cy={selCenter.y}
                  r={4}
                  fill="#FFE599"
                  opacity="0.7"
                />
              </g>
            )}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>

      {/* 6-Direction Tactile Arrow Pad */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
          gap: 6,
        }}
      >
        {DIR_ARROWS.map((arrow, idx) => {
          const mv = selectionMoves.get(idx)
          const enabled = Boolean(mv) && !botThinking && state.winner === null
          return (
            <button
              key={idx}
              type="button"
              className={`btn btn-sm ${mv?.ejected ? 'btn-primary' : mv?.pushedCount ? 'btn-oak' : ''} ${enabled ? 'anim-pulse-target' : ''}`}
              disabled={!enabled}
              title={`${DIR_LABELS[idx]}${mv?.ejected ? ' (Dışarı İt!)' : mv?.pushedCount ? ' (İtiş)' : ''}`}
              aria-label={`Yön: ${DIR_LABELS[idx]}`}
              onClick={() => handleDirectionClick(idx)}
              style={{
                padding: 0,
                flexDirection: 'column',
                gap: 1,
                minHeight: 44,
              }}
            >
              <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>{arrow}</span>
              {mv && (
                <span style={{ fontSize: '0.62rem', opacity: 0.9 }}>
                  {mv.ejected ? 'DÜŞÜR!' : mv.pushedCount > 0 ? `İT ×${mv.pushedCount}` : mv.kind === 'broadside' ? 'YANA' : 'İLERİ'}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
