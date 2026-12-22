import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type CubeCell = 0 | Player

export interface GridCoord {
  r: number
  c: number
}

export type PushSide = 'top' | 'bottom' | 'left' | 'right'

export interface QuixoMove {
  from: GridCoord
  to: GridCoord // Push-in entry cell on opposite end of row or column
  side: PushSide
}

export interface QuixoState {
  board: CubeCell[][] // 5x5
  currentPlayer: Player
  moveCount: number
  winner: Player | 'draw' | null
  drawReason?: 'repetition' | 'move-limit' | null
  positionCounts?: Record<string, number>
  winningLine: GridCoord[]
  selfLoss: boolean // true if mover created opponent's 5-in-a-row
  lastMove: QuixoMove | null
}

export const QUIXO_SIZE = 5
export const QUIXO_MAX_MOVES = 100

export function getQuixoPositionKey(
  board: readonly (readonly CubeCell[])[],
  currentPlayer: Player,
): string {
  return `${board.map((row) => row.join('')).join('')}:${currentPlayer}`
}

export function createInitialQuixoState(): QuixoState {
  const board: CubeCell[][] = Array.from({ length: QUIXO_SIZE }, () =>
    Array<CubeCell>(QUIXO_SIZE).fill(0),
  )
  return {
    board,
    currentPlayer: 1,
    moveCount: 0,
    winner: null,
    drawReason: null,
    positionCounts: { [getQuixoPositionKey(board, 1)]: 1 },
    winningLine: [],
    selfLoss: false,
    lastMove: null,
  }
}

export function isBorderCell(r: number, c: number): boolean {
  return (
    r >= 0 &&
    r < QUIXO_SIZE &&
    c >= 0 &&
    c < QUIXO_SIZE &&
    (r === 0 || r === QUIXO_SIZE - 1 || c === 0 || c === QUIXO_SIZE - 1)
  )
}

export function canSelectCube(state: QuixoState, r: number, c: number): boolean {
  if (state.winner !== null) return false
  if (!isBorderCell(r, c)) return false
  const val = state.board[r][c]
  return val === 0 || val === state.currentPlayer
}

export function getLegalPushTargets(from: GridCoord): QuixoMove[] {
  const { r, c } = from
  if (!isBorderCell(r, c)) return []
  const targets: QuixoMove[] = []
  if (r !== 0) targets.push({ from, to: { r: 0, c }, side: 'top' })
  if (r !== QUIXO_SIZE - 1) targets.push({ from, to: { r: QUIXO_SIZE - 1, c }, side: 'bottom' })
  if (c !== 0) targets.push({ from, to: { r, c: 0 }, side: 'left' })
  if (c !== QUIXO_SIZE - 1) targets.push({ from, to: { r, c: QUIXO_SIZE - 1 }, side: 'right' })
  return targets
}

export function getAllLegalQuixoMoves(state: QuixoState): QuixoMove[] {
  if (state.winner !== null) return []
  const moves: QuixoMove[] = []
  for (let r = 0; r < QUIXO_SIZE; r++) {
    for (let c = 0; c < QUIXO_SIZE; c++) {
      if (canSelectCube(state, r, c)) {
        moves.push(...getLegalPushTargets({ r, c }))
      }
    }
  }
  return moves
}

const ALL_LINES: readonly (readonly GridCoord[])[] = (() => {
  const lines: GridCoord[][] = []
  for (let r = 0; r < QUIXO_SIZE; r++) {
    lines.push(Array.from({ length: QUIXO_SIZE }, (_, c) => ({ r, c })))
  }
  for (let c = 0; c < QUIXO_SIZE; c++) {
    lines.push(Array.from({ length: QUIXO_SIZE }, (_, r) => ({ r, c })))
  }
  lines.push(Array.from({ length: QUIXO_SIZE }, (_, i) => ({ r: i, c: i })))
  lines.push(Array.from({ length: QUIXO_SIZE }, (_, i) => ({ r: i, c: QUIXO_SIZE - 1 - i })))
  return lines
})()

export function findFiveInARow(board: readonly (readonly CubeCell[])[], player: Player): GridCoord[] {
  for (const line of ALL_LINES) {
    if (line.every((p) => board[p.r][p.c] === player)) {
      return [...line]
    }
  }
  return []
}

export function applyQuixoMove(state: QuixoState, move: QuixoMove): QuixoState {
  if (!canSelectCube(state, move.from.r, move.from.c)) return state
  const legal = getLegalPushTargets(move.from).some(
    (m) => m.to.r === move.to.r && m.to.c === move.to.c && m.side === move.side,
  )
  if (!legal) return state

  const nextBoard = state.board.map((row) => [...row])
  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1
  const { r, c } = move.from

  if (move.side === 'top') {
    // Shift (0..r-1, c) down by 1; insert player at (0, c)
    for (let i = r; i > 0; i--) {
      nextBoard[i][c] = nextBoard[i - 1][c]
    }
    nextBoard[0][c] = player
  } else if (move.side === 'bottom') {
    // Shift (r+1..4, c) up by 1; insert player at (4, c)
    for (let i = r; i < QUIXO_SIZE - 1; i++) {
      nextBoard[i][c] = nextBoard[i + 1][c]
    }
    nextBoard[QUIXO_SIZE - 1][c] = player
  } else if (move.side === 'left') {
    // Shift (r, 0..c-1) right by 1; insert player at (r, 0)
    for (let j = c; j > 0; j--) {
      nextBoard[r][j] = nextBoard[r][j - 1]
    }
    nextBoard[r][0] = player
  } else {
    // Shift (r, c+1..4) left by 1; insert player at (r, 4)
    for (let j = c; j < QUIXO_SIZE - 1; j++) {
      nextBoard[r][j] = nextBoard[r][j + 1]
    }
    nextBoard[r][QUIXO_SIZE - 1] = player
  }

  const nextMoveCount = state.moveCount + 1
  const pickedWasBlank = state.board[r][c] === 0

  // Official Quixo rule: if mover completes opponent's 5-in-a-row, OPPONENT WINS immediately!
  const oppLine = findFiveInARow(nextBoard, opp)
  if (oppLine.length > 0) {
    return {
      board: nextBoard,
      currentPlayer: opp,
      moveCount: nextMoveCount,
      winner: opp,
      drawReason: null,
      positionCounts: undefined,
      winningLine: oppLine,
      selfLoss: true,
      lastMove: move,
    }
  }

  const myLine = findFiveInARow(nextBoard, player)
  if (myLine.length > 0) {
    return {
      board: nextBoard,
      currentPlayer: opp,
      moveCount: nextMoveCount,
      winner: player,
      drawReason: null,
      positionCounts: undefined,
      winningLine: myLine,
      selfLoss: false,
      lastMove: move,
    }
  }

  const nextKey = getQuixoPositionKey(nextBoard, opp)
  let nextCounts: Record<string, number>
  if (pickedWasBlank) {
    nextCounts = { [nextKey]: 1 }
  } else {
    const prevKey = getQuixoPositionKey(state.board, player)
    const base = state.positionCounts ?? { [prevKey]: 1 }
    nextCounts = { ...base, [nextKey]: (base[nextKey] ?? 0) + 1 }
  }

  if (nextCounts[nextKey] >= 3) {
    return {
      board: nextBoard,
      currentPlayer: opp,
      moveCount: nextMoveCount,
      winner: 'draw',
      drawReason: 'repetition',
      positionCounts: nextCounts,
      winningLine: [],
      selfLoss: false,
      lastMove: move,
    }
  }

  if (nextMoveCount >= QUIXO_MAX_MOVES) {
    return {
      board: nextBoard,
      currentPlayer: opp,
      moveCount: nextMoveCount,
      winner: 'draw',
      drawReason: 'move-limit',
      positionCounts: nextCounts,
      winningLine: [],
      selfLoss: false,
      lastMove: move,
    }
  }

  return {
    board: nextBoard,
    currentPlayer: opp,
    moveCount: nextMoveCount,
    winner: null,
    drawReason: null,
    positionCounts: nextCounts,
    winningLine: [],
    selfLoss: false,
    lastMove: move,
  }
}

function evaluateQuixo(state: QuixoState, perspective: Player): number {
  const opp: Player = perspective === 1 ? 2 : 1
  if (state.winner === perspective) return 100000
  if (state.winner === opp) return -100000
  if (state.winner === 'draw') return 0

  let score = 0
  const weights = [0, 3, 18, 85, 420, 100000]

  for (const line of ALL_LINES) {
    let myCount = 0
    let oppCount = 0
    for (const p of line) {
      const cell = state.board[p.r][p.c]
      if (cell === perspective) myCount++
      else if (cell === opp) oppCount++
    }
    if (oppCount === 0 && myCount > 0) score += weights[myCount]
    else if (myCount === 0 && oppCount > 0) score -= weights[oppCount] * 1.15
    else {
      // Mixed line still gives minor advantage for 4-of-5 slide potential
      if (myCount === 4) score += 25
      if (oppCount === 4) score -= 35
    }
  }

  // Center control slight tiebreaker
  if (state.board[2][2] === perspective) score += 8
  else if (state.board[2][2] === opp) score -= 8

  return score
}

export function pickQuixoBotMove(state: QuixoState, difficulty: Difficulty): QuixoMove | null {
  const moves = getAllLegalQuixoMoves(state)
  if (moves.length === 0) return null

  const bot = state.currentPlayer

  const scored = moves.map((move) => {
    const next = applyQuixoMove(state, move)
    return { move, next, val: evaluateQuixo(next, bot) }
  })

  // Immediate win check
  const immediateWin = scored.find((s) => s.next.winner === bot)
  if (immediateWin) return immediateWin.move

  // Filter out self-losing moves unless all moves lose (keep draws as safe)
  const safe = scored.filter((s) => s.next.winner === null || s.next.winner === 'draw')
  const candidates = safe.length > 0 ? safe : scored
  candidates.sort((a, b) => b.val - a.val)

  if (difficulty === 'kolay') {
    const pool = candidates.slice(0, Math.min(10, candidates.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  if (difficulty === 'orta') {
    const pool = candidates.slice(0, Math.min(4, candidates.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  // 'zor': 2-ply lookahead over top 14 safe candidates
  const top = candidates.slice(0, Math.min(14, candidates.length))
  let bestMove = top[0].move
  let bestVal = -Infinity

  for (const cand of top) {
    let worstForBot: number
    if (cand.next.winner !== null) {
      worstForBot = cand.val
    } else {
      const oppMoves = getAllLegalQuixoMoves(cand.next)
      worstForBot = oppMoves.length === 0 ? cand.val : Infinity
      for (const om of oppMoves) {
        const afterOpp = applyQuixoMove(cand.next, om)
        const v = evaluateQuixo(afterOpp, bot)
        if (v < worstForBot) worstForBot = v
        if (worstForBot <= -90000) break // Opponent has immediate win!
      }
    }
    const combined = worstForBot + cand.val * 0.12 + Math.random() * 2
    if (combined > bestVal) {
      bestVal = combined
      bestMove = cand.move
    }
  }
  return bestMove
}
