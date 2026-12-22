import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'
export type PieceSize = 1 | 2 | 3 | 4

export interface GobbletPiece {
  owner: Player
  size: PieceSize
}

export interface Coord {
  r: number
  c: number
}

export type GobbletSource =
  | { kind: 'reserve'; stackIndex: 0 | 1 | 2 }
  | { kind: 'board'; r: number; c: number }

export interface GobbletMove {
  from: GobbletSource
  to: Coord
}

export interface GobbletState {
  board: GobbletPiece[][][] // 4x4 grid, each cell is bottom->top stack
  reserves: Record<Player, PieceSize[][]> // 3 stacks per player, each [1,2,3,4] (4 on top)
  turn: Player
  winner: Player | 'draw' | null
  winLine: Coord[] | null
  revealedWinByLift: boolean
  lastMove: {
    player: Player
    from: GobbletSource
    to: Coord
    size: PieceSize
    gobbled: boolean
  } | null
  moveCount: number
}

export const BOARD_SIZE = 4

export const WIN_LINES: readonly (readonly Coord[])[] = [
  // Rows
  [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 0, c: 3 }],
  [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }],
  [{ r: 2, c: 0 }, { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 }],
  [{ r: 3, c: 0 }, { r: 3, c: 1 }, { r: 3, c: 2 }, { r: 3, c: 3 }],
  // Cols
  [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 2, c: 0 }, { r: 3, c: 0 }],
  [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 3, c: 1 }],
  [{ r: 0, c: 2 }, { r: 1, c: 2 }, { r: 2, c: 2 }, { r: 3, c: 2 }],
  [{ r: 0, c: 3 }, { r: 1, c: 3 }, { r: 2, c: 3 }, { r: 3, c: 3 }],
  // Diagonals
  [{ r: 0, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 2 }, { r: 3, c: 3 }],
  [{ r: 0, c: 3 }, { r: 1, c: 2 }, { r: 2, c: 1 }, { r: 3, c: 0 }],
]

export function createInitialState(): GobbletState {
  const board: GobbletPiece[][][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => []),
  )
  return {
    board,
    reserves: {
      p1: [
        [1, 2, 3, 4],
        [1, 2, 3, 4],
        [1, 2, 3, 4],
      ],
      p2: [
        [1, 2, 3, 4],
        [1, 2, 3, 4],
        [1, 2, 3, 4],
      ],
    },
    turn: 'p1',
    winner: null,
    winLine: null,
    revealedWinByLift: false,
    lastMove: null,
    moveCount: 0,
  }
}

export function getTopPiece(
  board: readonly (readonly (readonly GobbletPiece[])[])[],
  r: number,
  c: number,
): GobbletPiece | null {
  const stack = board[r][c]
  return stack.length > 0 ? stack[stack.length - 1] : null
}

export function findWinLine(
  board: readonly (readonly (readonly GobbletPiece[])[])[],
  player: Player,
): Coord[] | null {
  for (const line of WIN_LINES) {
    if (line.every((pos) => getTopPiece(board, pos.r, pos.c)?.owner === player)) {
      return [...line]
    }
  }
  return null
}

/**
 * Official Gobblet rule: a piece from external reserve may only gobble an opponent piece
 * if that square is part of a line containing at least 3 visible opponent pieces.
 */
export function isSquareInOpponentThree(
  board: readonly (readonly (readonly GobbletPiece[])[])[],
  r: number,
  c: number,
  opponent: Player,
): boolean {
  for (const line of WIN_LINES) {
    if (!line.some((p) => p.r === r && p.c === c)) continue
    let oppCount = 0
    for (const p of line) {
      if (getTopPiece(board, p.r, p.c)?.owner === opponent) oppCount++
    }
    if (oppCount >= 3) return true
  }
  return false
}

export function validateMove(
  state: GobbletState,
  move: GobbletMove,
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Oyun sona erdi.' }
  const player = state.turn
  const opp: Player = player === 'p1' ? 'p2' : 'p1'
  const { from, to } = move

  if (to.r < 0 || to.r >= BOARD_SIZE || to.c < 0 || to.c >= BOARD_SIZE) {
    return { ok: false, reason: 'Tahta dışı kare.' }
  }

  const targetTop = getTopPiece(state.board, to.r, to.c)

  if (from.kind === 'reserve') {
    const stack = state.reserves[player][from.stackIndex]
    if (!stack || stack.length === 0) {
      return { ok: false, reason: 'Bu rezerv yığını boş.' }
    }
    const pieceSize = stack[stack.length - 1]
    if (targetTop === null) return { ok: true }

    if (targetTop.owner === player) {
      return { ok: false, reason: 'Rezervden kendi taşının üstüne koyamazsın.' }
    }
    if (pieceSize <= targetTop.size) {
      return { ok: false, reason: 'Sadece daha küçük bir taşın üstüne örtebilirsin.' }
    }
    if (!isSquareInOpponentThree(state.board, to.r, to.c, opp)) {
      return {
        ok: false,
        reason: 'Rezervden yalnızca rakibin 3’lü tehdidini bozmak için üstüne örtebilirsin!',
      }
    }
    return { ok: true }
  }

  // Moving from board
  if (from.r === to.r && from.c === to.c) {
    return { ok: false, reason: 'Farklı bir kare seçmelisin.' }
  }
  const sourceTop = getTopPiece(state.board, from.r, from.c)
  if (!sourceTop || sourceTop.owner !== player) {
    return { ok: false, reason: 'Sadece tahtadaki açık kendi taşını oynatabilirsin.' }
  }
  if (targetTop !== null && sourceTop.size <= targetTop.size) {
    return { ok: false, reason: 'Sadece boş kareye veya daha küçük taşın üstüne taşınabilir.' }
  }
  return { ok: true }
}

export function getLegalTargetsForSource(state: GobbletState, from: GobbletSource): Coord[] {
  const targets: Coord[] = []
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (validateMove(state, { from, to: { r, c } }).ok) {
        targets.push({ r, c })
      }
    }
  }
  return targets
}

export function getLegalMoves(state: GobbletState): GobbletMove[] {
  if (state.winner !== null) return []
  const player = state.turn
  const moves: GobbletMove[] = []

  // Deduplicate identical reserve top sizes to keep branching compact
  const seenReserveSizes = new Set<PieceSize>()
  for (let si = 0; si < 3; si++) {
    const stack = state.reserves[player][si]
    if (stack.length === 0) continue
    const topSize = stack[stack.length - 1]
    if (seenReserveSizes.has(topSize)) continue
    seenReserveSizes.add(topSize)

    const from: GobbletSource = { kind: 'reserve', stackIndex: si as 0 | 1 | 2 }
    for (const to of getLegalTargetsForSource(state, from)) {
      moves.push({ from, to })
    }
  }

  // Board pieces
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const top = getTopPiece(state.board, r, c)
      if (!top || top.owner !== player) continue
      const from: GobbletSource = { kind: 'board', r, c }
      for (const to of getLegalTargetsForSource(state, from)) {
        moves.push({ from, to })
      }
    }
  }

  return moves
}

function applyMoveUnchecked(state: GobbletState, move: GobbletMove): GobbletState {
  const player = state.turn
  const opp: Player = player === 'p1' ? 'p2' : 'p1'

  const nextBoard: GobbletPiece[][][] = state.board.map((row) =>
    row.map((stack) => stack.map((p) => ({ ...p }))),
  )
  const nextReserves: Record<Player, PieceSize[][]> = {
    p1: state.reserves.p1.map((s) => [...s]),
    p2: state.reserves.p2.map((s) => [...s]),
  }

  let movedPiece: GobbletPiece
  let uncoveredOppLine: Coord[] | null = null

  if (move.from.kind === 'reserve') {
    const size = nextReserves[player][move.from.stackIndex].pop()!
    movedPiece = { owner: player, size }
  } else {
    movedPiece = nextBoard[move.from.r][move.from.c].pop()!
    // CRITICAL GOBBLET RULE: check immediately if lifting revealed an opponent 4-in-a-row!
    uncoveredOppLine = findWinLine(nextBoard, opp)
  }

  const gobbled = nextBoard[move.to.r][move.to.c].length > 0
  nextBoard[move.to.r][move.to.c].push(movedPiece)

  // Now check final visible lines:
  // If opponent has a 4-in-a-row (e.g., revealed on lift and NOT broken by placement), opponent wins immediately!
  const oppFinalLine = findWinLine(nextBoard, opp)
  const myFinalLine = findWinLine(nextBoard, player)

  let winner: Player | 'draw' | null = null
  let winLine: Coord[] | null = null
  let revealedWinByLift = false

  if (oppFinalLine) {
    winner = opp
    winLine = oppFinalLine
    revealedWinByLift = uncoveredOppLine !== null
  } else if (myFinalLine) {
    winner = player
    winLine = myFinalLine
  } else if (state.moveCount + 1 >= 100) {
    winner = 'draw'
  }

  return {
    board: nextBoard,
    reserves: nextReserves,
    turn: winner !== null ? player : opp,
    winner,
    winLine,
    revealedWinByLift,
    lastMove: {
      player,
      from: move.from,
      to: move.to,
      size: movedPiece.size,
      gobbled,
    },
    moveCount: state.moveCount + 1,
  }
}

export function applyMove(state: GobbletState, move: GobbletMove): GobbletState {
  if (!validateMove(state, move).ok) return state
  return applyMoveUnchecked(state, move)
}

function evaluate(state: GobbletState, perspective: Player): number {
  const opp: Player = perspective === 'p1' ? 'p2' : 'p1'
  if (state.winner === perspective) return 10000
  if (state.winner === opp) return -10000
  if (state.winner === 'draw') return 0

  let score = 0
  for (const line of WIN_LINES) {
    let myCount = 0
    let oppCount = 0
    let mySizeSum = 0
    let oppSizeSum = 0
    for (const pos of line) {
      const top = getTopPiece(state.board, pos.r, pos.c)
      if (!top) continue
      if (top.owner === perspective) {
        myCount++
        mySizeSum += top.size
      } else {
        oppCount++
        oppSizeSum += top.size
      }
    }
    if (myCount === 3 && oppCount === 0) score += 75 + mySizeSum * 3
    else if (myCount === 2 && oppCount === 0) score += 16 + mySizeSum
    else if (myCount === 3 && oppCount === 1) score += 12

    if (oppCount === 3 && myCount === 0) score -= 85 + oppSizeSum * 3
    else if (oppCount === 2 && myCount === 0) score -= 18 + oppSizeSum
    else if (oppCount === 3 && myCount === 1) score -= 14
  }

  // Visible piece size & center dominance
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const top = getTopPiece(state.board, r, c)
      if (!top) continue
      const isCenter = (r === 1 || r === 2) && (c === 1 || c === 2)
      const val = top.size * 2.5 + (isCenter ? 4 : 1)
      score += top.owner === perspective ? val : -val
    }
  }

  return score
}

function alphaBeta(
  state: GobbletState,
  depth: number,
  alpha: number,
  beta: number,
  perspective: Player,
): number {
  if (depth === 0 || state.winner !== null) {
    return evaluate(state, perspective)
  }

  const moves = getLegalMoves(state)
  if (moves.length === 0) return evaluate(state, perspective)

  const maximizing = state.turn === perspective

  // At depth === 1 evaluate lazily inside alpha-beta loop without cloning/sorting all moves
  if (depth === 1) {
    let best = maximizing ? -Infinity : Infinity
    for (const m of moves) {
      const val = evaluate(applyMoveUnchecked(state, m), perspective)
      if (maximizing) {
        if (val > best) best = val
        if (best > alpha) alpha = best
      } else {
        if (val < best) best = val
        if (best < beta) beta = best
      }
      if (beta <= alpha) break
    }
    return best
  }

  // Cap branch width slightly on deep nodes so bot stays ultra-snappy on mobile
  const scoredMoves = moves.map((m) => {
    const next = applyMoveUnchecked(state, m)
    return { next, quick: evaluate(next, perspective) }
  })
  scoredMoves.sort((a, b) => (maximizing ? b.quick - a.quick : a.quick - b.quick))
  const limited = scoredMoves.slice(0, 14)

  if (maximizing) {
    let best = -Infinity
    for (const item of limited) {
      const val = alphaBeta(item.next, depth - 1, alpha, beta, perspective)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const item of limited) {
      const val = alphaBeta(item.next, depth - 1, alpha, beta, perspective)
      if (val < best) best = val
      if (best < beta) beta = best
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotMove(state: GobbletState, difficulty: Difficulty): GobbletMove | null {
  const moves = getLegalMoves(state)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const perspective = state.turn

  // Always take immediate winning move and pre-score for root ordering
  const preScored: { move: GobbletMove; next: GobbletState; quick: number }[] = []
  for (const m of moves) {
    const next = applyMoveUnchecked(state, m)
    if (next.winner === perspective) return m
    preScored.push({ move: m, next, quick: evaluate(next, perspective) })
  }
  preScored.sort((a, b) => b.quick - a.quick)

  const depth = difficulty === 'kolay' ? 1 : difficulty === 'orta' ? 2 : 3
  const rootSlice = depth >= 3 ? preScored.slice(0, 24) : preScored
  const useRootAlpha = difficulty !== 'kolay'
  let alpha = -Infinity

  const scored: { move: GobbletMove; score: number }[] = []
  for (const item of rootSlice) {
    const val = alphaBeta(item.next, depth - 1, useRootAlpha ? alpha : -Infinity, Infinity, perspective)
    scored.push({ move: item.move, score: val })
    if (useRootAlpha && val > alpha) alpha = val
  }

  scored.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay') {
    const safe = scored.filter((s) => s.score > -5000)
    const pool = (safe.length > 0 ? safe : scored).slice(0, Math.min(5, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  const best = scored[0].score
  const top = scored.filter((s) => s.score >= best - 1)
  return top[Math.floor(Math.random() * top.length)].move
}
