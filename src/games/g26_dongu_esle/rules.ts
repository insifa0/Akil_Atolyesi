import { mulberry32, seededShuffle } from '../../core/daily'

export type Rotation = 0 | 1 | 2 | 3
export type TileSide = 0 | 1
export type TileMotif = 'cornerArc' | 'loopPointer' | 'chevronBar' | 'splitWave'

export interface TileState {
  side: TileSide
  rotation: Rotation
  motif: TileMotif
}

export type TileAction = 'rotate_cw' | 'rotate_ccw' | 'flip'

export interface LoopLevel {
  level: number
  target: TileState[]
  initial: TileState[]
  optimalMoves: number
  moveBudget: number
}

const MOTIFS: readonly TileMotif[] = ['cornerArc', 'loopPointer', 'chevronBar', 'splitWave']

export function applyTileAction(tile: TileState, action: TileAction): TileState {
  if (action === 'flip') {
    return { ...tile, side: tile.side === 0 ? 1 : 0 }
  }
  if (action === 'rotate_cw') {
    return { ...tile, rotation: ((tile.rotation + 1) % 4) as Rotation }
  }
  return { ...tile, rotation: ((tile.rotation + 3) % 4) as Rotation }
}

export function applyBoardAction(
  board: readonly TileState[],
  index: number,
  action: TileAction,
): TileState[] {
  return board.map((t, i) => (i === index ? applyTileAction(t, action) : t))
}

export function isTileMatched(current: TileState, target: TileState): boolean {
  return current.side === target.side && current.rotation === target.rotation
}

export function countMatchedTiles(
  board: readonly TileState[],
  target: readonly TileState[],
): number {
  let count = 0
  for (let i = 0; i < board.length; i++) {
    if (isTileMatched(board[i], target[i])) count++
  }
  return count
}

export function isBoardSolved(
  board: readonly TileState[],
  target: readonly TileState[],
): boolean {
  return countMatchedTiles(board, target) === target.length
}

export function tileDistance(current: TileState, target: TileState): number {
  const sideMoves = current.side === target.side ? 0 : 1
  const diff = (target.rotation - current.rotation + 4) % 4
  const rotMoves = diff === 3 ? 1 : diff
  return sideMoves + rotMoves
}

export function computeOptimalMoves(
  board: readonly TileState[],
  target: readonly TileState[],
): number {
  let sum = 0
  for (let i = 0; i < board.length; i++) {
    sum += tileDistance(board[i], target[i])
  }
  return sum
}

/**
 * Generates an optimal action sequence from current board to target board
 * (used both for verification in tests and optional hint).
 */
export function solveBoardActions(
  board: readonly TileState[],
  target: readonly TileState[],
): Array<{ index: number; action: TileAction }> {
  const actions: Array<{ index: number; action: TileAction }> = []
  for (let i = 0; i < board.length; i++) {
    const cur = board[i]
    const tgt = target[i]
    if (cur.side !== tgt.side) {
      actions.push({ index: i, action: 'flip' })
    }
    const diff = (tgt.rotation - cur.rotation + 4) % 4
    if (diff === 1) {
      actions.push({ index: i, action: 'rotate_cw' })
    } else if (diff === 2) {
      actions.push({ index: i, action: 'rotate_cw' })
      actions.push({ index: i, action: 'rotate_cw' })
    } else if (diff === 3) {
      actions.push({ index: i, action: 'rotate_ccw' })
    }
  }
  return actions
}

export function generateLoopLevel(baseSeed: number, level: number): LoopLevel {
  const safeLevel = Math.max(1, level)
  const rng = mulberry32((baseSeed ^ Math.imul(safeLevel + 17, 2246822519)) >>> 0)

  // Build target 3x3 board
  const target: TileState[] = []
  for (let i = 0; i < 9; i++) {
    const motif = MOTIFS[(i + Math.floor(rng() * MOTIFS.length)) % MOTIFS.length]
    const side: TileSide = rng() < 0.5 ? 0 : 1
    const rotation = Math.floor(rng() * 4) as Rotation
    target.push({ motif, side, rotation })
  }

  // Reverse-scramble a controlled number of tiles with exact non-cancelling deltas
  // Level 1 => ~4 optimal moves; scales smoothly up to ~17 moves at Level 12+
  const desiredMoves = Math.min(18, 3 + safeLevel + Math.floor(safeLevel / 2))
  const indices = seededShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng)
  const initial: TileState[] = target.map((t) => ({ ...t }))

  let added = 0
  let pass = 0
  while (added < desiredMoves && pass < 24) {
    const idx = indices[pass % 9]
    const cur = initial[idx]
    const tgt = target[idx]
    const dist = tileDistance(cur, tgt)
    const remaining = desiredMoves - added

    // Choose a move that strictly increases distance from target
    const candidates: TileAction[] = []
    if (cur.side === tgt.side && remaining >= 1) {
      candidates.push('flip')
    }
    const rotDiff = (tgt.rotation - cur.rotation + 4) % 4
    if (rotDiff === 0 && remaining >= 1) {
      candidates.push('rotate_cw', 'rotate_ccw')
    } else if ((rotDiff === 1 || rotDiff === 3) && remaining >= 1 && dist < 3) {
      // Moving further away to 180 deg offset adds +1 move
      candidates.push(rotDiff === 1 ? 'rotate_ccw' : 'rotate_cw')
    }

    if (candidates.length > 0) {
      const act = candidates[Math.floor(rng() * candidates.length)]
      const next = applyTileAction(cur, act)
      if (tileDistance(next, tgt) > dist) {
        initial[idx] = next
        added += tileDistance(next, tgt) - dist
      }
    }
    pass++
  }

  // Guarantee at least 2 moves even on edge seeds
  if (computeOptimalMoves(initial, target) === 0) {
    initial[0] = applyTileAction(initial[0], 'rotate_cw')
    initial[4] = applyTileAction(initial[4], 'flip')
  }

  const optimalMoves = computeOptimalMoves(initial, target)
  const margin = safeLevel <= 3 ? 3 : safeLevel <= 7 ? 2 : 1
  return {
    level: safeLevel,
    target,
    initial,
    optimalMoves,
    moveBudget: optimalMoves + margin,
  }
}

export function calculateLevelScore(
  level: number,
  movesUsed: number,
  optimalMoves: number,
  moveBudget: number,
): number {
  const base = 100 + level * 25
  const efficiencyBonus = movesUsed <= optimalMoves ? 50 : Math.max(0, (moveBudget - movesUsed) * 15)
  return base + efficiencyBonus
}
