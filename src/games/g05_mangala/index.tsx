import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Box, Grid2x2, Sparkles } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { isWebGLAvailable } from '../../core/webgl'
import { MangalaStage25D } from './Stage25D'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  P1_STORE,
  P2_STORE,
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  isOwnPit,
  previewMove,
} from './rules'
import type { MangalaState, MangalaVariant } from './rules'
import { useBotTurn } from '../../core/useBotTurn'
import { useResultRecorder } from '../../core/useResultRecorder'

interface PitGeom {
  cx: number
  cy: number
}

// Board SVG viewBox: 0 0 460 220
// Left store: P2 (idx 13) x=42, cy=110
// Right store: P1 (idx 6) x=418, cy=110
// Middle 6 columns: x = 105, 155, 205, 255, 305, 355
// Top row (P2 pits 12..7 left to right): cy = 62
// Bottom row (P1 pits 0..5 left to right): cy = 158
function getSlotGeom(index: number): PitGeom {
  if (index === P2_STORE) return { cx: 42, cy: 110 }
  if (index === P1_STORE) return { cx: 418, cy: 110 }
  if (index >= 0 && index <= 5) {
    return { cx: 105 + index * 50, cy: 158 }
  }
  // 7..12 -> col 5..0
  const col = 12 - index
  return { cx: 105 + col * 50, cy: 62 }
}

function stoneOffsets(count: number, maxVisible: number, rx: number, ry: number): { dx: number; dy: number }[] {
  const n = Math.min(count, maxVisible)
  const pts: { dx: number; dy: number }[] = []
  for (let i = 0; i < n; i++) {
    const angle = i * 2.399963 // golden angle spiral
    const r = Math.sqrt((i + 0.5) / Math.max(n, 1))
    pts.push({
      dx: Math.cos(angle) * r * rx,
      dy: Math.sin(angle) * r * ry,
    })
  }
  return pts
}

export default function MangalaGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [variant, setVariant] = useState<MangalaVariant>('turkish')
  const [mode, setMode] = useState<PlayMode>('pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [viewMode, setViewMode] = useState<'25d' | '2d'>(() => (isWebGLAvailable() ? '25d' : '2d'))
  const [state, setState] = useState<MangalaState>(() => createInitialState('turkish'))
  const [history, setHistory] = useState<MangalaState[]>([])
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
    extraTurn: boolean
    storeIndex: number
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
      const movePreview = previewMove(prev, pitIndex)
      const next = applyMove(prev, pitIndex)
      if (next === prev) return

      const seq = ++fxSeqRef.current
      setHistory((h) => [...h, prev])
      setState(next)
      setSelectedPit(null)

      if (next.lastMove) {
        const storeIndex = next.lastMove.player === 'p1' ? P1_STORE : P2_STORE
        const affectedPath = movePreview ? movePreview.path : [next.lastMove.landingPit]
        setSownFx({
          seq,
          path: affectedPath,
          landingPit: next.lastMove.landingPit,
          captured: next.lastMove.captured,
          extraTurn: next.lastMove.extraTurn,
          storeIndex,
        })
      }

      if (next.lastMove?.extraTurn) {
        sfx.correct()
        const who = next.lastMove.player === 'p1' ? names.p1 : mode === 'bot' ? 'Bot' : names.p2
        setCallout({ id: seq, text: 'EK TUR! 🎯', tone: 'bonus' })
        setToast({ text: `${who} hazinede bitirdi — EK TUR!`, kind: 'success' })
      } else if (next.lastMove && next.lastMove.captured > 0) {
        sfx.capture()
        setCallout({
          id: seq,
          text: `HAZİNEYE! +${next.lastMove.captured} 🏺`,
          tone: 'bonus',
        })
        setToast({ text: next.lastEvent ?? `+${next.lastMove.captured} taş alındı!`, kind: 'success' })
      } else {
        sfx.place()
        setToast(next.lastEvent ? { text: next.lastEvent, kind: 'info' } : null)
      }
    },
    [state, mode, names.p1, names.p2],
  )

  useBotTurn({
    active: isBotTurn,
    reducedMotion: settings.reducedMotion,
    teacherMode: settings.teacherMode,
    turnKey: state.moveCount,
    onTurn: () => {
      const m = chooseBotMove(state, difficulty)
      if (m !== null) commitMove(m)
    },
  })

  useEffect(() => {
    if (state.winner && !recordedRef.current) {
      recordedRef.current = true
      const p1 = state.pits[P1_STORE]
      const p2 = state.pits[P2_STORE]
      const payload: GameResultPayload =
        state.winner === 'draw'
          ? {
              title: 'Berabere!',
              subtitle: `İki hazinede de ${p1} taş var.`,
              winner: 'draw',
              score: p1,
            }
          : state.winner === 'p1'
            ? {
                title: mode === 'bot' ? 'Kazandın!' : `${names.p1} Kazandı!`,
                subtitle: `Hazine: ${p1} – ${p2}`,
                winner: 'p1',
                score: p1,
              }
            : {
                title: mode === 'bot' ? 'Bot Kazandı' : `${names.p2} Kazandı!`,
                subtitle: `Hazine: ${p2} – ${p1}`,
                winner: mode === 'bot' ? 'lose' : 'p2',
                score: p1,
              }
      if (state.winner === 'p1') sfx.win()
      else if (state.winner === 'p2' && mode === 'bot') sfx.lose()
      else sfx.win()
      setResult(payload)
      recordResult(payload)
    }
  }, [state.winner, state.pits, mode, recordResult, names.p1, names.p2])

  const handleRestart = (
    nextVariant: MangalaVariant = variant,
    nextMode: PlayMode = mode,
    nextDiff: Difficulty = difficulty,
  ) => {
    recordedRef.current = false
    resetRecord()
    setVariant(nextVariant)
    setMode(nextMode)
    setDifficulty(nextDiff)
    setState(createInitialState(nextVariant))
    setHistory([])
    setSelectedPit(null)
    setSownFx(null)
    setCallout(null)
    setToast(null)
    setResult(null)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    // Undo back to previous human turn when in bot mode
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && history[targetIdx].turn === 'p2') {
        targetIdx--
      }
    }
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
      setToast({ text: 'Sadece kendi sırandaki dolu kuyulardan dağıtabilirsin.', kind: 'error' })
      return
    }
    if (state.pits[idx] === 0) {
      sfx.invalid()
      setToast({ text: 'Bu kuyu boş!', kind: 'error' })
      return
    }

    if (selectedPit === idx) {
      commitMove(idx)
    } else {
      sfx.tap()
      setSelectedPit(idx)
      const p = previewMove(state, idx)
      if (!p) return
      if (p.extraTurn) {
        setToast({
          text: `${p.stones} taş → Son taş hazinede (EK TUR!). Onay için tekrar dokun.`,
          kind: 'success',
        })
      } else if (p.captureType === 'even') {
        setToast({
          text: `${p.stones} taş → Rakip kuyusunu çiftler (+${p.captureAmount} taş!). Tekrar dokun.`,
          kind: 'success',
        })
      } else if (p.captureType === 'opposite') {
        setToast({
          text: `${p.stones} taş → Boş kuyuda biter (+${p.captureAmount} taş!). Tekrar dokun.`,
          kind: 'success',
        })
      } else {
        setToast({
          text: `${p.stones} taş saat yönünün tersine dağılacak. Dağıtmak için tekrar dokun.`,
          kind: 'info',
        })
      }
    }
  }

  // Unique path segments for preview arrow visualization (limit to first 14 hops so wrap-around stays crisp)
  const previewArrows = useMemo(() => {
    if (!preview) return []
    const pts: { from: PitGeom; to: PitGeom; isLast: boolean }[] = []
    const path = preview.path
    const startGeom = getSlotGeom(preview.pitIndex)
    const maxSteps = Math.min(path.length, 14)
    for (let i = 0; i < maxSteps; i++) {
      const from = i === 0 ? startGeom : getSlotGeom(path[i - 1])
      const to = getSlotGeom(path[i])
      if (from.cx === to.cx && from.cy === to.cy) continue
      pts.push({ from, to, isLast: i === path.length - 1 })
    }
    return pts
  }, [preview])

  const p2Name = mode === 'bot' ? 'Bot (Üst)' : `${names.p2} (Üst)`

    // Tactile Carved Oak Mangala Board (2.5D or 2D SVG fallback)
  const boardElement = (
    (() => {
        const svgBoard = (
          <div className="oak-frame">
            <div className="wood-surface board-stage" style={{ padding: '6px 4px' }}>
              <svg viewBox="0 0 460 220" width="100%" style={{ display: 'block' }}>
            <SvgTabletopDefs />
            <defs>
              <radialGradient id="pit-well" cx="50%" cy="42%" r="58%">
                <stop offset="0%" stopColor="#2c6f61" />
                <stop offset="68%" stopColor="#24574c" />
                <stop offset="89%" stopColor="#194139" />
                <stop offset="100%" stopColor="#578676" />
              </radialGradient>
              <radialGradient id="stone-bead-sky" cx="30%" cy="26%" r="72%">
                <stop offset="0%" stopColor="#E0F7FF" />
                <stop offset="48%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0369A1" />
              </radialGradient>
              <radialGradient id="stone-bead-jade" cx="30%" cy="26%" r="72%">
                <stop offset="0%" stopColor="#DCFCE7" />
                <stop offset="48%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#047857" />
              </radialGradient>
              <radialGradient id="stone-bead-amber" cx="30%" cy="26%" r="72%">
                <stop offset="0%" stopColor="#FEF3C7" />
                <stop offset="48%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#B45309" />
              </radialGradient>
              <marker
                id="mangala-arrow"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#FFFDF7" />
              </marker>
            </defs>

            {/* Subtle counter-clockwise direction guides in center channel */}
            <text
              x="230"
              y="114"
              textAnchor="middle"
              fill="rgba(78, 45, 16, 0.78)"
              fontSize="10.5"
              fontWeight="800"
              letterSpacing="0.06em"
            >
              ⟵ ÜST (SOLA) • ALT (SAĞA) ⟶
            </text>

            {/* P2 Treasury (Left, idx 13) */}
            {(() => {
              const storeAffected =
                sownFx !== null &&
                (sownFx.path.includes(P2_STORE) ||
                  (sownFx.captured > 0 && sownFx.storeIndex === P2_STORE))
              return (
                <g>
                  <rect
                    x="14"
                    y="24"
                    width="56"
                    height="172"
                    rx="28"
                    fill="url(#pit-well)"
                    stroke={
                      preview?.landingPit === P2_STORE
                        ? '#22C55E'
                        : state.turn === 'p2' && !state.winner
                          ? '#FF5E5B'
                          : '#7C4B20'
                    }
                    strokeWidth={preview?.landingPit === P2_STORE ? 3.4 : 2.2}
                    className={preview?.landingPit === P2_STORE ? 'anim-pulse-target' : undefined}
                  />
                  <g
                    key={storeAffected ? `p2-store-${sownFx.seq}` : 'p2-store'}
                    className={storeAffected ? 'anim-pop' : undefined}
                  >
                    {stoneOffsets(state.pits[P2_STORE], 24, 16, 56).map((o, i) => (
                      <circle
                        key={i}
                        cx={42 + o.dx}
                        cy={110 + o.dy}
                        r="5.6"
                        fill={
                          i % 4 === 0
                            ? 'url(#grad-coral)'
                            : i % 4 === 1
                              ? 'url(#stone-bead-amber)'
                              : i % 4 === 2
                                ? 'url(#stone-bead-sky)'
                                : 'url(#stone-bead-jade)'
                        }
                        stroke="#4A2B12"
                        strokeWidth="0.7"
                      />
                    ))}
                  </g>
                  <rect
                    x="24"
                    y="8"
                    width="36"
                    height="20"
                    rx="8"
                    fill="#3B2314"
                    stroke="#FF7B78"
                    strokeWidth="1.4"
                  />
                  <text
                    x="42"
                    y="21.5"
                    textAnchor="middle"
                    fill="#FFF8EA"
                    fontSize="11.5"
                    fontWeight="800"
                    className="font-mono"
                  >
                    {state.pits[P2_STORE]}
                  </text>
                  <text x="42" y="210" textAnchor="middle" fill="#4B3116" fontSize="9" fontWeight="800">
                    {mode === 'bot' ? 'BOT' : 'MERCAN'}
                  </text>
                </g>
              )
            })()}

            {/* P1 Treasury (Right, idx 6) */}
            {(() => {
              const storeAffected =
                sownFx !== null &&
                (sownFx.path.includes(P1_STORE) ||
                  (sownFx.captured > 0 && sownFx.storeIndex === P1_STORE))
              return (
                <g>
                  <rect
                    x="390"
                    y="24"
                    width="56"
                    height="172"
                    rx="28"
                    fill="url(#pit-well)"
                    stroke={
                      preview?.landingPit === P1_STORE
                        ? '#22C55E'
                        : state.turn === 'p1' && !state.winner
                          ? '#FFF3D1'
                          : '#7C4B20'
                    }
                    strokeWidth={preview?.landingPit === P1_STORE ? 3.4 : 2.2}
                    className={preview?.landingPit === P1_STORE ? 'anim-pulse-target' : undefined}
                  />
                  <g
                    key={storeAffected ? `p1-store-${sownFx.seq}` : 'p1-store'}
                    className={storeAffected ? 'anim-pop' : undefined}
                  >
                    {stoneOffsets(state.pits[P1_STORE], 24, 16, 56).map((o, i) => (
                      <circle
                        key={i}
                        cx={418 + o.dx}
                        cy={110 + o.dy}
                        r="5.6"
                        fill={
                          i % 4 === 0
                            ? 'url(#grad-ivory)'
                            : i % 4 === 1
                              ? 'url(#stone-bead-jade)'
                              : i % 4 === 2
                                ? 'url(#stone-bead-amber)'
                                : 'url(#stone-bead-sky)'
                        }
                        stroke="#4A2B12"
                        strokeWidth="0.7"
                      />
                    ))}
                  </g>
                  <rect
                    x="400"
                    y="192"
                    width="36"
                    height="20"
                    rx="8"
                    fill="#3B2314"
                    stroke="#FFD38D"
                    strokeWidth="1.4"
                  />
                  <text
                    x="418"
                    y="205.5"
                    textAnchor="middle"
                    fill="#FFF8EA"
                    fontSize="11.5"
                    fontWeight="800"
                    className="font-mono"
                  >
                    {state.pits[P1_STORE]}
                  </text>
                  <text x="418" y="16" textAnchor="middle" fill="#4B3116" fontSize="9" fontWeight="800">
                    FİLDİŞİ
                  </text>
                </g>
              )
            })()}

            {/* 12 Pits */}
            {[12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5].map((pitIdx) => {
              const g = getSlotGeom(pitIdx)
              const count = state.pits[pitIdx]
              const isP1Pit = pitIdx <= 5
              const playable = !isBotTurn && legalMoves.includes(pitIdx)
              const isSelected = selectedPit === pitIdx
              const isLanding = preview?.landingPit === pitIdx
              const isLastPlayed = !preview && state.lastMove?.pitIndex === pitIdx
              const isLastLanded = !preview && state.lastMove?.landingPit === pitIdx
              const sownStepIdx = sownFx ? sownFx.path.lastIndexOf(pitIdx) : -1
              const isAffected = sownStepIdx >= 0

              return (
                <g
                  key={pitIdx}
                  style={{ cursor: playable ? 'pointer' : 'default' }}
                  onClick={() => handlePitClick(pitIdx)}
                >
                  <circle
                    cx={g.cx}
                    cy={g.cy}
                    r="22"
                    fill="url(#pit-well)"
                    stroke={
                      isSelected
                        ? '#FFFDF7'
                        : isLanding
                          ? preview.captureType
                            ? '#22C55E'
                            : '#FFB300'
                          : isLastLanded
                            ? '#FFB300'
                            : isLastPlayed
                              ? 'rgba(255, 243, 209, 0.78)'
                              : playable
                                ? 'rgba(255, 248, 230, 0.65)'
                                : '#7C4B20'
                    }
                    strokeWidth={isSelected || isLanding ? 3.2 : playable ? 1.9 : 1.3}
                    className={isLanding ? 'anim-pulse-target' : undefined}
                  />

                  {/* Pebbles inside pit */}
                  <g
                    key={isAffected && sownFx ? `pit-stones-${pitIdx}-${sownFx.seq}` : `pit-stones-${pitIdx}`}
                    className={isAffected ? 'anim-pop' : undefined}
                    style={
                      isAffected
                        ? { animationDelay: `${Math.min(sownStepIdx, 9) * 45}ms` }
                        : undefined
                    }
                  >
                    {stoneOffsets(count, 14, 12, 12).map((o, i) => (
                      <circle
                        key={i}
                        cx={g.cx + o.dx}
                        cy={g.cy + o.dy}
                        r="4.9"
                        fill={
                          isP1Pit
                            ? i % 3 === 0
                              ? 'url(#grad-ivory)'
                              : i % 3 === 1
                                ? 'url(#stone-bead-jade)'
                                : 'url(#stone-bead-amber)'
                            : i % 3 === 0
                              ? 'url(#grad-coral)'
                              : i % 3 === 1
                                ? 'url(#stone-bead-sky)'
                                : 'url(#stone-bead-amber)'
                        }
                        stroke="#4A2B12"
                        strokeWidth="0.65"
                        style={{ pointerEvents: 'none' }}
                      />
                    ))}
                  </g>

                  {/* Numeric stone count badge */}
                  <rect
                    x={g.cx - 12}
                    y={isP1Pit ? g.cy + 24 : g.cy - 41}
                    width="24"
                    height="16"
                    rx="6"
                    fill={isSelected ? '#FFB300' : '#3B2314'}
                    stroke={isP1Pit ? '#FFD38D' : '#FF8E8B'}
                    strokeWidth="1.2"
                  />
                  <text
                    x={g.cx}
                    y={isP1Pit ? g.cy + 35.5 : g.cy - 29.5}
                    textAnchor="middle"
                    fill={isSelected ? '#3B2314' : '#FFF8EA'}
                    fontSize="10.5"
                    fontWeight="800"
                    className="font-mono"
                    style={{ pointerEvents: 'none' }}
                  >
                    {count}
                  </text>
                </g>
              )
            })}

            {/* Sparkle Bursts on landing pit & captured treasury */}
            {sownFx && (() => {
              const landGeom = getSlotGeom(sownFx.landingPit)
              const storeGeom = getSlotGeom(sownFx.storeIndex)
              return (
                <>
                  <SparkleBurst
                    key={`sp-land-${sownFx.seq}`}
                    x={landGeom.cx}
                    y={landGeom.cy}
                    color={sownFx.extraTurn ? '#22C55E' : '#FFB300'}
                    radius={sownFx.extraTurn ? 26 : 20}
                  />
                  {sownFx.captured > 0 && (
                    <SparkleBurst
                      key={`sp-store-${sownFx.seq}`}
                      x={storeGeom.cx}
                      y={storeGeom.cy}
                      color="#FFB300"
                      radius={28}
                    />
                  )}
                </>
              )
            })()}

            {/* Sowing Path Arrows */}
            {previewArrows.map((seg, i) => (
              <line
                key={i}
                x1={seg.from.cx}
                y1={seg.from.cy}
                x2={seg.to.cx}
                y2={seg.to.cy}
                stroke={seg.isLast ? '#4CE0B3' : '#FFFDF7'}
                strokeWidth={seg.isLast ? 2.6 : 1.8}
                strokeDasharray={seg.isLast ? undefined : '4 3'}
                markerEnd="url(#mangala-arrow)"
                opacity={0.85}
                style={{ pointerEvents: 'none' }}
              />
            ))}
              </svg>
            </div>
          </div>
        )

        if (viewMode === '25d') {
          return (
            <MangalaStage25D
              state={state}
              legalMoves={legalMoves}
              selectedPit={selectedPit}
              preview={preview}
              isBotTurn={isBotTurn}
              mode={mode}
              sownFx={sownFx}
              reducedMotion={settings.reducedMotion}
              p1Name={names.p1.toLocaleUpperCase('tr-TR')}
              p2Name={names.p2.toLocaleUpperCase('tr-TR')}
              onPitClick={handlePitClick}
              fallback={svgBoard}
            />
          )
        }

        return svgBoard
      })()
  )

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${variant === 'turkish' ? 'Türk Mangalası' : 'Kalah'} • ${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'}`}
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart()}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
      board={boardElement}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Variant & Mode Controls */}
      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${variant === 'turkish' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('turkish', mode, difficulty)
            }}
          >
            Türk Mangalası
          </button>
          <button
            type="button"
            className={`seg-btn ${variant === 'kalah' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart('kalah', mode, difficulty)
            }}
          >
            Kalah
          </button>
        </div>

        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(variant, 'bot', difficulty)
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              handleRestart(variant, 'pvp', difficulty)
            }}
          >
            2 Kişi
          </button>
        </div>
      </div>

      {mode === 'bot' ? (
        <div className="control-bar" style={{ justifyContent: 'center' }}>
          <div className="seg-group">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  handleRestart(variant, 'bot', d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>

          <div className="seg-group" role="group" aria-label="Görünüm Modu">
            <button
              type="button"
              className={`seg-btn ${viewMode === '25d' ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setViewMode('25d')
              }}
            >
              <Box size={14} /> 2.5D
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === '2d' ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setViewMode('2d')
              }}
            >
              <Grid2x2 size={14} /> 2D
            </button>
          </div>
        </div>
      ) : (
        <div className="control-bar" style={{ justifyContent: 'center' }}>
          <div className="seg-group" role="group" aria-label="Görünüm Modu">
            <button
              type="button"
              className={`seg-btn ${viewMode === '25d' ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setViewMode('25d')
              }}
            >
              <Box size={14} /> 2.5D
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === '2d' ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setViewMode('2d')
              }}
            >
              <Grid2x2 size={14} /> 2D
            </button>
          </div>
        </div>
      )}

      {/* Score Row */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'p1' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[0].hex }} />
            {names.p1} (Alt)
          </span>
          <span className="score-val">{state.pits[P1_STORE]}</span>
        </div>
        <div className={`score-box ${state.turn === 'p2' && !state.winner ? 'active' : ''}`}>
          <span className="score-label">
            <span className="turn-dot" style={{ background: TEAM_COLORS[1].hex }} />
            {p2Name}
          </span>
          <span className="score-val">{state.pits[P2_STORE]}</span>
        </div>
      </div>



      {/* Bottom Action & Rule Reminder Bar */}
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
                ? 'Bot hamle hesaplıyor...'
                : state.turn === 'p1'
                  ? `Sıra: ${names.p1}`
                  : `Sıra: ${names.p2}`}
          </span>
          {state.extraTurn && !state.winner && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 999,
                background: '#DCFCE7',
                border: '1.5px solid #4ADE80',
                color: '#15803D',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              EK TUR
            </span>
          )}
        </div>

        {preview && !isBotTurn ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => commitMove(preview.pitIndex)}
          >
            {preview.extraTurn || preview.captureType ? <Sparkles size={15} /> : null}
            Dağıt ({preview.stones})
            <ArrowRight size={15} />
          </button>
        ) : (
          <span style={{ fontSize: '0.76rem', color: 'var(--text-soft)', fontWeight: 700 }}>
            {variant === 'turkish' ? 'İlk taş kendi kuyusuna' : 'Klasik Kalah'}
          </span>
        )}
      </div>
    </GameFrame>
  )
}
