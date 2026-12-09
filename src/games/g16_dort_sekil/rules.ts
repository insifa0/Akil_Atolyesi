export type Player = 1 | 2
export type QuantikShape = 'sphere' | 'cylinder' | 'cube' | 'cone'

export const SHAPES: readonly QuantikShape[] = ['sphere', 'cylinder', 'cube', 'cone']

export const SHAPE_LABELS: Record<QuantikShape, string> = {
  sphere: 'Küre',
  cylinder: 'Silindir',
  cube: 'Küp',
  cone: 'Koni',
}

export const BOARD_SIZE = 4
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

export interface QuantikPiece {
  owner: Player
  shape: QuantikShape
}

export type ShapeInventory = Record<QuantikShape, number>

export interface QuantikMove {
  index: number
  shape: QuantikShape
}

export interface QuantikState {
  board: (QuantikPiece | null)[]
  inventory: { 1: ShapeInventory; 2: ShapeInventory }
  currentPlayer: Player
  winner: Player | null
  winReason: 'fourShapes' | 'noMoves' | null
  winningGroup: number[]
  lastMove: number | null
  moveCount: number
}

// 12 winning/checking groups: 4 rows, 4 cols, 4 2x2 zones
export const QUANTIK_GROUPS: readonly (readonly [number, number, number, number])[] = [
  // Rows
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
  [12, 13, 14, 15],
  // Cols
  [0, 4, 8, 12],
  [1, 5, 9, 13],
  [2, 6, 10, 14],
  [3, 7, 11, 15],
  // 2x2 Zones
  [0, 1, 4, 5],
  [2, 3, 6, 7],
  [8, 9, 12, 13],
  [10, 11, 14, 15],
]

export function toIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

export function fromIndex(index: number): { row: number; col: number } {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE }
}

export function getZoneIndex(row: number, col: number): number {
  return Math.floor(row / 2) * 2 + Math.floor(col / 2)
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

function createInventory(): ShapeInventory {
  return { sphere: 2, cylinder: 2, cube: 2, cone: 2 }
}

export function createInitialState(): QuantikState {
  return {
    board: Array<QuantikPiece | null>(CELL_COUNT).fill(null),
    inventory: {
      1: createInventory(),
      2: createInventory(),
    },
    currentPlayer: 1,
    winner: null,
    winReason: null,
    winningGroup: [],
    lastMove: null,
    moveCount: 0,
  }
}

/** Returns indices of opponent pieces of the same shape in the same row, column, or 2x2 zone. */
export function getConflictingOpponentCells(
  board: readonly (QuantikPiece | null)[],
  index: number,
  player: Player,
  shape: QuantikShape,
): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return []
  const opp = otherPlayer(player)
  const { row, col } = fromIndex(index)
  const zone = getZoneIndex(row, col)
  const conflicts: number[] = []

  for (let i = 0; i < CELL_COUNT; i++) {
    if (i === index) continue
    const piece = board[i]
    if (!piece || piece.owner !== opp || piece.shape !== shape) continue
    const pos = fromIndex(i)
    if (pos.row === row || pos.col === col || getZoneIndex(pos.row, pos.col) === zone) {
      conflicts.push(i)
    }
  }

  return conflicts
}

export function isValidMove(state: QuantikState, index: number, shape: QuantikShape): boolean {
  if (state.winner !== null) return false
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return false
  if (state.board[index] !== null) return false
  if (state.inventory[state.currentPlayer][shape] <= 0) return false
  return getConflictingOpponentCells(state.board, index, state.currentPlayer, shape).length === 0
}

export function getLegalMovesForPlayer(
  board: readonly (QuantikPiece | null)[],
  inv: ShapeInventory,
  player: Player,
): QuantikMove[] {
  const moves: QuantikMove[] = []
  for (const shape of SHAPES) {
    if (inv[shape] <= 0) continue
    for (let i = 0; i < CELL_COUNT; i++) {
      if (board[i] !== null) continue
      if (getConflictingOpponentCells(board, i, player, shape).length === 0) {
        moves.push({ index: i, shape })
      }
    }
  }
  return moves
}

export function findCompletedFourShapes(
  board: readonly (QuantikPiece | null)[],
): number[] | null {
  for (const group of QUANTIK_GROUPS) {
    const p0 = board[group[0]]
    const p1 = board[group[1]]
    const p2 = board[group[2]]
    const p3 = board[group[3]]
    if (!p0 || !p1 || !p2 || !p3) continue
    const seen = new Set<QuantikShape>([p0.shape, p1.shape, p2.shape, p3.shape])
    if (seen.size === 4) {
      return [...group]
    }
  }
  return null
}

export function applyMove(state: QuantikState, index: number, shape: QuantikShape): QuantikState {
  if (!isValidMove(state, index, shape)) return state

  const player = state.currentPlayer
  const opp = otherPlayer(player)
  const board = state.board.slice()
  board[index] = { owner: player, shape }

  const nextInventory = {
    1: { ...state.inventory[1] },
    2: { ...state.inventory[2] },
  }
  nextInventory[player][shape] -= 1
  const moveCount = state.moveCount + 1

  // 1. Did this placement complete 4 different shapes in any row, col, or 2x2 zone?
  const winningGroup = findCompletedFourShapes(board)
  if (winningGroup) {
    return {
      board,
      inventory: nextInventory,
      currentPlayer: player,
      winner: player,
      winReason: 'fourShapes',
      winningGroup,
      lastMove: index,
      moveCount,
    }
  }

  // 2. Does opponent have any legal move left? If not, current player wins!
  const oppMoves = getLegalMovesForPlayer(board, nextInventory[opp], opp)
  if (oppMoves.length === 0) {
    return {
      board,
      inventory: nextInventory,
      currentPlayer: player,
      winner: player,
      winReason: 'noMoves',
      winningGroup: [],
      lastMove: index,
      moveCount,
    }
  }

  return {
    board,
    inventory: nextInventory,
    currentPlayer: opp,
    winner: null,
    winReason: null,
    winningGroup: [],
    lastMove: index,
    moveCount,
  }
}

function evaluatePosition(state: QuantikState, ai: Player): number {
  const opp = otherPlayer(ai)
  if (state.winner === ai) return 100_000
  if (state.winner === opp) return -100_000

  const aiMoves = getLegalMovesForPlayer(state.board, state.inventory[ai], ai).length
  const oppMoves = getLegalMovesForPlayer(state.board, state.inventory[opp], opp).length
  let score = (aiMoves - oppMoves) * 18

  // Count 3-distinct-shape groups where opponent vs ai can complete
  for (const group of QUANTIK_GROUPS) {
    const shapes = new Set<QuantikShape>()
    let emptyIdx = -1
    let filledCount = 0
    for (const idx of group) {
      const p = state.board[idx]
      if (p) {
        shapes.add(p.shape)
        filledCount++
      } else {
        emptyIdx = idx
      }
    }
    if (filledCount === 3 && shapes.size === 3 && emptyIdx !== -1) {
      const missing = SHAPES.find((s) => !shapes.has(s))!
      const aiCan =
        state.inventory[ai][missing] > 0 &&
        getConflictingOpponentCells(state.board, emptyIdx, ai, missing).length === 0
      const oppCan =
        state.inventory[opp][missing] > 0 &&
        getConflictingOpponentCells(state.board, emptyIdx, opp, missing).length === 0
      if (aiCan && !oppCan) score += 220
      else if (oppCan && !aiCan) score -= 240
      else if (aiCan && oppCan) score += state.currentPlayer === ai ? 160 : -160
    }
  }

  // Slight preference for keeping diverse shapes in reserve
  for (const s of SHAPES) {
    if (state.inventory[ai][s] > 0) score += 8
    if (state.inventory[opp][s] > 0) score -= 8
  }

  return score
}

function alphaBeta(
  state: QuantikState,
  depth: number,
  alpha: number,
  beta: number,
  ai: Player,
): number {
  if (state.winner !== null) {
    return state.winner === ai ? 100_000 + depth * 100 : -100_000 - depth * 100
  }
  if (depth === 0) return evaluatePosition(state, ai)

  const moves = getLegalMovesForPlayer(
    state.board,
    state.inventory[state.currentPlayer],
    state.currentPlayer,
  )
  const maximizing = state.currentPlayer === ai

  if (maximizing) {
    let best = -Infinity
    for (const mv of moves) {
      const next = applyMove(state, mv.index, mv.shape)
      const val = alphaBeta(next, depth - 1, alpha, beta, ai)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (alpha >= beta) break
    }
    return best
  } else {
    let best = Infinity
    for (const mv of moves) {
      const next = applyMove(state, mv.index, mv.shape)
      const val = alphaBeta(next, depth - 1, alpha, beta, ai)
      if (val < best) best = val
      if (best < beta) beta = best
      if (alpha >= beta) break
    }
    return best
  }
}

export function chooseBotMove(state: QuantikState): QuantikMove | null {
  if (state.winner !== null) return null
  const ai = state.currentPlayer
  const moves = getLegalMovesForPlayer(state.board, state.inventory[ai], ai)
  if (moves.length === 0) return null

  // 1. Immediate win check (4 shapes OR opponent immobilized)
  for (const mv of moves) {
    const next = applyMove(state, mv.index, mv.shape)
    if (next.winner === ai) return mv
  }

  // 2. Depth 2 alpha-beta (depth 3 when branching is small in mid/late game)
  const depth = moves.length <= 16 ? 3 : 2
  let bestMove = moves[0]
  let bestVal = -Infinity
  let alpha = -Infinity
  const beta = Infinity

  for (const mv of moves) {
    const next = applyMove(state, mv.index, mv.shape)
    const val = alphaBeta(next, depth - 1, alpha, beta, ai)
    if (val > bestVal) {
      bestVal = val
      bestMove = mv
    }
    if (val > alpha) alpha = val
  }

  return bestMove
}
