export type Player = 1 | 2
export type Cell = 0 | Player
export type Quadrant = 0 | 1 | 2 | 3
export type RotateDir = 'cw' | 'ccw'
export type PentagoPhase = 'place' | 'rotate'

export const BOARD_SIZE = 6
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

export interface PentagoState {
  board: Cell[]
  currentPlayer: Player
  phase: PentagoPhase
  winner: Player | 'draw' | null
  winningCells: number[]
  lastPlaced: number | null
  lastRotation: { quadrant: Quadrant; direction: RotateDir } | null
  moveCount: number
}

export interface PentagoBotMove {
  placeIndex: number
  quadrant: Quadrant
  direction: RotateDir
}

export function toIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

export function fromIndex(index: number): { row: number; col: number } {
  return { row: Math.floor(index / BOARD_SIZE), col: index % BOARD_SIZE }
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

// Precompute all 32 possible 5-in-a-row lines on a 6x6 board
const FIVE_LINES: readonly (readonly [number, number, number, number, number])[] = (() => {
  const lines: [number, number, number, number, number][] = []
  // Horizontal (12)
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c <= 1; c++) {
      lines.push([
        toIndex(r, c),
        toIndex(r, c + 1),
        toIndex(r, c + 2),
        toIndex(r, c + 3),
        toIndex(r, c + 4),
      ])
    }
  }
  // Vertical (12)
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r <= 1; r++) {
      lines.push([
        toIndex(r, c),
        toIndex(r + 1, c),
        toIndex(r + 2, c),
        toIndex(r + 3, c),
        toIndex(r + 4, c),
      ])
    }
  }
  // Diagonal \ (4)
  for (let r = 0; r <= 1; r++) {
    for (let c = 0; c <= 1; c++) {
      lines.push([
        toIndex(r, c),
        toIndex(r + 1, c + 1),
        toIndex(r + 2, c + 2),
        toIndex(r + 3, c + 3),
        toIndex(r + 4, c + 4),
      ])
    }
  }
  // Diagonal / (4)
  for (let r = 0; r <= 1; r++) {
    for (let c = 4; c <= 5; c++) {
      lines.push([
        toIndex(r, c),
        toIndex(r + 1, c - 1),
        toIndex(r + 2, c - 2),
        toIndex(r + 3, c - 3),
        toIndex(r + 4, c - 4),
      ])
    }
  }
  return lines
})()

export function createInitialState(): PentagoState {
  return {
    board: Array<Cell>(CELL_COUNT).fill(0),
    currentPlayer: 1,
    phase: 'place',
    winner: null,
    winningCells: [],
    lastPlaced: null,
    lastRotation: null,
    moveCount: 0,
  }
}

export function findFiveInARow(board: readonly Cell[], player: Player): number[] | null {
  for (const line of FIVE_LINES) {
    if (
      board[line[0]] === player &&
      board[line[1]] === player &&
      board[line[2]] === player &&
      board[line[3]] === player &&
      board[line[4]] === player
    ) {
      return [...line]
    }
  }
  return null
}

export function rotateQuadrantBoard(
  board: readonly Cell[],
  quadrant: Quadrant,
  direction: RotateDir,
): Cell[] {
  const next = board.slice()
  const r0 = Math.floor(quadrant / 2) * 3
  const c0 = (quadrant % 2) * 3

  for (let lr = 0; lr < 3; lr++) {
    for (let lc = 0; lc < 3; lc++) {
      const val = board[toIndex(r0 + lr, c0 + lc)]
      const nr = direction === 'cw' ? lc : 2 - lc
      const nc = direction === 'cw' ? 2 - lr : lr
      next[toIndex(r0 + nr, c0 + nc)] = val
    }
  }
  return next
}

function mapRotatedIndex(
  index: number | null,
  quadrant: Quadrant,
  direction: RotateDir,
): number | null {
  if (index === null) return null
  const { row, col } = fromIndex(index)
  const r0 = Math.floor(quadrant / 2) * 3
  const c0 = (quadrant % 2) * 3
  if (row < r0 || row >= r0 + 3 || col < c0 || col >= c0 + 3) return index
  const lr = row - r0
  const lc = col - c0
  const nr = direction === 'cw' ? lc : 2 - lc
  const nc = direction === 'cw' ? 2 - lr : lr
  return toIndex(r0 + nr, c0 + nc)
}

export function canPlace(state: PentagoState, index: number): boolean {
  if (state.winner !== null || state.phase !== 'place') return false
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return false
  return state.board[index] === 0
}

export function placeStone(state: PentagoState, index: number): PentagoState {
  if (!canPlace(state, index)) return state

  const board = state.board.slice()
  const player = state.currentPlayer
  board[index] = player
  const moveCount = state.moveCount + 1

  // Instant 5-in-a-row win check immediately upon placement (before rotation)
  const instantWin = findFiveInARow(board, player)
  if (instantWin) {
    return {
      ...state,
      board,
      phase: 'place',
      winner: player,
      winningCells: instantWin,
      lastPlaced: index,
      moveCount,
    }
  }

  return {
    ...state,
    board,
    phase: 'rotate',
    winner: null,
    winningCells: [],
    lastPlaced: index,
    moveCount,
  }
}

export function rotateQuadrant(
  state: PentagoState,
  quadrant: Quadrant,
  direction: RotateDir,
): PentagoState {
  if (state.winner !== null || state.phase !== 'rotate') return state
  if (quadrant < 0 || quadrant > 3) return state

  const board = rotateQuadrantBoard(state.board, quadrant, direction)
  const lastPlaced = mapRotatedIndex(state.lastPlaced, quadrant, direction)

  const p1Win = findFiveInARow(board, 1)
  const p2Win = findFiveInARow(board, 2)

  // Simultaneous double 5-in-a-row after rotation results in a draw
  if (p1Win && p2Win) {
    return {
      ...state,
      board,
      phase: 'place',
      winner: 'draw',
      winningCells: Array.from(new Set([...p1Win, ...p2Win])),
      lastPlaced,
      lastRotation: { quadrant, direction },
    }
  }

  if (p1Win) {
    return {
      ...state,
      board,
      phase: 'place',
      winner: 1,
      winningCells: p1Win,
      lastPlaced,
      lastRotation: { quadrant, direction },
    }
  }

  if (p2Win) {
    return {
      ...state,
      board,
      phase: 'place',
      winner: 2,
      winningCells: p2Win,
      lastPlaced,
      lastRotation: { quadrant, direction },
    }
  }

  if (state.moveCount >= CELL_COUNT) {
    return {
      ...state,
      board,
      phase: 'place',
      winner: 'draw',
      winningCells: [],
      lastPlaced,
      lastRotation: { quadrant, direction },
    }
  }

  return {
    ...state,
    board,
    currentPlayer: otherPlayer(state.currentPlayer),
    phase: 'place',
    winner: null,
    winningCells: [],
    lastPlaced,
    lastRotation: { quadrant, direction },
  }
}

const QUADRANT_CENTERS: readonly number[] = [
  toIndex(1, 1),
  toIndex(1, 4),
  toIndex(4, 1),
  toIndex(4, 4),
]

function evaluateBoard(board: readonly Cell[], ai: Player): number {
  const opp = otherPlayer(ai)
  let score = 0

  for (const line of FIVE_LINES) {
    let aiCount = 0
    let oppCount = 0
    for (let i = 0; i < 5; i++) {
      const c = board[line[i]]
      if (c === ai) aiCount++
      else if (c === opp) oppCount++
    }
    if (aiCount > 0 && oppCount > 0) continue
    if (aiCount === 5) score += 100_000
    else if (aiCount === 4) score += 550
    else if (aiCount === 3) score += 65
    else if (aiCount === 2) score += 12
    else if (aiCount === 1) score += 2
    else if (oppCount === 5) score -= 100_000
    else if (oppCount === 4) score -= 720
    else if (oppCount === 3) score -= 85
    else if (oppCount === 2) score -= 14
    else if (oppCount === 1) score -= 2
  }

  // Quadrant centers are invariant under rotation and strategically strong
  for (const center of QUADRANT_CENTERS) {
    if (board[center] === ai) score += 24
    else if (board[center] === opp) score -= 20
  }

  return score
}

function opponentHasImmediateWin(board: readonly Cell[], opp: Player): boolean {
  const ai = otherPlayer(opp)
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] !== 0) continue
    const placed = board.slice()
    placed[i] = opp
    if (findFiveInARow(placed, opp)) return true
    for (let q = 0; q < 4; q++) {
      for (const dir of ['cw', 'ccw'] as const) {
        const rot = rotateQuadrantBoard(placed, q as Quadrant, dir)
        if (findFiveInARow(rot, opp) && !findFiveInARow(rot, ai)) {
          return true
        }
      }
    }
  }
  return false
}

export function chooseBotRotation(state: PentagoState): { quadrant: Quadrant; direction: RotateDir } | null {
  if (state.winner !== null || state.phase !== 'rotate') return null
  const ai = state.currentPlayer
  const opp = otherPlayer(ai)

  let best: { quadrant: Quadrant; direction: RotateDir } = { quadrant: 0, direction: 'cw' }
  let bestScore = -Infinity

  for (let q = 0; q < 4; q++) {
    for (const dir of ['cw', 'ccw'] as const) {
      const rotated = rotateQuadrantBoard(state.board, q as Quadrant, dir)
      const aiWin = findFiveInARow(rotated, ai) !== null
      const oppWin = findFiveInARow(rotated, opp) !== null
      if (aiWin && !oppWin) return { quadrant: q as Quadrant, direction: dir }
      let score = evaluateBoard(rotated, ai)
      if (aiWin && oppWin) score = 0
      else if (oppWin) score = -1_000_000
      if (score > bestScore) {
        bestScore = score
        best = { quadrant: q as Quadrant, direction: dir }
      }
    }
  }
  return best
}

export function chooseBotTurn(state: PentagoState): PentagoBotMove | null {
  if (state.winner !== null || state.phase !== 'place') return null
  const ai = state.currentPlayer
  const opp = otherPlayer(ai)

  const emptyCells: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] === 0) emptyCells.push(i)
  }
  if (emptyCells.length === 0) return null

  // 1. Check immediate win upon placement (or placement + rotation)
  const scoredCandidates: { move: PentagoBotMove; board: Cell[]; score: number }[] = []

  for (const idx of emptyCells) {
    const placed = state.board.slice()
    placed[idx] = ai
    if (findFiveInARow(placed, ai)) {
      return { placeIndex: idx, quadrant: 0, direction: 'cw' }
    }

    for (let q = 0; q < 4; q++) {
      for (const dir of ['cw', 'ccw'] as const) {
        const rotated = rotateQuadrantBoard(placed, q as Quadrant, dir)
        const aiWin = findFiveInARow(rotated, ai) !== null
        const oppWin = findFiveInARow(rotated, opp) !== null
        if (aiWin && !oppWin) {
          return { placeIndex: idx, quadrant: q as Quadrant, direction: dir }
        }
        let score = evaluateBoard(rotated, ai)
        if (aiWin && oppWin) score = -50
        else if (oppWin) score = -1_000_000
        scoredCandidates.push({
          move: { placeIndex: idx, quadrant: q as Quadrant, direction: dir },
          board: rotated,
          score,
        })
      }
    }
  }

  scoredCandidates.sort((a, b) => b.score - a.score)

  // 2. Verify top candidates don't hand opponent an immediate 1-turn win
  const topN = Math.min(18, scoredCandidates.length)
  for (let i = 0; i < topN; i++) {
    const cand = scoredCandidates[i]
    if (cand.score <= -500_000) break
    if (!opponentHasImmediateWin(cand.board, opp)) {
      return cand.move
    }
  }

  return scoredCandidates[0].move
}
