import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { findUndoIndex } from '../../core/undo'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState } from '../../core/storage'
import {
  BOARD_EDGES,
  NODE_COORDS,
  applyAction,
  chooseBotAction,
  countStones,
  createInitialState,
  getCapturableNodes,
  getLegalDestinations,
  getPlayerPhase,
} from './rules'
import type { MorrisAction, MorrisState } from './rules'
import { useBotTurn } from '../../core/useBotTurn'
import { usePersistedGame } from '../../core/usePersistedGame'
import { useResultRecorder } from '../../core/useResultRecorder'

interface SavedData {
  state: MorrisState
  history: MorrisState[]
  mode: PlayMode
  difficulty: Difficulty
}

const SVG_SIZE = 380
const PAD = 38
const STEP = (SVG_SIZE - PAD * 2) / 6

function nodePos(index: number): { cx: number; cy: number } {
  const pt = NODE_COORDS[index]
  return { cx: PAD + pt.x * STEP, cy: PAD + pt.y * STEP }
}

const PHASE_LABELS = {
  place: 'Yerleştirme',
  move: 'Kaydırma',
  fly: 'Uçuş (3 Taş)',
} as const

export default function DokuzTasGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])

  const [state, setState] = useState<MorrisState>(() => initialSaved?.state ?? createInitialState())
  const [history, setHistory] = useState<MorrisState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialSaved?.difficulty ?? 'orta')
  const [selectedNode, setSelectedNode] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string; key: number } | null>(null)
  const [callout, setCallout] = useState<{ text: string; tone: 'bonus' | 'win' | 'error'; key: number } | null>(null)
  const [placedAnim, setPlacedAnim] = useState<{ idx: number; key: number } | null>(null)
  const [glide, setGlide] = useState<{ to: number; dx: number; dy: number; active: boolean } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const prevPendingCaptureRef = useRef(state.pendingCapture)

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
    if (!glide) return
    if (!glide.active) {
      const raf = window.requestAnimationFrame(() => {
        setGlide((prev) => (prev ? { ...prev, active: true } : null))
      })
      return () => window.cancelAnimationFrame(raf)
    }
    const id = window.setTimeout(() => setGlide(null), 280)
    return () => window.clearTimeout(id)
  }, [glide])

  useEffect(() => {
    if (state.pendingCapture && !prevPendingCaptureRef.current) {
      setCallout({ text: 'DEĞİRMEN! Taş Al!', tone: 'bonus', key: ++fxIdRef.current })
      if (state.lastMill) {
        const mid = nodePos(state.lastMill[1])
        setSparkle({ x: mid.cx, y: mid.cy, color: '#FFB300', key: ++fxIdRef.current })
      }
    }
    prevPendingCaptureRef.current = state.pendingCapture
  }, [state.pendingCapture, state.lastMill])

  const persistedValue = useMemo<SavedData>(
    () => ({ state, history, mode, difficulty }),
    [state, history, mode, difficulty],
  )
  usePersistedGame({
    gameId: meta.id,
    enabled: state.moveCount > 0,
    shouldClear: state.winner !== null,
    value: persistedValue,
  })

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: '1. Oyuncu',
    p2: '2. Oyuncu',
    bot: 'Bot',
  })

  const resultPayload = useMemo<GameResultPayload | null>(() => {
    if (state.winner === null) return null
    if (state.winner === 'draw') {
      return {
        title: 'Berabere!',
        subtitle:
          state.drawReason === 'repetition'
            ? 'Aynı konum 3 kez tekrarlandı.'
            : '50 hamle boyunca taş alınmadı.',
        winner: 'draw',
      }
    }
    const isP1 = state.winner === 1
    return {
      title:
        mode === 'bot'
          ? isP1
            ? 'Zafer! Değirmen Ustası Sensin'
            : 'Bot Oyunu Kazandı'
          : isP1
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`,
      subtitle: `Kalan taşlar — ${names.p1}: ${countStones(state.board, 1)}, ${names.p2}: ${countStones(state.board, 2)}`,
      winner: isP1 ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.winner, state.drawReason, state.board, mode, names.p1, names.p2])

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
  const currentPhase = getPlayerPhase(state, state.turn)

  const capturableSet = useMemo(
    () =>
      new Set(
        state.pendingCapture && !isBotTurn
          ? getCapturableNodes(state.board, state.turn)
          : [],
      ),
    [state.pendingCapture, state.board, state.turn, isBotTurn],
  )

  const legalDestinations = useMemo(
    () =>
      selectedNode !== null && !isBotTurn && !state.pendingCapture
        ? new Set(getLegalDestinations(state, selectedNode))
        : new Set<number>(),
    [state, selectedNode, isBotTurn],
  )

  const commitAction = useCallback((action: MorrisAction) => {
    const next = applyAction(state, action)
    if (next === state) return
    setHistory((h) => [...h.slice(-60), state])
    setState(next)
    setSelectedNode(null)
    setGlide(null)
    if (action.type === 'capture') {
      sfx.capture()
      const pt = nodePos(action.target)
      setSparkle({ x: pt.cx, y: pt.cy, color: '#FF5E5B', key: ++fxIdRef.current })
    } else if (action.type === 'place') {
      sfx.place()
      const pt = nodePos(action.to)
      setPlacedAnim({ idx: action.to, key: ++fxIdRef.current })
      setSparkle({ x: pt.cx, y: pt.cy, color: '#FFB300', key: ++fxIdRef.current })
    } else {
      sfx.slide()
      if (settings.reducedMotion) return
      const fromPt = nodePos(action.from)
      const toPt = nodePos(action.to)
      setGlide({
        to: action.to,
        dx: fromPt.cx - toPt.cx,
        dy: fromPt.cy - toPt.cy,
        active: false,
      })
    }
  }, [state, settings.reducedMotion])

  useBotTurn({
    active: isBotTurn,
    reducedMotion: settings.reducedMotion,
    teacherMode: settings.teacherMode,
    turnKey: `${state.moveCount}-${state.pendingCapture ? 1 : 0}`,
    onTurn: () => {
      const act = chooseBotAction(state, difficulty)
      if (act) commitAction(act)
    },
  })

  const handleNodeClick = (idx: number) => {
    if (isBotTurn || state.winner !== null) return

    if (state.pendingCapture) {
      if (capturableSet.has(idx)) {
        commitAction({ type: 'capture', target: idx })
      } else {
        sfx.invalid()
        setToast({
          text: 'Yalnızca değirmen dışındaki rakip taşları alınabilir (tümü değirmendeyse hepsi açılır).',
          kind: 'error',
        })
      }
      return
    }

    if (currentPhase === 'place') {
      if (state.board[idx] === 0) {
        commitAction({ type: 'place', to: idx })
      } else {
        sfx.invalid()
      }
      return
    }

    // Move or Fly phase
    if (state.board[idx] === state.turn) {
      sfx.tap()
      setSelectedNode((prev) => (prev === idx ? null : idx))
      return
    }

    if (selectedNode !== null && legalDestinations.has(idx)) {
      commitAction({ type: 'move', from: selectedNode, to: idx })
      return
    }

    sfx.invalid()
  }

  const handleUndo = () => {
    const idx = findUndoIndex(history, mode === 'bot', (s) => s.turn === 1 && !s.pendingCapture)
    if (idx < 0) return
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelectedNode(null)
    setResultDismissed(false)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setSelectedNode(null)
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
    setSelectedNode(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
  }

  const p1OnBoard = countStones(state.board, 1)
  const p2OnBoard = countStones(state.board, 2)

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? 'Bot' : '2 Kişi'} • ${PHASE_LABELS[currentPhase]}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
    >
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

      {/* Player HUD */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 1 && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            <span>
              {mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen' : names.p1} {settings.colorblindPatterns ? TEAM_COLORS[0].symbol : ''}
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-val">{p1OnBoard} tahtada</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>
              Elde: {state.inHand[1]} • {PHASE_LABELS[getPlayerPhase(state, 1)]}
            </div>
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
            <div className="score-val">{p2OnBoard} tahtada</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>
              Elde: {state.inHand[2]} • {PHASE_LABELS[getPlayerPhase(state, 2)]}
            </div>
          </div>
        </div>
      </div>

      {/* 24-Point Morris Board */}
      <div className="oak-frame">
        <div className="wood-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', maxHeight: '58dvh' }}
            role="img"
            aria-label="Dokuz Taş 24 noktalı tahta"
          >
            <SvgTabletopDefs />

            {/* Board Edges */}
            {BOARD_EDGES.map(([u, v]) => {
              const p1 = nodePos(u)
              const p2 = nodePos(v)
              return (
                <line
                  key={`edge-${u}-${v}`}
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke="#5B4021"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  opacity={0.78}
                />
              )
            })}

            {/* Highlighted Mill Line when capturing */}
            {state.lastMill && state.pendingCapture && (() => {
              const a = nodePos(state.lastMill[0])
              const c = nodePos(state.lastMill[2])
              return (
                <line
                  x1={a.cx}
                  y1={a.cy}
                  x2={c.cx}
                  y2={c.cy}
                  stroke="#FFD066"
                  strokeWidth={6}
                  strokeLinecap="round"
                  opacity={0.75}
                />
              )
            })()}

            {/* 24 Nodes & Stones */}
            {NODE_COORDS.map((_, idx) => {
              const { cx, cy } = nodePos(idx)
              const cell = state.board[idx]
              const isSelected = selectedNode === idx
              const isLegalDest = legalDestinations.has(idx)
              const isCapturable = capturableSet.has(idx)
              const isPlaceable =
                !isBotTurn &&
                !state.winner &&
                !state.pendingCapture &&
                currentPhase === 'place' &&
                cell === 0

              const interactive =
                isCapturable ||
                isLegalDest ||
                isPlaceable ||
                (!isBotTurn &&
                  !state.winner &&
                  !state.pendingCapture &&
                  currentPhase !== 'place' &&
                  cell === state.turn)

              return (
                <g
                  key={`node-${idx}`}
                  onClick={() => handleNodeClick(idx)}
                  style={{ cursor: interactive ? 'pointer' : 'default' }}
                >
                  {/* Large invisible touch target */}
                  <circle cx={cx} cy={cy} r={22} fill="transparent" />

                  {/* Empty intersection dimple */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isLegalDest ? 9.5 : 6}
                    fill={isLegalDest ? '#3EB489' : '#4E351A'}
                    stroke={isLegalDest ? '#F3E8D0' : 'rgba(255, 240, 212, 0.4)'}
                    strokeWidth={isLegalDest ? 2 : 1.2}
                    opacity={cell === 0 ? 1 : 0.4}
                    className={isLegalDest ? 'anim-pulse-target' : undefined}
                  />

                  {/* Stone */}
                  {cell !== 0 && (() => {
                    const isGliding = !settings.reducedMotion && glide !== null && glide.to === idx
                    const isPlaced = placedAnim !== null && placedAnim.idx === idx
                    const stoneInner = (
                      <g
                        key={isPlaced ? `stone-${idx}-${placedAnim.key}` : `stone-${idx}`}
                        className={isSelected ? 'piece-selected' : isPlaced ? 'anim-pop' : undefined}
                        style={{
                          transformBox: 'fill-box',
                          transformOrigin: 'center',
                        }}
                      >
                        {isSelected && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={18.5}
                            fill="none"
                            stroke="#FFF5D6"
                            strokeWidth={2.6}
                          />
                        )}
                        {isCapturable && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={19}
                            fill="rgba(224, 90, 71, 0.28)"
                            stroke="#E05A47"
                            strokeWidth={2.8}
                            strokeDasharray="4 3"
                            className="anim-pulse-target"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={14.5}
                          fill={
                            settings.colorblindPatterns
                              ? cell === 1
                                ? 'url(#pat-ivory)'
                                : 'url(#pat-coral)'
                              : cell === 1
                                ? 'url(#grad-ivory)'
                                : 'url(#grad-coral)'
                          }
                          stroke={cell === 1 ? TEAM_COLORS[0].stroke : TEAM_COLORS[1].stroke}
                          strokeWidth={2}
                          filter="url(#piece-shadow)"
                        />
                        {settings.colorblindPatterns && (
                          <text
                            x={cx}
                            y={cy + 4.5}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="700"
                            fill={cell === 1 ? '#5B4021' : '#FFFDF7'}
                          >
                            {cell === 1 ? TEAM_COLORS[0].symbol : TEAM_COLORS[1].symbol}
                          </text>
                        )}
                      </g>
                    )

                    if (isGliding) {
                      return (
                        <g
                          className={glide.active ? 'piece-glide' : undefined}
                          style={{
                            transform: glide.active
                              ? 'translate(0px, 0px)'
                              : `translate(${glide.dx}px, ${glide.dy}px)`,
                          }}
                        >
                          {stoneInner}
                        </g>
                      )
                    }
                    return stoneInner
                  })()}
                </g>
              )
            })}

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

      {/* Status Guidance */}
      <div
        className="status-bar"
        style={state.pendingCapture ? { borderColor: 'var(--danger)' } : undefined}
      >
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.turn === 1 ? TEAM_COLORS[0].hex : TEAM_COLORS[1].hex }}
          />
          {state.winner
            ? state.winner === 'draw'
              ? 'Berabere!'
              : state.winner === 1
                ? `${names.p1} kazandı!`
                : `${names.p2} kazandı!`
            : isBotTurn
              ? 'Bot hamlesini hesaplıyor...'
              : state.pendingCapture
                ? 'Değirmen kurdun! İşaretli bir rakip taşını seçip al.'
                : currentPhase === 'place'
                  ? `Boş bir noktaya taş yerleştir (${state.inHand[state.turn]} taş kaldı).`
                  : currentPhase === 'fly'
                    ? 'Uçuş aşaması: Kendi taşını seçip herhangi bir boş noktaya uçur.'
                    : selectedNode !== null
                      ? 'Yeşil ile işaretli komşu boş noktaya dokun.'
                      : 'Kaydırmak için kendi taşlarından birine dokun.'}
        </span>
      </div>
    </GameFrame>
  )
}
