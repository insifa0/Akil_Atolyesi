import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  Lightbulb,
  RotateCw,
} from 'lucide-react'
import type { Cell2D } from '../../core/geometry'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import {
  BOARD_ROWS,
  KATAMINO_LEVELS,
  PENTOMINOES,
  anchorShapeAt,
  buildBoardGrid,
  checkPlacement,
  flipShape,
  getDailyLevelIndex,
  getHint,
  getShapeBounds,
  isSolved,
  rotateShape,
} from './rules'
import type { KataminoHint, PentominoId, PlacedPiece } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const CELL = 48
const PAD = 16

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

function MiniPentominoSvg({
  cells,
  color,
  stroke,
  size = 44,
}: {
  cells: readonly Cell2D[]
  color: string
  stroke: string
  size?: number
}) {
  const { w, h } = getShapeBounds(cells)
  const dim = Math.max(w, h, 3)
  const unit = (size - 8) / dim
  const ox = (size - w * unit) / 2
  const oy = (size - h * unit) / 2

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={ox + c.x * unit + 0.8}
          y={oy + c.y * unit + 0.8}
          width={unit - 1.6}
          height={unit - 1.6}
          rx={2.5}
          fill={color}
          stroke={stroke}
          strokeWidth={1.1}
        />
      ))}
    </svg>
  )
}

export default function BesliAlanGame({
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
  const level = KATAMINO_LEVELS[levelIdx]

  const [placed, setPlaced] = useState<PlacedPiece[]>([])
  const [history, setHistory] = useState<PlacedPiece[][]>([])
  const [selectedId, setSelectedId] = useState<PentominoId | null>(() => level.pieces[0])
  const [shapes, setShapes] = useState<Partial<Record<PentominoId, Cell2D[]>>>({})
  const [hoverCell, setHoverCell] = useState<Cell2D | null>(null)
  const [flashCollision, setFlashCollision] = useState<Cell2D[] | null>(null)
  const [hint, setHint] = useState<KataminoHint | null>(null)
  const [solvedIds, setSolvedIds] = useState<Set<number>>(() => new Set())
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)

  const [popPiece, setPopPiece] = useState<{ id: PentominoId; seq: number } | null>(null)
  const [shakeSeq, setShakeSeq] = useState<number>(0)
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

  useEffect(() => {
    if (!flashCollision) return
    const timer = window.setTimeout(() => setFlashCollision(null), 550)
    return () => window.clearTimeout(timer)
  }, [flashCollision])

  const getActiveShape = useCallback(
    (id: PentominoId): readonly Cell2D[] => shapes[id] ?? PENTOMINOES[id].cells,
    [shapes],
  )

  const placedIds = useMemo(() => new Set(placed.map((p) => p.id)), [placed])
  const grid = useMemo(() => buildBoardGrid(level.cols, placed), [level.cols, placed])

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const loadLevel = useCallback((idx: number) => {
    resetRecord()
    const next = KATAMINO_LEVELS[idx]
    setLevelIdx(idx)
    setPlaced([])
    setHistory([])
    setSelectedId(next.pieces[0])
    setShapes({})
    setHoverCell(null)
    setFlashCollision(null)
    setHint(null)
    setToast(null)
    setResult(null)
    setPopPiece(null)
    setShakeSeq(0)
    setSparkles([])
    setCallout(null)
  }, [])

  const pickNextUnplaced = useCallback(
    (nextPlaced: readonly PlacedPiece[]): PentominoId | null => {
      const used = new Set(nextPlaced.map((p) => p.id))
      return level.pieces.find((id) => !used.has(id)) ?? null
    },
    [level.pieces],
  )

  const handleRotate = useCallback(() => {
    if (!selectedId) return
    sfx.tap()
    setShapes((prev) => ({
      ...prev,
      [selectedId]: rotateShape(prev[selectedId] ?? PENTOMINOES[selectedId].cells),
    }))
    setFlashCollision(null)
  }, [selectedId])

  const handleFlip = useCallback(() => {
    if (!selectedId) return
    sfx.tap()
    setShapes((prev) => ({
      ...prev,
      [selectedId]: flipShape(prev[selectedId] ?? PENTOMINOES[selectedId].cells),
    }))
    setFlashCollision(null)
  }, [selectedId])

  const handleCellTap = useCallback(
    (cx: number, cy: number) => {
      if (result) return

      // If tapping an already placed piece, pick it back up
      const occupant = grid[cy]?.[cx]
      if (occupant) {
        const lifted = placed.find((p) => p.id === occupant)
        if (lifted) {
          sfx.tap()
          setHistory((h) => [...h, placed])
          const nextPlaced = placed.filter((p) => p.id !== occupant)
          setPlaced(nextPlaced)
          // Preserve orientation of lifted piece
          const minX = Math.min(...lifted.cells.map((c) => c.x))
          const minY = Math.min(...lifted.cells.map((c) => c.y))
          setShapes((prev) => ({
            ...prev,
            [occupant]: lifted.cells.map((c) => ({ x: c.x - minX, y: c.y - minY })),
          }))
          setSelectedId(occupant)
          setHint(null)
          setFlashCollision(null)
          setToast({ text: `${occupant} parçası tahtadan geri alındı.`, kind: 'info' })
        }
        return
      }

      if (!selectedId || placedIds.has(selectedId)) {
        sfx.invalid()
        setToast({ text: 'Önce alttan yerleştireceğin bir parça seç.', kind: 'info' })
        return
      }

      const shape = getActiveShape(selectedId)
      const candidate = anchorShapeAt(shape, cx, cy)
      const check = checkPlacement(level.cols, placed, candidate)

      if (!check.valid) {
        sfx.invalid()
        setFlashCollision(candidate)
        setShakeSeq((s) => s + 1)
        triggerCallout('Sığmadı!', 'error')
        setToast({
          text:
            check.reason === 'bounds'
              ? 'Çakışma uyarısı: Parça tahta sınırlarının dışına taşıyor!'
              : 'Çakışma uyarısı: Parça başka bir parçayla üst üste geliyor!',
          kind: 'error',
        })
        return
      }

      sfx.place()
      setHistory((h) => [...h, placed])
      const nextPlaced: PlacedPiece[] = [...placed, { id: selectedId, cells: candidate }]
      setPlaced(nextPlaced)
      setPopPiece({ id: selectedId, seq: ++fxSeqRef.current })
      setFlashCollision(null)
      setHint(null)
      setToast(null)

      const avgX = candidate.reduce((acc, c) => acc + c.x, 0) / candidate.length
      const avgY = candidate.reduce((acc, c) => acc + c.y, 0) / candidate.length
      const burstX = PAD + avgX * CELL + CELL / 2
      const burstY = PAD + avgY * CELL + CELL / 2
      const pieceColor = PENTOMINOES[selectedId].color

      if (isSolved(level, nextPlaced)) {
        sfx.win()
        triggerSparkles([
          { x: burstX, y: burstY, color: pieceColor, radius: 22 },
          {
            x: PAD + (level.cols * CELL) / 2,
            y: PAD + (BOARD_ROWS * CELL) / 2,
            color: '#2ECC71',
            radius: 34,
          },
        ])
        triggerCallout('TAM OTURDU! 🧱', 'win')
        setSelectedId(null)
        setSolvedIds((prev) => {
          const copy = new Set(prev)
          copy.add(level.id)
          return copy
        })
        const payload: GameResultPayload = {
          title: `Bölüm ${level.id} Tamamlandı!`,
          subtitle: `${level.name} (${level.cols}×5) boşluksuz dolduruldu!`,
          winner: 'win',
          score: level.cols * 200,
          levelCompleted: level.id,
        }
        setResult(payload)
        recordResult(payload)
      } else {
        triggerSparkles([{ x: burstX, y: burstY, color: pieceColor, radius: 20 }])
        setSelectedId(pickNextUnplaced(nextPlaced))
      }
    },
    [
      getActiveShape,
      grid,
      level,
      recordResult,
      pickNextUnplaced,
      placed,
      placedIds,
      result,
      selectedId,
      triggerCallout,
      triggerSparkles,
    ],
  )

  const handleUndo = useCallback(() => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setPlaced(prev)
    setSelectedId(pickNextUnplaced(prev))
    setHint(null)
    setFlashCollision(null)
    setResult(null)
    setToast(null)
  }, [history, pickNextUnplaced])

  const handleRestart = useCallback(() => {
    resetRecord()
    setPlaced([])
    setHistory([])
    setSelectedId(level.pieces[0])
    setHint(null)
    setFlashCollision(null)
    setResult(null)
    setToast(null)
    setPopPiece(null)
    setSparkles([])
    setCallout(null)
  }, [level.pieces])

  const handleHint = useCallback(() => {
    if (result) return
    const h = getHint(level, placed)
    if (!h) return
    setHint(h)
    setFlashCollision(null)

    if (h.kind === 'place') {
      sfx.tap()
      const minX = Math.min(...h.piece.cells.map((c) => c.x))
      const minY = Math.min(...h.piece.cells.map((c) => c.y))
      const normalized = h.piece.cells.map((c) => ({ x: c.x - minX, y: c.y - minY }))
      setShapes((prev) => ({ ...prev, [h.piece.id]: normalized }))
      setSelectedId(h.piece.id)
      setToast({
        text: `İpucu: ${h.piece.id} parçası kesikli altın alana yerleşebilir!`,
        kind: 'info',
      })
    } else {
      sfx.invalid()
      setToast({
        text: `Bu dizilim çıkmazda — önce ${h.pieceId} parçasına dokunup geri al.`,
        kind: 'error',
      })
    }
  }, [level, placed, result])

  // Compute live ghost preview on hover
  const preview = useMemo(() => {
    if (!hoverCell || !selectedId || placedIds.has(selectedId)) return null
    const shape = getActiveShape(selectedId)
    const cells = anchorShapeAt(shape, hoverCell.x, hoverCell.y)
    const check = checkPlacement(level.cols, placed, cells)
    return { cells, valid: check.valid }
  }, [getActiveShape, hoverCell, level.cols, placed, placedIds, selectedId])

  const boardW = level.cols * CELL
  const boardH = BOARD_ROWS * CELL
  const svgW = boardW + PAD * 2
  const svgH = boardH + PAD * 2

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük Katamino • ${level.cols}×5 (${level.name})`
          : `Bölüm ${level.id}/${KATAMINO_LEVELS.length} • ${level.cols}×5 (${level.name})`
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

      {/* Status Strip */}
      <div className="status-bar">
        <div className="status-pill">
          <span>Yerleşen:</span>
          <span className="font-mono" style={{ color: '#C86414', fontWeight: 800 }}>
            {placed.length} / {level.pieces.length}
          </span>
        </div>
        <div className="status-pill" style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>
          Alan: <strong style={{ color: 'var(--text-main)' }}>{level.cols} × 5</strong>
        </div>
      </div>

      {/* Main N x 5 Wooden Board */}
      <div key={shakeSeq > 0 ? `board-shake-${shakeSeq}` : 'board-idle'} className={`oak-frame ${shakeSeq > 0 ? 'anim-shake' : ''}`}>
        <div className="wood-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            style={{
              width: '100%',
              maxHeight: 290,
              height: 'auto',
              display: 'block',
              margin: '0 auto',
            }}
            onPointerLeave={() => setHoverCell(null)}
            role="img"
            aria-label={`Beşli Alan ${level.cols} çarpı 5 tahtası`}
          >
            <SvgTabletopDefs />

            {/* Recessed Tray */}
            <rect
              x={PAD - 4}
              y={PAD - 4}
              width={boardW + 8}
              height={boardH + 8}
              rx={10}
              fill="#194f47"
              stroke="#8C5314"
              strokeWidth={2.5}
            />

            {/* Empty Grid Cells */}
            {Array.from({ length: BOARD_ROWS }, (_, cy) =>
              Array.from({ length: level.cols }, (_, cx) => (
                <rect
                  key={`cell-${cx}-${cy}`}
                  x={PAD + cx * CELL + 2}
                  y={PAD + cy * CELL + 2}
                  width={CELL - 4}
                  height={CELL - 4}
                  rx={6}
                  fill="url(#glazed-board-cell)"
                  stroke="rgba(243, 232, 208, 0.16)"
                  strokeWidth={1.1}
                  style={{ cursor: 'pointer' }}
                  onPointerEnter={() => setHoverCell({ x: cx, y: cy })}
                  onClick={() => handleCellTap(cx, cy)}
                />
              )),
            )}

            {/* Placed Pentomino Pieces */}
            {placed.map((p) => {
              const def = PENTOMINOES[p.id]
              const isRemoveHint = hint?.kind === 'remove' && hint.pieceId === p.id
              const isPopping = popPiece?.id === p.id
              const fill = settings.colorblindPatterns ? `url(#${def.patternId})` : def.color
              // Compute center of first cell for letter label
              const anchor = p.cells[0]
              return (
                <g
                  key={isPopping ? `placed-${p.id}-${popPiece.seq}` : `placed-${p.id}`}
                  className={isPopping ? 'anim-pop' : isRemoveHint ? 'anim-pulse-target' : undefined}
                  filter="url(#piece-shadow)"
                  style={{ cursor: 'pointer', transformBox: 'fill-box', transformOrigin: 'center' }}
                  onClick={() => handleCellTap(anchor.x, anchor.y)}
                >
                  {p.cells.map((c, idx) => (
                    <rect
                      key={idx}
                      x={PAD + c.x * CELL + 2.5}
                      y={PAD + c.y * CELL + 2.5}
                      width={CELL - 5}
                      height={CELL - 5}
                      rx={7}
                      fill={fill}
                      stroke={isRemoveHint ? '#FF5E4D' : def.stroke}
                      strokeWidth={isRemoveHint ? 3 : 1.8}
                    />
                  ))}
                  {p.cells.map((c, idx) => (
                    <text
                      key={`lbl-${idx}`}
                      x={PAD + c.x * CELL + CELL / 2}
                      y={PAD + c.y * CELL + CELL / 2 + 4}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fill="#142B32"
                      fillOpacity={0.78}
                      style={{ pointerEvents: 'none' }}
                    >
                      {p.id}
                    </text>
                  ))}
                </g>
              )
            })}

            {/* 1-Step Hint Silhouette */}
            {hint?.kind === 'place' && (
              <g
                className="anim-pulse-target"
                style={{ pointerEvents: 'none', transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                {hint.piece.cells.map((c, idx) => (
                  <rect
                    key={`hint-${idx}`}
                    x={PAD + c.x * CELL + 4}
                    y={PAD + c.y * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={6}
                    fill="rgba(255, 214, 102, 0.28)"
                    stroke="#FFE082"
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                  />
                ))}
              </g>
            )}

            {/* Hover Transparent Ghost Preview */}
            {preview && (
              <g style={{ pointerEvents: 'none' }} className="piece-preview">
                {preview.cells.map((c, idx) => {
                  const inBounds = c.x >= 0 && c.x < level.cols && c.y >= 0 && c.y < BOARD_ROWS
                  return (
                    <rect
                      key={`prev-${idx}`}
                      x={PAD + c.x * CELL + 3}
                      y={PAD + c.y * CELL + 3}
                      width={CELL - 6}
                      height={CELL - 6}
                      rx={7}
                      fill={preview.valid ? 'rgba(108, 229, 182, 0.42)' : 'rgba(224, 90, 71, 0.48)'}
                      stroke={
                        preview.valid
                          ? '#7EE4BD'
                          : inBounds
                            ? '#FF7666'
                            : '#FFD066'
                      }
                      strokeWidth={2.2}
                    />
                  )
                })}
              </g>
            )}

            {/* Tap Collision Warning Flash */}
            {flashCollision && (
              <g style={{ pointerEvents: 'none' }} className="anim-shake">
                {flashCollision.map((c, idx) => (
                  <rect
                    key={`flash-${idx}`}
                    x={PAD + c.x * CELL + 3}
                    y={PAD + c.y * CELL + 3}
                    width={CELL - 6}
                    height={CELL - 6}
                    rx={7}
                    fill="rgba(255, 94, 91, 0.5)"
                    stroke="#FF6E5C"
                    strokeWidth={2.4}
                    strokeDasharray="4 3"
                  />
                ))}
              </g>
            )}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>

      {/* Rotate / Flip / Hint Action Bar */}
      <div className="control-bar">
        <div className="control-group">
          <button
            type="button"
            className="btn btn-sm"
            disabled={!selectedId}
            onClick={handleRotate}
          >
            <RotateCw size={15} /> Döndür
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!selectedId}
            onClick={handleFlip}
          >
            <FlipHorizontal2 size={15} /> Aynala
          </button>
        </div>

        <div className="control-group">
          <button type="button" className="btn btn-sm btn-oak" onClick={handleHint}>
            <Lightbulb size={15} /> İpucu
          </button>
          {levelIdx < KATAMINO_LEVELS.length - 1 && solvedIds.has(level.id) && !isDaily && (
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

      {/* Pentomino Piece Tray */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.min(level.pieces.length, 4)}, minmax(0, 1fr))`,
          gap: 8,
        }}
      >
        {level.pieces.map((pid) => {
          const def = PENTOMINOES[pid]
          const isPlaced = placedIds.has(pid)
          const isSelected = selectedId === pid
          const currentCells = getActiveShape(pid)

          return (
            <button
              key={pid}
              type="button"
              onClick={() => {
                if (isPlaced) {
                  // Clicking placed piece in tray also lifts it back
                  const lifted = placed.find((p) => p.id === pid)
                  if (lifted) {
                    sfx.tap()
                    setHistory((h) => [...h, placed])
                    setPlaced((prev) => prev.filter((p) => p.id !== pid))
                    setSelectedId(pid)
                    setHint(null)
                  }
                } else {
                  sfx.tap()
                  setSelectedId(pid)
                  setFlashCollision(null)
                }
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                padding: '6px 4px',
                borderRadius: 14,
                border: isSelected
                  ? '2.5px solid #FF8C42'
                  : isPlaced
                    ? '2px solid #86EFAC'
                    : '2px solid #EBD7BA',
                borderBottom: isSelected
                  ? '4px solid #D96B16'
                  : isPlaced
                    ? '3px solid #4ADE80'
                    : '3px solid #D3B892',
                background: isSelected
                  ? '#FFF3D1'
                  : isPlaced
                    ? '#ECFDF5'
                    : '#FFFFFF',
                opacity: isPlaced ? 0.72 : 1,
                cursor: 'pointer',
                color: '#2A2038',
                boxShadow: isSelected ? '0 4px 10px rgba(255, 140, 66, 0.22)' : '0 2px 6px rgba(130, 82, 24, 0.08)',
              }}
              aria-label={`Pentomino ${pid} ${isPlaced ? '(yerleşti)' : ''}`}
            >
              <MiniPentominoSvg
                cells={currentCells}
                color={def.color}
                stroke={def.stroke}
                size={42}
              />
              <span
                className="font-mono"
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: isPlaced ? '#15803D' : '#2A2038',
                }}
              >
                {pid} {isPlaced ? '✓' : ''}
              </span>
            </button>
          )
        })}
      </div>

      {/* Level Selector Strip */}
      {!isDaily && (
        <div className="control-bar" style={{ paddingTop: 2 }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === 0}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx - 1)
            }}
            aria-label="Önceki Bölüm"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="filter-row" style={{ flex: 1 }}>
            {KATAMINO_LEVELS.map((lv, idx) => (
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
                {lv.id} ({lv.cols}×5){solvedIds.has(lv.id) ? ' ✓' : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 36, height: 36, minWidth: 36 }}
            disabled={levelIdx === KATAMINO_LEVELS.length - 1}
            onClick={() => {
              sfx.tap()
              loadLevel(levelIdx + 1)
            }}
            aria-label="Sonraki Bölüm"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </GameFrame>
  )
}
