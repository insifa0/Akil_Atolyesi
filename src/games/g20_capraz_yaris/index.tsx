import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { scheduleBotMove } from '../../core/geometry'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  BACK_SPEEDS,
  OUT_SPEEDS,
  P2_BACK_SPEEDS,
  P2_OUT_SPEEDS,
  WIN_FINISHED_TARGET,
  applySquadroMove,
  countFinished,
  createInitialSquadroState,
  getPieceGridCoord,
  getPieceSpeed,
  pickSquadroBotLane,
  previewSquadroMove,
} from './rules'
import type { Player, SquadroState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL = 52
const PAD = 18
const BOARD_PX = CELL * 7 + PAD * 2

interface SavedSquadro {
  state: SquadroState
  mode: PlayMode
  difficulty: Difficulty
}

function cellCenter(r: number, c: number): { x: number; y: number } {
  return {
    x: PAD + c * CELL + CELL / 2,
    y: PAD + r * CELL + CELL / 2,
  }
}

/**
 * Generates a sleek directional shuttle/arrow polygon centered at (cx, cy) pointing in `angleDeg`.
 */
function shuttlePoints(cx: number, cy: number, angleDeg: number): string {
  const pts: Array<[number, number]> = [
    [18, 0], // Nose tip
    [4, -13], // Right shoulder
    [-16, -11], // Tail top
    [-11, 0], // Tail notch
    [-16, 11], // Tail bottom
    [4, 13], // Left shoulder
  ]
  const rad = (Math.PI / 180) * angleDeg
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return pts
    .map(([px, py]) => `${(cx + px * cos - py * sin).toFixed(1)},${(cy + px * sin + py * cos).toFixed(1)}`)
    .join(' ')
}

export default function CaprazYarisGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedSquadro>(meta.id), [meta.id])
  const [state, setState] = useState<SquadroState>(() => initialSaved?.state ?? createInitialSquadroState())
  const [history, setHistory] = useState<SquadroState[]>([])
  const [selectedLane, setSelectedLane] = useState<number | null>(null)
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved?.difficulty ?? 'orta')
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [sparkles, setSparkles] = useState<Array<{ id: number; x: number; y: number; color: string; radius: number }>>([])
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'bonus' | 'win' | 'error' } | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const botThinking = mode === 'bot' && state.currentPlayer === 2 && state.winner === null

  useEffect(() => {
    if (state.winner === null && state.moveCount > 0) {
      saveGameState<SavedSquadro>(meta.id, { state, mode, difficulty })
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

  const triggerJumpFx = useCallback(
    (prev: SquadroState, mover: Player, jumpedOpponentLanes: number[], destCoord: { r: number; c: number }, willFinish: boolean) => {
      const nextSparkles: Array<{ id: number; x: number; y: number; color: string; radius: number }> = []
      const opp: Player = mover === 1 ? 2 : 1
      for (const oppLane of jumpedOpponentLanes) {
        const oppPiece = prev.pieces[opp][oppLane]
        const coord = getPieceGridCoord(opp, oppPiece.lane, oppPiece.pos)
        const pt = cellCenter(coord.r, coord.c)
        fxIdRef.current += 1
        nextSparkles.push({ id: fxIdRef.current, x: pt.x, y: pt.y, color: '#FFB300', radius: 24 })
      }
      if (willFinish) {
        const destPt = cellCenter(destCoord.r, destCoord.c)
        fxIdRef.current += 1
        nextSparkles.push({ id: fxIdRef.current, x: destPt.x, y: destPt.y, color: '#5FE0B0', radius: 22 })
      }
      if (nextSparkles.length > 0) {
        setSparkles(nextSparkles)
      }
      if (jumpedOpponentLanes.length > 0) {
        fxIdRef.current += 1
        setCallout({ id: fxIdRef.current, text: 'BAŞA DÖNDÜ! 💨', tone: 'bonus' })
      }
    },
    [],
  )

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: SquadroState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      const p1Won = next.winner === 1
      const title =
        mode === 'bot'
          ? p1Won
            ? 'Zafer! 4 Taşın Geri Döndü'
            : 'Bot Yarışı Kazandı'
          : p1Won
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`
      const payload: GameResultPayload = {
        title,
        subtitle: `Tamamlanan taşlar: ${names.p1} ${countFinished(next, 1)} – ${countFinished(next, 2)} ${names.p2}`,
        winner: p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: Math.max(150, 950 - next.moveCount * 10),
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  const preview = useMemo(() => {
    if (selectedLane === null || state.winner !== null) return null
    return previewSquadroMove(state, selectedLane)
  }, [selectedLane, state])

  const commitMove = useCallback(
    (lane: number) => {
      const pv = previewSquadroMove(state, lane)
      if (!pv) return
      const mover = state.currentPlayer
      const destCoord = getPieceGridCoord(mover, pv.lane, pv.toPos)
      setHistory((h) => [...h, state])
      const next = applySquadroMove(state, lane)
      setState(next)
      setSelectedLane(null)
      triggerJumpFx(state, mover, pv.jumpedOpponentLanes, destCoord, pv.willFinish)
      if (pv.jumpedOpponentLanes.length > 0) {
        sfx.capture()
        showToast(
          `${pv.jumpedOpponentLanes.length} rakip taş başa gönderildi!`,
          'success',
        )
      } else if (pv.willFinish) {
        sfx.correct()
        showToast('Bir taşın turunu tamamladı! (+1)', 'success')
      } else {
        sfx.slide()
      }
      if (next.winner !== null) finishGame(next)
    },
    [state, finishGame, showToast, triggerJumpFx],
  )

  useEffect(() => {
    if (!botThinking) return
    const cancel = scheduleBotMove(() => {
      const lane = pickSquadroBotLane(state, difficulty)
      if (lane !== null) {
        const pv = previewSquadroMove(state, lane)
        const next = applySquadroMove(state, lane)
        setHistory((h) => [...h, state])
        setState(next)
        setSelectedLane(null)
        if (pv) {
          const destCoord = getPieceGridCoord(2, pv.lane, pv.toPos)
          triggerJumpFx(state, 2, pv.jumpedOpponentLanes, destCoord, pv.willFinish)
        }
        if (pv && pv.jumpedOpponentLanes.length > 0) {
          sfx.capture()
          showToast(`Bot ${pv.jumpedOpponentLanes.length} taşını başa gönderdi!`, 'error')
        } else {
          sfx.slide()
        }
        if (next.winner !== null) finishGame(next)
      }
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
    return cancel
  }, [botThinking, state, difficulty, finishGame, showToast, triggerJumpFx])

  const handlePieceTap = (owner: Player, lane: number) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return
    if (owner !== state.currentPlayer) {
      sfx.invalid()
      return
    }
    if (state.pieces[owner][lane].finished) return

    // Tap once to preview destination & jumps; tap same piece again to confirm immediately!
    if (selectedLane === lane) {
      commitMove(lane)
    } else {
      sfx.tap()
      setSelectedLane(lane)
    }
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelectedLane(null)
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialSquadroState())
    setHistory([])
    setSelectedLane(null)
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
    setState(createInitialSquadroState())
    setHistory([])
    setSelectedLane(null)
    setSparkles([])
    setCallout(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const p1Finished = countFinished(state, 1)
  const p2Finished = countFinished(state, 2)
  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }

  const previewCoord = preview ? getPieceGridCoord(state.currentPlayer, preview.lane, preview.toPos) : null
  const previewCenter = previewCoord ? cellCenter(previewCoord.r, previewCoord.c) : null
  const jumpedSet = new Set(preview?.jumpedOpponentLanes ?? [])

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

      {/* Finished Piece Counters */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team1.hex }} />
            {team1.name} (→←)
          </span>
          <span className="score-val">
            {p1Finished}/{WIN_FINISHED_TARGET}
          </span>
        </div>
        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: team2.hex }} />
            {mode === 'bot' ? 'Bot (↑↓)' : `${team2.name} (↑↓)`}
          </span>
          <span className="score-val">
            {p2Finished}/{WIN_FINISHED_TARGET}
          </span>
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
              ? 'Bot şerit hesaplıyor...'
              : preview
                ? `${preview.jumpedOpponentLanes.length > 0 ? `${preview.jumpedOpponentLanes.length} rakip atlanır! ` : ''}Onaylamak için tekrar veya hedefe dokun`
                : `Sıra: ${state.currentPlayer === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name}`}
        </span>
        {preview && (
          <button
            type="button"
            className="btn btn-sm btn-oak"
            onClick={() => commitMove(preview.lane)}
          >
            İlerle
          </button>
        )}
      </div>

      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* 7x7 Squadro Track SVG */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="Çapraz Yarış Tahtası"
          >
            <SvgTabletopDefs />

            {/* 5x5 Interior Crossing Grid + Dock Slots */}
            {Array.from({ length: 7 }, (_, r) =>
              Array.from({ length: 7 }, (_, c) => {
                const isCorner = (r === 0 || r === 6) && (c === 0 || c === 6)
                if (isCorner) return null

                const isInterior = r >= 1 && r <= 5 && c >= 1 && c <= 5
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const cx = x + CELL / 2
                const cy = y + CELL / 2

                // Dock speed legend indicators
                let dockSpeed: number | null = null
                let dockColor = '#F3E8D0'
                if (c === 0 && r >= 1 && r <= 5) {
                  dockSpeed = OUT_SPEEDS[r - 1]
                  dockColor = '#F3E8D0'
                } else if (c === 6 && r >= 1 && r <= 5) {
                  dockSpeed = BACK_SPEEDS[r - 1]
                  dockColor = '#F3E8D0'
                } else if (r === 6 && c >= 1 && c <= 5) {
                  dockSpeed = P2_OUT_SPEEDS[c - 1]
                  dockColor = '#F29487'
                } else if (r === 0 && c >= 1 && c <= 5) {
                  dockSpeed = P2_BACK_SPEEDS[c - 1]
                  dockColor = '#F29487'
                }

                const isPreviewDest = previewCoord?.r === r && previewCoord?.c === c

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => {
                      if (isPreviewDest && preview) commitMove(preview.lane)
                    }}
                    style={{ cursor: isPreviewDest ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x + 2}
                      y={y + 2}
                      width={CELL - 4}
                      height={CELL - 4}
                      rx={isInterior ? 8 : 10}
                      fill={
                        isPreviewDest
                          ? 'rgba(62, 180, 137, 0.34)'
                          : isInterior
                            ? '#183C46'
                            : '#102930'
                      }
                      stroke={
                        isPreviewDest
                          ? '#5FE0B0'
                          : isInterior
                            ? 'rgba(203, 166, 117, 0.3)'
                            : 'rgba(203, 166, 117, 0.45)'
                      }
                      strokeWidth={isPreviewDest ? 2.5 : 1.1}
                    />
                    {isInterior && (
                      <circle cx={cx} cy={cy} r={3} fill="rgba(243, 232, 208, 0.16)" pointerEvents="none" />
                    )}
                    {dockSpeed !== null && (
                      <g pointerEvents="none" opacity="0.65">
                        {/* Speed dots engraved into dock edge */}
                        {Array.from({ length: dockSpeed }, (_, di) => {
                          const offset = (di - (dockSpeed - 1) / 2) * 8
                          const dx = r === 0 || r === 6 ? cx + offset : c === 0 ? x + 9 : x + CELL - 9
                          const dy = r === 0 ? y + 9 : r === 6 ? y + CELL - 9 : cy + offset
                          return <circle key={di} cx={dx} cy={dy} r={2.3} fill={dockColor} />
                        })}
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Preview Path Line */}
            {preview && previewCenter && (() => {
              const startCoord = getPieceGridCoord(state.currentPlayer, preview.lane, preview.fromPos)
              const startPt = cellCenter(startCoord.r, startCoord.c)
              return (
                <g pointerEvents="none">
                  <line
                    x1={startPt.x}
                    y1={startPt.y}
                    x2={previewCenter.x}
                    y2={previewCenter.y}
                    stroke="#5FE0B0"
                    strokeWidth="4"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={previewCenter.x}
                    cy={previewCenter.y}
                    r={9.5}
                    fill="#5FE0B0"
                    opacity="0.88"
                    className="anim-pulse-target"
                  />
                </g>
              )
            })()}

            {/* Render All 10 Directional Shuttle Pieces with Smooth Glide */}
            {([1, 2] as const).map((owner) =>
              state.pieces[owner].map((piece) => {
                const { r, c } = getPieceGridCoord(owner, piece.lane, piece.pos)
                const { x, y } = cellCenter(r, c)
                const speed = getPieceSpeed(piece, owner)
                const isSelected = owner === state.currentPlayer && selectedLane === piece.lane
                const isJumped = owner !== state.currentPlayer && jumpedSet.has(piece.lane)
                const angle =
                  owner === 1
                    ? piece.dir === 'out'
                      ? 0
                      : 180
                    : piece.dir === 'out'
                      ? -90
                      : 90
                const fillUrl =
                  owner === 1
                    ? settings.colorblindPatterns
                      ? 'url(#pat-ivory)'
                      : 'url(#grad-ivory)'
                    : settings.colorblindPatterns
                      ? 'url(#pat-coral)'
                      : 'url(#grad-coral)'
                const canTap =
                  !piece.finished &&
                  !state.winner &&
                  !botThinking &&
                  owner === state.currentPlayer &&
                  !(mode === 'bot' && state.currentPlayer === 2)

                return (
                  <g
                    key={`p${owner}-${piece.lane}`}
                    className="piece-glide"
                    transform={`translate(${x}, ${y})`}
                    onClick={() => handlePieceTap(owner, piece.lane)}
                    style={{
                      transform: `translate(${x}px, ${y}px)`,
                      cursor: canTap ? 'pointer' : 'default',
                      opacity: piece.finished ? 0.55 : 1,
                    }}
                  >
                    <g
                      className={isSelected ? 'piece-selected' : undefined}
                      filter={isSelected ? undefined : 'url(#piece-shadow)'}
                      style={isSelected ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                    >
                      <polygon
                        points={shuttlePoints(0, 0, angle)}
                        fill={fillUrl}
                        stroke={
                          isSelected
                            ? '#FFE066'
                            : isJumped
                              ? '#FF7B66'
                              : owner === 1
                                ? team1.stroke
                                : team2.stroke
                        }
                        strokeWidth={isSelected || isJumped ? 3 : 1.6}
                      />
                      <text
                        x={0}
                        y={4.5}
                        textAnchor="middle"
                        fontSize="12.5"
                        fontWeight="900"
                        fontFamily="var(--font-mono)"
                        fill={owner === 1 ? '#2A1D0E' : '#FFFDF8'}
                        pointerEvents="none"
                      >
                        {piece.finished ? '✓' : speed}
                      </text>
                    </g>
                  </g>
                )
              }),
            )}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>

      {/* Compact Lane Quick-Select Bar for Current Player */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {state.pieces[state.currentPlayer].map((piece) => {
          const disabled =
            piece.finished ||
            state.winner !== null ||
            botThinking ||
            (mode === 'bot' && state.currentPlayer === 2)
          const active = selectedLane === piece.lane
          const arrow =
            state.currentPlayer === 1
              ? piece.dir === 'out'
                ? '→'
                : '←'
              : piece.dir === 'out'
                ? '↑'
                : '↓'
          return (
            <button
              key={piece.lane}
              type="button"
              className={`btn btn-sm ${active ? 'btn-oak' : ''}`}
              disabled={disabled}
              onClick={() => handlePieceTap(state.currentPlayer, piece.lane)}
              style={{ padding: 0, flexDirection: 'column', gap: 1, minHeight: 42 }}
            >
              <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>#{piece.lane + 1}</span>
              <span style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                {piece.finished ? '✓' : `${arrow}${getPieceSpeed(piece, state.currentPlayer)}`}
              </span>
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
