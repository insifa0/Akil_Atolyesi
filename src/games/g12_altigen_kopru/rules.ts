import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type Cell = 0 | Player

export interface HexCoord {
  r: number
  c: number
}

export interface HexState {
  size: number // 9
  board: Cell[][] // [r][c]
  currentPlayer: Player
  moveCount: number
  swapped: boolean
  lastMove: HexCoord | null
  winner: Player | null
  winningPath: HexCoord[]
}

export type HexAction =
  | { type: 'place'; r: number; c: number }
  | { type: 'swap' }

export const HEX_BOARD_SIZE = 9

// 6 axial neighbors in (r, c) coordinates where q=c, r=r
export const HEX_NEIGHBORS: readonly HexCoord[] = [
  { r: 0, c: 1 },
  { r: -1, c: 1 },
  { r: -1, c: 0 },
  { r: 0, c: -1 },
  { r: 1, c: -1 },
  { r: 1, c: 0 },
]

// 6 virtual 2-bridge patterns: offset + the 2 shared carrier cells
const BRIDGE_PATTERNS: readonly {
  target: HexCoord
  c1: HexCoord
  c2: HexCoord
}[] = [
  { target: { r: -1, c: 2 }, c1: { r: 0, c: 1 }, c2: { r: -1, c: 1 } },
  { target: { r: -2, c: 1 }, c1: { r: -1, c: 1 }, c2: { r: -1, c: 0 } },
  { target: { r: -1, c: -1 }, c1: { r: -1, c: 0 }, c2: { r: 0, c: -1 } },
  { target: { r: 1, c: -2 }, c1: { r: 0, c: -1 }, c2: { r: 1, c: -1 } },
  { target: { r: 2, c: -1 }, c1: { r: 1, c: -1 }, c2: { r: 1, c: 0 } },
  { target: { r: 1, c: 1 }, c1: { r: 1, c: 0 }, c2: { r: 0, c: 1 } },
]

export function createInitialHexState(size = HEX_BOARD_SIZE): HexState {
  const board: Cell[][] = Array.from({ length: size }, () => Array<Cell>(size).fill(0))
  return {
    size,
    board,
    currentPlayer: 1,
    moveCount: 0,
    swapped: false,
    lastMove: null,
    winner: null,
    winningPath: [],
  }
}

export function inBounds(r: number, c: number, size: number): boolean {
  return r >= 0 && r < size && c >= 0 && c < size
}

export function canSwap(state: HexState): boolean {
  return state.winner === null && state.moveCount === 1 && state.currentPlayer === 2 && !state.swapped
}

/**
 * BFS to check if `player` has a continuous chain connecting their two opposite edges:
 * Player 1: Top (r === 0) to Bottom (r === size - 1)
 * Player 2: Left (c === 0) to Right (c === size - 1)
 * Returns the shortest winning path if connected, or empty array otherwise.
 */
export function findWinningPath(board: readonly (readonly Cell[])[], player: Player): HexCoord[] {
  const size = board.length
  const total = size * size
  const parent = new Int32Array(total).fill(-1)
  const visited = new Uint8Array(total)
  const queue: number[] = []

  if (player === 1) {
    for (let c = 0; c < size; c++) {
      if (board[0][c] === 1) {
        const idx = c
        visited[idx] = 1
        queue.push(idx)
      }
    }
  } else {
    for (let r = 0; r < size; r++) {
      if (board[r][0] === 2) {
        const idx = r * size
        visited[idx] = 1
        queue.push(idx)
      }
    }
  }

  let head = 0
  let goalIdx = -1

  while (head < queue.length) {
    const cur = queue[head++]
    const r = Math.floor(cur / size)
    const c = cur % size

    if ((player === 1 && r === size - 1) || (player === 2 && c === size - 1)) {
      goalIdx = cur
      break
    }

    for (const d of HEX_NEIGHBORS) {
      const nr = r + d.r
      const nc = c + d.c
      if (!inBounds(nr, nc, size)) continue
      if (board[nr][nc] !== player) continue
      const nIdx = nr * size + nc
      if (visited[nIdx]) continue
      visited[nIdx] = 1
      parent[nIdx] = cur
      queue.push(nIdx)
    }
  }

  if (goalIdx === -1) return []

  const path: HexCoord[] = []
  let cur = goalIdx
  while (cur !== -1) {
    path.push({ r: Math.floor(cur / size), c: cur % size })
    cur = parent[cur]
  }
  path.reverse()
  return path
}

export function applyHexAction(state: HexState, action: HexAction): HexState {
  if (state.winner !== null) return state

  if (action.type === 'swap') {
    if (!canSwap(state)) return state
    const nextBoard: Cell[][] = Array.from({ length: state.size }, () => Array<Cell>(state.size).fill(0))
    let swappedCoord: HexCoord | null = null
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (state.board[r][c] === 1) {
          // Transpose-swap mirrors (r, c) -> (c, r) so edge colors remain fixed & intuitive
          nextBoard[c][r] = 2
          swappedCoord = { r: c, c: r }
        }
      }
    }
    return {
      ...state,
      board: nextBoard,
      currentPlayer: 1,
      moveCount: state.moveCount + 1,
      swapped: true,
      lastMove: swappedCoord,
    }
  }

  const { r, c } = action
  if (!inBounds(r, c, state.size)) return state
  if (state.board[r][c] !== 0) return state

  const nextBoard = state.board.map((row) => [...row])
  const player = state.currentPlayer
  nextBoard[r][c] = player

  const winningPath = findWinningPath(nextBoard, player)
  const winner: Player | null = winningPath.length > 0 ? player : null

  return {
    ...state,
    board: nextBoard,
    currentPlayer: player === 1 ? 2 : 1,
    moveCount: state.moveCount + 1,
    lastMove: { r, c },
    winner,
    winningPath,
  }
}

/**
 * 0-1 BFS shortest connection distance for `player` from their start edge to end edge.
 * Own stone = cost 0, empty cell = cost 1, opponent stone = impassable.
 * Also adds subtle bridge-awareness by computing edge-to-edge minimum stones needed.
 */
export function shortestConnectionDistance(board: readonly (readonly Cell[])[], player: Player): number {
  const size = board.length
  const total = size * size
  const INF = 999
  const dist = new Int32Array(total).fill(INF)
  const deque: number[] = []

  if (player === 1) {
    for (let c = 0; c < size; c++) {
      const cell = board[0][c]
      if (cell === 2) continue
      const cost = cell === 1 ? 0 : 1
      dist[c] = cost
      if (cost === 0) deque.unshift(c)
      else deque.push(c)
    }
  } else {
    for (let r = 0; r < size; r++) {
      const cell = board[r][0]
      if (cell === 1) continue
      const cost = cell === 2 ? 0 : 1
      const idx = r * size
      dist[idx] = cost
      if (cost === 0) deque.unshift(idx)
      else deque.push(idx)
    }
  }

  let best = INF
  while (deque.length > 0) {
    const cur = deque.shift()!
    const dCur = dist[cur]
    if (dCur >= best) continue

    const r = Math.floor(cur / size)
    const c = cur % size

    if ((player === 1 && r === size - 1) || (player === 2 && c === size - 1)) {
      if (dCur < best) best = dCur
      continue
    }

    for (const d of HEX_NEIGHBORS) {
      const nr = r + d.r
      const nc = c + d.c
      if (!inBounds(nr, nc, size)) continue
      const cell = board[nr][nc]
      if (cell !== 0 && cell !== player) continue
      const stepCost = cell === player ? 0 : 1
      const nd = dCur + stepCost
      const nIdx = nr * size + nc
      if (nd < dist[nIdx]) {
        dist[nIdx] = nd
        if (stepCost === 0) deque.unshift(nIdx)
        else deque.push(nIdx)
      }
    }
  }

  return best
}

function bridgeHeuristicBonus(board: readonly (readonly Cell[])[], r: number, c: number, player: Player): number {
  const size = board.length
  const opp: Player = player === 1 ? 2 : 1
  let bonus = 0

  for (const pat of BRIDGE_PATTERNS) {
    const tr = r + pat.target.r
    const tc = c + pat.target.c
    const c1r = r + pat.c1.r
    const c1c = c + pat.c1.c
    const c2r = r + pat.c2.r
    const c2c = c + pat.c2.c

    // 1. Forming a new virtual bridge from (r, c) to an existing friendly stone
    if (
      inBounds(tr, tc, size) &&
      inBounds(c1r, c1c, size) &&
      inBounds(c2r, c2c, size) &&
      board[tr][tc] === player &&
      board[c1r][c1c] === 0 &&
      board[c2r][c2c] === 0
    ) {
      bonus += 18
    }
  }

  // 2. Defending our own threatened bridge (if opponent just invaded one carrier, take the other!)
  for (let i = 0; i < 6; i++) {
    const n1 = HEX_NEIGHBORS[i]
    const n2 = HEX_NEIGHBORS[(i + 2) % 6]
    const oppN = HEX_NEIGHBORS[(i + 1) % 6]
    const r1 = r + n1.r
    const c1 = c + n1.c
    const r2 = r + n2.r
    const c2 = c + n2.c
    const ro = r + oppN.r
    const co = c + oppN.c
    if (
      inBounds(r1, c1, size) &&
      inBounds(r2, c2, size) &&
      inBounds(ro, co, size) &&
      board[r1][c1] === player &&
      board[r2][c2] === player &&
      board[ro][co] === opp
    ) {
      bonus += 55 // Crucial bridge save!
    }
  }

  // 3. Edge-bridge connection bonus (distance 1 from own edge with 2 empty carriers)
  if (player === 2) {
    if (c === 1 && r < size - 1 && board[r][0] === 0 && board[r + 1][0] === 0) bonus += 14
    if (c === size - 2 && r > 0 && board[r][size - 1] === 0 && board[r - 1][size - 1] === 0) bonus += 14
  } else {
    if (r === 1 && c < size - 1 && board[0][c] === 0 && board[0][c + 1] === 0) bonus += 14
    if (r === size - 2 && c > 0 && board[size - 1][c] === 0 && board[size - 1][c - 1] === 0) bonus += 14
  }

  return bonus
}

export function pickHexBotAction(state: HexState, difficulty: Difficulty): HexAction | null {
  if (state.winner !== null) return null
  const bot = state.currentPlayer
  const opp: Player = bot === 1 ? 2 : 1
  const size = state.size

  // Pie Rule / Swap evaluation on turn 2
  if (canSwap(state) && state.lastMove) {
    const { r, c } = state.lastMove
    const centerDist = Math.abs(r - 4) + Math.abs(c - 4)
    if (difficulty === 'zor' && centerDist <= 2) {
      return { type: 'swap' }
    }
    if (difficulty === 'orta' && centerDist <= 1) {
      return { type: 'swap' }
    }
  }

  const empties: HexCoord[] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (state.board[r][c] === 0) empties.push({ r, c })
    }
  }
  if (empties.length === 0) return null

  const scored = empties.map((cell) => {
    const testBoard = state.board.map((row) => [...row])
    testBoard[cell.r][cell.c] = bot

    const myDist = shortestConnectionDistance(testBoard, bot)
    if (myDist === 0) {
      return { cell, val: 100000 }
    }
    const oppDist = shortestConnectionDistance(testBoard, opp)

    // Also evaluate how urgently opponent wants this cell
    testBoard[cell.r][cell.c] = opp
    const oppIfTheyTake = shortestConnectionDistance(testBoard, opp)
    const blockUrgency = oppIfTheyTake === 0 ? 5000 : (oppDist - oppIfTheyTake) * 28
    testBoard[cell.r][cell.c] = bot

    const bridgeBonus = bridgeHeuristicBonus(state.board, cell.r, cell.c, bot)
    const centerBias = 12 - (Math.abs(cell.r - 4) + Math.abs(cell.c - 4)) * 1.4

    const val = (oppDist - myDist) * 42 + blockUrgency + bridgeBonus + centerBias + Math.random() * 3
    return { cell, val }
  })

  scored.sort((a, b) => b.val - a.val)

  if (scored[0].val >= 100000) {
    return { type: 'place', r: scored[0].cell.r, c: scored[0].cell.c }
  }
  if (difficulty === 'orta' && scored[0].val >= 5000) {
    return { type: 'place', r: scored[0].cell.r, c: scored[0].cell.c }
  }

  if (difficulty === 'kolay') {
    const pool = scored.slice(0, Math.min(10, scored.length))
    const chosen = pool[Math.floor(Math.random() * pool.length)].cell
    return { type: 'place', r: chosen.r, c: chosen.c }
  }
  if (difficulty === 'orta') {
    const pool = scored.slice(0, Math.min(3, scored.length))
    const chosen = pool[Math.floor(Math.random() * pool.length)].cell
    return { type: 'place', r: chosen.r, c: chosen.c }
  }

  const best = scored[0].cell
  return { type: 'place', r: best.r, c: best.c }
}
