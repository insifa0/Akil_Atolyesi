export type Player = 1 | 2
export type Cell = 0 | Player

export const BOARD_SIZE = 8
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

export interface ReversiState {
  board: Cell[]
  currentPlayer: Player
  winner: Player | 'draw' | null
  lastMove: number | null
  lastFlipped: number[]
  lastPassBy: Player | null
  moveCount: number
}

const DIRS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
]

const POS_WEIGHTS: readonly number[] = [
  120, -25, 18, 8, 8, 18, -25, 120,
  -25, -45, -4, -3, -3, -4, -45, -25,
  18, -4, 12, 4, 4, 12, -4, 18,
  8, -3, 4, 2, 2, 4, -3, 8,
  8, -3, 4, 2, 2, 4, -3, 8,
  18, -4, 12, 4, 4, 12, -4, 18,
  -25, -45, -4, -3, -3, -4, -45, -25,
  120, -25, 18, 8, 8, 18, -25, 120,
]

const CORNER_ADJ: readonly (readonly [number, readonly number[]])[] = [
  [0, [1, 8, 9]],
  [7, [6, 14, 15]],
  [56, [48, 49, 57]],
  [63, [54, 55, 62]],
]

export function toIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

export function fromIndex(index: number): { row: number; col: number } {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE }
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(): ReversiState {
  const board = Array<Cell>(CELL_COUNT).fill(0)
  board[toIndex(3, 3)] = 2
  board[toIndex(3, 4)] = 1
  board[toIndex(4, 3)] = 1
  board[toIndex(4, 4)] = 2
  return {
    board,
    currentPlayer: 1,
    winner: null,
    lastMove: null,
    lastFlipped: [],
    lastPassBy: null,
    moveCount: 0,
  }
}

export function countDiscs(board: readonly Cell[]): { p1: number; p2: number; empty: number } {
  let p1 = 0
  let p2 = 0
  let empty = 0
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === 1) p1++
    else if (board[i] === 2) p2++
    else empty++
  }
  return { p1, p2, empty }
}

export function getFlips(board: readonly Cell[], index: number, player: Player): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return []
  if (board[index] !== 0) return []

  const opp = otherPlayer(player)
  const { row, col } = fromIndex(index)
  const flipped: number[] = []

  for (const [dr, dc] of DIRS) {
    const line: number[] = []
    let r = row + dr
    let c = col + dc
    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
      const idx = toIndex(r, c)
      const cell = board[idx]
      if (cell === opp) {
        line.push(idx)
      } else if (cell === player) {
        for (const f of line) flipped.push(f)
        break
      } else {
        break
      }
      r += dr
      c += dc
    }
  }

  return flipped
}

export function getValidMoves(board: readonly Cell[], player: Player): number[] {
  const moves: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === 0 && getFlips(board, i, player).length > 0) {
      moves.push(i)
    }
  }
  return moves
}

export function applyMove(state: ReversiState, index: number): ReversiState {
  if (state.winner !== null) return state
  const flips = getFlips(state.board, index, state.currentPlayer)
  if (flips.length === 0) return state

  const player = state.currentPlayer
  const opp = otherPlayer(player)
  const board = state.board.slice()
  board[index] = player
  for (const f of flips) {
    board[f] = player
  }

  const oppMoves = getValidMoves(board, opp)
  if (oppMoves.length > 0) {
    return {
      board,
      currentPlayer: opp,
      winner: null,
      lastMove: index,
      lastFlipped: flips,
      lastPassBy: null,
      moveCount: state.moveCount + 1,
    }
  }

  // Opponent has no legal moves -> check if current player can move again (automatic pass)
  const selfMoves = getValidMoves(board, player)
  if (selfMoves.length > 0) {
    return {
      board,
      currentPlayer: player,
      winner: null,
      lastMove: index,
      lastFlipped: flips,
      lastPassBy: opp,
      moveCount: state.moveCount + 1,
    }
  }

  // Neither player has legal moves -> game over
  const counts = countDiscs(board)
  const winner: Player | 'draw' =
    counts.p1 > counts.p2 ? 1 : counts.p2 > counts.p1 ? 2 : 'draw'

  return {
    board,
    currentPlayer: player,
    winner,
    lastMove: index,
    lastFlipped: flips,
    lastPassBy: null,
    moveCount: state.moveCount + 1,
  }
}

function evaluateBoard(board: readonly Cell[], ai: Player): number {
  const opp = otherPlayer(ai)
  const counts = countDiscs(board)

  // Endgame: pure disc difference dominates when <= 10 empty squares remain
  if (counts.empty === 0) {
    const diff = ai === 1 ? counts.p1 - counts.p2 : counts.p2 - counts.p1
    return diff * 1000
  }

  let positional = 0
  for (let i = 0; i < CELL_COUNT; i++) {
    const cell = board[i]
    if (cell === ai) positional += POS_WEIGHTS[i]
    else if (cell === opp) positional -= POS_WEIGHTS[i]
  }

  // Neutralize corner-adjacent penalties once corner is claimed
  for (const [corner, adjList] of CORNER_ADJ) {
    const owner = board[corner]
    if (owner === 0) continue
    for (const adj of adjList) {
      if (board[adj] === owner) {
        const bonus = Math.abs(POS_WEIGHTS[adj]) + 14
        positional += owner === ai ? bonus : -bonus
      }
    }
  }

  const aiMoves = getValidMoves(board, ai).length
  const oppMoves = getValidMoves(board, opp).length
  const mobility = (aiMoves - oppMoves) * 14

  const discDiff = ai === 1 ? counts.p1 - counts.p2 : counts.p2 - counts.p1
  const discWeight = counts.empty <= 12 ? 18 : 2

  return positional + mobility + discDiff * discWeight
}

function applyRaw(board: readonly Cell[], index: number, player: Player, flips: readonly number[]): Cell[] {
  const next = board.slice()
  next[index] = player
  for (const f of flips) next[f] = player
  return next
}

function alphaBeta(
  board: readonly Cell[],
  depth: number,
  alpha: number,
  beta: number,
  current: Player,
  ai: Player,
): number {
  const moves = getValidMoves(board, current)
  const opp = otherPlayer(current)

  if (moves.length === 0) {
    const oppMoves = getValidMoves(board, opp)
    if (oppMoves.length === 0) {
      const counts = countDiscs(board)
      const diff = ai === 1 ? counts.p1 - counts.p2 : counts.p2 - counts.p1
      if (diff > 0) return 100_000 + diff * 100
      if (diff < 0) return -100_000 + diff * 100
      return 0
    }
    if (depth === 0) return evaluateBoard(board, ai)
    return alphaBeta(board, depth - 1, alpha, beta, opp, ai)
  }

  if (depth === 0) return evaluateBoard(board, ai)

  // Order moves by static positional weight descending for faster pruning
  moves.sort((a, b) => POS_WEIGHTS[b] - POS_WEIGHTS[a])
  const maximizing = current === ai

  if (maximizing) {
    let best = -Infinity
    for (const mv of moves) {
      const flips = getFlips(board, mv, current)
      const nextBoard = applyRaw(board, mv, current, flips)
      const val = alphaBeta(nextBoard, depth - 1, alpha, beta, opp, ai)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (alpha >= beta) break
    }
    return best
  } else {
    let best = Infinity
    for (const mv of moves) {
      const flips = getFlips(board, mv, current)
      const nextBoard = applyRaw(board, mv, current, flips)
      const val = alphaBeta(nextBoard, depth - 1, alpha, beta, opp, ai)
      if (val < best) best = val
      if (best < beta) beta = best
      if (alpha >= beta) break
    }
    return best
  }
}

export function chooseBotMove(state: ReversiState, depth = 4): number | null {
  if (state.winner !== null) return null
  const ai = state.currentPlayer
  const moves = getValidMoves(state.board, ai)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  moves.sort((a, b) => POS_WEIGHTS[b] - POS_WEIGHTS[a])

  let bestMove = moves[0]
  let bestVal = -Infinity
  let alpha = -Infinity
  const beta = Infinity
  const opp = otherPlayer(ai)

  for (const mv of moves) {
    const flips = getFlips(state.board, mv, ai)
    const nextBoard = applyRaw(state.board, mv, ai, flips)
    const val = alphaBeta(nextBoard, Math.max(1, depth - 1), alpha, beta, opp, ai)
    if (val > bestVal) {
      bestVal = val
      bestMove = mv
    }
    if (val > alpha) alpha = val
  }

  return bestMove
}
