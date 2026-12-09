import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'

export const GRID_SIZE = 6
export const EXIT_ROW = 2

export type Axis = 'h' | 'v'

export interface VehicleDef {
  id: string
  isTarget?: boolean
  axis: Axis
  len: 2 | 3
  x: number
  y: number
  colorIndex: number
}

export interface RushLevel {
  id: number
  name: string
  difficulty: Difficulty
  par: number
  vehicles: readonly VehicleDef[]
}

export interface RushState {
  levelId: number
  positions: readonly number[]
  moves: number
}

export interface RushMove {
  vehicleIndex: number
  toPos: number
}

export interface RushSolveResult {
  solvable: boolean
  minMoves: number
  moves: RushMove[]
}

export function getInitialPositions(level: RushLevel): number[] {
  return level.vehicles.map((v) => (v.axis === 'h' ? v.x : v.y))
}

export function createInitialState(level: RushLevel): RushState {
  return {
    levelId: level.id,
    positions: getInitialPositions(level),
    moves: 0,
  }
}

export function getVehicleRect(
  v: VehicleDef,
  pos: number,
): { x: number; y: number; w: number; h: number } {
  if (v.axis === 'h') {
    return { x: pos, y: v.y, w: v.len, h: 1 }
  }
  return { x: v.x, y: pos, w: 1, h: v.len }
}

export function buildGridFlat(
  level: RushLevel,
  positions: readonly number[],
  out?: Int8Array,
): Int8Array {
  const grid = out ?? new Int8Array(GRID_SIZE * GRID_SIZE)
  grid.fill(-1)
  for (let i = 0; i < level.vehicles.length; i++) {
    const v = level.vehicles[i]
    const pos = positions[i]
    if (v.axis === 'h') {
      const rowOff = v.y * GRID_SIZE
      for (let k = 0; k < v.len; k++) {
        grid[rowOff + pos + k] = i
      }
    } else {
      for (let k = 0; k < v.len; k++) {
        grid[(pos + k) * GRID_SIZE + v.x] = i
      }
    }
  }
  return grid
}

export function isWon(level: RushLevel, positions: readonly number[]): boolean {
  const tIdx = level.vehicles.findIndex((v) => v.isTarget)
  if (tIdx < 0) return false
  return positions[tIdx] + level.vehicles[tIdx].len === GRID_SIZE
}

export function getValidRange(
  level: RushLevel,
  positions: readonly number[],
  vehicleIndex: number,
): { min: number; max: number } {
  const grid = buildGridFlat(level, positions)
  const v = level.vehicles[vehicleIndex]
  const pos = positions[vehicleIndex]
  let min = pos
  let max = pos

  if (v.axis === 'h') {
    const rowOff = v.y * GRID_SIZE
    while (min > 0 && grid[rowOff + min - 1] === -1) min--
    while (max + v.len < GRID_SIZE && grid[rowOff + max + v.len] === -1) max++
  } else {
    while (min > 0 && grid[(min - 1) * GRID_SIZE + v.x] === -1) min--
    while (max + v.len < GRID_SIZE && grid[(max + v.len) * GRID_SIZE + v.x] === -1) max++
  }
  return { min, max }
}

export function applyMove(
  state: RushState,
  level: RushLevel,
  move: RushMove,
): RushState | null {
  if (move.vehicleIndex < 0 || move.vehicleIndex >= level.vehicles.length) return null
  const cur = state.positions[move.vehicleIndex]
  if (move.toPos === cur) return null
  const range = getValidRange(level, state.positions, move.vehicleIndex)
  if (move.toPos < range.min || move.toPos > range.max) return null
  const nextPos = [...state.positions]
  nextPos[move.vehicleIndex] = move.toPos
  return {
    levelId: state.levelId,
    positions: nextPos,
    moves: state.moves + 1,
  }
}

function encodePos(positions: readonly number[]): string {
  let s = ''
  for (let i = 0; i < positions.length; i++) {
    s += String.fromCharCode(48 + positions[i])
  }
  return s
}

export function solveRushHour(
  level: RushLevel,
  startPositions: readonly number[] = getInitialPositions(level),
  maxStates = 120000,
): RushSolveResult {
  const tIdx = level.vehicles.findIndex((v) => v.isTarget)
  if (tIdx < 0) return { solvable: false, minMoves: -1, moves: [] }
  const targetLen = level.vehicles[tIdx].len

  if (startPositions[tIdx] + targetLen === GRID_SIZE) {
    return { solvable: true, minMoves: 0, moves: [] }
  }

  const visited = new Set<string>([encodePos(startPositions)])
  const queue: (readonly number[])[] = [startPositions]
  const parents: number[] = [-1]
  const moveVehicle: number[] = [-1]
  const moveTo: number[] = [-1]
  const grid = new Int8Array(GRID_SIZE * GRID_SIZE)

  let head = 0
  while (head < queue.length && visited.size < maxStates) {
    const cur = queue[head]
    buildGridFlat(level, cur, grid)

    for (let i = 0; i < level.vehicles.length; i++) {
      const v = level.vehicles[i]
      const pos = cur[i]

      if (v.axis === 'h') {
        const rowOff = v.y * GRID_SIZE
        for (let np = pos - 1; np >= 0 && grid[rowOff + np] === -1; np--) {
          const next = [...cur]
          next[i] = np
          const key = encodePos(next)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queue.length
            queue.push(next)
            parents.push(head)
            moveVehicle.push(i)
            moveTo.push(np)
            if (i === tIdx && np + targetLen === GRID_SIZE) {
              return reconstruct(idx, parents, moveVehicle, moveTo)
            }
          }
        }
        for (let np = pos + 1; np + v.len <= GRID_SIZE && grid[rowOff + np + v.len - 1] === -1; np++) {
          const next = [...cur]
          next[i] = np
          const key = encodePos(next)
          if (!visited.has(key)) {
            visited.add(key)
            const idx = queue.length
            queue.push(next)
            parents.push(head)
            moveVehicle.push(i)
            moveTo.push(np)
            if (i === tIdx && np + targetLen === GRID_SIZE) {
              return reconstruct(idx, parents, moveVehicle, moveTo)
            }
          }
        }
      } else {
        for (let np = pos - 1; np >= 0 && grid[np * GRID_SIZE + v.x] === -1; np--) {
          const next = [...cur]
          next[i] = np
          const key = encodePos(next)
          if (!visited.has(key)) {
            visited.add(key)
            queue.push(next)
            parents.push(head)
            moveVehicle.push(i)
            moveTo.push(np)
          }
        }
        for (
          let np = pos + 1;
          np + v.len <= GRID_SIZE && grid[(np + v.len - 1) * GRID_SIZE + v.x] === -1;
          np++
        ) {
          const next = [...cur]
          next[i] = np
          const key = encodePos(next)
          if (!visited.has(key)) {
            visited.add(key)
            queue.push(next)
            parents.push(head)
            moveVehicle.push(i)
            moveTo.push(np)
          }
        }
      }
    }
    head++
  }

  return { solvable: false, minMoves: -1, moves: [] }
}

function reconstruct(
  goalIdx: number,
  parents: number[],
  moveVehicle: number[],
  moveTo: number[],
): RushSolveResult {
  const moves: RushMove[] = []
  let cur = goalIdx
  while (cur > 0) {
    moves.push({ vehicleIndex: moveVehicle[cur], toPos: moveTo[cur] })
    cur = parents[cur]
  }
  moves.reverse()
  return { solvable: true, minMoves: moves.length, moves }
}

export function getHint(
  level: RushLevel,
  positions: readonly number[],
): RushMove | null {
  const res = solveRushHour(level, positions, 120000)
  if (!res.solvable || res.moves.length === 0) return null
  return res.moves[0]
}

export function getDailyLevelIndex(seed: number): number {
  const rng = mulberry32(seed)
  return Math.floor(rng() * RUSH_LEVELS.length)
}

export const RUSH_LEVELS: readonly RushLevel[] = [
  // 1 — Kolay (par 4)
  {
    id: 1,
    name: 'Sabah Çıkışı',
    difficulty: 'kolay',
    par: 4,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 3, x: 2, y: 1, colorIndex: 3 },
      { id: 'B', axis: 'h', len: 2, x: 2, y: 4, colorIndex: 4 },
      { id: 'C', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 2 },
    ],
  },
  // 2 — Kolay (par 4)
  {
    id: 2,
    name: 'Üçlü Geçit',
    difficulty: 'kolay',
    par: 4,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 3, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 2 },
      { id: 'C', axis: 'h', len: 2, x: 2, y: 4, colorIndex: 4 },
      { id: 'D', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 5 },
      { id: 'E', axis: 'h', len: 2, x: 4, y: 4, colorIndex: 0 },
    ],
  },
  // 3 — Kolay (par 5)
  {
    id: 3,
    name: 'Park Sırası',
    difficulty: 'kolay',
    par: 5,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 2, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 3 },
      { id: 'B', axis: 'v', len: 2, x: 2, y: 3, colorIndex: 4 },
      { id: 'C', axis: 'v', len: 2, x: 1, y: 3, colorIndex: 2 },
      { id: 'D', axis: 'v', len: 3, x: 4, y: 3, colorIndex: 5 },
      { id: 'E', axis: 'h', len: 3, x: 1, y: 0, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 3, x: 0, y: 0, colorIndex: 3 },
      { id: 'G', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 4 },
      { id: 'H', axis: 'v', len: 2, x: 0, y: 4, colorIndex: 2 },
      { id: 'I', axis: 'h', len: 2, x: 3, y: 1, colorIndex: 5 },
      { id: 'J', axis: 'v', len: 2, x: 1, y: 1, colorIndex: 0 },
      { id: 'K', axis: 'h', len: 3, x: 1, y: 5, colorIndex: 3 },
      { id: 'L', axis: 'v', len: 2, x: 5, y: 4, colorIndex: 4 },
    ],
  },
  // 4 — Kolay (par 6)
  {
    id: 4,
    name: 'Kamyon Konvoyu',
    difficulty: 'kolay',
    par: 6,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 3, x: 3, y: 3, colorIndex: 2 },
      { id: 'B', axis: 'v', len: 2, x: 3, y: 1, colorIndex: 3 },
      { id: 'C', axis: 'v', len: 2, x: 5, y: 2, colorIndex: 4 },
      { id: 'D', axis: 'h', len: 3, x: 0, y: 3, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 3, x: 4, y: 3, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 3, x: 0, y: 4, colorIndex: 2 },
      { id: 'G', axis: 'v', len: 2, x: 5, y: 4, colorIndex: 3 },
      { id: 'H', axis: 'v', len: 2, x: 2, y: 1, colorIndex: 4 },
      { id: 'I', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 0, y: 1, colorIndex: 0 },
      { id: 'K', axis: 'v', len: 2, x: 4, y: 1, colorIndex: 2 },
    ],
  },
  // 5 — Kolay (par 7)
  {
    id: 5,
    name: 'Dar Koridor',
    difficulty: 'kolay',
    par: 7,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'h', len: 2, x: 3, y: 5, colorIndex: 3 },
      { id: 'B', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 4 },
      { id: 'C', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'D', axis: 'v', len: 2, x: 0, y: 3, colorIndex: 5 },
      { id: 'E', axis: 'h', len: 2, x: 1, y: 3, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 3 },
      { id: 'G', axis: 'v', len: 3, x: 4, y: 1, colorIndex: 4 },
      { id: 'H', axis: 'h', len: 2, x: 3, y: 0, colorIndex: 2 },
      { id: 'I', axis: 'v', len: 3, x: 5, y: 1, colorIndex: 5 },
    ],
  },
  // 6 — Orta (par 8)
  {
    id: 6,
    name: 'Köşe Parkı',
    difficulty: 'orta',
    par: 8,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 4 },
      { id: 'B', axis: 'v', len: 3, x: 2, y: 0, colorIndex: 2 },
      { id: 'C', axis: 'h', len: 3, x: 0, y: 3, colorIndex: 3 },
      { id: 'D', axis: 'v', len: 2, x: 3, y: 2, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 3, x: 5, y: 0, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 4 },
    ],
  },
  // 7 — Orta (par 8)
  {
    id: 7,
    name: 'Çifte Kilit',
    difficulty: 'orta',
    par: 8,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', axis: 'h', len: 2, x: 1, y: 0, colorIndex: 4 },
      { id: 'C', axis: 'v', len: 3, x: 3, y: 0, colorIndex: 2 },
      { id: 'D', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 2, x: 4, y: 1, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 3, x: 5, y: 1, colorIndex: 3 },
      { id: 'G', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 4 },
      { id: 'H', axis: 'v', len: 2, x: 2, y: 3, colorIndex: 2 },
      { id: 'I', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 0 },
    ],
  },
  // 8 — Orta (par 10)
  {
    id: 8,
    name: 'Meydan Düğümü',
    difficulty: 'orta',
    par: 10,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 2, x: 4, y: 4, colorIndex: 2 },
      { id: 'B', axis: 'h', len: 2, x: 2, y: 0, colorIndex: 3 },
      { id: 'C', axis: 'h', len: 2, x: 4, y: 1, colorIndex: 4 },
      { id: 'D', axis: 'v', len: 3, x: 3, y: 1, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 2, x: 5, y: 3, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 3, x: 1, y: 3, colorIndex: 2 },
      { id: 'G', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 3 },
      { id: 'H', axis: 'v', len: 3, x: 0, y: 2, colorIndex: 4 },
      { id: 'I', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 0 },
      { id: 'K', axis: 'v', len: 2, x: 1, y: 0, colorIndex: 2 },
      { id: 'L', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 3 },
    ],
  },
  // 9 — Orta (par 11)
  {
    id: 9,
    name: 'Gişe Kuyruğu',
    difficulty: 'orta',
    par: 11,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 2, x: 3, y: 3, colorIndex: 3 },
      { id: 'B', axis: 'h', len: 3, x: 0, y: 4, colorIndex: 4 },
      { id: 'C', axis: 'v', len: 3, x: 2, y: 0, colorIndex: 2 },
      { id: 'D', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 5 },
      { id: 'E', axis: 'h', len: 2, x: 1, y: 5, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 2, x: 5, y: 4, colorIndex: 3 },
      { id: 'G', axis: 'h', len: 3, x: 3, y: 1, colorIndex: 4 },
      { id: 'H', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 2 },
      { id: 'I', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 5 },
    ],
  },
  // 10 — Orta (par 13)
  {
    id: 10,
    name: 'Ters Şerit',
    difficulty: 'orta',
    par: 13,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 3, x: 0, y: 0, colorIndex: 3 },
      { id: 'B', axis: 'h', len: 3, x: 1, y: 0, colorIndex: 2 },
      { id: 'C', axis: 'v', len: 2, x: 4, y: 0, colorIndex: 4 },
      { id: 'D', axis: 'v', len: 2, x: 3, y: 1, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 3, x: 5, y: 1, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 2, x: 0, y: 3, colorIndex: 3 },
      { id: 'G', axis: 'v', len: 2, x: 2, y: 3, colorIndex: 4 },
      { id: 'H', axis: 'h', len: 2, x: 3, y: 3, colorIndex: 2 },
      { id: 'I', axis: 'v', len: 2, x: 3, y: 4, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 4, y: 5, colorIndex: 0 },
    ],
  },
  // 11 — Zor (par 14)
  {
    id: 11,
    name: 'Akşam Yoğunluğu',
    difficulty: 'zor',
    par: 14,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 2, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'h', len: 2, x: 4, y: 5, colorIndex: 3 },
      { id: 'B', axis: 'v', len: 2, x: 0, y: 1, colorIndex: 4 },
      { id: 'C', axis: 'v', len: 2, x: 4, y: 1, colorIndex: 2 },
      { id: 'D', axis: 'v', len: 3, x: 5, y: 0, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 3, x: 2, y: 3, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 3, x: 3, y: 4, colorIndex: 3 },
      { id: 'G', axis: 'h', len: 2, x: 4, y: 3, colorIndex: 4 },
      { id: 'H', axis: 'h', len: 2, x: 1, y: 1, colorIndex: 2 },
      { id: 'I', axis: 'v', len: 2, x: 1, y: 2, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 3, y: 0, colorIndex: 0 },
      { id: 'K', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 3 },
      { id: 'L', axis: 'v', len: 2, x: 0, y: 3, colorIndex: 4 },
    ],
  },
  // 12 — Zor (par 15)
  {
    id: 12,
    name: 'Kilitli Kavşak',
    difficulty: 'zor',
    par: 15,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'h', len: 2, x: 1, y: 4, colorIndex: 4 },
      { id: 'B', axis: 'v', len: 2, x: 5, y: 1, colorIndex: 2 },
      { id: 'C', axis: 'h', len: 2, x: 3, y: 1, colorIndex: 3 },
      { id: 'D', axis: 'v', len: 2, x: 0, y: 4, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 2, x: 3, y: 2, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 3, x: 2, y: 5, colorIndex: 4 },
      { id: 'G', axis: 'h', len: 2, x: 0, y: 0, colorIndex: 2 },
      { id: 'H', axis: 'v', len: 3, x: 2, y: 1, colorIndex: 3 },
      { id: 'I', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 5 },
      { id: 'J', axis: 'v', len: 2, x: 5, y: 4, colorIndex: 0 },
    ],
  },
  // 13 — Zor (par 16)
  {
    id: 13,
    name: 'Katlı Otopark',
    difficulty: 'zor',
    par: 16,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 1, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 4 },
      { id: 'B', axis: 'h', len: 2, x: 1, y: 0, colorIndex: 2 },
      { id: 'C', axis: 'v', len: 2, x: 3, y: 0, colorIndex: 3 },
      { id: 'D', axis: 'v', len: 3, x: 5, y: 0, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 2, x: 0, y: 2, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 2, x: 3, y: 2, colorIndex: 4 },
      { id: 'G', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 2 },
      { id: 'H', axis: 'h', len: 2, x: 1, y: 3, colorIndex: 3 },
      { id: 'I', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 5 },
      { id: 'J', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 0 },
      { id: 'K', axis: 'h', len: 2, x: 0, y: 5, colorIndex: 4 },
    ],
  },
  // 14 — Zor (par 18)
  {
    id: 14,
    name: 'Sarmal Trafik',
    difficulty: 'zor',
    par: 18,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 2, x: 5, y: 1, colorIndex: 3 },
      { id: 'B', axis: 'h', len: 3, x: 2, y: 4, colorIndex: 2 },
      { id: 'C', axis: 'v', len: 2, x: 3, y: 2, colorIndex: 4 },
      { id: 'D', axis: 'v', len: 2, x: 2, y: 1, colorIndex: 5 },
      { id: 'E', axis: 'v', len: 2, x: 4, y: 2, colorIndex: 0 },
      { id: 'F', axis: 'v', len: 2, x: 1, y: 4, colorIndex: 3 },
      { id: 'G', axis: 'h', len: 2, x: 1, y: 3, colorIndex: 2 },
      { id: 'H', axis: 'v', len: 2, x: 4, y: 0, colorIndex: 4 },
      { id: 'I', axis: 'h', len: 2, x: 4, y: 5, colorIndex: 5 },
      { id: 'J', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 0 },
      { id: 'K', axis: 'h', len: 2, x: 2, y: 0, colorIndex: 3 },
    ],
  },
  // 15 — Zor (par 28)
  {
    id: 15,
    name: 'Büyük Kilit',
    difficulty: 'zor',
    par: 28,
    vehicles: [
      { id: 'T', isTarget: true, axis: 'h', len: 2, x: 0, y: 2, colorIndex: 1 },
      { id: 'A', axis: 'v', len: 3, x: 5, y: 3, colorIndex: 3 },
      { id: 'B', axis: 'v', len: 2, x: 3, y: 0, colorIndex: 4 },
      { id: 'C', axis: 'h', len: 3, x: 0, y: 3, colorIndex: 2 },
      { id: 'D', axis: 'h', len: 2, x: 1, y: 0, colorIndex: 5 },
      { id: 'E', axis: 'h', len: 2, x: 3, y: 4, colorIndex: 0 },
      { id: 'F', axis: 'h', len: 2, x: 3, y: 5, colorIndex: 3 },
      { id: 'G', axis: 'v', len: 3, x: 4, y: 1, colorIndex: 4 },
      { id: 'H', axis: 'h', len: 2, x: 4, y: 0, colorIndex: 2 },
      { id: 'I', axis: 'v', len: 2, x: 2, y: 4, colorIndex: 5 },
      { id: 'J', axis: 'v', len: 2, x: 0, y: 0, colorIndex: 0 },
      { id: 'K', axis: 'v', len: 2, x: 3, y: 2, colorIndex: 3 },
    ],
  },
]
