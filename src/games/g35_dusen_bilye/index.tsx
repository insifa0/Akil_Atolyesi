import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Lightbulb,
  Play,
  RotateCw,
  Trash2,
} from 'lucide-react'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { isWebGLAvailable } from '../../core/webgl'
import { DusenBilyeStage3D } from './Stage3D'
import {
  BOARD_SIZE,
  DIR_LABELS,
  GRAVITY_LEVELS,
  TOWER_DEFS,
  createInitialTowers,
  getDailyLevelIndex,
  getSmartHint,
  getWorldPassages,
  simulateMarble,
} from './rules'
import type {
  Dir,
  GravityPlacement,
  PlacedTower,
  SimResult,
  TowerKind,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const SVG_W = 400
const SVG_H = 315
const ORIGIN_X = 200
const ORIGIN_Y = 128
const TW = 44
const TH = 24
const FH = 24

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

function iso(x: number, y: number, z: number): { sx: number; sy: number } {
  return {
    sx: ORIGIN_X + (x - y) * TW,
    sy: ORIGIN_Y + (x + y) * TH - z * FH,
  }
}

function pts(coords: Array<{ sx: number; sy: number }>): string {
  return coords.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')
}

function sideLabel(side: Dir | 'TOP' | 'GOAL'): string {
  if (side === 'TOP') return 'ÜST'
  if (side === 'GOAL') return 'HEDEF ★'
  return DIR_LABELS[side]
}

export default function DusenBilyeGame({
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
  const level = GRAVITY_LEVELS[levelIdx]
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => (isWebGLAvailable() ? '3d' : '2d'))

  const [towers, setTowers] = useState<PlacedTower[]>(() => createInitialTowers(level))
  const [inventory, setInventory] = useState<TowerKind[]>(() => [...level.inventory])
  const [history, setHistory] = useState<Array<{ towers: PlacedTower[]; inventory: TowerKind[] }>>([])

  const [selectedInvIdx, setSelectedInvIdx] = useState<number | null>(() =>
    level.inventory.length > 0 ? 0 : null,
  )
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null)
  const [pendingRot, setPendingRot] = useState<Dir>(0)

  const [simResult, setSimResult] = useState<SimResult | null>(null)
  const [animStep, setAnimStep] = useState<number>(0)
  const [isAnimating, setIsAnimating] = useState<boolean>(false)
  const [hint, setHint] = useState<GravityPlacement | null>(null)
  const [solvedIds, setSolvedIds] = useState<Set<number>>(() => new Set())
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)

  const [popTower, setPopTower] = useState<{ id: string; seq: number } | null>(null)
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

  const clearSim = useCallback(() => {
    setSimResult(null)
    setIsAnimating(false)
    setAnimStep(0)
  }, [])

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const loadLevel = useCallback(
    (idx: number) => {
      resetRecord()
      const next = GRAVITY_LEVELS[idx]
      setLevelIdx(idx)
      setTowers(createInitialTowers(next))
      setInventory([...next.inventory])
      setHistory([])
      setSelectedInvIdx(next.inventory.length > 0 ? 0 : null)
      setSelectedBoardId(null)
      setPendingRot(0)
      setHint(null)
      setToast(null)
      setResult(null)
      setPopTower(null)
      setSparkles([])
      setCallout(null)
      clearSim()
    },
    [clearSim],
  )

  // Step marble animation when running
  useEffect(() => {
    if (!isAnimating || !simResult) return
    const totalSteps = Math.max(0, simResult.path.length - 1)
    const delay = settings.reducedMotion ? 45 : 210

    const id = window.setTimeout(() => {
      if (animStep >= totalSteps) {
        setIsAnimating(false)
        if (simResult.status === 'goal' && inventory.length === 0) {
          sfx.win()
          const lastPt = simResult.path[simResult.path.length - 1]
          if (lastPt) {
            const pt = iso(lastPt.x, lastPt.y, lastPt.z + 0.45)
            triggerSparkles([
              { x: pt.sx, y: pt.sy, color: '#2ECC71', radius: 28 },
              { x: pt.sx, y: pt.sy - 8, color: '#FFB300', radius: 20 },
            ])
          }
          triggerCallout('HEDEFTE! 🔮', 'win')
          setToast({ text: simResult.reason, kind: 'success' })
          setSolvedIds((prev) => {
            const copy = new Set(prev)
            copy.add(level.id)
            return copy
          })
          const payload: GameResultPayload = {
            title: `Seviye ${level.id} Çözüldü!`,
            subtitle: `${level.name} • Bilye tüm kulelerden geçip hedefe ulaştı!`,
            winner: 'win',
            score: 500 + level.inventory.length * 150,
            levelCompleted: level.id,
          }
          setResult(payload)
          recordResult(payload)
        } else if (simResult.status === 'goal') {
          sfx.invalid()
          triggerCallout('KULE EKSİK!', 'error')
          setToast({
            text: 'Bilye hedefe ulaştı ama envanterde kullanılmamış kule var! Tüm kuleleri yerleştirmelisin.',
            kind: 'error',
          })
        } else {
          sfx.invalid()
          setToast({ text: simResult.reason, kind: 'error' })
        }
      } else {
        sfx.tick()
        setAnimStep((s) => s + 1)
      }
    }, delay)

    return () => window.clearTimeout(id)
  }, [
    animStep,
    inventory.length,
    isAnimating,
    level.id,
    level.inventory.length,
    level.name,
    recordResult,
    settings.reducedMotion,
    simResult,
    triggerCallout,
    triggerSparkles,
  ])

  const handleDropMarble = useCallback(() => {
    if (result) return
    sfx.tap()
    const sim = simulateMarble(towers)
    setSimResult(sim)
    setAnimStep(settings.reducedMotion ? Math.max(0, sim.path.length - 1) : 0)
    setIsAnimating(true)
    setToast({ text: 'Bilye bırakıldı...', kind: 'info' })
  }, [result, settings.reducedMotion, towers])

  const handleRotateActive = useCallback(() => {
    clearSim()
    if (selectedBoardId) {
      const target = towers.find((t) => t.id === selectedBoardId)
      if (target && !target.fixed) {
        sfx.turn()
        setHistory((h) => [...h, { towers, inventory }])
        setTowers((prev) =>
          prev.map((t) =>
            t.id === selectedBoardId ? { ...t, rot: ((t.rot + 1) % 4) as Dir } : t,
          ),
        )
        setPopTower({ id: target.id, seq: ++fxSeqRef.current })
        const def = TOWER_DEFS[target.kind]
        const pt = iso(target.x, target.y, def.height)
        triggerSparkles([{ x: pt.sx, y: pt.sy, color: def.topColor, radius: 18 }])
        setHint(null)
        return
      }
    }
    sfx.turn()
    setPendingRot((r) => ((r + 1) % 4) as Dir)
  }, [clearSim, inventory, selectedBoardId, towers, triggerSparkles])

  const handleRemoveSelectedBoard = useCallback(() => {
    if (!selectedBoardId) return
    const target = towers.find((t) => t.id === selectedBoardId)
    if (!target || target.fixed) return
    sfx.tap()
    clearSim()
    setHistory((h) => [...h, { towers, inventory }])
    setTowers((prev) => prev.filter((t) => t.id !== selectedBoardId))
    const nextInv = [...inventory, target.kind]
    setInventory(nextInv)
    setSelectedBoardId(null)
    setSelectedInvIdx(nextInv.length - 1)
    setPendingRot(target.rot)
    setHint(null)
    setToast(null)
  }, [clearSim, inventory, selectedBoardId, towers])

  const handleCellClick = useCallback(
    (cx: number, cy: number) => {
      if (isAnimating || result) return
      clearSim()
      const existing = towers.find((t) => t.x === cx && t.y === cy)

      if (existing) {
        if (existing.fixed) {
          sfx.tap()
          setSelectedBoardId(existing.id)
          setSelectedInvIdx(null)
          setToast({ text: `${TOWER_DEFS[existing.kind].name} (Sabit kule)`, kind: 'info' })
          return
        }
        // If already selected, rotate 90° CW; otherwise select it
        if (selectedBoardId === existing.id) {
          sfx.turn()
          setHistory((h) => [...h, { towers, inventory }])
          setTowers((prev) =>
            prev.map((t) =>
              t.id === existing.id ? { ...t, rot: ((t.rot + 1) % 4) as Dir } : t,
            ),
          )
          setPopTower({ id: existing.id, seq: ++fxSeqRef.current })
          const def = TOWER_DEFS[existing.kind]
          const pt = iso(existing.x, existing.y, def.height)
          triggerSparkles([{ x: pt.sx, y: pt.sy, color: def.topColor, radius: 18 }])
          setHint(null)
        } else {
          sfx.tap()
          setSelectedBoardId(existing.id)
          setSelectedInvIdx(null)
          setToast({ text: 'Tekrar dokunarak 90° döndür veya Kaldır ile geri al.', kind: 'info' })
        }
        return
      }

      // Empty cell: place selected inventory tower
      if (selectedInvIdx === null || selectedInvIdx >= inventory.length) {
        sfx.invalid()
        setToast({ text: 'Önce envanterden yerleştireceğin bir kule seç.', kind: 'info' })
        return
      }

      const kind = inventory[selectedInvIdx]
      sfx.place()
      setHistory((h) => [...h, { towers, inventory }])
      const newId = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const nextTowers: PlacedTower[] = [
        ...towers,
        { id: newId, kind, x: cx, y: cy, rot: pendingRot, fixed: false },
      ]
      const nextInv = inventory.filter((_, idx) => idx !== selectedInvIdx)
      setTowers(nextTowers)
      setInventory(nextInv)
      setSelectedBoardId(newId)
      setSelectedInvIdx(nextInv.length > 0 ? 0 : null)
      setPopTower({ id: newId, seq: ++fxSeqRef.current })
      const def = TOWER_DEFS[kind]
      const pt = iso(cx, cy, def.height)
      triggerSparkles([{ x: pt.sx, y: pt.sy, color: def.topColor, radius: 20 }])
      setHint(null)
      setToast(null)
    },
    [
      clearSim,
      inventory,
      isAnimating,
      pendingRot,
      result,
      selectedBoardId,
      selectedInvIdx,
      towers,
      triggerSparkles,
    ],
  )

  const handleUndo = useCallback(() => {
    if (history.length === 0) return
    clearSim()
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setTowers(prev.towers)
    setInventory(prev.inventory)
    setSelectedBoardId(null)
    setSelectedInvIdx(prev.inventory.length > 0 ? 0 : null)
    setHint(null)
    setResult(null)
    setToast(null)
  }, [clearSim, history])

  const handleRestart = useCallback(() => {
    resetRecord()
    clearSim()
    setTowers(createInitialTowers(level))
    setInventory([...level.inventory])
    setHistory([])
    setSelectedBoardId(null)
    setSelectedInvIdx(level.inventory.length > 0 ? 0 : null)
    setPendingRot(0)
    setHint(null)
    setResult(null)
    setToast(null)
    setPopTower(null)
    setSparkles([])
    setCallout(null)
  }, [clearSim, level])

  const handleHint = useCallback(() => {
    if (isAnimating || result) return
    const h = getSmartHint(level, towers, inventory)
    if (!h) {
      sfx.invalid()
      setToast({ text: 'İpucu hesaplanamadı.', kind: 'error' })
      return
    }
    sfx.tap()
    if (h.action === 'remove') {
      setHint(null)
      setSelectedInvIdx(null)
      setSelectedBoardId(h.tower.id)
      setToast({
        text: `İpucu: (${h.tower.x + 1}, ${h.tower.y + 1}) karesindeki ${TOWER_DEFS[h.tower.kind].shortName} kulesi yanlış yerde veya yönde — kaldırıp tekrar dene!`,
        kind: 'info',
      })
      return
    }
    const p = h.placement
    setHint(p)
    const invIdx = inventory.indexOf(p.kind)
    if (invIdx >= 0) {
      setSelectedInvIdx(invIdx)
      setSelectedBoardId(null)
      setPendingRot(p.rot)
    }
    setToast({
      text: `İpucu: ${TOWER_DEFS[p.kind].shortName} kulesini (${p.x + 1}, ${p.y + 1}) karesine ${p.rot * 90}° yönünde koy.`,
      kind: 'info',
    })
  }, [inventory, isAnimating, level, result, towers])

  // Determine which tower to show in "Kule Kesit Göstergesi"
  const inspectTower = useMemo<{
    kind: TowerKind
    rot: Dir
    fixed: boolean
    sourceLabel: string
  } | null>(() => {
    if (selectedBoardId) {
      const t = towers.find((tw) => tw.id === selectedBoardId)
      if (t) {
        return {
          kind: t.kind,
          rot: t.rot,
          fixed: t.fixed,
          sourceLabel: `Tahta (${t.x + 1}, ${t.y + 1})${t.fixed ? ' • Sabit' : ''}`,
        }
      }
    }
    if (selectedInvIdx !== null && inventory[selectedInvIdx]) {
      return {
        kind: inventory[selectedInvIdx],
        rot: pendingRot,
        fixed: false,
        sourceLabel: 'Envanter (Yerleştirmeye Hazır)',
      }
    }
    return null
  }, [inventory, pendingRot, selectedBoardId, selectedInvIdx, towers])

  // Back-to-front painter's order for 4x4 grid
  const sortedCells = useMemo(() => {
    const arr: Array<{ x: number; y: number }> = []
    for (let sum = 0; sum <= (BOARD_SIZE - 1) * 2; sum++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const y = sum - x
        if (y >= 0 && y < BOARD_SIZE) arr.push({ x, y })
      }
    }
    return arr
  }, [])

  const towerByPos = useMemo(() => {
    const m = new Map<string, PlacedTower>()
    for (const t of towers) m.set(`${t.x},${t.y}`, t)
    return m
  }, [towers])

  // Marble polyline points up to animStep
  const visiblePathPoints = useMemo(() => {
    if (!simResult || simResult.path.length === 0) return []
    const slice = simResult.path.slice(0, Math.min(animStep + 1, simResult.path.length))
    return slice.map((p) => iso(p.x, p.y, p.z + 0.45))
  }, [animStep, simResult])

  const marblePos = visiblePathPoints.length > 0 ? visiblePathPoints[visiblePathPoints.length - 1] : null
  const showStopWarning = simResult && !isAnimating && simResult.status !== 'goal'
  const stopIso = showStopWarning
    ? iso(simResult.stopPoint.x, simResult.stopPoint.y, simResult.stopPoint.z + 0.45)
    : null

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük Kule • Seviye ${level.id}: ${level.name}`
          : `Seviye ${level.id}/${GRAVITY_LEVELS.length} • ${level.name}`
      }
      canUndo={history.length > 0 && !isAnimating}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Floating Comic Callout */}
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Top Status, View Toggle & Drop Marble Button */}
      <div className="status-bar">
        <div className="status-pill">
          <span>Kalan Kule:</span>
          <span className="font-mono" style={{ color: '#C86414', fontWeight: 800 }}>
            {inventory.length}
          </span>
        </div>

        <div className="seg-group" role="group" aria-label="Görünüm Modu">
          <button
            type="button"
            className={`seg-btn ${viewMode === '3d' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('3d')
            }}
          >
            <Box size={14} /> 3D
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

        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={isAnimating}
          onClick={handleDropMarble}
        >
          <Play size={15} /> Bilyeyi Bırak
        </button>
      </div>

      {/* 3D Interactive Stage or Isometric 2D SVG Fallback */}
      {(() => {
        const svgBoard = (
          <div className="oak-frame">
            <div className="felt-surface board-stage" style={{ padding: 4 }}>
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label={`Düşen Bilye Seviye ${level.id} izometrik kule ağı`}
              >
            <SvgTabletopDefs />

            {/* Compass Labels around Isometric Diamond */}
            <text x={295} y={136} fontSize={11} fontWeight={800} fill="#FFD48F" textAnchor="middle">
              K (Kuzey) ↗
            </text>
            <text x={305} y={266} fontSize={11} fontWeight={800} fill="#FFD48F" textAnchor="middle">
              D (Doğu) ↘
            </text>
            <text x={95} y={266} fontSize={11} fontWeight={800} fill="#FFD48F" textAnchor="middle">
              ↙ G (Güney)
            </text>
            <text x={105} y={136} fontSize={11} fontWeight={800} fill="#FFD48F" textAnchor="middle">
              ↖ B (Batı)
            </text>

            {/* Base 4x4 Diamond Tiles */}
            {sortedCells.map(({ x, y }) => {
              const pTop = iso(x - 0.48, y - 0.48, 0)
              const pRight = iso(x + 0.48, y - 0.48, 0)
              const pBot = iso(x + 0.48, y + 0.48, 0)
              const pLeft = iso(x - 0.48, y + 0.48, 0)
              const isHintCell = hint && hint.x === x && hint.y === y
              const center = iso(x, y, 0)
              return (
                <g
                  key={`tile-${x}-${y}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleCellClick(x, y)}
                >
                  <polygon
                    points={pts([pTop, pRight, pBot, pLeft])}
                    fill={isHintCell ? 'rgba(255, 224, 130, 0.28)' : 'url(#glazed-board-cell)'}
                    stroke={isHintCell ? '#FFE082' : 'rgba(255, 212, 143, 0.36)'}
                    strokeWidth={isHintCell ? 2.4 : 1.1}
                    strokeDasharray={isHintCell ? '4 2' : undefined}
                    className={isHintCell ? 'anim-pulse-target' : undefined}
                    style={isHintCell ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                  />
                  <text
                    x={center.sx}
                    y={center.sy + 4}
                    textAnchor="middle"
                    fontSize={9}
                    fill="rgba(255, 244, 224, 0.45)"
                    style={{ pointerEvents: 'none' }}
                  >
                    {x + 1},{y + 1}
                  </text>
                </g>
              )
            })}

            {/* Isometric 3D Towers in Painter's Order */}
            {sortedCells.map(({ x, y }) => {
              const tower = towerByPos.get(`${x},${y}`)
              if (!tower) return null
              const def = TOWER_DEFS[tower.kind]
              const h = def.height
              const r = 0.41
              const isSelected = selectedBoardId === tower.id
              const isPopping = popTower?.id === tower.id

              // Base & Top corners
              const bE = iso(x + r, y - r, 0)
              const bS = iso(x + r, y + r, 0)
              const bW = iso(x - r, y + r, 0)

              const tN = iso(x - r, y - r, h)
              const tE = iso(x + r, y - r, h)
              const tS = iso(x + r, y + r, h)
              const tW = iso(x - r, y + r, h)

              const topCenter = iso(x, y, h)
              const worldPassages = getWorldPassages(tower.kind, tower.rot)

              // Check visible ports on Front-Right (East = dir 1) and Front-Left (South = dir 2) faces
              const eastPorts = new Set<number>()
              const southPorts = new Set<number>()
              let hasTopOpening = false
              let topExitDir: Dir | null = null

              for (const wp of worldPassages) {
                if (wp.enterSide === 'TOP') hasTopOpening = true
                if (wp.enterSide === 1) eastPorts.add(wp.enterZ)
                if (wp.exitSide === 1) eastPorts.add(wp.exitZ)
                if (wp.enterSide === 2) southPorts.add(wp.enterZ)
                if (wp.exitSide === 2) southPorts.add(wp.exitZ)
                if (wp.enterZ === h - 1 && typeof wp.exitSide === 'number' && topExitDir === null) {
                  topExitDir = wp.exitSide
                }
              }

              // Arrow vector on top face for topExitDir
              const arrowEnd =
                topExitDir !== null
                  ? iso(
                      x + (topExitDir === 1 ? 0.28 : topExitDir === 3 ? -0.28 : 0),
                      y + (topExitDir === 2 ? 0.28 : topExitDir === 0 ? -0.28 : 0),
                      h,
                    )
                  : null

              return (
                <g
                  key={isPopping ? `${tower.id}-${popTower.seq}` : tower.id}
                  className={isPopping ? 'anim-pop' : undefined}
                  style={{ cursor: 'pointer', transformBox: 'fill-box', transformOrigin: 'center bottom' }}
                  onClick={() => handleCellClick(x, y)}
                >
                  {/* Front-Left Face (South = dir 2) */}
                  <polygon
                    points={pts([bW, bS, tS, tW])}
                    fill={def.leftColor}
                    stroke={isSelected ? '#FFFDF7' : def.accent}
                    strokeWidth={isSelected ? 2.2 : 1.1}
                  />
                  {/* Front-Right Face (East = dir 1) */}
                  <polygon
                    points={pts([bS, bE, tE, tS])}
                    fill={def.rightColor}
                    stroke={isSelected ? '#FFFDF7' : def.accent}
                    strokeWidth={isSelected ? 2.2 : 1.1}
                  />
                  {/* Floor Divider Lines */}
                  {Array.from({ length: h - 1 }, (_, fl) => {
                    const zLine = fl + 1
                    const lW = iso(x - r, y + r, zLine)
                    const lS = iso(x + r, y + r, zLine)
                    const lE = iso(x + r, y - r, zLine)
                    return (
                      <polyline
                        key={`fl-${zLine}`}
                        points={pts([lW, lS, lE])}
                        fill="none"
                        stroke={def.accent}
                        strokeOpacity={0.45}
                        strokeWidth={1}
                      />
                    )
                  })}

                  {/* South Face Tunnel Arches */}
                  {[...southPorts].map((fz) => {
                    const p = iso(x, y + r, fz + 0.45)
                    return (
                      <circle
                        key={`sp-${fz}`}
                        cx={p.sx}
                        cy={p.sy}
                        r={5.2}
                        fill="#0A1B20"
                        stroke="#F3E8D0"
                        strokeOpacity={0.5}
                        strokeWidth={1}
                      />
                    )
                  })}

                  {/* East Face Tunnel Arches */}
                  {[...eastPorts].map((fz) => {
                    const p = iso(x + r, y, fz + 0.45)
                    return (
                      <circle
                        key={`ep-${fz}`}
                        cx={p.sx}
                        cy={p.sy}
                        r={5.2}
                        fill="#0A1B20"
                        stroke="#F3E8D0"
                        strokeOpacity={0.5}
                        strokeWidth={1}
                      />
                    )
                  })}

                  {/* Top Face */}
                  <polygon
                    points={pts([tN, tE, tS, tW])}
                    fill={def.topColor}
                    stroke={isSelected ? '#FFFDF7' : def.accent}
                    strokeWidth={isSelected ? 2.5 : 1.2}
                  />

                  {/* Top Funnel Opening */}
                  {hasTopOpening && (
                    <ellipse
                      cx={topCenter.sx}
                      cy={topCenter.sy}
                      rx={10}
                      ry={5.6}
                      fill="#0D232A"
                      fillOpacity={0.52}
                      stroke={def.accent}
                      strokeWidth={1}
                    />
                  )}

                  {/* Top Exit Direction Indicator */}
                  {arrowEnd && (
                    <line
                      x1={topCenter.sx}
                      y1={topCenter.sy}
                      x2={arrowEnd.sx}
                      y2={arrowEnd.sy}
                      stroke="#102930"
                      strokeWidth={2.6}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Tower Height & Symbol Label on Top */}
                  <text
                    x={topCenter.sx}
                    y={topCenter.sy + 3.5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={800}
                    fill={hasTopOpening ? '#FFFDF7' : '#102930'}
                    style={{ pointerEvents: 'none' }}
                  >
                    {tower.kind === 'goal' ? '★' : `${h}K`}
                  </text>

                  {/* Fixed Brass Pin */}
                  {tower.fixed && (
                    <circle
                      cx={tN.sx}
                      cy={tN.sy + 5}
                      r={2.5}
                      fill="#142B32"
                      stroke="#F3E8D0"
                      strokeWidth={0.9}
                    />
                  )}
                </g>
              )
            })}

            {/* Bright Glowing Marble Trail */}
            {visiblePathPoints.length > 1 && (
              <g style={{ pointerEvents: 'none' }}>
                <polyline
                  points={pts(visiblePathPoints)}
                  fill="none"
                  stroke="rgba(255, 224, 130, 0.36)"
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={pts(visiblePathPoints)}
                  fill="none"
                  stroke="#FFE999"
                  strokeWidth={3.6}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Animated Gliding Marble Sphere */}
            {marblePos && (
              <g
                className="piece-glide"
                transform={`translate(${marblePos.sx}, ${marblePos.sy})`}
                style={{
                  transform: `translate(${marblePos.sx}px, ${marblePos.sy}px)`,
                  pointerEvents: 'none',
                }}
              >
                <circle cx={0} cy={0} r={12.5} fill="rgba(255, 224, 130, 0.34)" />
                <circle
                  cx={0}
                  cy={0}
                  r={7.8}
                  fill="url(#grad-ivory)"
                  stroke="#102930"
                  strokeWidth={1.6}
                />
                <circle cx={-2.4} cy={-2.4} r={2.4} fill="#FFFFFF" />
              </g>
            )}

            {/* Stop-Point Warning Marker */}
            {stopIso && (
              <g style={{ pointerEvents: 'none' }} className="anim-pop">
                <circle
                  cx={stopIso.sx}
                  cy={stopIso.sy}
                  r={13}
                  fill="rgba(255, 94, 91, 0.32)"
                  stroke="#FF6E5C"
                  strokeWidth={2.4}
                />
                <text
                  x={stopIso.sx}
                  y={stopIso.sy + 4.5}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={900}
                  fill="#FFFDF7"
                >
                  ✕
                </text>
              </g>
            )}

            {/* Sparkle Bursts */}
            {sparkles.map((sp) => (
              <SparkleBurst key={sp.id} x={sp.x} y={sp.y} color={sp.color} radius={sp.radius} />
            ))}
          </svg>
        </div>
      </div>
        )

        if (viewMode === '3d') {
          return (
            <DusenBilyeStage3D
              levelId={level.id}
              towers={towers}
              selectedBoardId={selectedBoardId}
              selectedInvKind={selectedInvIdx !== null ? (inventory[selectedInvIdx] ?? null) : null}
              pendingRot={pendingRot}
              hint={hint}
              simResult={simResult}
              animStep={animStep}
              isAnimating={isAnimating}
              popTower={popTower}
              reducedMotion={settings.reducedMotion}
              onCellClick={handleCellClick}
              fallback={svgBoard}
            />
          )
        }

        return svgBoard
      })()}

      {/* Kule Kesit Göstergesi (Tower Cross-Section Inspector) */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 16,
          background: '#FFFFFF',
          border: '2px solid #EBD7BA',
          borderBottom: '4px solid #D8BC94',
          boxShadow: '0 4px 10px rgba(130, 82, 24, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#B45309' }}>
            Kule Kesit Göstergesi
          </span>
          {inspectTower && (
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-soft)' }}>
              {inspectTower.sourceLabel} • {inspectTower.rot * 90}°
            </span>
          )}
        </div>

        {inspectTower ? (
          (() => {
            const def = TOWER_DEFS[inspectTower.kind]
            const wPass = getWorldPassages(inspectTower.kind, inspectTower.rot)
            const floors = Array.from({ length: def.height }, (_, i) => def.height - 1 - i)
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    color: '#2A2038',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: 4,
                        background: def.color,
                        border: `1.5px solid ${def.accent}`,
                        display: 'inline-block',
                      }}
                    />
                    {def.name}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-soft)' }}>
                    {def.height} Kat
                  </span>
                </div>

                {floors.map((fz) => {
                  const floorPassages = wPass.filter((p) => p.enterZ === fz)
                  // Deduplicate symmetric pairs like W<->E for clean reading
                  const desc =
                    floorPassages.length === 0
                      ? 'Kapalı duvar'
                      : floorPassages
                          .map((p) => {
                            const dropTxt = p.exitZ < p.enterZ ? ` (↓Kat ${p.exitZ + 1})` : ''
                            return `${sideLabel(p.enterSide)} → ${sideLabel(p.exitSide)}${dropTxt}`
                          })
                          .join('  |  ')

                  return (
                    <div
                      key={`kat-${fz}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '5px 9px',
                        borderRadius: 10,
                        background: '#FFF7E8',
                        border: '1.5px solid #F2DEC0',
                        fontSize: '0.76rem',
                      }}
                    >
                      <span className="font-mono" style={{ color: '#C86414', fontWeight: 800 }}>
                        Kat {fz + 1}
                      </span>
                      <span style={{ color: '#2A2038', fontWeight: 700, textAlign: 'right' }}>{desc}</span>
                    </div>
                  )
                })}
              </div>
            )
          })()
        ) : (
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-soft)' }}>
            Bir kuleye dokunarak katman bağlantı şemasını incele.
          </span>
        )}
      </div>

      {/* Controls: Rotate / Remove / Hint */}
      <div className="control-bar">
        <div className="control-group">
          <button
            type="button"
            className="btn btn-sm"
            disabled={isAnimating || (!inspectTower || inspectTower.fixed)}
            onClick={handleRotateActive}
          >
            <RotateCw size={15} /> 90° Döndür
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={
              isAnimating ||
              !selectedBoardId ||
              Boolean(towers.find((t) => t.id === selectedBoardId)?.fixed)
            }
            onClick={handleRemoveSelectedBoard}
          >
            <Trash2 size={15} /> Kaldır
          </button>
        </div>

        <div className="control-group">
          <button
            type="button"
            className="btn btn-sm btn-oak"
            disabled={isAnimating}
            onClick={handleHint}
          >
            <Lightbulb size={15} /> İpucu
          </button>
          {levelIdx < GRAVITY_LEVELS.length - 1 && solvedIds.has(level.id) && !isDaily && (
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
            Tüm kuleler yerleştirildi — “Bilyeyi Bırak” ile test et!
          </div>
        ) : (
          inventory.map((kind, idx) => {
            const def = TOWER_DEFS[kind]
            const active = selectedInvIdx === idx
            return (
              <button
                key={`${kind}-${idx}`}
                type="button"
                onClick={() => {
                  sfx.tap()
                  setSelectedInvIdx(idx)
                  setSelectedBoardId(null)
                }}
                style={{
                  flex: '1 1 82px',
                  minHeight: 48,
                  padding: '6px 8px',
                  borderRadius: 14,
                  border: active ? '2.5px solid #FF8C42' : '2px solid #EBD7BA',
                  borderBottom: active ? '4px solid #D96B16' : '3px solid #D3B892',
                  background: active ? '#FFF3D1' : '#FFFFFF',
                  color: '#2A2038',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  cursor: 'pointer',
                  boxShadow: active ? '0 4px 10px rgba(255, 140, 66, 0.22)' : '0 2px 6px rgba(130, 82, 24, 0.08)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', fontWeight: 800 }}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 3,
                      background: def.color,
                      border: `1px solid ${def.accent}`,
                      display: 'inline-block',
                    }}
                  />
                  {def.shortName}
                </span>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-soft)' }}>
                  {def.height} Kat {def.symbol}
                </span>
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
            {GRAVITY_LEVELS.map((lv, idx) => (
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
            disabled={levelIdx === GRAVITY_LEVELS.length - 1}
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
