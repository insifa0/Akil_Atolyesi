export type BallPlayer = 'basket' | 'futbol'
export type CellOwner = BallPlayer | null
export type TurnPhase = 'pick_f1' | 'pick_f2' | 'pick_factor' | 'place_ball'

export const BOARD_SIZE = 10
export const WIN_LENGTH = 4

export interface CarpisanState {
  board: CellOwner[][]
  f1: number | null // Basketbolcu çarpanı (1..10)
  f2: number | null // Futbolcu çarpanı (1..10)
  turn: BallPlayer
  phase: TurnPhase
  moveCount: number
  lastPlaced: [number, number] | null
  winner: BallPlayer | 'draw' | null
  winLine: Array<[number, number]> | null
}

export function getCellProduct(row: number, col: number): number {
  return (row + 1) * (col + 1)
}

export function createInitialState(): CarpisanState {
  return {
    board: Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => null),
    ),
    f1: null,
    f2: null,
    turn: 'basket',
    phase: 'pick_f1',
    moveCount: 0,
    lastPlaced: null,
    winner: null,
    winLine: null,
  }
}

export function getMatchingEmptyCells(
  board: CellOwner[][],
  product: number,
): Array<[number, number]> {
  const cells: Array<[number, number]> = []
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === null && getCellProduct(r, c) === product) {
        cells.push([r, c])
      }
    }
  }
  return cells
}

export function getValidFactorsForPlayer(state: CarpisanState): number[] {
  if (state.winner) return []
  if (state.phase === 'pick_f1' || state.phase === 'pick_f2') {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  }
  const fixed = state.turn === 'basket' ? state.f2 : state.f1
  if (fixed === null) return []
  const valid: number[] = []
  for (let n = 1; n <= 10; n++) {
    if (getMatchingEmptyCells(state.board, n * fixed).length > 0) {
      valid.push(n)
    }
  }
  return valid
}

export function findWinLine(
  board: CellOwner[][],
  player: BallPlayer,
): Array<[number, number]> | null {
  const dirs: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== player) continue
      for (const [dr, dc] of dirs) {
        const line: Array<[number, number]> = [[r, c]]
        for (let k = 1; k < WIN_LENGTH; k++) {
          const nr = r + dr * k
          const nc = c + dc * k
          if (
            nr < 0 ||
            nr >= BOARD_SIZE ||
            nc < 0 ||
            nc >= BOARD_SIZE ||
            board[nr][nc] !== player
          ) {
            break
          }
          line.push([nr, nc])
        }
        if (line.length === WIN_LENGTH) return line
      }
    }
  }
  return null
}

export function selectFactor(state: CarpisanState, factor: number): CarpisanState | null {
  if (state.winner || factor < 1 || factor > 10) return null

  if (state.phase === 'pick_f1') {
    return {
      ...state,
      f1: factor,
      turn: 'futbol',
      phase: 'pick_f2',
    }
  }

  if (state.phase === 'pick_f2') {
    // Futbolcu picks f2, then Basketbolcu places on f1 * f2
    return {
      ...state,
      f2: factor,
      turn: 'basket',
      phase: 'place_ball',
    }
  }

  // In place_ball phase (after move 1, or allowing active player to pick/change their factor)
  const fixed = state.turn === 'basket' ? state.f2 : state.f1
  if (fixed === null) return null
  if (getMatchingEmptyCells(state.board, factor * fixed).length === 0) {
    return null
  }

  return {
    ...state,
    f1: state.turn === 'basket' ? factor : state.f1,
    f2: state.turn === 'futbol' ? factor : state.f2,
    phase: 'place_ball',
  }
}

export function placeBall(
  state: CarpisanState,
  row: number,
  col: number,
): CarpisanState | null {
  if (state.winner || state.phase !== 'place_ball') return null
  if (state.f1 === null || state.f2 === null) return null
  if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return null
  if (state.board[row][col] !== null) return null

  const target = state.f1 * state.f2
  if (getCellProduct(row, col) !== target) return null

  const nextBoard = state.board.map((r) => [...r])
  nextBoard[row][col] = state.turn

  const winLine = findWinLine(nextBoard, state.turn)
  if (winLine) {
    return {
      ...state,
      board: nextBoard,
      moveCount: state.moveCount + 1,
      lastPlaced: [row, col],
      winner: state.turn,
      winLine,
    }
  }

  const nextTurn: BallPlayer = state.turn === 'basket' ? 'futbol' : 'basket'
  const nextState: CarpisanState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    phase: 'pick_factor',
    moveCount: state.moveCount + 1,
    lastPlaced: [row, col],
    winner: null,
    winLine: null,
  }

  // If next player has no valid factor producing an empty cell, end as draw
  if (getValidFactorsForPlayer(nextState).length === 0) {
    return { ...nextState, winner: 'draw' }
  }

  return nextState
}
