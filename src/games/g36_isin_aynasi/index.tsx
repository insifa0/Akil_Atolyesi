import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCw,
  Trash2,
} from 'lucide-react'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import {
  BEAM_HEX,
  GRID_SIZE,
  LASER_LEVELS,
  calculateLaserScore,
  createInitialPieces,
  getDailyLevelIndex,
  getHint,
  traceLasers,
} from './rules'
import type {
  BeamColor,
  BoardPiece,
  Dir,
  InventoryItem,
  LaserPlacement,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL = 64
const PAD = 18
const BOARD_PX = GRID_SIZE * CELL
const SVG_SIZE = BOARD_PX + PAD * 2

interface SparkleFx {
  id: number
  x: number
  y: number
  color: string
  radius?: number
}

interface CalloutFx {
  id: number
  text: string
  tone: 'bonus' | 'win' | 'error'
}

function pieceLabel(kind: InventoryItem['kind'], color?: BeamColor): string {
  if (kind === 'mirror1') return 'Tek Ayna'
  if (kind === 'mirror2') return 'Çift Ayna'
  if (kind === 'splitter') return 'Ayırıcı'
  if (color === 'blue') return 'Mavi Filtre'
  if (color === 'green') return 'Yeşil Filtre'
  return 'Kırmızı Filtre'
}

function cellCenter(coord: number): number {
  return PAD + coord * CELL + CELL / 2
}

export default function IsinAynasiGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const startIdx = useMemo(() => {
    if (isDaily && dailySeed !== undefined) {
      return getDailyLevelIndex(dailySeed)
    }
    return 0
  }, [isDaily, dailySeed])

  const [levelIdx, setLevelIdx] = useState(startIdx)
  const level = LASER_LEVELS[levelIdx]

  const [pieces, setPieces] = useState<BoardPiece[]>(() => createInitialPieces(level))
  const [inventory, setInventory] = useState<InventoryItem[]>(() => [...level.inventory])
  const [history, setHistory] = useState<Array<{ pieces: BoardPiece[]; inventory: InventoryItem[] }>>([])

  const [selectedInvIdx, setSelectedInvIdx] = useState<number | null>(() =>
    level.inventory.length > 0 ? 0 : null,
  )
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null)
  const [pendingRot, setPendingRot] = useState<Dir>(0)
  const [hint, setHint] = useState<LaserPlacement | null>(null)
  const [solvedIds, setSolvedIds] = useState<Set<number>>(() => new Set())
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)

  const [popPiece, setPopPiece] = useState<{ id: string; seq: number } | null>(null)
  const [sparkles, setSparkles] = useState<SparkleFx[]>([])
  const [callout, setCallout] = useState<CalloutFx | null>(null)
  const fxSeqRef = useRef(0)

  const triggerSparkles = useCallback((items: Array<{ x: number; y: number; color: string; radius?: number }>) => {
    setSparkles(items.map((it) => ({ ...it, id: ++fxSeqRef.current })))
  }, [])

  const triggerCallout = useCallback((text: string, tone: 'bonus' | 'win' | 'error') => {
    setCallout({ id: ++fxSeqRef.current, text, tone })
  }, [])

  useEffect(() => {
    if (sparkles.length === 0) return
    const timer = window.setTimeout(() => setSparkles([]), 480)
    return () => window.clearTimeout(timer)
  }, [sparkles])

  useEffect(() => {
    if (!callout) return
    const timer = window.setTimeout(() => setCallout(null), 1000)
    return () => window.clearTimeout(timer)
  }, [callout])

  const trace = useMemo(() => traceLasers(pieces), [pieces])

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const loadLevel = useCallback((idx: number) => {
    resetRecord()
    const next = LASER_LEVELS[idx]
    setLevelIdx(idx)
    setPieces(createInitialPieces(next))
    setInventory([...next.inventory])
    setHistory([])
    setSelectedInvIdx(next.inventory.length > 0 ? 0 : null)
    setSelectedBoardId(null)
    setPendingRot(0)
    setHint(null)
    setToast(null)
    setResult(null)
    setPopPiece(null)
    setSparkles([])
    setCallout(null)
  }, [])

  const checkWinAndRecord = useCallback(
    (
      nextPieces: readonly BoardPiece[],
      actionSparkle?: { x: number; y: number; color: string; radius?: number },
    ) => {
      const nextTrace = traceLasers(nextPieces)
      const bursts: Array<{ x: number; y: number; color: string; radius?: number }> = []
      if (actionSparkle) bursts.push(actionSparkle)

      const newlyHitTargets = nextPieces.filter(
        (p) => p.kind === 'target' && nextTrace.hitTargetIds.has(p.id) && !trace.hitTargetIds.has(p.id),
      )

      for (const tgt of newlyHitTargets) {
        bursts.push({
          x: cellCenter(tgt.x),
          y: cellCenter(tgt.y),
          color: BEAM_HEX[tgt.color ?? 'red'].stroke,
          radius: 26,
        })
      }

      if (bursts.length > 0) {
        triggerSparkles(bursts)
      }

      if (nextTrace.allTargetsHit) {
        sfx.win()
        triggerCallout('HEDEF VURULDU! 🔦', 'win')
        setSolvedIds((prev) => {
          const copy = new Set(prev)
          copy.add(level.id)
          return copy
        })
        const payload: GameResultPayload = {
          title: `Seviye ${level.id} Çözüldü!`,
          subtitle: `${level.name} • Tüm hedefler doğru yön ve renkle aydınlatıldı!`,
          winner: 'win',
          score: calculateLaserScore(nextPieces.filter((p) => !p.fixed).length),
          levelCompleted: level.id,
        }
        setResult(payload)
        recordResult(payload)
      } else if (newlyHitTargets.length > 0) {
        sfx.correct()
        triggerCallout('HEDEF VURULDU! 🔦', 'win')
      } else if (nextTrace.loopDetected) {
        setToast({ text: 'Optik döngü algılandı — koruma devrede!', kind: 'info' })
      }
    },
    [
      level.id,
      level.name,
      recordResult,
      trace.hitTargetIds,
      triggerCallout,
      triggerSparkles,
    ],
  )

  const handleCellClick = useCallback(
    (cx: number, cy: number) => {
      if (result) return
      const existing = pieces.find((p) => p.x === cx && p.y === cy)

      if (existing) {
        if (existing.fixed) {
          sfx.tap()
          setSelectedBoardId(existing.id)
          setSelectedInvIdx(null)
          return
        }

        // Movable board piece: tap rotates 90° if rotatable (otherwise toggles selection / removes)
        if (existing.kind === 'filter') {
          if (selectedBoardId === existing.id) {
            // Second tap lifts filter back to inventory
            sfx.tap()
            setHistory((h) => [...h, { pieces, inventory }])
            const nextPieces = pieces.filter((p) => p.id !== existing.id)
            const nextInv: InventoryItem[] = [
              ...inventory,
              { kind: 'filter', color: existing.color },
            ]
            setPieces(nextPieces)
            setInventory(nextInv)
            setSelectedBoardId(null)
            setSelectedInvIdx(nextInv.length - 1)
            setHint(null)
            setToast({ text: 'Filtre envantere geri alındı.', kind: 'info' })
            // Removing a filter can also complete the puzzle (beam colour changes).
            checkWinAndRecord(nextPieces, {
              x: cellCenter(cx),
              y: cellCenter(cy),
              color: BEAM_HEX[existing.color ?? 'red'].stroke,
              radius: 18,
            })
          } else {
            sfx.tap()
            setSelectedBoardId(existing.id)
            setSelectedInvIdx(null)
            setToast({ text: 'Filtre seçildi — tekrar dokunarak veya Kaldır ile geri al.', kind: 'info' })
          }
          return
        }

        sfx.turn()
        setHistory((h) => [...h, { pieces, inventory }])
        const nextPieces = pieces.map((p) =>
          p.id === existing.id ? { ...p, rot: ((p.rot + 1) % 4) as Dir } : p,
        )
        setPieces(nextPieces)
        setPopPiece({ id: existing.id, seq: ++fxSeqRef.current })
        setSelectedBoardId(existing.id)
        setSelectedInvIdx(null)
        setHint(null)
        setToast(null)
        checkWinAndRecord(nextPieces, {
          x: cellCenter(cx),
          y: cellCenter(cy),
          color: existing.kind === 'splitter' ? '#FFE082' : '#56B4E9',
          radius: 18,
        })
        return
      }

      // Empty cell: place selected inventory piece
      if (selectedInvIdx === null || selectedInvIdx >= inventory.length) {
        sfx.invalid()
        setToast({ text: 'Önce alttaki envanterden bir parça seç.', kind: 'info' })
        return
      }

      const item = inventory[selectedInvIdx]
      sfx.place()
      setHistory((h) => [...h, { pieces, inventory }])
      const newId = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const newPiece: BoardPiece = {
        id: newId,
        kind: item.kind,
        color: item.color,
        x: cx,
        y: cy,
        rot: item.kind === 'filter' ? 0 : pendingRot,
        fixed: false,
        rotatable: item.kind !== 'filter',
      }
      const nextPieces = [...pieces, newPiece]
      const nextInv = inventory.filter((_, idx) => idx !== selectedInvIdx)
      setPieces(nextPieces)
      setInventory(nextInv)
      setPopPiece({ id: newId, seq: ++fxSeqRef.current })
      setSelectedBoardId(newId)
      setSelectedInvIdx(nextInv.length > 0 ? 0 : null)
      setHint(null)
      setToast(null)
      const sparkleColor =
        item.kind === 'filter'
          ? BEAM_HEX[item.color ?? 'red'].stroke
          : item.kind === 'splitter'
            ? '#FFE082'
            : '#56B4E9'
      checkWinAndRecord(nextPieces, {
        x: cellCenter(cx),
        y: cellCenter(cy),
        color: sparkleColor,
        radius: 20,
      })
    },
    [checkWinAndRecord, inventory, pendingRot, pieces, result, selectedBoardId, selectedInvIdx],
  )

  const handleRotateBtn = useCallback(() => {
    if (result) return
    if (selectedBoardId) {
      const target = pieces.find((p) => p.id === selectedBoardId)
      if (target && !target.fixed && target.kind !== 'filter') {
        sfx.turn()
        setHistory((h) => [...h, { pieces, inventory }])
        const nextPieces = pieces.map((p) =>
          p.id === target.id ? { ...p, rot: ((p.rot + 1) % 4) as Dir } : p,
        )
        setPieces(nextPieces)
        setPopPiece({ id: target.id, seq: ++fxSeqRef.current })
        setHint(null)
        checkWinAndRecord(nextPieces, {
          x: cellCenter(target.x),
          y: cellCenter(target.y),
          color: target.kind === 'splitter' ? '#FFE082' : '#56B4E9',
          radius: 18,
        })
        return
      }
    }
    sfx.turn()
    setPendingRot((r) => ((r + 1) % 4) as Dir)
  }, [checkWinAndRecord, inventory, pieces, result, selectedBoardId])

  const handleRemoveBtn = useCallback(() => {
    if (!selectedBoardId || result) return
    const target = pieces.find((p) => p.id === selectedBoardId)
    if (!target || target.fixed) return
    if (
      target.kind !== 'mirror1' &&
      target.kind !== 'mirror2' &&
      target.kind !== 'splitter' &&
      target.kind !== 'filter'
    ) {
      return
    }
    sfx.tap()
    setHistory((h) => [...h, { pieces, inventory }])
    const nextPieces = pieces.filter((p) => p.id !== target.id)
    const nextInv: InventoryItem[] = [...inventory, { kind: target.kind, color: target.color }]
    setPieces(nextPieces)
    setInventory(nextInv)
    setSelectedBoardId(null)
    setSelectedInvIdx(nextInv.length - 1)
    setPendingRot(target.rot)
    setHint(null)
    setToast(null)
    // Removing a piece can also complete the puzzle.
    checkWinAndRecord(nextPieces, {
      x: cellCenter(target.x),
      y: cellCenter(target.y),
      color: '#56B4E9',
      radius: 18,
    })
  }, [checkWinAndRecord, inventory, pieces, result, selectedBoardId])

  const handleUndo = useCallback(() => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setPieces(prev.pieces)
    setInventory(prev.inventory)
    setSelectedBoardId(null)
    setSelectedInvIdx(prev.inventory.length > 0 ? 0 : null)
    setHint(null)
    setResult(null)
    setToast(null)
  }, [history])

  const handleRestart = useCallback(() => {
    resetRecord()
    setPieces(createInitialPieces(level))
    setInventory([...level.inventory])
    setHistory([])
    setSelectedBoardId(null)
    setSelectedInvIdx(level.inventory.length > 0 ? 0 : null)
    setPendingRot(0)
    setHint(null)
    setResult(null)
    setToast(null)
    setPopPiece(null)
    setSparkles([])
    setCallout(null)
  }, [level])

  const handleHint = useCallback(() => {
    if (result) return
    const h = getHint(level, pieces, inventory)
    if (!h) {
      sfx.invalid()
      setToast({ text: 'İpucu hesaplanamadı.', kind: 'error' })
      return
    }
    sfx.tap()
    setHint(h)
    const invIdx = inventory.findIndex(
      (it) => it.kind === h.kind && it.color === h.color,
    )
    if (invIdx >= 0) {
      setSelectedInvIdx(invIdx)
      setSelectedBoardId(null)
      setPendingRot(h.rot)
    }
    setToast({
      text: `İpucu: ${pieceLabel(h.kind, h.color)} parçasını (${h.x + 1}, ${h.y + 1}) karesine yerleştir.`,
      kind: 'info',
    })
  }, [inventory, level, pieces, result])

  const selectedBoardPiece = useMemo(
    () => (selectedBoardId ? pieces.find((p) => p.id === selectedBoardId) ?? null : null),
    [pieces, selectedBoardId],
  )

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük Optik • Seviye ${level.id}: ${level.name}`
          : `Seviye ${level.id}/${LASER_LEVELS.length} • ${level.name}`
      }
      canUndo={history.length > 0}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Floating Comic Callout */}
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Status Bar */}
      <div className="status-bar">
        <div className="status-pill">
          <span>Hedefler:</span>
          <span
            className="font-mono"
            style={{
              color: trace.allTargetsHit ? '#15803D' : '#C86414',
              fontWeight: 800,
            }}
          >
            {trace.hitTargetIds.size} / {trace.totalTargets}
          </span>
        </div>

        <div className="status-pill" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-soft)' }}>
          {trace.loopDetected
            ? '⟳ Döngü Koruması Aktif'
            : `Envanter: ${inventory.length}`}
        </div>
      </div>

      {/* Main 5x5 Optical Grid SVG */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 4 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label={`Işın Aynası Seviye ${level.id} lazer tahtası`}
          >
            <SvgTabletopDefs />
            <defs>
              <linearGradient id="mirror-limestone" x2="0" y2="100%">
                <stop offset="0%" stopColor="#fff1d8" />
                <stop offset="100%" stopColor="#dbb58c" />
              </linearGradient>
            </defs>

            {/* Glazed frame and inset limestone tiles */}
            <rect
              x={PAD - 4}
              y={PAD - 4}
              width={BOARD_PX + 8}
              height={BOARD_PX + 8}
              rx={12}
              fill="#16796e"
              stroke="#8dd8bc"
              strokeWidth={2.2}
              strokeOpacity={0.65}
            />

            {/* 5x5 Grid Cells */}
            {Array.from({ length: GRID_SIZE }, (_, cy) =>
              Array.from({ length: GRID_SIZE }, (_, cx) => {
                const isHintCell = hint && hint.x === cx && hint.y === cy
                return (
                  <rect
                    key={`g-${cx}-${cy}`}
                    x={PAD + cx * CELL + 2.5}
                    y={PAD + cy * CELL + 2.5}
                    width={CELL - 5}
                    height={CELL - 5}
                    rx={8}
                    fill={isHintCell ? '#ffe082' : 'url(#mirror-limestone)'}
                    stroke={isHintCell ? '#9b4a11' : '#ad855e'}
                    strokeWidth={isHintCell ? 2.5 : 1}
                    strokeDasharray={isHintCell ? '5 3' : undefined}
                    className={isHintCell ? 'anim-pulse-target' : undefined}
                    style={{
                      cursor: 'pointer',
                      ...(isHintCell ? { transformBox: 'fill-box', transformOrigin: 'center' } : {}),
                    }}
                    onClick={() => handleCellClick(cx, cy)}
                  />
                )
              }),
            )}

            {/* Laser Beam Segments (Wide Glow + Colored Core + Flowing Energy Pulse) */}
            <g style={{ pointerEvents: 'none' }}>
              {trace.segments.map((seg, idx) => {
                const style = BEAM_HEX[seg.color]
                const x1 = cellCenter(seg.x1)
                const y1 = cellCenter(seg.y1)
                const x2 = cellCenter(seg.x2)
                const y2 = cellCenter(seg.y2)
                return (
                  <g key={`beam-${idx}`}>
                    {/* Wide Soft Outer Glow */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={style.glow}
                      strokeWidth={12}
                      strokeLinecap="round"
                    />
                    {/* Vivid Beam Core */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={style.stroke}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeDasharray={settings.colorblindPatterns ? style.dash : undefined}
                    />
                    {/* Animated Flowing Light Pulse */}
                    {!settings.reducedMotion && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#FFFFFF"
                        strokeOpacity={0.78}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeDasharray="6 18"
                      >
                        <animate
                          attributeName="stroke-dashoffset"
                          from="24"
                          to="0"
                          dur="0.55s"
                          repeatCount="indefinite"
                        />
                      </line>
                    )}
                  </g>
                )
              })}
            </g>

            {/* Optical Pieces */}
            {pieces.map((p) => {
              const cx = cellCenter(p.x)
              const cy = cellCenter(p.y)
              const isSelected = selectedBoardId === p.id
              const isPopping = popPiece?.id === p.id
              const beamCol = BEAM_HEX[p.color ?? 'red']

              return (
                <g
                  key={p.id}
                  transform={`translate(${cx}, ${cy})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleCellClick(p.x, p.y)}
                >
                  <g
                    key={isPopping ? `inner-${popPiece.seq}` : 'inner'}
                    className={isPopping ? 'anim-pop' : undefined}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  >
                    {isSelected && (
                      <rect
                        x={-CELL / 2 + 4}
                        y={-CELL / 2 + 4}
                        width={CELL - 8}
                        height={CELL - 8}
                        rx={8}
                        fill="none"
                        stroke="#FFFDF7"
                        strokeWidth={2}
                        strokeDasharray="4 2"
                      />
                    )}

                    {/* WALL */}
                    {p.kind === 'wall' && (
                      <g>
                        <rect
                          x={-22}
                          y={-22}
                          width={44}
                          height={44}
                          rx={7}
                          fill="#1D363F"
                          stroke="#4B6A75"
                          strokeWidth={2}
                        />
                        <line x1={-14} y1={-14} x2={14} y2={14} stroke="#38545E" strokeWidth={2.2} />
                        <line x1={14} y1={-14} x2={-14} y2={14} stroke="#38545E" strokeWidth={2.2} />
                      </g>
                    )}

                    {/* LASER EMITTER */}
                    {p.kind === 'laser' && (
                      <g transform={`rotate(${p.rot * 90})`}>
                        <rect
                          x={-16}
                          y={-18}
                          width={32}
                          height={38}
                          rx={8}
                          fill="#2A4A54"
                          stroke="#FFD48F"
                          strokeWidth={2}
                        />
                        <rect
                          x={-8}
                          y={-26}
                          width={16}
                          height={12}
                          rx={3}
                          fill={beamCol.stroke}
                        />
                        <circle cx={0} cy={2} r={9} fill={beamCol.stroke} />
                        <text
                          x={0}
                          y={6}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={800}
                          fill="#102930"
                          transform={`rotate(${-p.rot * 90}, 0, 2)`}
                        >
                          {beamCol.label}
                        </text>
                      </g>
                    )}

                    {/* DIRECTIONAL TARGET */}
                    {p.kind === 'target' && (() => {
                      const hit = trace.hitTargetIds.has(p.id)
                      const wrong = trace.wrongTargetIds.has(p.id)
                      return (
                        <g>
                          {hit && (
                            <circle
                              cx={0}
                              cy={0}
                              r={26}
                              fill={beamCol.glow}
                              stroke={beamCol.stroke}
                              strokeWidth={2.2}
                              className="anim-pulse-target"
                              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                            />
                          )}
                          {/* Armored U-bracket open on side rot (default rot=0 opens North!) */}
                          <g transform={`rotate(${p.rot * 90})`}>
                            <path
                              d="M -18 -18 L -18 18 L 18 18 L 18 -18"
                              fill="rgba(16, 41, 48, 0.85)"
                              stroke={hit ? '#86F0C7' : wrong ? '#FFD066' : '#FFD48F'}
                              strokeWidth={4}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <polygon
                              points="-7,-19 7,-19 0,-11"
                              fill={beamCol.stroke}
                            />
                          </g>
                          <circle
                            cx={0}
                            cy={2}
                            r={10}
                            fill={hit ? beamCol.stroke : 'rgba(10, 27, 32, 0.9)'}
                            stroke={beamCol.stroke}
                            strokeWidth={2.5}
                          />
                          <text
                            x={0}
                            y={6}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={800}
                            fill={hit ? '#102930' : beamCol.stroke}
                          >
                            {hit ? '✓' : beamCol.label}
                          </text>
                        </g>
                      )
                    })()}

                    {/* SINGLE-SIDED 45° MIRROR */}
                    {p.kind === 'mirror1' && (
                      <g transform={`rotate(${p.rot * 90})`}>
                        {/* rot=0: '/' diagonal, shiny NW (top-left), dark backing SE (bottom-right) */}
                        <polygon
                          points="-18,18 18,-18 22,-14 -14,22"
                          fill="#287386"
                          stroke="#174b61"
                          strokeWidth={1.2}
                        />
                        <line
                          x1={-19}
                          y1={19}
                          x2={19}
                          y2={-19}
                          stroke="#80def5"
                          strokeWidth={4.5}
                          strokeLinecap="round"
                        />
                        {/* Small reflection sparkle on NW shiny side */}
                        <circle cx={-8} cy={-8} r={3} fill="#93D2F6" fillOpacity={0.8} />
                      </g>
                    )}

                    {/* DOUBLE-SIDED 45° MIRROR */}
                    {p.kind === 'mirror2' && (
                      <g transform={`rotate(${(p.rot % 2) * 90})`}>
                        <line
                          x1={-20}
                          y1={20}
                          x2={20}
                          y2={-20}
                          stroke="#56B4E9"
                          strokeWidth={7}
                          strokeLinecap="round"
                        />
                        <line
                          x1={-20}
                          y1={20}
                          x2={20}
                          y2={-20}
                          stroke="#FFFDF7"
                          strokeWidth={2.6}
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* BEAM SPLITTER */}
                    {p.kind === 'splitter' && (
                      <g transform={`rotate(${(p.rot % 2) * 90})`}>
                        <line
                          x1={-20}
                          y1={20}
                          x2={20}
                          y2={-20}
                          stroke="#FFE082"
                          strokeWidth={5}
                          strokeDasharray="6 4"
                          strokeLinecap="round"
                        />
                        <polygon
                          points="0,-9 9,0 0,9 -9,0"
                          fill="rgba(255, 224, 130, 0.3)"
                          stroke="#FFE082"
                          strokeWidth={1.8}
                        />
                      </g>
                    )}

                    {/* COLOR FILTER */}
                    {p.kind === 'filter' && (
                      <g>
                        <polygon
                          points="0,-20 20,0 0,20 -20,0"
                          fill={beamCol.glow}
                          stroke={beamCol.stroke}
                          strokeWidth={2.6}
                        />
                        <text
                          x={0}
                          y={4}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={800}
                          fill="#FFFDF7"
                        >
                          {beamCol.label}
                        </text>
                      </g>
                    )}
                  </g>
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

      {/* Action Controls: Rotate / Remove / Hint */}
      <div className="control-bar">
        <div className="control-group">
          <button
            type="button"
            className="btn btn-sm"
            disabled={
              Boolean(result) ||
              (selectedBoardPiece !== null &&
                (selectedBoardPiece.fixed || selectedBoardPiece.kind === 'filter'))
            }
            onClick={handleRotateBtn}
          >
            <RotateCw size={15} /> 90° Çevir
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!selectedBoardPiece || selectedBoardPiece.fixed || Boolean(result)}
            onClick={handleRemoveBtn}
          >
            <Trash2 size={15} /> Kaldır
          </button>
        </div>

        <div className="control-group">
          <button type="button" className="btn btn-sm btn-oak" onClick={handleHint}>
            <Lightbulb size={15} /> İpucu
          </button>
          {levelIdx < LASER_LEVELS.length - 1 && solvedIds.has(level.id) && !isDaily && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                sfx.tap()
                loadLevel(levelIdx + 1)
              }}
            >
              Sonraki
            </button>
          )}
        </div>
      </div>

      {/* Inventory Tray */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {inventory.length === 0 ? (
          <div
            style={{
              width: '100%',
              textAlign: 'center',
              padding: '9px 12px',
              borderRadius: 12,
              background: '#FFF7E8',
              border: '1.5px solid #EBD7BA',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: '#5C4D6B',
            }}
          >
            Tüm parçalar tahtada — döndürmek için tahtadaki parçalara dokun.
          </div>
        ) : (
          inventory.map((item, idx) => {
            const active = selectedInvIdx === idx
            const swatch =
              item.kind === 'filter'
                ? BEAM_HEX[item.color ?? 'red'].stroke
                : item.kind === 'splitter'
                  ? '#F59E0B'
                  : item.kind === 'mirror2'
                    ? '#0284C7'
                    : '#64748B'

            return (
              <button
                key={`${item.kind}-${item.color ?? ''}-${idx}`}
                type="button"
                onClick={() => {
                  sfx.tap()
                  setSelectedInvIdx(idx)
                  setSelectedBoardId(null)
                }}
                style={{
                  flex: '1 1 88px',
                  minHeight: 46,
                  padding: '6px 9px',
                  borderRadius: 14,
                  border: active ? '2.5px solid #FF8C42' : '2px solid #EBD7BA',
                  borderBottom: active ? '4px solid #D96B16' : '3px solid #D3B892',
                  background: active ? '#FFF3D1' : '#FFFFFF',
                  color: '#2A2038',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: active ? '0 4px 10px rgba(255, 140, 66, 0.22)' : '0 2px 6px rgba(130, 82, 24, 0.08)',
                }}
              >
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: item.kind === 'filter' ? 2 : 99,
                    background: swatch,
                    transform: item.kind === 'filter' ? 'rotate(45deg)' : undefined,
                    display: 'inline-block',
                  }}
                />
                <span>{pieceLabel(item.kind, item.color)}</span>
              </button>
            )
          })
        )}
      </div>

      {/* Level Selector Strip */}
      {!isDaily && (
        <div className="control-bar">
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === 0}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx - 1)
            }}
            aria-label="Önceki Seviye"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="filter-row" style={{ flex: 1 }}>
            {LASER_LEVELS.map((lv, idx) => (
              <button
                key={lv.id}
                type="button"
                className={`filter-chip ${idx === levelIdx ? 'active' : ''}`}
                style={{
                  minHeight: 32,
                  padding: '0 10px',
                  fontSize: '0.76rem',
                  borderColor: solvedIds.has(lv.id) ? 'var(--ok)' : undefined,
                }}
                onClick={() => {
                  sfx.tap()
                  loadLevel(idx)
                }}
              >
                {lv.id}
                {solvedIds.has(lv.id) ? ' ✓' : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === LASER_LEVELS.length - 1}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx + 1)
            }}
            aria-label="Sonraki Seviye"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </GameFrame>
  )
}
