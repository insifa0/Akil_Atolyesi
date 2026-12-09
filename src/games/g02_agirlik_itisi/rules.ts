import { HEX_DIRS, hexDistance, hexKey, parseHexKey } from '../../core/geometry'
import type { Axial } from '../../core/geometry'
import type { Difficulty } from '../../core/types'

export type Player = 1 | 2

export interface AbaloneState {
  board: Record<string, Player>
  currentPlayer: Player
  pushedOut: { 1: number; 2: number } // pushedOut[1] = opponent marbles pushed out BY player 1
  winner: Player | null
  moveCount: number
  lastMove: AbaloneMove | null
}

export interface AbaloneMove {
  cells: string[] // 1-3 sorted hexKeys belonging to currentPlayer
  dirIndex: number // 0..5 index into HEX_DIRS
  kind: 'inline' | 'broadside'
  pushedCount: number // 0, 1, or 2 opponent marbles pushed
  ejected: boolean // true if an opponent marble is pushed off the board
}

export const BOARD_RADIUS = 4
export const WIN_PUSH_TARGET = 6

export function isOnBoard(q: number, r: number): boolean {
  return Math.abs(q) <= BOARD_RADIUS && Math.abs(r) <= BOARD_RADIUS && Math.abs(q + r) <= BOARD_RADIUS
}

export const ALL_HEXES: readonly Axial[] = (() => {
  const list: Axial[] = []
  for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r++) {
    for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q++) {
      if (isOnBoard(q, r)) {
        list.push({ q, r })
      }
    }
  }
  return list
})()

export function createInitialAbaloneState(): AbaloneState {
  const board: Record<string, Player> = {}

  // Player 2 (Mercan) top 14 marbles: r=-4 (5), r=-3 (6), r=-2 middle 3 (q=0,1,2)
  for (let q = 0; q <= 4; q++) board[hexKey(q, -4)] = 2
  for (let q = -1; q <= 4; q++) board[hexKey(q, -3)] = 2
  for (let q = 0; q <= 2; q++) board[hexKey(q, -2)] = 2

  // Player 1 (Fildişi) bottom 14 marbles: r=4 (5), r=3 (6), r=2 middle 3 (q=-2,-1,0)
  for (let q = -4; q <= 0; q++) board[hexKey(q, 4)] = 1
  for (let q = -4; q <= 1; q++) board[hexKey(q, 3)] = 1
  for (let q = -2; q <= 0; q++) board[hexKey(q, 2)] = 1

  return {
    board,
    currentPlayer: 1,
    pushedOut: { 1: 0, 2: 0 },
    winner: null,
    moveCount: 0,
    lastMove: null,
  }
}

export function sortKeys(keys: readonly string[]): string[] {
  return [...keys].sort((a, b) => {
    const pa = parseHexKey(a)
    const pb = parseHexKey(b)
    return pa.r !== pb.r ? pa.r - pb.r : pa.q - pb.q
  })
}

/**
 * Checks whether 1..3 hexKeys form a contiguous straight line along one of the 3 hex axes.
 * Returns the axis index (0, 1, or 2) if 2-3 cells are collinear & contiguous,
 * -1 if 1 cell (any axis), or null if invalid selection.
 */
export function getLineAxis(keys: readonly string[]): number | null {
  if (keys.length === 0 || keys.length > 3) return null
  if (keys.length === 1) return -1

  const unique = new Set(keys)
  if (unique.size !== keys.length) return null

  const pts = keys.map(parseHexKey)

  for (let axis = 0; axis < 3; axis++) {
    const dir = HEX_DIRS[axis]
    // Sort along this direction's projection
    const sorted = [...pts].sort((a, b) => {
      const da = a.q * dir.q + a.r * dir.r
      const db = b.q * dir.q + b.r * dir.r
      return da - db
    })
    let ok = true
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].q - sorted[i - 1].q !== dir.q || sorted[i].r - sorted[i - 1].r !== dir.r) {
        ok = false
        break
      }
    }
    if (ok) return axis
  }
  return null
}

/**
 * Checks if a candidate selection of keys is valid for player (all owned by player, 1..3 collinear contiguous).
 */
export function isValidSelection(board: Record<string, Player>, keys: readonly string[], player: Player): boolean {
  if (keys.length === 0 || keys.length > 3) return false
  for (const k of keys) {
    if (board[k] !== player) return false
  }
  return getLineAxis(keys) !== null
}

/**
 * Evaluates whether moving `keys` in `dirIndex` is legal, and returns the resulting AbaloneMove or null.
 */
export function validateMove(
  state: AbaloneState,
  keys: readonly string[],
  dirIndex: number,
): AbaloneMove | null {
  if (state.winner !== null) return null
  if (dirIndex < 0 || dirIndex > 5) return null

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1
  if (!isValidSelection(state.board, keys, player)) return null

  const axis = getLineAxis(keys)
  if (axis === null) return null

  const dir = HEX_DIRS[dirIndex]
  const isInline = keys.length === 1 || dirIndex % 3 === axis

  if (!isInline) {
    // Broadside move: every destination must be on-board and empty
    for (const k of keys) {
      const p = parseHexKey(k)
      const nq = p.q + dir.q
      const nr = p.r + dir.r
      if (!isOnBoard(nq, nr)) return null
      if (state.board[hexKey(nq, nr)] !== undefined) return null
    }
    return {
      cells: sortKeys(keys),
      dirIndex,
      kind: 'broadside',
      pushedCount: 0,
      ejected: false,
    }
  }

  // Inline move: find the leading (front-most) marble in `dir`
  const keySet = new Set(keys)
  let front: Axial | null = null
  for (const k of keys) {
    const p = parseHexKey(k)
    const nextK = hexKey(p.q + dir.q, p.r + dir.r)
    if (!keySet.has(nextK)) {
      front = p
      break
    }
  }
  if (!front) return null

  const leadQ = front.q + dir.q
  const leadR = front.r + dir.r
  if (!isOnBoard(leadQ, leadR)) return null // Cannot push own marble off the board

  const leadKey = hexKey(leadQ, leadR)
  const leadOccupant = state.board[leadKey]

  if (leadOccupant === undefined) {
    return {
      cells: sortKeys(keys),
      dirIndex,
      kind: 'inline',
      pushedCount: 0,
      ejected: false,
    }
  }

  if (leadOccupant === player) {
    return null // Blocked by own unselected marble
  }

  // Sumito check: count contiguous opponent marbles ahead
  let oppCount = 0
  let curQ = leadQ
  let curR = leadR
  while (isOnBoard(curQ, curR) && state.board[hexKey(curQ, curR)] === opp) {
    oppCount++
    curQ += dir.q
    curR += dir.r
    if (oppCount >= keys.length) return null // Need strict numerical superiority (3v2, 3v1, 2v1)
  }

  // Check cell immediately behind the opponent chain
  if (!isOnBoard(curQ, curR)) {
    // Opponent marble pushed off board!
    return {
      cells: sortKeys(keys),
      dirIndex,
      kind: 'inline',
      pushedCount: oppCount,
      ejected: true,
    }
  }

  if (state.board[hexKey(curQ, curR)] === undefined) {
    return {
      cells: sortKeys(keys),
      dirIndex,
      kind: 'inline',
      pushedCount: oppCount,
      ejected: false,
    }
  }

  // Blocked by own marble behind enemy chain
  return null
}

/**
 * Generates all legal moves for the current player.
 */
export function getAllLegalMoves(state: AbaloneState): AbaloneMove[] {
  if (state.winner !== null) return []
  const player = state.currentPlayer
  const ownedKeys = Object.keys(state.board).filter((k) => state.board[k] === player)
  const groups: string[][] = []
  const seenGroups = new Set<string>()

  const addGroup = (g: string[]) => {
    const sorted = sortKeys(g)
    const sig = sorted.join('|')
    if (!seenGroups.has(sig)) {
      seenGroups.add(sig)
      groups.push(sorted)
    }
  }

  for (const k of ownedKeys) {
    addGroup([k])
    const p = parseHexKey(k)
    for (let axis = 0; axis < 3; axis++) {
      const d = HEX_DIRS[axis]
      const k2 = hexKey(p.q + d.q, p.r + d.r)
      if (state.board[k2] === player) {
        addGroup([k, k2])
        const k3 = hexKey(p.q + d.q * 2, p.r + d.r * 2)
        if (state.board[k3] === player) {
          addGroup([k, k2, k3])
        }
      }
    }
  }

  const moves: AbaloneMove[] = []
  for (const group of groups) {
    for (let dirIndex = 0; dirIndex < 6; dirIndex++) {
      const mv = validateMove(state, group, dirIndex)
      if (mv) moves.push(mv)
    }
  }
  return moves
}

/**
 * Applies a validated move and returns a new immutable AbaloneState.
 */
export function applyAbaloneMove(state: AbaloneState, move: AbaloneMove): AbaloneState {
  const checked = validateMove(state, move.cells, move.dirIndex)
  if (!checked) return state

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1
  const dir = HEX_DIRS[checked.dirIndex]
  const nextBoard: Record<string, Player> = { ...state.board }

  if (checked.kind === 'broadside') {
    for (const k of checked.cells) {
      delete nextBoard[k]
    }
    for (const k of checked.cells) {
      const p = parseHexKey(k)
      nextBoard[hexKey(p.q + dir.q, p.r + dir.r)] = player
    }
  } else {
    // Inline move: find front-most selected marble
    const selSet = new Set(checked.cells)
    let front: Axial = parseHexKey(checked.cells[0])
    for (const k of checked.cells) {
      const p = parseHexKey(k)
      if (!selSet.has(hexKey(p.q + dir.q, p.r + dir.r))) {
        front = p
        break
      }
    }

    // Collect opponent marbles being pushed
    const pushedOpp: Axial[] = []
    for (let i = 1; i <= checked.pushedCount; i++) {
      pushedOpp.push({ q: front.q + dir.q * i, r: front.r + dir.r * i })
    }

    // Clear all moving cells (selected + pushed opponent)
    for (const k of checked.cells) {
      delete nextBoard[k]
    }
    for (const op of pushedOpp) {
      delete nextBoard[hexKey(op.q, op.r)]
    }

    // Place shifted selected marbles
    for (const k of checked.cells) {
      const p = parseHexKey(k)
      nextBoard[hexKey(p.q + dir.q, p.r + dir.r)] = player
    }

    // Place shifted opponent marbles (if still on board)
    for (const op of pushedOpp) {
      const nq = op.q + dir.q
      const nr = op.r + dir.r
      if (isOnBoard(nq, nr)) {
        nextBoard[hexKey(nq, nr)] = opp
      }
    }
  }

  const nextPushedOut = {
    1: state.pushedOut[1] + (player === 1 && checked.ejected ? 1 : 0),
    2: state.pushedOut[2] + (player === 2 && checked.ejected ? 1 : 0),
  }

  const winner: Player | null = nextPushedOut[player] >= WIN_PUSH_TARGET ? player : null

  return {
    board: nextBoard,
    currentPlayer: opp,
    pushedOut: nextPushedOut,
    winner,
    moveCount: state.moveCount + 1,
    lastMove: checked,
  }
}

function evaluateBoard(state: AbaloneState, perspective: Player): number {
  const opp: Player = perspective === 1 ? 2 : 1
  if (state.winner === perspective) return 100000
  if (state.winner === opp) return -100000

  let score = (state.pushedOut[perspective] - state.pushedOut[opp]) * 420

  let myCenter = 0
  let oppCenter = 0
  let myCohesion = 0
  let oppEdgePenalty = 0
  let myEdgePenalty = 0

  for (const [k, owner] of Object.entries(state.board)) {
    const p = parseHexKey(k)
    const dist = hexDistance(p, { q: 0, r: 0 })
    if (owner === perspective) {
      myCenter += (BOARD_RADIUS - dist) * 14
      if (dist === BOARD_RADIUS) myEdgePenalty += 22
      for (const d of HEX_DIRS) {
        if (state.board[hexKey(p.q + d.q, p.r + d.r)] === perspective) {
          myCohesion += 3
        }
      }
    } else {
      oppCenter += (BOARD_RADIUS - dist) * 14
      if (dist === BOARD_RADIUS) oppEdgePenalty += 22
    }
  }

  score += myCenter - oppCenter + myCohesion + oppEdgePenalty - myEdgePenalty
  return score
}

export function pickAbaloneBotMove(state: AbaloneState, difficulty: Difficulty): AbaloneMove | null {
  const moves = getAllLegalMoves(state)
  if (moves.length === 0) return null

  const bot = state.currentPlayer
  const scored = moves.map((move) => {
    const next = applyAbaloneMove(state, move)
    let val = evaluateBoard(next, bot)
    if (move.ejected) val += 250
    else if (move.pushedCount > 0) val += 35 * move.pushedCount
    return { move, next, val }
  })

  scored.sort((a, b) => b.val - a.val)

  if (difficulty === 'kolay') {
    const pool = scored.slice(0, Math.min(12, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  if (difficulty === 'orta') {
    const pool = scored.slice(0, Math.min(4, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  // 'zor': 2-ply lookahead over top 14 candidates
  const topCandidates = scored.slice(0, Math.min(14, scored.length))
  let bestMove = topCandidates[0].move
  let bestVal = -Infinity

  for (const cand of topCandidates) {
    if (cand.next.winner === bot) return cand.move
    const oppMoves = getAllLegalMoves(cand.next)
    // Sample opponent's strongest tactical responses (pushes & ejections + center moves)
    let worstForBot = Infinity
    const oppPriority = oppMoves
      .filter((m) => m.ejected || m.pushedCount > 0)
      .slice(0, 12)
    const sample = oppPriority.length > 0 ? oppPriority : oppMoves.slice(0, 8)

    if (sample.length === 0) {
      worstForBot = cand.val
    } else {
      for (const om of sample) {
        const afterOpp = applyAbaloneMove(cand.next, om)
        const v = evaluateBoard(afterOpp, bot)
        if (v < worstForBot) worstForBot = v
      }
    }
    const combined = worstForBot + cand.val * 0.15 + Math.random() * 2
    if (combined > bestVal) {
      bestVal = combined
      bestMove = cand.move
    }
  }

  return bestMove
}
