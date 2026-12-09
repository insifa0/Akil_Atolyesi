export type Player = 1 | 2
export type Cell = 0 | Player
export type GomokuRuleMode = 'atLeastFive' | 'exactFive'

export const BOARD_SIZE = 11
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

export interface GomokuState {
  board: Cell[]
  currentPlayer: Player
  ruleMode: GomokuRuleMode
  winner: Player | 'draw' | null
  winningLine: number[]
  lastMove: number | null
  moveCount: number
}

const AXES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]

export function toIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

export function fromIndex(index: number): { row: number; col: number } {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE }
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(ruleMode: GomokuRuleMode = 'atLeastFive'): GomokuState {
  return {
    board: Array<Cell>(CELL_COUNT).fill(0),
    currentPlayer: 1,
    ruleMode,
    winner: null,
    winningLine: [],
    lastMove: null,
    moveCount: 0,
  }
}

export function isValidMove(state: GomokuState, index: number): boolean {
  if (state.winner !== null) return false
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return false
  return state.board[index] === 0
}

export function checkLineWin(
  board: readonly Cell[],
  index: number,
  player: Player,
  ruleMode: GomokuRuleMode,
): number[] | null {
  const { row, col } = fromIndex(index)
  if (board[index] !== player) return null

  for (const [dr, dc] of AXES) {
    const before: number[] = []
    let r = row - dr
    let c = col - dc
    while (inBounds(r, c) && board[toIndex(r, c)] === player) {
      before.push(toIndex(r, c))
      r -= dr
      c -= dc
    }
    before.reverse()

    const after: number[] = []
    r = row + dr
    c = col + dc
    while (inBounds(r, c) && board[toIndex(r, c)] === player) {
      after.push(toIndex(r, c))
      r += dr
      c += dc
    }

    const line = [...before, index, ...after]
    if (ruleMode === 'exactFive') {
      if (line.length === 5) return line
    } else if (line.length >= 5) {
      return line
    }
  }

  return null
}

export function applyMove(state: GomokuState, index: number): GomokuState {
  if (!isValidMove(state, index)) return state

  const board = state.board.slice()
  const player = state.currentPlayer
  board[index] = player
  const moveCount = state.moveCount + 1

  const winLine = checkLineWin(board, index, player, state.ruleMode)
  if (winLine) {
    return {
      ...state,
      board,
      winner: player,
      winningLine: winLine,
      lastMove: index,
      moveCount,
    }
  }

  if (moveCount >= CELL_COUNT) {
    return {
      ...state,
      board,
      winner: 'draw',
      winningLine: [],
      lastMove: index,
      moveCount,
    }
  }

  return {
    ...state,
    board,
    currentPlayer: otherPlayer(player),
    winner: null,
    winningLine: [],
    lastMove: index,
    moveCount,
  }
}

function evaluateMoveForPlayer(
  board: readonly Cell[],
  index: number,
  player: Player,
  ruleMode: GomokuRuleMode,
): number {
  const { row, col } = fromIndex(index)
  let totalScore = 0
  let openThrees = 0
  let fours = 0

  for (const [dr, dc] of AXES) {
    let countBefore = 0
    let r = row - dr
    let c = col - dc
    while (inBounds(r, c) && board[toIndex(r, c)] === player) {
      countBefore++
      r -= dr
      c -= dc
    }
    const openBefore = inBounds(r, c) && board[toIndex(r, c)] === 0
    // Look one further for broken pattern (gapped 3/4)
    let gapBefore = 0
    if (openBefore) {
      let gr = r - dr
      let gc = c - dc
      while (inBounds(gr, gc) && board[toIndex(gr, gc)] === player) {
        gapBefore++
        gr -= dr
        gc -= dc
      }
    }

    let countAfter = 0
    r = row + dr
    c = col + dc
    while (inBounds(r, c) && board[toIndex(r, c)] === player) {
      countAfter++
      r += dr
      c += dc
    }
    const openAfter = inBounds(r, c) && board[toIndex(r, c)] === 0
    let gapAfter = 0
    if (openAfter) {
      let gr = r + dr
      let gc = c + dc
      while (inBounds(gr, gc) && board[toIndex(gr, gc)] === player) {
        gapAfter++
        gr += dr
        gc += dc
      }
    }

    const total = countBefore + 1 + countAfter
    const openEnds = (openBefore ? 1 : 0) + (openAfter ? 1 : 0)

    if (ruleMode === 'exactFive' && total > 5) {
      // Overline is invalid as a win in exactFive mode
      totalScore -= 50
      continue
    }

    if (total >= 5) {
      return 1_000_000
    }

    if (total === 4) {
      if (openEnds === 2) {
        totalScore += 90_000
        fours++
      } else if (openEnds === 1) {
        totalScore += 12_000
        fours++
      }
    } else if (total === 3) {
      if (openEnds === 2) {
        totalScore += 8_500
        openThrees++
      } else if (openEnds === 1) {
        totalScore += 900
      }
    } else if (total === 2) {
      if (openEnds === 2) {
        totalScore += 650
      } else if (openEnds === 1) {
        totalScore += 120
      }
    } else if (total === 1 && openEnds === 2) {
      totalScore += 25
    }

    // Broken four / three bonus (e.g. XX_X or X_XX)
    const bestBroken = Math.max(total + gapBefore, total + gapAfter)
    if (bestBroken === 4 && (gapBefore > 0 || gapAfter > 0)) {
      totalScore += 6_500
      fours++
    } else if (bestBroken === 3 && openEnds === 2 && (gapBefore > 0 || gapAfter > 0)) {
      totalScore += 1_800
    }
  }

  // Fork bonuses (double four, four + open three, double open three)
  if (fours >= 2) totalScore += 60_000
  else if (fours >= 1 && openThrees >= 1) totalScore += 45_000
  else if (openThrees >= 2) totalScore += 22_000

  return totalScore
}

function getCandidateMoves(board: readonly Cell[]): number[] {
  const occupied: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] !== 0) occupied.push(i)
  }

  if (occupied.length === 0) {
    return [toIndex(Math.floor(BOARD_SIZE / 2), Math.floor(BOARD_SIZE / 2))]
  }

  const candidateSet = new Set<number>()
  for (const idx of occupied) {
    const { row, col } = fromIndex(idx)
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nr = row + dr
        const nc = col + dc
        if (inBounds(nr, nc)) {
          const nIdx = toIndex(nr, nc)
          if (board[nIdx] === 0) candidateSet.add(nIdx)
        }
      }
    }
  }

  if (candidateSet.size > 0) return Array.from(candidateSet)

  const fallback: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === 0) fallback.push(i)
  }
  return fallback
}

export function chooseBotMove(state: GomokuState): number | null {
  if (state.winner !== null) return null

  const bot = state.currentPlayer
  const opp = otherPlayer(bot)
  const candidates = getCandidateMoves(state.board)
  if (candidates.length === 0) return null

  const center = Math.floor(BOARD_SIZE / 2)
  let bestIndex = candidates[0]
  let bestScore = -Infinity

  for (const idx of candidates) {
    // Immediate win check
    const nextBoard = state.board.slice()
    nextBoard[idx] = bot
    if (checkLineWin(nextBoard, idx, bot, state.ruleMode)) {
      return idx
    }

    const attack = evaluateMoveForPlayer(state.board, idx, bot, state.ruleMode)
    const defense = evaluateMoveForPlayer(state.board, idx, opp, state.ruleMode)

    const { row, col } = fromIndex(idx)
    const centerDist = Math.abs(row - center) + Math.abs(col - center)
    const centerBonus = (BOARD_SIZE - centerDist) * 4

    // Prioritize blocking opponent's immediate win (defense >= 1_000_000) above non-winning attacks
    let combined: number
    if (defense >= 1_000_000) {
      combined = 500_000 + attack * 0.1 + centerBonus
    } else {
      combined = attack * 1.08 + defense * 1.0 + centerBonus
    }

    if (combined > bestScore) {
      bestScore = combined
      bestIndex = idx
    }
  }

  return bestIndex
}
