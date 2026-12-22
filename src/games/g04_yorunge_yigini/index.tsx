import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { scheduleBotMove } from '../../core/geometry'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  isOwnPit,
  previewMove,
} from './rules'
import type { DiskColor, OrbitState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const DISK_META: Record<
  DiskColor,
  { name: string; hex: string; stroke: string; grad: string; pattern: string; symbol: string }
> = {
  0: {
    name: TEAM_COLORS[1].name,
    hex: TEAM_COLORS[1].hex,
    stroke: TEAM_COLORS[1].stroke,
    grad: 'url(#grad-coral)',
    pattern: 'url(#pat-coral)',
    symbol: TEAM_COLORS[1].symbol,
  },
  1: {
    name: TEAM_COLORS[2].name,
    hex: TEAM_COLORS[2].hex,
    stroke: TEAM_COLORS[2].stroke,
    grad: 'url(#grad-amber)',
    pattern: 'url(#pat-amber)',
    symbol: TEAM_COLORS[2].symbol,
  },
  2: {
    name: TEAM_COLORS[3].name,
    hex: TEAM_COLORS[3].hex,
    stroke: TEAM_COLORS[3].stroke,
    grad: 'url(#grad-sky)',
    pattern: 'url(#pat-sky)',
    symbol: TEAM_COLORS[3].symbol,
  },
  3: {
    name: TEAM_COLORS[4].name,
    hex: TEAM_COLORS[4].hex,
    stroke: TEAM_COLORS[4].stroke,
    grad: 'url(#grad-jade)',
    pattern: 'url(#pat-jade)',
    symbol: TEAM_COLORS[4].symbol,
  },
}

const CX = 190
const CY = 190
const RING_R = 136

function getPitPos(index: number): { x: number; y: number; angleDeg: number } {
  // 0..5 along bottom (left to right), 6..11 along top (right to left)
  const angleDeg = 165 - index * 30
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: CX + RING_R * Math.cos(rad),
    y: CY + RING_R * Math.sin(rad),
    angleDeg,
  }
}

export default function YorungeYiginiGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [state, setState] = useState<OrbitState>(() => createInitialState())
  const [history, setHistory] = useState<OrbitState[]>([])
  const [selectedPit, setSelectedPit] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )

  // Toasts fade out on their own (they used to stay until the next move).
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])
  const [callout, setCallout] = useState<{
    id: number
    text: string
    tone: 'bonus' | 'win' | 'error'
  } | null>(null)
  const [sownFx, setSownFx] = useState<{
    seq: number
    path: number[]
    landingPit: number
    captured: number
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const legalMoves = useMemo(() => getLegalMoves(state), [state])
  const preview = useMemo(
    () => (selectedPit !== null ? previewMove(state, selectedPit) : null),
    [state, selectedPit],
  )

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Fildişi',
    p2: 'Mercan',
    bot: 'Bot',
  })
  const isBotTurn = mode === 'bot' && state.turn === 'p2' && state.winner === null

  const commitMove = useCallback(
    (pitIndex: number) => {
      const prev = state
      const next = applyMove(prev, pitIndex)
      if (next === prev) return

      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setSelectedPit(null)

      if (next.lastMove) {
        setSownFx({
          seq,
          path: next.lastMove.path,
          landingPit: next.lastMove.landingPit,
          captured: next.lastMove.captured,
        })
      }

      if (next.lastMove && next.lastMove.captured > 0) {
        sfx.capture()
        const who =
          next.lastMove.player === 'p1'
            ? names.p1
            : mode === 'bot'
              ? 'Bot'
              : names.p2
        const colorName =
          next.lastMove.capturedColor !== null ? DISK_META[next.lastMove.capturedColor].name : ''
        setCallout({
          id: seq,
          text: `EŞLEŞTİ! +${next.lastMove.captured} ⭐`,
          tone: 'bonus',
        })
        setToast({
          text: `${who} ${next.lastMove.captured} ${colorName} disk eşleştirdi!`,
          kind: 'success',
        })
      } else {
        sfx.slide()
        setToast(null)
      }
    },
    [state, mode],
  )

  useEffect(() => {
    if (!isBotTurn) return
    return scheduleBotMove(() => {
      const m = chooseBotMove(state, difficulty)
      if (m !== null) commitMove(m)
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
  }, [isBotTurn, state, difficulty, commitMove, settings.reducedMotion, settings.teacherMode])

  useEffect(() => {
    if (state.winner && !recordedRef.current) {
      recordedRef.current = true
      const p1Score = state.scores.p1
      const p2Score = state.scores.p2
      const payload: GameResultPayload =
        state.winner === 'draw'
          ? {
              title: 'Berabere!',
              subtitle: `İki taraf da ${p1Score} disk topladı.`,
              winner: 'draw',
              score: p1Score,
            }
          : state.winner === 'p1'
            ? {
                title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
                subtitle: `Skor: ${p1Score} – ${p2Score}`,
                winner: 'p1',
                score: p1Score,
              }
            : {
                title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
                subtitle: `Skor: ${p2Score} – ${p1Score}`,
                winner: mode === 'bot' ? 'lose' : 'p2',
                score: p1Score,
              }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state.winner, state.scores.p1, state.scores.p2, mode, recordResult])

  const handleRestart = (nextMode: PlayMode = mode, nextDiff: Difficulty = difficulty) => {
    recordedRef.current = false
    resetRecord()
    setMode(nextMode)
    setDifficulty(nextDiff)
    setState(createInitialState())
    setHistory([])
    setSelectedPit(null)
    setSownFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    const steps = mode === 'bot' && state.turn === 'p1' && history.length >= 2 ? 2 : 1
    const targetIdx = Math.max(0, history.length - steps)
    setState(history[targetIdx])
    setHistory((h) => h.slice(0, targetIdx))
    setSelectedPit(null)
    setSownFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
    recordedRef.current = false
  }

  const handlePitClick = (idx: number) => {
    if (state.winner !== null || isBotTurn) return
    if (!isOwnPit(state.turn, idx)) {
      sfx.invalid()
      setToast({ text: 'Sadece kendi tarafındaki dolu yuvaları seçebilirsin.', kind: 'error' })
      return
    }
    if (state.pits[idx].length === 0) {
      sfx.invalid()
      setToast({ text: 'Bu yuva boş!', kind: 'error' })
      return
    }

    if (selectedPit === idx) {
      commitMove(idx)
    } else {
      sfx.tap()
      setSelectedPit(idx)
      const p = previewMove(state, idx)
      if (p && p.willCapture > 0 && p.captureColor !== null) {
        setToast({
          text: `Son disk eşleşiyor! +${p.willCapture} ${DISK_META[p.captureColor].name} kazanılır — onaylamak için tekrar dokun.`,
          kind: 'success',
        })
      } else {
        setToast({
          text: `${state.pits[idx].length} disk sağa dağılacak — onaylamak için tekrar dokun.`,
          kind: 'info',
        })
      }
    }
  }

  const getDiskFill = (color: DiskColor) =>
    settings.colorblindPatterns ? DISK_META[color].pattern : DISK_META[color].grad

  const p2Label = mode === 'bot' ? 'Bot (Üst)' : `${names.p2} (Üst)`
  const p1Label = `${names.p1} (Alt)`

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

      {/* Mode & Difficulty Bar */}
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

      {/* Scores */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'p1' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            {p1Label}
          </span>
          <span className="score-val">{state.scores.p1}</span>
        </div>
        <div className={`score-box ${state.turn === 'p2' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            {p2Label}
          </span>
          <span className="score-val">{state.scores.p2}</span>
        </div>
      </div>

      {/* Orbital Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg viewBox="0 0 380 380" width="100%" style={{ display: 'block' }}>
            <SvgTabletopDefs />
            <defs>
              <marker
                id="orbit-arrow"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#F3E8D0" />
              </marker>
              <marker
                id="orbit-arrow-ok"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#4CE0B3" />
              </marker>
            </defs>

            {/* Outer wooden orbit track */}
            <circle
              cx={CX}
              cy={CY}
              r={RING_R}
              fill="none"
              stroke="rgba(203, 166, 117, 0.24)"
              strokeWidth="38"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RING_R}
              fill="none"
              stroke="rgba(203, 166, 117, 0.45)"
              strokeWidth="1.4"
              strokeDasharray="6 6"
            />

            {/* Divider between P2 top half and P1 bottom half */}
            <line
              x1="20"
              y1={CY}
              x2="78"
              y2={CY}
              stroke="rgba(203, 166, 117, 0.32)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />
            <line
              x1="302"
              y1={CY}
              x2="360"
              y2={CY}
              stroke="rgba(203, 166, 117, 0.32)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />

            {/* Direction hints inside the track */}
            <path
              d="M 155 278 A 94 94 0 0 0 225 278"
              fill="none"
              stroke="rgba(243, 232, 208, 0.45)"
              strokeWidth="1.8"
              markerEnd="url(#orbit-arrow)"
            />
            <path
              d="M 225 102 A 94 94 0 0 0 155 102"
              fill="none"
              stroke="rgba(243, 232, 208, 0.45)"
              strokeWidth="1.8"
              markerEnd="url(#orbit-arrow)"
            />

            {/* Zone labels */}
            <text
              x={CX}
              y="88"
              textAnchor="middle"
              fill="#ffe3d4"
              stroke="#264e45"
              strokeWidth="2.2"
              paintOrder="stroke"
              fontSize="10.5"
              fontWeight="700"
            >
              {mode === 'bot' ? 'BOT BÖLGESİ' : 'MERCAN BÖLGESİ'}
            </text>
            <text
              x={CX}
              y="299"
              textAnchor="middle"
              fill="#fff3d6"
              stroke="#264e45"
              strokeWidth="2.2"
              paintOrder="stroke"
              fontSize="10.5"
              fontWeight="700"
            >
              FİLDİŞİ BÖLGESİ
            </text>

            {/* Preview Distribution Trail Arrows */}
            {preview &&
              preview.path.map((targetPit, stepIdx) => {
                const fromIdx = stepIdx === 0 ? preview.pitIndex : preview.path[stepIdx - 1]
                const pA = getPitPos(fromIdx)
                const pB = getPitPos(targetPit)
                const mx = (pA.x + pB.x) / 2
                const my = (pA.y + pB.y) / 2
                // Pull control point slightly toward center for a clean inner arc
                const ctrlX = mx + (CX - mx) * 0.24
                const ctrlY = my + (CY - my) * 0.24
                const isLast = stepIdx === preview.path.length - 1
                const isCap = isLast && preview.willCapture > 0
                return (
                  <g key={`${fromIdx}-${targetPit}-${stepIdx}`}>
                    <path
                      d={`M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`}
                      fill="none"
                      stroke={isCap ? '#4CE0B3' : '#F3E8D0'}
                      strokeWidth={isLast ? 3.2 : 2.2}
                      strokeDasharray={isLast ? undefined : '5 3'}
                      markerEnd={isCap ? 'url(#orbit-arrow-ok)' : 'url(#orbit-arrow)'}
                      opacity={0.92}
                    />
                  </g>
                )
              })}

            {/* Center Info Medallion */}
            <circle
              cx={CX}
              cy={CY}
              r="62"
              fill="url(#glazed-board-cell)"
              stroke="rgba(203, 166, 117, 0.35)"
              strokeWidth="2"
            />
            {preview ? (
              <g>
                <text
                  x={CX}
                  y={CY - 28}
                  textAnchor="middle"
                  fill="#DFC29B"
                  fontSize="10"
                  fontWeight="700"
                >
                  ALTTAN → ÜSTE
                </text>
                {/* Show stack order to be sowed */}
                {state.pits[preview.pitIndex].slice(0, 6).map((c, idx, arr) => {
                  const totalW = (arr.length - 1) * 18
                  const dx = CX - totalW / 2 + idx * 18
                  return (
                    <g key={idx}>
                      <circle
                        cx={dx}
                        cy={CY - 6}
                        r="8"
                        fill={getDiskFill(c)}
                        stroke={DISK_META[c].stroke}
                        strokeWidth="1.4"
                      />
                      <text
                        x={dx}
                        y={CY - 2.5}
                        textAnchor="middle"
                        fill="#0A1B20"
                        fontSize="8.5"
                        fontWeight="800"
                      >
                        {DISK_META[c].symbol}
                      </text>
                    </g>
                  )
                })}
                <text
                  x={CX}
                  y={CY + 20}
                  textAnchor="middle"
                  fill={preview.willCapture > 0 ? '#4CE0B3' : '#F3E8D0'}
                  fontSize="11"
                  fontWeight="700"
                >
                  {preview.willCapture > 0
                    ? `+${preview.willCapture} Eşleşme!`
                    : `${preview.path.length} adım dağıt`}
                </text>
                <text
                  x={CX}
                  y={CY + 36}
                  textAnchor="middle"
                  fill="#B8CDD1"
                  fontSize="9"
                >
                  Onay için tekrar dokun
                </text>
              </g>
            ) : (
              <g>
                <text
                  x={CX}
                  y={CY - 12}
                  textAnchor="middle"
                  fill="#DFC29B"
                  fontSize="11"
                  fontWeight="700"
                >
                  {state.winner
                    ? 'Oyun Bitti'
                    : isBotTurn
                      ? 'Bot Düşünüyor'
                      : state.turn === 'p1'
                        ? `Sıra: ${names.p1}`
                        : `Sıra: ${names.p2}`}
                </text>
                <text
                  x={CX}
                  y={CY + 7}
                  textAnchor="middle"
                  fill="#B8CDD1"
                  fontSize="9.5"
                >
                  {state.winner
                    ? `${state.scores.p1} – ${state.scores.p2}`
                    : 'Yığın seç, sağa dağıt'}
                </text>
                <text
                  x={CX}
                  y={CY + 26}
                  textAnchor="middle"
                  fill="rgba(203, 166, 117, 0.8)"
                  fontSize="9"
                >
                  Kalan: {state.pits.reduce((acc, p) => acc + p.length, 0)} disk
                </text>
              </g>
            )}

            {/* 12 Circular Pits */}
            {state.pits.map((stack, idx) => {
              const pos = getPitPos(idx)
              const own = isOwnPit(state.turn, idx)
              const playable = !isBotTurn && legalMoves.includes(idx)
              const isSelected = selectedPit === idx
              const isLanding = preview?.landingPit === idx
              const isOnPath = preview ? preview.path.includes(idx) : false
              const isLastLanding = !preview && state.lastMove?.landingPit === idx
              const sownStepIdx = sownFx ? sownFx.path.lastIndexOf(idx) : -1
              const isSownPit = sownStepIdx >= 0

              return (
                <g
                  key={idx}
                  style={{ cursor: playable ? 'pointer' : 'default' }}
                  onClick={() => handlePitClick(idx)}
                >
                  {/* Pit well */}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="25"
                    fill={own ? 'url(#glazed-board-cell)' : '#194b44'}
                    stroke={
                      isSelected
                        ? '#FFF3D1'
                        : isLanding && preview.willCapture > 0
                          ? '#4CE0B3'
                          : isLanding
                            ? '#FFB300'
                            : isOnPath
                              ? 'rgba(243, 232, 208, 0.75)'
                              : isLastLanding
                                ? 'rgba(255, 208, 102, 0.85)'
                                : playable
                                  ? 'rgba(255, 224, 160, 0.6)'
                                  : 'rgba(243, 232, 208, 0.16)'
                    }
                    strokeWidth={isSelected || isLanding ? 3.2 : playable ? 1.8 : 1.2}
                    className={isLanding ? 'anim-pulse-target' : undefined}
                  />

                  {/* Stacked disks (bottom to top) */}
                  {stack.map((diskColor, dIdx) => {
                    const visibleOffset = Math.min(dIdx, 5) * -3.2
                    const isTop = dIdx === stack.length - 1
                    const r = isTop ? 15.5 : 14.5
                    const shouldPop = isTop && isSownPit && sownFx !== null
                    const popDelayMs = Math.min(sownStepIdx, 10) * 55
                    return (
                      <g
                        key={shouldPop ? `${dIdx}-${sownFx.seq}` : dIdx}
                        filter={isTop && !isSelected ? 'url(#piece-shadow)' : undefined}
                        className={
                          isTop && isSelected
                            ? 'piece-selected'
                            : shouldPop
                              ? 'anim-pop'
                              : undefined
                        }
                        style={shouldPop ? { animationDelay: `${popDelayMs}ms` } : undefined}
                      >
                        <circle
                          cx={pos.x}
                          cy={pos.y + 4 + visibleOffset}
                          r={r}
                          fill={getDiskFill(diskColor)}
                          stroke={DISK_META[diskColor].stroke}
                          strokeWidth="1.6"
                        />
                        {isTop && (
                          <text
                            x={pos.x}
                            y={pos.y + 8.5 + visibleOffset}
                            textAnchor="middle"
                            fill="#0A1B20"
                            fontSize="12"
                            fontWeight="800"
                            style={{ pointerEvents: 'none' }}
                          >
                            {DISK_META[diskColor].symbol}
                          </text>
                        )}
                      </g>
                    )
                  })}

                  {/* Stack count badge */}
                  {stack.length > 0 && (
                    <g>
                      <circle
                        cx={pos.x + 17}
                        cy={pos.y + 17}
                        r="8.5"
                        fill="#102930"
                        stroke="#FFD38D"
                        strokeWidth="1.3"
                      />
                      <text
                        x={pos.x + 17}
                        y={pos.y + 20.3}
                        textAnchor="middle"
                        fill="#FFF8EA"
                        fontSize="9.5"
                        fontWeight="700"
                        className="font-mono"
                      >
                        {stack.length}
                      </text>
                    </g>
                  )}

                  {/* Step number badge on preview path */}
                  {preview &&
                    preview.path.map((pIdx, sIdx) =>
                      pIdx === idx ? (
                        <g key={sIdx}>
                          <circle
                            cx={pos.x - 17}
                            cy={pos.y - 17}
                            r="8.5"
                            fill={
                              sIdx === preview.path.length - 1 && preview.willCapture > 0
                                ? '#3EB489'
                                : '#FFB300'
                            }
                            stroke="#0A1B20"
                            strokeWidth="1.2"
                          />
                          <text
                            x={pos.x - 17}
                            y={pos.y - 13.7}
                            textAnchor="middle"
                            fill="#0A1B20"
                            fontSize="9.5"
                            fontWeight="800"
                          >
                            {sIdx + 1}
                          </text>
                        </g>
                      ) : null,
                    )}
                </g>
              )
            })}

            {/* Sparkle Bursts on sown pits & landing pit */}
            {sownFx &&
              Array.from(new Set(sownFx.path)).map((pitIdx) => {
                const pos = getPitPos(pitIdx)
                const isLanding = pitIdx === sownFx.landingPit
                const isCapture = isLanding && sownFx.captured > 0
                return (
                  <SparkleBurst
                    key={`sp-${sownFx.seq}-${pitIdx}`}
                    x={pos.x}
                    y={pos.y}
                    color={isCapture ? '#FFB300' : isLanding ? '#4CE0B3' : '#FFE082'}
                    radius={isCapture ? 28 : isLanding ? 21 : 15}
                  />
                )
              })}
          </svg>
        </div>
      </div>

      {/* Action / Confirm Row */}
      <div className="control-bar">
        <div className="control-group" style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>
          {([0, 1, 2, 3] as DiskColor[]).map((c) => (
            <span
              key={c}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 9,
                background: '#FFFFFF',
                border: '1.5px solid #EBD7BA',
                color: '#2A2038',
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: DISK_META[c].hex,
                  border: `1px solid ${DISK_META[c].stroke}`,
                  display: 'inline-block',
                }}
              />
              {DISK_META[c].symbol}
            </span>
          ))}
        </div>

        {preview && !isBotTurn ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => commitMove(preview.pitIndex)}
          >
            {preview.willCapture > 0 ? <Sparkles size={15} /> : <Check size={15} />}
            Dağıt
            <ArrowRight size={15} />
          </button>
        ) : (
          <span style={{ fontSize: '0.8rem', color: '#B45309', fontWeight: 700 }}>
            {isBotTurn ? 'Bot oynuyor...' : 'Bir yığın seç'}
          </span>
        )}
      </div>
    </GameFrame>
  )
}
