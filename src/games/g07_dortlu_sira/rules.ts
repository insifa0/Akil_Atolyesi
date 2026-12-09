export type Player = 1 | 2
export type Cell = 0 | Player

export const COLS = 7
export const ROWS = 6
export const CELL_COUNT = COLS * ROWS

export interface Connect4State {
  board: Cell[]
  currentPlayer: Player
  winner: Player | 'draw' | null
  winningCells: number[]
  lastMove: number | null
  moveCount: number
}

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]

const COL_ORDER: readonly number[] = [3, 2, 4, 1, 5, 0, 6]

export function toIndex(row: number, col: number): number {
  return row * COLS + col
}

export function fromIndex(index: number): { row: number; col: number } {
  return { row: Math.floor(index / COLS), col: index % COLS }
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(): Connect4State {
  return {
    board: Array<Cell>(CELL_COUNT).fill(0),
    currentPlayer: 1,
    winner: null,
    winningCells: [],
    lastMove: null,
    moveCount: 0,
  }
}

export function getDropRow(board: readonly Cell[], col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= COLS) return -1
  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[toIndex(row, col)] === 0) return row
  }
  return -1
}

export function isValidColumn(state: Connect4State, col: number): boolean {
  if (state.winner !== null) return false
  return getDropRow(state.board, col) !== -1
}

export function getValidColumns(state: Connect4State): number[] {
  if (state.winner !== null) return []
  const cols: number[] = []
  for (let c = 0; c < COLS; c++) {
    if (state.board[toIndex(0, c)] === 0) cols.push(c)
  }
  return cols
}

export function findWinningCells(
  board: readonly Cell[],
  row: number,
  col: number,
  player: Player,
): number[] | null {
  if (board[toIndex(row, col)] !== player) return null

  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [toIndex(row, col)]

    let r = row - dr
    let c = col - dc
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[toIndex(r, c)] === player) {
      line.unshift(toIndex(r, c))
      r -= dr
      c -= dc
    }

    r = row + dr
    c = col + dc
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[toIndex(r, c)] === player) {
      line.push(toIndex(r, c))
      r += dr
      c += dc
    }

    if (line.length >= 4) return line
  }

  return null
}

export function dropDisc(state: Connect4State, col: number): Connect4State {
  if (state.winner !== null) return state
  const row = getDropRow(state.board, col)
  if (row === -1) return state

  const board = state.board.slice()
  const idx = toIndex(row, col)
  const player = state.currentPlayer
  board[idx] = player
  const moveCount = state.moveCount + 1

  // Always check four-in-a-row BEFORE checking board full draw!
  const winningCells = findWinningCells(board, row, col, player)
  if (winningCells) {
    return {
      board,
      currentPlayer: player,
      winner: player,
      winningCells,
      lastMove: idx,
      moveCount,
    }
  }

  if (moveCount >= CELL_COUNT) {
    return {
      board,
      currentPlayer: player,
      winner: 'draw',
      winningCells: [],
      lastMove: idx,
      moveCount,
    }
  }

  return {
    board,
    currentPlayer: otherPlayer(player),
    winner: null,
    winningCells: [],
    lastMove: idx,
    moveCount,
  }
}

function scoreWindow(c0: Cell, c1: Cell, c2: Cell, c3: Cell, ai: Player, opp: Player): number {
  let aiCount = 0
  let oppCount = 0
  let emptyCount = 0

  if (c0 === ai) aiCount++
  else if (c0 === opp) oppCount++
  else emptyCount++

  if (c1 === ai) aiCount++
  else if (c1 === opp) oppCount++
  else emptyCount++

  if (c2 === ai) aiCount++
  else if (c2 === opp) oppCount++
  else emptyCount++

  if (c3 === ai) aiCount++
  else if (c3 === opp) oppCount++
  else emptyCount++

  if (aiCount === 4) return 10_000
  if (aiCount === 3 && emptyCount === 1) return 12
  if (aiCount === 2 && emptyCount === 2) return 3
  if (oppCount === 3 && emptyCount === 1) return -16
  if (oppCount === 2 && emptyCount === 2) return -3
  return 0
}

function evaluateBoard(board: readonly Cell[], ai: Player): number {
  const opp = otherPlayer(ai)
  let score = 0

  // Center column preference
  const centerCol = Math.floor(COLS / 2)
  for (let r = 0; r < ROWS; r++) {
    const cell = board[toIndex(r, centerCol)]
    if (cell === ai) score += 6
    else if (cell === opp) score -= 5
  }

  // Horizontal windows
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[toIndex(r, c)],
        board[toIndex(r, c + 1)],
        board[toIndex(r, c + 2)],
        board[toIndex(r, c + 3)],
        ai,
        opp,
      )
    }
  }

  // Vertical windows
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += scoreWindow(
        board[toIndex(r, c)],
        board[toIndex(r + 1, c)],
        board[toIndex(r + 2, c)],
        board[toIndex(r + 3, c)],
        ai,
        opp,
      )
    }
  }

  // Diagonal \ windows
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[toIndex(r, c)],
        board[toIndex(r + 1, c + 1)],
        board[toIndex(r + 2, c + 2)],
        board[toIndex(r + 3, c + 3)],
        ai,
        opp,
      )
    }
  }

  // Diagonal / windows
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[toIndex(r, c)],
        board[toIndex(r - 1, c + 1)],
        board[toIndex(r - 2, c + 2)],
        board[toIndex(r - 3, c + 3)],
        ai,
        opp,
      )
    }
  }

  return score
}

function alphaBeta(
  board: Cell[],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ai: Player,
  moveCount: number,
): number {
  if (moveCount >= CELL_COUNT) return 0
  if (depth === 0) return evaluateBoard(board, ai)

  const current: Player = maximizing ? ai : otherPlayer(ai)

  if (maximizing) {
    let best = -Infinity
    for (const col of COL_ORDER) {
      const row = getDropRow(board, col)
      if (row === -1) continue
      const idx = toIndex(row, col)
      board[idx] = current
      let val: number
      if (findWinningCells(board, row, col, current)) {
        val = 100_000 + depth * 100
      } else {
        val = alphaBeta(board, depth - 1, alpha, beta, false, ai, moveCount + 1)
      }
      board[idx] = 0
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (alpha >= beta) break
    }
    return best
  } else {
    let best = Infinity
    for (const col of COL_ORDER) {
      const row = getDropRow(board, col)
      if (row === -1) continue
      const idx = toIndex(row, col)
      board[idx] = current
      let val: number
      if (findWinningCells(board, row, col, current)) {
        val = -100_000 - depth * 100
      } else {
        val = alphaBeta(board, depth - 1, alpha, beta, true, ai, moveCount + 1)
      }
      board[idx] = 0
      if (val < best) best = val
      if (best < beta) beta = best
      if (alpha >= beta) break
    }
    return best
  }
}

export function chooseBotColumn(state: Connect4State, depth = 5): number | null {
  if (state.winner !== null) return null

  const ai = state.currentPlayer
  const opp = otherPlayer(ai)
  const board = state.board.slice()

  // 1. Immediate win
  for (const col of COL_ORDER) {
    const row = getDropRow(board, col)
    if (row === -1) continue
    const idx = toIndex(row, col)
    board[idx] = ai
    const won = findWinningCells(board, row, col, ai) !== null
    board[idx] = 0
    if (won) return col
  }

  // 2. Immediate block
  for (const col of COL_ORDER) {
    const row = getDropRow(board, col)
    if (row === -1) continue
    const idx = toIndex(row, col)
    board[idx] = opp
    const oppWon = findWinningCells(board, row, col, opp) !== null
    board[idx] = 0
    if (oppWon) return col
  }

  // 3. Alpha-Beta search
  let bestCol: number | null = null
  let bestVal = -Infinity
  let alpha = -Infinity
  const beta = Infinity

  for (const col of COL_ORDER) {
    const row = getDropRow(board, col)
    if (row === -1) continue
    const idx = toIndex(row, col)
    board[idx] = ai
    const val = alphaBeta(board, Math.max(1, depth - 1), alpha, beta, false, ai, state.moveCount + 1)
    board[idx] = 0

    if (bestCol === null || val > bestVal) {
      bestVal = val
      bestCol = col
    }
    if (val > alpha) alpha = val
  }

  return bestCol
}
