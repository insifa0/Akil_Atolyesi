import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'

export const GRID_SIZE = 5

export type Dir = 0 | 1 | 2 | 3 // 0: N, 1: E, 2: S, 3: W
export type BeamColor = 'red' | 'blue' | 'green'

export const DX: readonly number[] = [0, 1, 0, -1]
export const DY: readonly number[] = [-1, 0, 1, 0]

export function oppositeDir(d: Dir): Dir {
  return ((d + 2) % 4) as Dir
}

export type PieceKind =
  | 'laser'
  | 'mirror1'
  | 'mirror2'
  | 'splitter'
  | 'filter'
  | 'wall'
  | 'target'

export interface BoardPiece {
  id: string
  kind: PieceKind
  x: number
  y: number
  rot: Dir
  color?: BeamColor
  fixed: boolean
  rotatable?: boolean
}

export interface InventoryItem {
  kind: 'mirror1' | 'mirror2' | 'splitter' | 'filter'
  color?: BeamColor
}

export interface LaserLevel {
  id: number
  name: string
  difficulty: Difficulty
  fixedPieces: readonly Omit<BoardPiece, 'fixed'>[]
  inventory: readonly InventoryItem[]
}

export interface BeamSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  color: BeamColor
}

export interface TraceResult {
  segments: BeamSegment[]
  hitTargetIds: Set<string>
  wrongTargetIds: Set<string>
  totalTargets: number
  allTargetsHit: boolean
  loopDetected: boolean
  emptyBeamCells: Array<{ x: number; y: number }>
}

export interface LaserPlacement {
  kind: InventoryItem['kind']
  color?: BeamColor
  x: number
  y: number
  rot: Dir
}

export const BEAM_HEX: Record<BeamColor, { stroke: string; glow: string; label: string; dash?: string }> = {
  red: { stroke: '#FF6E5C', glow: 'rgba(255, 110, 92, 0.55)', label: 'K' },
  blue: { stroke: '#56B4E9', glow: 'rgba(86, 180, 233, 0.55)', label: 'M', dash: '8 4' },
  green: { stroke: '#3EE6A8', glow: 'rgba(62, 230, 168, 0.55)', label: 'Y', dash: '3 3' },
}

export function reflectDoubleMirror(inDir: Dir, rot: Dir): Dir {
  // rot % 2 === 0 -> '/' (E<->N, S<->W)
  // rot % 2 === 1 -> '\' (E<->S, N<->W)
  if (rot % 2 === 0) {
    if (inDir === 1) return 0
    if (inDir === 0) return 1
    if (inDir === 2) return 3
    return 2
  }
  if (inDir === 1) return 2
  if (inDir === 2) return 1
  if (inDir === 0) return 3
  return 0
}

export function reflectSingleMirror(inDir: Dir, rot: Dir): Dir | null {
  // rot 0: '/' shiny NW -> E(1)->N(0), S(2)->W(3)
  // rot 1: '\' shiny NE -> W(3)->N(0), S(2)->E(1)
  // rot 2: '/' shiny SE -> W(3)->S(2), N(0)->E(1)
  // rot 3: '\' shiny SW -> E(1)->S(2), N(0)->W(3)
  if (rot === 0) {
    if (inDir === 1) return 0
    if (inDir === 2) return 3
    return null
  }
  if (rot === 1) {
    if (inDir === 3) return 0
    if (inDir === 2) return 1
    return null
  }
  if (rot === 2) {
    if (inDir === 3) return 2
    if (inDir === 0) return 1
    return null
  }
  if (inDir === 1) return 2
  if (inDir === 0) return 3
  return null
}

export function traceLasers(pieces: readonly BoardPiece[]): TraceResult {
  const grid: (BoardPiece | null)[][] = Array.from({ length: GRID_SIZE }, () =>
    Array<BoardPiece | null>(GRID_SIZE).fill(null),
  )
  let totalTargets = 0
  const lasers: BoardPiece[] = []

  for (const p of pieces) {
    if (p.x >= 0 && p.x < GRID_SIZE && p.y >= 0 && p.y < GRID_SIZE) {
      grid[p.y][p.x] = p
      if (p.kind === 'target') totalTargets++
      if (p.kind === 'laser') lasers.push(p)
    }
  }

  const segments: BeamSegment[] = []
  const hitTargetIds = new Set<string>()
  const wrongTargetIds = new Set<string>()
  const visited = new Set<string>()
  const emptyCellSet = new Set<string>()
  const emptyBeamCells: Array<{ x: number; y: number }> = []
  let loopDetected = false

  interface RayState {
    x: number
    y: number
    dir: Dir
    color: BeamColor
  }

  const queue: RayState[] = []

  for (const laser of lasers) {
    const color: BeamColor = laser.color ?? 'red'
    const dir = laser.rot
    segments.push({
      x1: laser.x,
      y1: laser.y,
      x2: laser.x + DX[dir] * 0.5,
      y2: laser.y + DY[dir] * 0.5,
      color,
    })
    queue.push({
      x: laser.x + DX[dir],
      y: laser.y + DY[dir],
      dir,
      color,
    })
  }

  let head = 0
  while (head < queue.length) {
    const ray = queue[head++]
    const { x, y, dir, color } = ray
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) continue

    const stateKey = `${x},${y},${dir},${color}`
    if (visited.has(stateKey)) {
      loopDetected = true
      continue
    }
    visited.add(stateKey)

    // Entry half-segment from edge into cell center
    segments.push({
      x1: x - DX[dir] * 0.5,
      y1: y - DY[dir] * 0.5,
      x2: x,
      y2: y,
      color,
    })

    const piece = grid[y][x]
    if (!piece) {
      const ck = `${x},${y}`
      if (!emptyCellSet.has(ck)) {
        emptyCellSet.add(ck)
        emptyBeamCells.push({ x, y })
      }
      segments.push({
        x1: x,
        y1: y,
        x2: x + DX[dir] * 0.5,
        y2: y + DY[dir] * 0.5,
        color,
      })
      queue.push({ x: x + DX[dir], y: y + DY[dir], dir, color })
      continue
    }

    if (piece.kind === 'wall' || piece.kind === 'laser') {
      continue
    }

    if (piece.kind === 'target') {
      const enterFrom = oppositeDir(dir)
      const dirOk = enterFrom === piece.rot
      const colorOk = !piece.color || piece.color === color
      if (dirOk && colorOk) {
        hitTargetIds.add(piece.id)
      } else {
        wrongTargetIds.add(piece.id)
      }
      continue
    }

    if (piece.kind === 'filter') {
      const outColor: BeamColor = piece.color ?? color
      segments.push({
        x1: x,
        y1: y,
        x2: x + DX[dir] * 0.5,
        y2: y + DY[dir] * 0.5,
        color: outColor,
      })
      queue.push({ x: x + DX[dir], y: y + DY[dir], dir, color: outColor })
      continue
    }

    if (piece.kind === 'mirror1') {
      const outDir = reflectSingleMirror(dir, piece.rot)
      if (outDir !== null) {
        segments.push({
          x1: x,
          y1: y,
          x2: x + DX[outDir] * 0.5,
          y2: y + DY[outDir] * 0.5,
          color,
        })
        queue.push({ x: x + DX[outDir], y: y + DY[outDir], dir: outDir, color })
      }
      continue
    }

    if (piece.kind === 'mirror2') {
      const outDir = reflectDoubleMirror(dir, piece.rot)
      segments.push({
        x1: x,
        y1: y,
        x2: x + DX[outDir] * 0.5,
        y2: y + DY[outDir] * 0.5,
        color,
      })
      queue.push({ x: x + DX[outDir], y: y + DY[outDir], dir: outDir, color })
      continue
    }

    if (piece.kind === 'splitter') {
      const refDir = reflectDoubleMirror(dir, piece.rot)
      const outs: Dir[] = [dir, refDir]
      for (const outDir of outs) {
        segments.push({
          x1: x,
          y1: y,
          x2: x + DX[outDir] * 0.5,
          y2: y + DY[outDir] * 0.5,
          color,
        })
        queue.push({ x: x + DX[outDir], y: y + DY[outDir], dir: outDir, color })
      }
    }
  }

  return {
    segments,
    hitTargetIds,
    wrongTargetIds,
    totalTargets,
    allTargetsHit: totalTargets > 0 && hitTargetIds.size === totalTargets,
    loopDetected,
    emptyBeamCells,
  }
}

export function createInitialPieces(level: LaserLevel): BoardPiece[] {
  return level.fixedPieces.map((p) => ({ ...p, fixed: true }))
}

function itemKey(item: InventoryItem): string {
  return `${item.kind}:${item.color ?? ''}`
}

function rotationsForKind(kind: InventoryItem['kind']): readonly Dir[] {
  if (kind === 'filter') return [0]
  if (kind === 'mirror2' || kind === 'splitter') return [0, 1]
  return [0, 1, 2, 3]
}

export function solveLaserMaze(
  level: LaserLevel,
  currentPieces: readonly BoardPiece[] = createInitialPieces(level),
  remainingInventory: readonly InventoryItem[] = level.inventory,
  maxNodes = 40000,
): LaserPlacement[] | null {
  const pieces: BoardPiece[] = [...currentPieces]
  const inv: InventoryItem[] = [...remainingInventory]
  const placements: LaserPlacement[] = []
  let nodes = 0

  function dfs(): boolean {
    if (++nodes > maxNodes) return false
    const trace = traceLasers(pieces)
    if (trace.allTargetsHit) return true
    if (inv.length === 0) return false
    if (trace.emptyBeamCells.length === 0) return false

    const triedItems = new Set<string>()
    for (let i = 0; i < inv.length; i++) {
      const item = inv[i]
      const ik = itemKey(item)
      if (triedItems.has(ik)) continue
      triedItems.add(ik)

      inv.splice(i, 1)
      const rots = rotationsForKind(item.kind)

      for (const cell of trace.emptyBeamCells) {
        for (const rot of rots) {
          const placed: BoardPiece = {
            id: `sol-${placements.length}`,
            kind: item.kind,
            color: item.color,
            x: cell.x,
            y: cell.y,
            rot,
            fixed: false,
            rotatable: item.kind !== 'filter',
          }
          pieces.push(placed)
          placements.push({
            kind: item.kind,
            color: item.color,
            x: cell.x,
            y: cell.y,
            rot,
          })

          if (dfs()) return true

          placements.pop()
          pieces.pop()
        }
      }

      inv.splice(i, 0, item)
    }

    return false
  }

  return dfs() ? placements : null
}

export function getHint(
  level: LaserLevel,
  currentPieces: readonly BoardPiece[],
  remainingInventory: readonly InventoryItem[],
): LaserPlacement | null {
  const fromCur = solveLaserMaze(level, currentPieces, remainingInventory, 25000)
  if (fromCur && fromCur.length > 0) return fromCur[0]

  const fromClean = solveLaserMaze(level)
  if (!fromClean) return null
  const missing = fromClean.find(
    (p) =>
      !currentPieces.some(
        (cp) =>
          !cp.fixed &&
          cp.kind === p.kind &&
          cp.color === p.color &&
          cp.x === p.x &&
          cp.y === p.y &&
          (p.kind === 'filter' ||
            (p.kind === 'mirror2' || p.kind === 'splitter'
              ? cp.rot % 2 === p.rot % 2
              : cp.rot === p.rot)),
      ),
  )
  return missing ?? fromClean[0] ?? null
}

export function getDailyLevelIndex(seed: number): number {
  const rng = mulberry32(seed)
  return Math.floor(rng() * LASER_LEVELS.length)
}

export const LASER_LEVELS: readonly LaserLevel[] = [
  // 1 — Kolay: İlk Yansıma
  {
    id: 1,
    name: 'İlk Yansıma',
    difficulty: 'kolay',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red' },
      { id: 'T1', kind: 'target', x: 3, y: 0, rot: 2, color: 'red' }, // open S
    ],
    inventory: [{ kind: 'mirror1' }],
  },
  // 2 — Kolay: Engel Arkası
  {
    id: 2,
    name: 'Engel Arkası',
    difficulty: 'kolay',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 4, rot: 1, color: 'red' },
      { id: 'W1', kind: 'wall', x: 2, y: 4, rot: 0 },
      { id: 'T1', kind: 'target', x: 4, y: 1, rot: 3, color: 'red' }, // open W
    ],
    inventory: [{ kind: 'mirror1' }, { kind: 'mirror1' }],
  },
  // 3 — Kolay: Mavi Filtre
  {
    id: 3,
    name: 'Mavi Filtre',
    difficulty: 'kolay',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 0, rot: 1, color: 'red' },
      { id: 'W1', kind: 'wall', x: 2, y: 2, rot: 0 },
      { id: 'T1', kind: 'target', x: 4, y: 4, rot: 0, color: 'blue' }, // open N, blue!
    ],
    inventory: [{ kind: 'mirror1' }, { kind: 'filter', color: 'blue' }],
  },
  // 4 — Kolay: Çift Hedef
  {
    id: 4,
    name: 'Çift Hedef',
    difficulty: 'kolay',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red' },
      { id: 'T1', kind: 'target', x: 4, y: 2, rot: 3, color: 'red' }, // open W
      { id: 'T2', kind: 'target', x: 2, y: 4, rot: 0, color: 'red' }, // open N
    ],
    inventory: [{ kind: 'splitter' }],
  },
  // 5 — Orta: Yeşil Dal
  {
    id: 5,
    name: 'Yeşil Dal',
    difficulty: 'orta',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 1, rot: 1, color: 'red' },
      { id: 'T1', kind: 'target', x: 4, y: 1, rot: 3, color: 'red' }, // straight red
      { id: 'T2', kind: 'target', x: 2, y: 4, rot: 0, color: 'green' }, // split S -> green filter -> T2
    ],
    inventory: [{ kind: 'splitter' }, { kind: 'filter', color: 'green' }],
  },
  // 6 — Orta: Zikzak Koridor
  {
    id: 6,
    name: 'Zikzak Koridor',
    difficulty: 'orta',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 0, rot: 2, color: 'blue' }, // shoots S
      { id: 'W1', kind: 'wall', x: 1, y: 2, rot: 0 },
      { id: 'W2', kind: 'wall', x: 3, y: 1, rot: 0 },
      { id: 'T1', kind: 'target', x: 4, y: 0, rot: 2, color: 'blue' }, // open S
    ],
    inventory: [{ kind: 'mirror1' }, { kind: 'mirror1' }],
  },
  // 7 — Orta: İki Yönlü Ayna
  {
    id: 7,
    name: 'İki Yönlü Ayna',
    difficulty: 'orta',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red' },
      { id: 'W1', kind: 'wall', x: 2, y: 0, rot: 0 },
      { id: 'T1', kind: 'target', x: 2, y: 4, rot: 0, color: 'red' }, // open N
      { id: 'T2', kind: 'target', x: 4, y: 0, rot: 2, color: 'red' }, // open S
    ],
    inventory: [{ kind: 'splitter' }, { kind: 'mirror1' }],
  },
  // 8 — Orta: Prizma Çatalı
  {
    id: 8,
    name: 'Prizma Çatalı',
    difficulty: 'orta',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 2, y: 4, rot: 0, color: 'red' }, // shoots N
      { id: 'W1', kind: 'wall', x: 2, y: 0, rot: 0 },
      { id: 'T1', kind: 'target', x: 0, y: 1, rot: 1, color: 'blue' }, // open E
      { id: 'T2', kind: 'target', x: 4, y: 2, rot: 3, color: 'green' }, // open W
    ],
    inventory: [
      { kind: 'splitter' },
      { kind: 'mirror1' },
      { kind: 'filter', color: 'blue' },
      { kind: 'filter', color: 'green' },
    ],
  },
  // 9 — Zor: Üçlü Kesişim
  {
    id: 9,
    name: 'Üçlü Kesişim',
    difficulty: 'zor',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red' },
      { id: 'T1', kind: 'target', x: 2, y: 0, rot: 2, color: 'red' }, // open S
      { id: 'T2', kind: 'target', x: 4, y: 2, rot: 3, color: 'red' }, // open W
      { id: 'T3', kind: 'target', x: 3, y: 4, rot: 0, color: 'red' }, // open N
    ],
    inventory: [{ kind: 'splitter' }, { kind: 'splitter' }],
  },
  // 10 — Zor: Çift Yüzlü Çarpışma
  {
    id: 10,
    name: 'Çift Yüzlü Çarpışma',
    difficulty: 'zor',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 1, rot: 1, color: 'green' },
      { id: 'W1', kind: 'wall', x: 4, y: 1, rot: 0 },
      { id: 'T1', kind: 'target', x: 2, y: 4, rot: 0, color: 'green' }, // open N
      { id: 'T2', kind: 'target', x: 0, y: 3, rot: 1, color: 'green' }, // open E
    ],
    inventory: [{ kind: 'mirror2' }, { kind: 'splitter' }, { kind: 'mirror1' }],
  },
  // 11 — Zor: Üç Renkli Spektrum
  {
    id: 11,
    name: 'Üç Renkli Spektrum',
    difficulty: 'zor',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red' },
      { id: 'T1', kind: 'target', x: 4, y: 2, rot: 3, color: 'red' }, // open W (red)
      { id: 'T2', kind: 'target', x: 1, y: 0, rot: 2, color: 'blue' }, // open S (blue)
      { id: 'T3', kind: 'target', x: 3, y: 4, rot: 0, color: 'green' }, // open N (green)
    ],
    inventory: [
      { kind: 'splitter' },
      { kind: 'splitter' },
      { kind: 'filter', color: 'blue' },
      { kind: 'filter', color: 'green' },
    ],
  },
  // 12 — Zor: Büyük Optik Oda
  {
    id: 12,
    name: 'Büyük Optik Oda',
    difficulty: 'zor',
    fixedPieces: [
      { id: 'L', kind: 'laser', x: 0, y: 4, rot: 0, color: 'red' }, // shoots N
      { id: 'W1', kind: 'wall', x: 2, y: 2, rot: 0 },
      { id: 'W2', kind: 'wall', x: 4, y: 1, rot: 0 },
      { id: 'T1', kind: 'target', x: 4, y: 0, rot: 3, color: 'blue' }, // open W (blue)
      { id: 'T2', kind: 'target', x: 4, y: 3, rot: 3, color: 'green' }, // open W (green)
      { id: 'T3', kind: 'target', x: 1, y: 4, rot: 0, color: 'red' }, // open N (red)
    ],
    inventory: [
      { kind: 'splitter' },
      { kind: 'splitter' },
      { kind: 'mirror1' },
      { kind: 'filter', color: 'blue' },
      { kind: 'filter', color: 'green' },
    ],
  },
]

export function calculateLaserScore(placedCount: number): number {
  return 500 + Math.max(0, placedCount) * 140
}

