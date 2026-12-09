import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'
import {
  allPolyominoOrientations,
  flipCellsX,
  normalizeCells,
  rotateCells90,
} from '../../core/geometry'
import type { Cell2D } from '../../core/geometry'

export const BOARD_ROWS = 5

export type PentominoId =
  | 'F'
  | 'I'
  | 'L'
  | 'N'
  | 'P'
  | 'T'
  | 'U'
  | 'V'
  | 'W'
  | 'X'
  | 'Y'
  | 'Z'

export interface PentominoDef {
  id: PentominoId
  cells: readonly Cell2D[]
  color: string
  stroke: string
  patternId: string
}

export const PENTOMINOES: Record<PentominoId, PentominoDef> = {
  F: {
    id: 'F',
    cells: normalizeCells([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ]),
    color: '#DB6858',
    stroke: '#6E251B',
    patternId: 'pat-coral',
  },
  I: {
    id: 'I',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 3 },
      { x: 0, y: 4 },
    ]),
    color: '#56B4E9',
    stroke: '#19547A',
    patternId: 'pat-sky',
  },
  L: {
    id: 'L',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 3 },
      { x: 1, y: 3 },
    ]),
    color: '#E69F00',
    stroke: '#754F00',
    patternId: 'pat-amber',
  },
  N: {
    id: 'N',
    cells: normalizeCells([
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 3 },
    ]),
    color: '#009E73',
    stroke: '#004D38',
    patternId: 'pat-jade',
  },
  P: {
    id: 'P',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
    ]),
    color: '#CC79A7',
    stroke: '#6B2C50',
    patternId: 'pat-rose',
  },
  T: {
    id: 'T',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ]),
    color: '#F3E8D0',
    stroke: '#7D6A4E',
    patternId: 'pat-ivory',
  },
  U: {
    id: 'U',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ]),
    color: '#CBA675',
    stroke: '#5B4021',
    patternId: 'pat-amber',
  },
  V: {
    id: 'V',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ]),
    color: '#4CE0B3',
    stroke: '#005A40',
    patternId: 'pat-jade',
  },
  W: {
    id: 'W',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ]),
    color: '#F29487',
    stroke: '#7A2D22',
    patternId: 'pat-coral',
  },
  X: {
    id: 'X',
    cells: normalizeCells([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ]),
    color: '#80C8F2',
    stroke: '#1B5A80',
    patternId: 'pat-sky',
  },
  Y: {
    id: 'Y',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 3 },
    ]),
    color: '#E9B2D0',
    stroke: '#6B2C50',
    patternId: 'pat-rose',
  },
  Z: {
    id: 'Z',
    cells: normalizeCells([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ]),
    color: '#FFD066',
    stroke: '#754F00',
    patternId: 'pat-ivory',
  },
}

export const ALL_PENTOMINO_IDS: readonly PentominoId[] = [
  'F',
  'I',
  'L',
  'N',
  'P',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
]

export interface PlacedPiece {
  id: PentominoId
  cells: readonly Cell2D[] // Absolute board coordinates
}

export interface KataminoLevel {
  id: number
  name: string
  cols: number // N in N x 5 (3..7)
  difficulty: Difficulty
  pieces: readonly PentominoId[]
}

export type KataminoHint =
  | { kind: 'place'; piece: PlacedPiece }
  | { kind: 'remove'; pieceId: PentominoId }

export function rotateShape(cells: readonly Cell2D[]): Cell2D[] {
  return rotateCells90(cells)
}

export function flipShape(cells: readonly Cell2D[]): Cell2D[] {
  return flipCellsX(cells)
}

export function getShapeBounds(cells: readonly Cell2D[]): { w: number; h: number } {
  const maxX = Math.max(...cells.map((c) => c.x))
  const maxY = Math.max(...cells.map((c) => c.y))
  return { w: maxX + 1, h: maxY + 1 }
}

export function anchorShapeAt(
  shapeCells: readonly Cell2D[],
  targetX: number,
  targetY: number,
): Cell2D[] {
  const { w, h } = getShapeBounds(shapeCells)
  const ox = Math.floor((w - 1) / 2)
  const oy = Math.floor((h - 1) / 2)
  return shapeCells.map((c) => ({ x: c.x - ox + targetX, y: c.y - oy + targetY }))
}

export function buildBoardGrid(
  cols: number,
  placed: readonly PlacedPiece[],
): (PentominoId | null)[][] {
  const grid: (PentominoId | null)[][] = Array.from({ length: BOARD_ROWS }, () =>
    Array<PentominoId | null>(cols).fill(null),
  )
  for (const p of placed) {
    for (const c of p.cells) {
      if (c.y >= 0 && c.y < BOARD_ROWS && c.x >= 0 && c.x < cols) {
        grid[c.y][c.x] = p.id
      }
    }
  }
  return grid
}

export function checkPlacement(
  cols: number,
  placed: readonly PlacedPiece[],
  candidateCells: readonly Cell2D[],
  ignoreId?: PentominoId,
): { valid: boolean; reason?: 'bounds' | 'overlap'; conflictCells: Cell2D[] } {
  const occupied = new Set<string>()
  for (const p of placed) {
    if (p.id === ignoreId) continue
    for (const c of p.cells) {
      occupied.add(`${c.x},${c.y}`)
    }
  }

  let outOfBounds = false
  const conflictCells: Cell2D[] = []
  for (const c of candidateCells) {
    if (c.x < 0 || c.x >= cols || c.y < 0 || c.y >= BOARD_ROWS) {
      outOfBounds = true
      conflictCells.push(c)
    } else if (occupied.has(`${c.x},${c.y}`)) {
      conflictCells.push(c)
    }
  }

  if (outOfBounds) return { valid: false, reason: 'bounds', conflictCells }
  if (conflictCells.length > 0) return { valid: false, reason: 'overlap', conflictCells }
  return { valid: true, conflictCells: [] }
}

export function isSolved(level: KataminoLevel, placed: readonly PlacedPiece[]): boolean {
  if (placed.length !== level.pieces.length) return false
  const seen = new Set<string>()
  for (const p of placed) {
    for (const c of p.cells) {
      if (c.x < 0 || c.x >= level.cols || c.y < 0 || c.y >= BOARD_ROWS) return false
      const key = `${c.x},${c.y}`
      if (seen.has(key)) return false
      seen.add(key)
    }
  }
  return seen.size === level.cols * BOARD_ROWS
}

// Precompute unique orientations for all 12 pentominoes
const ORIENTATIONS_CACHE: Record<PentominoId, readonly Cell2D[][]> = {
  F: allPolyominoOrientations(PENTOMINOES.F.cells),
  I: allPolyominoOrientations(PENTOMINOES.I.cells),
  L: allPolyominoOrientations(PENTOMINOES.L.cells),
  N: allPolyominoOrientations(PENTOMINOES.N.cells),
  P: allPolyominoOrientations(PENTOMINOES.P.cells),
  T: allPolyominoOrientations(PENTOMINOES.T.cells),
  U: allPolyominoOrientations(PENTOMINOES.U.cells),
  V: allPolyominoOrientations(PENTOMINOES.V.cells),
  W: allPolyominoOrientations(PENTOMINOES.W.cells),
  X: allPolyominoOrientations(PENTOMINOES.X.cells),
  Y: allPolyominoOrientations(PENTOMINOES.Y.cells),
  Z: allPolyominoOrientations(PENTOMINOES.Z.cells),
}

function hasInvalidIsland(grid: Uint8Array, cols: number): boolean {
  const total = cols * BOARD_ROWS
  const seen = new Uint8Array(total)
  const stack = new Int32Array(total)

  for (let i = 0; i < total; i++) {
    if (grid[i] !== 0 || seen[i] !== 0) continue
    let sp = 0
    stack[sp++] = i
    seen[i] = 1
    let size = 0

    while (sp > 0) {
      const cur = stack[--sp]
      size++
      const cx = cur % cols
      const cy = (cur - cx) / cols

      if (cx > 0) {
        const n = cur - 1
        if (grid[n] === 0 && seen[n] === 0) {
          seen[n] = 1
          stack[sp++] = n
        }
      }
      if (cx + 1 < cols) {
        const n = cur + 1
        if (grid[n] === 0 && seen[n] === 0) {
          seen[n] = 1
          stack[sp++] = n
        }
      }
      if (cy > 0) {
        const n = cur - cols
        if (grid[n] === 0 && seen[n] === 0) {
          seen[n] = 1
          stack[sp++] = n
        }
      }
      if (cy + 1 < BOARD_ROWS) {
        const n = cur + cols
        if (grid[n] === 0 && seen[n] === 0) {
          seen[n] = 1
          stack[sp++] = n
        }
      }
    }

    if (size % 5 !== 0) return true
  }
  return false
}

export function solveKatamino(
  cols: number,
  remainingPieces: readonly PentominoId[],
  placedSoFar: readonly PlacedPiece[] = [],
): PlacedPiece[] | null {
  const total = cols * BOARD_ROWS
  const grid = new Uint8Array(total)
  for (const p of placedSoFar) {
    for (const c of p.cells) {
      if (c.x < 0 || c.x >= cols || c.y < 0 || c.y >= BOARD_ROWS) return null
      const idx = c.y * cols + c.x
      if (grid[idx] !== 0) return null
      grid[idx] = 1
    }
  }

  if (hasInvalidIsland(grid, cols)) return null

  const used = new Uint8Array(remainingPieces.length)
  const solution: PlacedPiece[] = []

  function backtrack(placedCount: number): boolean {
    if (placedCount === remainingPieces.length) return true

    // Find first empty cell in row-major order
    let firstEmpty = -1
    for (let i = 0; i < total; i++) {
      if (grid[i] === 0) {
        firstEmpty = i
        break
      }
    }
    if (firstEmpty === -1) return false
    const ex = firstEmpty % cols
    const ey = (firstEmpty - ex) / cols

    for (let pi = 0; pi < remainingPieces.length; pi++) {
      if (used[pi] !== 0) continue
      const pid = remainingPieces[pi]
      const orientations = ORIENTATIONS_CACHE[pid]

      for (let oi = 0; oi < orientations.length; oi++) {
        const shape = orientations[oi]
        // Since firstEmpty is the first empty cell in row-major order,
        // shape[0] (sorted by y then x) MUST align with (ex, ey).
        const dx = ex - shape[0].x
        const dy = ey - shape[0].y

        let fits = true
        const absCells: Cell2D[] = []
        for (let k = 0; k < 5; k++) {
          const nx = shape[k].x + dx
          const ny = shape[k].y + dy
          if (nx < 0 || nx >= cols || ny < 0 || ny >= BOARD_ROWS || grid[ny * cols + nx] !== 0) {
            fits = false
            break
          }
          absCells.push({ x: nx, y: ny })
        }
        if (!fits) continue

        for (let k = 0; k < 5; k++) {
          grid[absCells[k].y * cols + absCells[k].x] = 1
        }
        used[pi] = 1

        if (!hasInvalidIsland(grid, cols)) {
          solution.push({ id: pid, cells: absCells })
          if (backtrack(placedCount + 1)) return true
          solution.pop()
        }

        used[pi] = 0
        for (let k = 0; k < 5; k++) {
          grid[absCells[k].y * cols + absCells[k].x] = 0
        }
      }
    }

    return false
  }

  if (backtrack(0)) {
    return solution
  }
  return null
}

export function getHint(
  level: KataminoLevel,
  placed: readonly PlacedPiece[],
): KataminoHint | null {
  const placedIds = new Set(placed.map((p) => p.id))
  const remaining = level.pieces.filter((id) => !placedIds.has(id))
  if (remaining.length === 0) return null

  const sol = solveKatamino(level.cols, remaining, placed)
  if (sol && sol.length > 0) {
    return { kind: 'place', piece: sol[0] }
  }

  // Current placements led to a dead end — recommend removing the most recently placed piece
  if (placed.length > 0) {
    return { kind: 'remove', pieceId: placed[placed.length - 1].id }
  }
  return null
}

export function getDailyLevelIndex(seed: number): number {
  const rng = mulberry32(seed)
  return Math.floor(rng() * KATAMINO_LEVELS.length)
}

export const KATAMINO_LEVELS: readonly KataminoLevel[] = [
  // N = 3 (3x5 = 15 kare, Kolay)
  { id: 1, name: 'Ahşap Başlangıç', cols: 3, difficulty: 'kolay', pieces: ['P', 'U', 'Y'] },
  { id: 2, name: 'Üçlü Uyum', cols: 3, difficulty: 'kolay', pieces: ['L', 'P', 'V'] },
  { id: 3, name: 'Köşe Kilidi', cols: 3, difficulty: 'kolay', pieces: ['F', 'P', 'U'] },

  // N = 4 (4x5 = 20 kare, Kolay / Orta)
  { id: 4, name: 'Dörtlü Blok', cols: 4, difficulty: 'kolay', pieces: ['L', 'N', 'P', 'U'] },
  { id: 5, name: 'Dikey Denge', cols: 4, difficulty: 'kolay', pieces: ['I', 'L', 'T', 'Y'] },
  { id: 6, name: 'Kıvrımlı Avlu', cols: 4, difficulty: 'orta', pieces: ['F', 'I', 'P', 'U'] },

  // N = 5 (5x5 = 25 kare, Orta)
  { id: 7, name: 'Beşli Kare', cols: 5, difficulty: 'orta', pieces: ['I', 'L', 'N', 'P', 'U'] },
  { id: 8, name: 'Zikzak Denge', cols: 5, difficulty: 'orta', pieces: ['F', 'L', 'U', 'Y', 'Z'] },
  { id: 9, name: 'Merdiven Kare', cols: 5, difficulty: 'orta', pieces: ['L', 'N', 'P', 'W', 'Y'] },

  // N = 6 (6x5 = 30 kare, Orta / Zor)
  { id: 10, name: 'Altılı Atölye', cols: 6, difficulty: 'orta', pieces: ['I', 'L', 'P', 'V', 'W', 'Y'] },
  { id: 11, name: 'Yıldız Merkezi', cols: 6, difficulty: 'zor', pieces: ['L', 'N', 'P', 'U', 'V', 'X'] },
  { id: 12, name: 'Simetri Sınavı', cols: 6, difficulty: 'zor', pieces: ['F', 'I', 'P', 'T', 'V', 'Z'] },

  // N = 7 (7x5 = 35 kare, Zor)
  { id: 13, name: 'Yedili Kule', cols: 7, difficulty: 'zor', pieces: ['I', 'L', 'N', 'P', 'T', 'U', 'V'] },
  { id: 14, name: 'Usta Marangoz', cols: 7, difficulty: 'zor', pieces: ['F', 'I', 'P', 'U', 'V', 'W', 'Z'] },
  { id: 15, name: 'Büyük Dikdörtgen', cols: 7, difficulty: 'zor', pieces: ['L', 'P', 'T', 'V', 'W', 'Y', 'Z'] },
]
