import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'
import {
  EXIT_ROW,
  GRID_SIZE,
  applySlideMove,
  buildOccupancyFlat,
  getInitialPiecePositions,
  getPieceRect,
  getValidSlideRange,
  isTargetAtExit,
  solveSlidingBfs,
} from '../../core/rushHour'
import type { Axis } from '../../core/rushHour'

export { EXIT_ROW, GRID_SIZE }
export type { Axis }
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
  return getInitialPiecePositions(level.blocks)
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
  return getPieceRect(block, pos)
}

export function buildOccupancyGrid(
  level: KavsakLevel,
  positions: readonly number[],
): number[][] {
  const flat = buildOccupancyFlat(level.blocks, positions)
  const grid: number[][] = []
  for (let r = 0; r < GRID_SIZE; r++) {
    const start = r * GRID_SIZE
    grid.push(Array.from(flat.subarray(start, start + GRID_SIZE)))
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
  return isTargetAtExit(level.blocks, positions, targetIdx)
}

export function getValidRange(
  level: KavsakLevel,
  positions: readonly number[],
  blockIndex: number,
): { min: number; max: number } {
  return getValidSlideRange(level.blocks, positions, blockIndex)
}

export function applyMove(
  state: KavsakState,
  level: KavsakLevel,
  move: KavsakMove,
): KavsakState | null {
  const nextPos = applySlideMove(level.blocks, state.positions, move.blockIndex, move.toPos)
  if (!nextPos) return null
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
  const res = solveSlidingBfs(
    level.blocks,
    startPositions,
    (pos) => isWon(level, pos),
    { maxStates },
  )
  return {
    solvable: res.solvable,
    minMoves: res.minMoves,
    moves: res.moves.map((m) => ({ blockIndex: m.pieceIndex, toPos: m.toPos })),
  }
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
