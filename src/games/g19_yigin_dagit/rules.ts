import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'
export type Pebble = 'p1' | 'p2' | 'neutral'

export interface Pos {
  r: number
  c: number
}

export interface QawaleMove {
  origin: Pos
  path: Pos[]
}

export interface QawaleState {
  board: Pebble[][][] // 4x4 grid, each cell is [bottom, ..., top]
  turn: Player
  reserves: Record<Player, number>
  winner: Player | 'draw' | null
  winLine: Pos[] | null
  lastMove: { origin: Pos; path: Pos[]; player: Player } | null
  moveCount: number
}

export const BOARD_SIZE = 4

const DIRS: readonly Pos[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
]

export const WIN_LINES: readonly (readonly Pos[])[] = [
  // 4 rows
  [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 0, c: 3 }],
  [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }],
  [{ r: 2, c: 0 }, { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 }],
  [{ r: 3, c: 0 }, { r: 3, c: 1 }, { r: 3, c: 2 }, { r: 3, c: 3 }],
  // 4 cols
  [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 2, c: 0 }, { r: 3, c: 0 }],
  [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 3, c: 1 }],
  [{ r: 0, c: 2 }, { r: 1, c: 2 }, { r: 2, c: 2 }, { r: 3, c: 2 }],
  [{ r: 0, c: 3 }, { r: 1, c: 3 }, { r: 2, c: 3 }, { r: 3, c: 3 }],
  // 2 diagonals
  [{ r: 0, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 2 }, { r: 3, c: 3 }],
  [{ r: 0, c: 3 }, { r: 1, c: 2 }, { r: 2, c: 1 }, { r: 3, c: 0 }],
]

export function createInitialState(): QawaleState {
  const board: Pebble[][][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => []),
  )
  board[0][0] = ['neutral', 'neutral']
  board[0][3] = ['neutral', 'neutral']
  board[3][0] = ['neutral', 'neutral']
  board[3][3] = ['neutral', 'neutral']

  return {
    board,
    turn: 'p1',
    reserves: { p1: 8, p2: 8 },
    winner: null,
    winLine: null,
    lastMove: null,
    moveCount: 0,
  }
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.r === b.r && a.c === b.c
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE
}

export function getTopPebble(board: readonly (readonly (readonly Pebble[])[])[], r: number, c: number): Pebble | null {
  const stack = board[r][c]
  return stack.length > 0 ? stack[stack.length - 1] : null
}

export function getNonEmptyCells(board: readonly (readonly (readonly Pebble[])[])[]): Pos[] {
  const cells: Pos[] = []
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c].length > 0) cells.push({ r, c })
    }
  }
  return cells
}

/**
 * Valid next orthogonal cells when sowing from `origin` along `path` so far.
 * Strictly enforces the No U-Turn rule: cannot immediately step back to the previous square.
 */
export function getValidNextSteps(origin: Pos, path: readonly Pos[]): Pos[] {
  const cur = path.length === 0 ? origin : path[path.length - 1]
  const forbidden =
    path.length === 0 ? null : path.length === 1 ? origin : path[path.length - 2]

  const result: Pos[] = []
  for (const d of DIRS) {
    const nr = cur.r + d.r
    const nc = cur.c + d.c
    if (!inBounds(nr, nc)) continue
    if (forbidden && nr === forbidden.r && nc === forbidden.c) continue
    result.push({ r: nr, c: nc })
  }
  return result
}

export function isValidMove(state: QawaleState, origin: Pos, path: readonly Pos[]): boolean {
  if (state.winner !== null) return false
  if (state.reserves[state.turn] <= 0) return false
  if (!inBounds(origin.r, origin.c)) return false

  const baseStack = state.board[origin.r][origin.c]
  if (baseStack.length === 0) return false

  const expectedLen = baseStack.length + 1
  if (path.length !== expectedLen) return false

  for (let i = 0; i < path.length; i++) {
    const allowed = getValidNextSteps(origin, path.slice(0, i))
    if (!allowed.some((p) => samePos(p, path[i]))) {
      return false
    }
  }
  return true
}

export function findWinLine(
  board: readonly (readonly (readonly Pebble[])[])[],
  player: Player,
): Pos[] | null {
  for (const line of WIN_LINES) {
    if (line.every((p) => getTopPebble(board, p.r, p.c) === player)) {
      return [...line]
    }
  }
  return null
}

function applyMoveUnchecked(state: QawaleState, origin: Pos, path: readonly Pos[]): QawaleState {
  const player = state.turn
  const opp: Player = player === 'p1' ? 'p2' : 'p1'

  const nextBoard: Pebble[][][] = state.board.map((row) => row.map((stack) => [...stack]))
  const hand: Pebble[] = [...nextBoard[origin.r][origin.c], player]
  nextBoard[origin.r][origin.c] = []

  // Distribute bottom-to-top along path
  for (let i = 0; i < hand.length; i++) {
    const step = path[i]
    nextBoard[step.r][step.c].push(hand[i])
  }

  const nextReserves: Record<Player, number> = {
    ...state.reserves,
    [player]: state.reserves[player] - 1,
  }

  const myWin = findWinLine(nextBoard, player)
  const oppWin = findWinLine(nextBoard, opp)

  let winner: Player | 'draw' | null = null
  let winLine: Pos[] | null = null

  if (myWin && oppWin) {
    winner = 'draw'
    winLine = [...myWin, ...oppWin]
  } else if (myWin) {
    winner = player
    winLine = myWin
  } else if (oppWin) {
    winner = opp
    winLine = oppWin
  } else if (nextReserves.p1 === 0 && nextReserves.p2 === 0) {
    winner = 'draw'
  }

  const nextTurn: Player =
    winner !== null ? player : nextReserves[opp] > 0 ? opp : player

  return {
    board: nextBoard,
    turn: nextTurn,
    reserves: nextReserves,
    winner,
    winLine,
    lastMove: { origin, path: [...path], player },
    moveCount: state.moveCount + 1,
  }
}

export function applyMove(state: QawaleState, origin: Pos, path: readonly Pos[]): QawaleState {
  if (!isValidMove(state, origin, path)) return state
  return applyMoveUnchecked(state, origin, path)
}

function evaluateBoard(board: readonly (readonly (readonly Pebble[])[])[], perspective: Player): number {
  const opp: Player = perspective === 'p1' ? 'p2' : 'p1'
  let score = 0

  for (const line of WIN_LINES) {
    let myCount = 0
    let oppCount = 0
    for (const p of line) {
      const top = getTopPebble(board, p.r, p.c)
      if (top === perspective) myCount++
      else if (top === opp) oppCount++
    }
    if (myCount === 4) return 10000
    if (oppCount === 4) return -10000
    if (myCount > 0 && oppCount === 0) {
      score += myCount === 3 ? 34 : myCount === 2 ? 7 : 1.5
    } else if (oppCount > 0 && myCount === 0) {
      score -= oppCount === 3 ? 38 : oppCount === 2 ? 7.5 : 1.5
    }
  }

  // Slight preference for controlling center 4 squares on top
  const centers: Pos[] = [
    { r: 1, c: 1 },
    { r: 1, c: 2 },
    { r: 2, c: 1 },
    { r: 2, c: 2 },
  ]
  for (const p of centers) {
    const top = getTopPebble(board, p.r, p.c)
    if (top === perspective) score += 3
    else if (top === opp) score -= 3
  }

  return score
}

function generatePathsFrom(origin: Pos, length: number, maxPaths: number): Pos[][] {
  if (length <= 0) return []
  const firstSteps = getValidNextSteps(origin, [])
  if (firstSteps.length === 0) return []

  const results: Pos[][] = []
  const perDirCap = Math.max(1, Math.ceil(maxPaths / firstSteps.length))

  for (const first of firstSteps) {
    if (results.length >= maxPaths) break
    const current: Pos[] = [first]
    let dirCount = 0

    const dfs = () => {
      if (results.length >= maxPaths || dirCount >= perDirCap) return
      if (current.length === length) {
        results.push([...current])
        dirCount++
        return
      }
      const nexts = getValidNextSteps(origin, current)
      for (const n of nexts) {
        current.push(n)
        dfs()
        current.pop()
        if (results.length >= maxPaths || dirCount >= perDirCap) return
      }
    }

    dfs()
  }
  return results
}

export function chooseBotMove(state: QawaleState, difficulty: Difficulty): QawaleMove | null {
  if (state.winner !== null || state.reserves[state.turn] <= 0) return null
  const perspective = state.turn
  const origins = getNonEmptyCells(state.board)
  if (origins.length === 0) return null

  const maxPerOrigin = difficulty === 'kolay' ? 24 : difficulty === 'orta' ? 60 : 120
  const candidates: { move: QawaleMove; score: number }[] = []

  for (const origin of origins) {
    const stackLen = state.board[origin.r][origin.c].length + 1
    const paths = generatePathsFrom(origin, stackLen, maxPerOrigin)
    for (const path of paths) {
      const next = applyMoveUnchecked(state, origin, path)

      let score: number
      if (next.winner === perspective) {
        return { origin, path } // Instant win!
      } else if (next.winner === 'draw') {
        score = 0
      } else if (next.winner !== null) {
        score = -10000
      } else {
        score = evaluateBoard(next.board, perspective)
      }

      candidates.push({ move: { origin, path }, score })
    }
  }

  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.score - a.score)

  // On 'zor', double check top 12 candidates against opponent immediate win threat
  if (difficulty === 'zor') {
    const topSlice = candidates.slice(0, Math.min(12, candidates.length))
    for (const c of topSlice) {
      const afterMe = applyMoveUnchecked(state, c.move.origin, c.move.path)
      if (afterMe.winner !== null || afterMe.reserves[afterMe.turn] <= 0) continue
      const oppOrigins = getNonEmptyCells(afterMe.board)
      let oppCanWin = false
      for (const oo of oppOrigins) {
        const oLen = afterMe.board[oo.r][oo.c].length + 1
        const oPaths = generatePathsFrom(oo, oLen, 28)
        for (const op of oPaths) {
          const afterOpp = applyMoveUnchecked(afterMe, oo, op)
          if (afterOpp.winner === afterMe.turn) {
            oppCanWin = true
            break
          }
        }
        if (oppCanWin) break
      }
      if (oppCanWin) c.score -= 5000
    }
    topSlice.sort((a, b) => b.score - a.score)
    return topSlice[0].move
  }

  if (difficulty === 'kolay') {
    const pool = candidates.slice(0, Math.min(6, candidates.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  const best = candidates[0].score
  const top = candidates.filter((c) => c.score >= best - 1)
  return top[Math.floor(Math.random() * top.length)].move
}
