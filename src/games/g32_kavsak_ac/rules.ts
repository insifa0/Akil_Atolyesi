import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'

export const GRID_SIZE = 6
export const EXIT_ROW = 2

export type Axis = 'h' | 'v'
export type BlockRole = 'target' | 'key' | 'blocker'

export interface BlockDef {
  id: string
  role: BlockRole
  axis: Axis
  len: 2 | 3
  x: number
  y: number
  colorIndex: number
}

export interface SensorDef {
  keyBlockId: string
  x: number
  y: number
}

export interface KavsakLevel {
  id: number
  name: string
  difficulty: Difficulty
  par: number
  blocks: readonly BlockDef[]
  sensors: readonly SensorDef[]
}

export interface KavsakState {
  levelId: number
  positions: readonly number[]
  moves: number
}

export interface KavsakMove {
  blockIndex: number
  toPos: number
}

export interface SolveResult {
  solvable: boolean
  minMoves: number
  moves: KavsakMove[]
}

export function getInitialPositions(level: KavsakLevel): number[] {
  return level.blocks.map((b) => (b.axis === 'h' ? b.x : b.y))
}

export function createInitialState(level: KavsakLevel): KavsakState {
  return {
    levelId: level.id,
    positions: getInitialPositions(level),
    moves: 0,
  }
}

export function getBlockCoords(
  block: BlockDef,
  pos: number,
): { x: number; y: number; w: number; h: number } {
  if (block.axis === 'h') {
    return { x: pos, y: block.y, w: block.len, h: 1 }
  }
  return { x: block.x, y: pos, w: 1, h: block.len }
}

export function buildOccupancyGrid(
  level: KavsakLevel,
  positions: readonly number[],
): number[][] {
  const grid: number[][] = Array.from({ length: GRID_SIZE }, () =>
    Array<number>(GRID_SIZE).fill(-1),
  )
  for (let i = 0; i < level.blocks.length; i++) {
    const b = level.blocks[i]
    const pos = positions[i]
    if (b.axis === 'h') {
      for (let k = 0; k < b.len; k++) {
        grid[b.y][pos + k] = i
      }
    } else {
      for (let k = 0; k < b.len; k++) {
        grid[pos + k][b.x] = i
      }
    }
  }
  return grid
}

export function isBlockCoveringCell(
  block: BlockDef,
  pos: number,
  cx: number,
  cy: number,
): boolean {
  if (block.axis === 'h') {
    return block.y === cy && cx >= pos && cx < pos + block.len
  }
  return block.x === cx && cy >= pos && cy < pos + block.len
}

export function isSensorActive(
  level: KavsakLevel,
  positions: readonly number[],
  sensor: SensorDef,
): boolean {
  const idx = level.blocks.findIndex((b) => b.id === sensor.keyBlockId)
  if (idx < 0) return false
  return isBlockCoveringCell(level.blocks[idx], positions[idx], sensor.x, sensor.y)
}

export function isBarrierOpen(
  level: KavsakLevel,
  positions: readonly number[],
): boolean {
  if (level.sensors.length === 0) return true
  return level.sensors.every((s) => isSensorActive(level, positions, s))
}

export function isWon(level: KavsakLevel, positions: readonly number[]): boolean {
  if (!isBarrierOpen(level, positions)) return false
  const targetIdx = level.blocks.findIndex((b) => b.role === 'target')
  if (targetIdx < 0) return false
  const target = level.blocks[targetIdx]
  return positions[targetIdx] + target.len === GRID_SIZE
}

export function getValidRange(
  level: KavsakLevel,
  positions: readonly number[],
  blockIndex: number,
): { min: number; max: number } {
  const grid = buildOccupancyGrid(level, positions)
  const b = level.blocks[blockIndex]
  const pos = positions[blockIndex]
  let min = pos
  let max = pos

  if (b.axis === 'h') {
    while (min > 0 && grid[b.y][min - 1] === -1) {
      min--
    }
    while (max + b.len < GRID_SIZE && grid[b.y][max + b.len] === -1) {
      max++
    }
  } else {
    while (min > 0 && grid[min - 1][b.x] === -1) {
      min--
    }
    while (max + b.len < GRID_SIZE && grid[max + b.len][b.x] === -1) {
      max++
    }
  }
  return { min, max }
}

export function applyMove(
  state: KavsakState,
  level: KavsakLevel,
  move: KavsakMove,
): KavsakState | null {
  if (move.blockIndex < 0 || move.blockIndex >= level.blocks.length) return null
  const cur = state.positions[move.blockIndex]
  if (move.toPos === cur) return null
  const range = getValidRange(level, state.positions, move.blockIndex)
  if (move.toPos < range.min || move.toPos > range.max) return null
  const nextPos = [...state.positions]
  nextPos[move.blockIndex] = move.toPos
  return {
    levelId: state.levelId,
    positions: nextPos,
    moves: state.moves + 1,
  }
}

export function encodePositions(positions: readonly number[]): string {
  return positions.join(',')
}

export function solveKavsak(
  level: KavsakLevel,
  startPositions: readonly number[] = getInitialPositions(level),
  maxStates = 80000,
): SolveResult {
  if (isWon(level, startPositions)) {
    return { solvable: true, minMoves: 0, moves: [] }
  }

  const startKey = encodePositions(startPositions)
  const visited = new Set<string>([startKey])
  const queuePos: (readonly number[])[] = [startPositions]
  const parentIdx: number[] = [-1]
  const moveTaken: (KavsakMove | null)[] = [null]

  let head = 0
  while (head < queuePos.length && visited.size < maxStates) {
    const curPos = queuePos[head]
    const grid = buildOccupancyGrid(level, curPos)

    for (let i = 0; i < level.blocks.length; i++) {
      const b = level.blocks[i]
      const pos = curPos[i]

      if (b.axis === 'h') {
        for (let np = pos - 1; np >= 0 && grid[b.y][np] === -1; np--) {
          const nextPos = [...curPos]
          nextPos[i] = np
          const key = encodePositions(nextPos)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queuePos.length
            queuePos.push(nextPos)
            parentIdx.push(head)
            moveTaken.push({ blockIndex: i, toPos: np })
            if (isWon(level, nextPos)) {
              return reconstructPath(idx, parentIdx, moveTaken)
            }
          }
        }
        for (let np = pos + 1; np + b.len <= GRID_SIZE && grid[b.y][np + b.len - 1] === -1; np++) {
          const nextPos = [...curPos]
          nextPos[i] = np
          const key = encodePositions(nextPos)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queuePos.length
            queuePos.push(nextPos)
            parentIdx.push(head)
            moveTaken.push({ blockIndex: i, toPos: np })
            if (isWon(level, nextPos)) {
              return reconstructPath(idx, parentIdx, moveTaken)
            }
          }
        }
      } else {
        for (let np = pos - 1; np >= 0 && grid[np][b.x] === -1; np--) {
          const nextPos = [...curPos]
          nextPos[i] = np
          const key = encodePositions(nextPos)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queuePos.length
            queuePos.push(nextPos)
            parentIdx.push(head)
            moveTaken.push({ blockIndex: i, toPos: np })
            if (isWon(level, nextPos)) {
              return reconstructPath(idx, parentIdx, moveTaken)
            }
          }
        }
        for (let np = pos + 1; np + b.len <= GRID_SIZE && grid[np + b.len - 1][b.x] === -1; np++) {
          const nextPos = [...curPos]
          nextPos[i] = np
          const key = encodePositions(nextPos)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queuePos.length
            queuePos.push(nextPos)
            parentIdx.push(head)
            moveTaken.push({ blockIndex: i, toPos: np })
            if (isWon(level, nextPos)) {
              return reconstructPath(idx, parentIdx, moveTaken)
            }
          }
        }
      }
    }
    head++
  }

  return { solvable: false, minMoves: -1, moves: [] }
}

function reconstructPath(
  goalIdx: number,
  parentIdx: number[],
  moveTaken: (KavsakMove | null)[],
): SolveResult {
  const moves: KavsakMove[] = []
  let cur = goalIdx
  while (cur > 0) {
    const m = moveTaken[cur]
    if (m) moves.push(m)
    cur = parentIdx[cur]
  }
  moves.reverse()
  return { solvable: true, minMoves: moves.length, moves }
}

export function getHint(
  level: KavsakLevel,
  positions: readonly number[],
): KavsakMove | null {
  const res = solveKavsak(level, positions, 80000)
  if (!res.solvable || res.moves.length === 0) return null
  return res.moves[0]
}

export function getDailyLevelIndex(seed: number): number {
  const rng = mulberry32(seed)
  return Math.floor(rng() * KAVSAK_LEVELS.length)
}

export const KAVSAK_LEVELS: readonly KavsakLevel[] = [
  // 1 — Kolay: İlk Sensör (par 4)
  {
    id: 1,
    name: 'İlk Sensör',
    difficulty: 'kolay',
    par: 4,
    sensors: [{ keyBlockId: 'K', x: 4, y: 4 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 0, y: 4, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 2, y: 2, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 2, x: 3, y: 3, colorIndex: 4 },
    ],
  },
  // 2 — Kolay: Kapı Kilidi (par 5)
  {
    id: 2,
    name: 'Kapı Kilidi',
    difficulty: 'kolay',
    par: 5,
    sensors: [{ keyBlockId: 'K', x: 5, y: 4 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 1, y: 4, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 2, x: 4, y: 3, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'h', len: 2, x: 3, y: 0, colorIndex: 5 },
    ],
  },
  // 3 — Kolay: Sensör Köprüsü (par 5)
  {
    id: 3,
    name: 'Sensör Köprüsü',
    difficulty: 'kolay',
    par: 5,
    sensors: [{ keyBlockId: 'K', x: 0, y: 0 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 3, y: 0, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 2, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'h', len: 2, x: 0, y: 1, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 3, x: 0, y: 3, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'v', len: 2, x: 5, y: 0, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'v', len: 2, x: 4, y: 3, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'h', len: 2, x: 2, y: 5, colorIndex: 5 },
    ],
  },
  // 4 — Kolay: Kavşak Geçidi (par 7)
  {
    id: 4,
    name: 'Kavşak Geçidi',
    difficulty: 'kolay',
    par: 7,
    sensors: [{ keyBlockId: 'K', x: 4, y: 0 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 3, x: 2, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 2, x: 4, y: 1, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'h', len: 3, x: 1, y: 3, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'h', len: 2, x: 4, y: 4, colorIndex: 3 },
    ],
  },
  // 5 — Orta: Kilitli Darboğaz (par 7)
  {
    id: 5,
    name: 'Kilitli Darboğaz',
    difficulty: 'orta',
    par: 7,
    sensors: [{ keyBlockId: 'K', x: 5, y: 5 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 3, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'h', len: 3, x: 3, y: 0, colorIndex: 4 },
    ],
  },
  // 6 — Orta: Dikey Anahtar (par 8)
  {
    id: 6,
    name: 'Dikey Anahtar',
    difficulty: 'orta',
    par: 8,
    sensors: [{ keyBlockId: 'K', x: 0, y: 5 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'h', len: 3, x: 2, y: 4, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 0 },
    ],
  },
  // 7 — Orta: Büyük Bariyer (par 8)
  {
    id: 7,
    name: 'Büyük Bariyer',
    difficulty: 'orta',
    par: 8,
    sensors: [{ keyBlockId: 'K', x: 5, y: 5 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 3, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'h', len: 3, x: 2, y: 0, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 2, x: 3, y: 1, colorIndex: 5 },
      { id: 'E', role: 'blocker', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 5 },
      { id: 'H', role: 'blocker', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 0 },
      { id: 'I', role: 'blocker', axis: 'h', len: 2, x: 2, y: 3, colorIndex: 3 },
      { id: 'J', role: 'blocker', axis: 'h', len: 2, x: 1, y: 1, colorIndex: 4 },
    ],
  },
  // 8 — Orta: Çapraz Bariyer (par 9)
  {
    id: 8,
    name: 'Çapraz Bariyer',
    difficulty: 'orta',
    par: 9,
    sensors: [{ keyBlockId: 'K', x: 1, y: 5 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'v', len: 2, x: 1, y: 0, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 2, y: 1, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 3, x: 3, y: 2, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 2, x: 2, y: 0, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'h', len: 2, x: 4, y: 1, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'h', len: 2, x: 1, y: 4, colorIndex: 5 },
    ],
  },
  // 9 — Zor: Çift Sensör (par 10)
  {
    id: 9,
    name: 'Çift Sensör',
    difficulty: 'zor',
    par: 10,
    sensors: [
      { keyBlockId: 'K1', x: 4, y: 0 },
      { keyBlockId: 'K2', x: 4, y: 5 },
    ],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'K1', role: 'key', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'K2', role: 'key', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 2, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 3, x: 3, y: 2, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 2, x: 4, y: 1, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 2, x: 4, y: 3, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'h', len: 2, x: 1, y: 4, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'v', len: 2, x: 2, y: 2, colorIndex: 4 },
    ],
  },
  // 10 — Zor: Sıkışık Meydan (par 10)
  {
    id: 10,
    name: 'Sıkışık Meydan',
    difficulty: 'zor',
    par: 10,
    sensors: [{ keyBlockId: 'K', x: 5, y: 1 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 0, y: 1, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 0, y: 2, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 2, x: 2, y: 0, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 2, x: 3, y: 1, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 2, x: 3, y: 0, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'v', len: 3, x: 4, y: 1, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'h', len: 2, x: 1, y: 3, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 5 },
      { id: 'H', role: 'blocker', axis: 'h', len: 2, x: 2, y: 4, colorIndex: 0 },
      { id: 'I', role: 'blocker', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 3 },
    ],
  },
  // 11 — Zor: Kilitli Koridor (par 13)
  {
    id: 11,
    name: 'Kilitli Koridor',
    difficulty: 'zor',
    par: 13,
    sensors: [{ keyBlockId: 'K', x: 0, y: 4 }],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'K', role: 'key', axis: 'h', len: 2, x: 4, y: 4, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'h', len: 2, x: 1, y: 0, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 3, x: 2, y: 1, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'v', len: 3, x: 3, y: 0, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'h', len: 2, x: 4, y: 1, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'v', len: 2, x: 1, y: 3, colorIndex: 5 },
      { id: 'H', role: 'blocker', axis: 'h', len: 2, x: 2, y: 5, colorIndex: 0 },
      { id: 'I', role: 'blocker', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 3 },
    ],
  },
  // 12 — Zor: İki Kilitli Kavşak (par 18)
  {
    id: 12,
    name: 'İki Kilitli Kavşak',
    difficulty: 'zor',
    par: 18,
    sensors: [
      { keyBlockId: 'K1', x: 5, y: 0 },
      { keyBlockId: 'K2', x: 0, y: 5 },
    ],
    blocks: [
      { id: 'T', role: 'target', axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'K1', role: 'key', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'K2', role: 'key', axis: 'h', len: 2, x: 4, y: 5, colorIndex: 2 },
      { id: 'A', role: 'blocker', axis: 'v', len: 2, x: 0, y: 1, colorIndex: 3 },
      { id: 'B', role: 'blocker', axis: 'v', len: 2, x: 2, y: 0, colorIndex: 4 },
      { id: 'C', role: 'blocker', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 5 },
      { id: 'D', role: 'blocker', axis: 'h', len: 2, x: 4, y: 1, colorIndex: 0 },
      { id: 'E', role: 'blocker', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 3 },
      { id: 'F', role: 'blocker', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 4 },
      { id: 'G', role: 'blocker', axis: 'v', len: 2, x: 2, y: 3, colorIndex: 5 },
      { id: 'H', role: 'blocker', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 0 },
    ],
  },
]
