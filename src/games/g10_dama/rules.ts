import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type DamaVariant = 'turk' | 'capraz'

export interface Pos {
  r: number
  c: number
}

export interface DamaPiece {
  owner: Player
  king: boolean
}

export type DamaBoard = (DamaPiece | null)[][]

export interface DamaMove {
  from: Pos
  path: Pos[]
  captured: Pos[]
  promotes: boolean
}

export interface DamaState {
  variant: DamaVariant
  board: DamaBoard
  turn: Player
  winner: Player | 'draw' | null
  moveCount: number
  noCaptureMoves: number
  lastMove: DamaMove | null
}

export const BOARD_SIZE = 8

const ORTHO_DIRS: readonly Pos[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
]

const DIAG_DIRS: readonly Pos[] = [
  { r: -1, c: -1 },
  { r: -1, c: 1 },
  { r: 1, c: -1 },
  { r: 1, c: 1 },
]

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE
}

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function forwardDir(player: Player): number {
  return player === 1 ? -1 : 1
}

export function promotionRow(player: Player): number {
  return player === 1 ? 0 : BOARD_SIZE - 1
}

export function cloneBoard(board: DamaBoard): DamaBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
}

export function createInitialBoard(variant: DamaVariant): DamaBoard {
  const board: DamaBoard = Array.from({ length: BOARD_SIZE }, () =>
    Array<DamaPiece | null>(BOARD_SIZE).fill(null),
  )

  if (variant === 'turk') {
    // 16 pieces each: rows 1-2 for P2, rows 5-6 for P1
    for (let c = 0; c < BOARD_SIZE; c++) {
      board[1][c] = { owner: 2, king: false }
      board[2][c] = { owner: 2, king: false }
      board[5][c] = { owner: 1, king: false }
      board[6][c] = { owner: 1, king: false }
    }
  } else {
    // 12 pieces each on dark squares (r + c) % 2 === 1
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if ((r + c) % 2 === 1) board[r][c] = { owner: 2, king: false }
      }
    }
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if ((r + c) % 2 === 1) board[r][c] = { owner: 1, king: false }
      }
    }
  }

  return board
}

export function createInitialState(variant: DamaVariant = 'turk'): DamaState {
  return {
    variant,
    board: createInitialBoard(variant),
    turn: 1,
    winner: null,
    moveCount: 0,
    noCaptureMoves: 0,
    lastMove: null,
  }
}

export function countPieces(board: DamaBoard, player: Player): { total: number; kings: number } {
  let total = 0
  let kings = 0
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = board[r][c]
      if (p && p.owner === player) {
        total++
        if (p.king) kings++
      }
    }
  }
  return { total, kings }
}

function getTurkManCaptures(
  board: DamaBoard,
  origin: Pos,
  cur: Pos,
  player: Player,
  path: Pos[],
  captured: Pos[],
  out: DamaMove[],
): void {
  const fwd = forwardDir(player)
  const dirs: Pos[] = [
    { r: fwd, c: 0 },
    { r: 0, c: -1 },
    { r: 0, c: 1 },
  ]
  const opp = opponentOf(player)
  let foundContinuation = false

  for (const d of dirs) {
    const mr = cur.r + d.r
    const mc = cur.c + d.c
    const lr = cur.r + d.r * 2
    const lc = cur.c + d.c * 2
    if (!inBounds(lr, lc)) continue
    const mid = board[mr][mc]
    if (!mid || mid.owner !== opp) continue
    if (board[lr][lc] !== null) continue

    foundContinuation = true
    const nextBoard = cloneBoard(board)
    nextBoard[cur.r][cur.c] = null
    nextBoard[mr][mc] = null
    nextBoard[lr][lc] = { owner: player, king: false }

    getTurkManCaptures(
      nextBoard,
      origin,
      { r: lr, c: lc },
      player,
      [...path, { r: lr, c: lc }],
      [...captured, { r: mr, c: mc }],
      out,
    )
  }

  if (!foundContinuation && captured.length > 0) {
    const end = path[path.length - 1]
    out.push({
      from: origin,
      path,
      captured,
      promotes: end.r === promotionRow(player),
    })
  }
}

function getTurkKingCaptures(
  board: DamaBoard,
  origin: Pos,
  cur: Pos,
  player: Player,
  prevDir: Pos | null,
  path: Pos[],
  captured: Pos[],
  out: DamaMove[],
): void {
  const opp = opponentOf(player)
  let foundContinuation = false

  for (const d of ORTHO_DIRS) {
    // Flying king cannot reverse 180° immediately in a capture chain
    if (prevDir && d.r === -prevDir.r && d.c === -prevDir.c) continue

    let sr = cur.r + d.r
    let sc = cur.c + d.c
    while (inBounds(sr, sc) && board[sr][sc] === null) {
      sr += d.r
      sc += d.c
    }
    if (!inBounds(sr, sc)) continue
    const hit = board[sr][sc]
    if (!hit || hit.owner !== opp) continue

    // Land on any empty square beyond the jumped enemy piece
    let lr = sr + d.r
    let lc = sc + d.c
    while (inBounds(lr, lc) && board[lr][lc] === null) {
      foundContinuation = true
      const nextBoard = cloneBoard(board)
      nextBoard[cur.r][cur.c] = null
      nextBoard[sr][sc] = null
      nextBoard[lr][lc] = { owner: player, king: true }

      getTurkKingCaptures(
        nextBoard,
        origin,
        { r: lr, c: lc },
        player,
        d,
        [...path, { r: lr, c: lc }],
        [...captured, { r: sr, c: sc }],
        out,
      )
      lr += d.r
      lc += d.c
    }
  }

  if (!foundContinuation && captured.length > 0) {
    out.push({
      from: origin,
      path,
      captured,
      promotes: false,
    })
  }
}

function getCaprazCaptures(
  board: DamaBoard,
  origin: Pos,
  cur: Pos,
  player: Player,
  king: boolean,
  path: Pos[],
  captured: Pos[],
  out: DamaMove[],
): void {
  const opp = opponentOf(player)
  const fwd = forwardDir(player)
  const dirs = king
    ? DIAG_DIRS
    : [
        { r: fwd, c: -1 },
        { r: fwd, c: 1 },
      ]

  let foundContinuation = false

  for (const d of dirs) {
    const mr = cur.r + d.r
    const mc = cur.c + d.c
    const lr = cur.r + d.r * 2
    const lc = cur.c + d.c * 2
    if (!inBounds(lr, lc)) continue
    const mid = board[mr][mc]
    if (!mid || mid.owner !== opp) continue
    if (board[lr][lc] !== null) continue

    foundContinuation = true
    const nextBoard = cloneBoard(board)
    nextBoard[cur.r][cur.c] = null
    nextBoard[mr][mc] = null
    const reachesPromo = !king && lr === promotionRow(player)
    nextBoard[lr][lc] = { owner: player, king: king || reachesPromo }

    if (reachesPromo) {
      // Standard classic checkers: promotion ends capture chain
      out.push({
        from: origin,
        path: [...path, { r: lr, c: lc }],
        captured: [...captured, { r: mr, c: mc }],
        promotes: true,
      })
    } else {
      getCaprazCaptures(
        nextBoard,
        origin,
        { r: lr, c: lc },
        player,
        king,
        [...path, { r: lr, c: lc }],
        [...captured, { r: mr, c: mc }],
        out,
      )
    }
  }

  if (!foundContinuation && captured.length > 0) {
    out.push({
      from: origin,
      path,
      captured,
      promotes: false,
    })
  }
}

export function getLegalMoves(state: DamaState, player: Player = state.turn): DamaMove[] {
  if (state.winner !== null) return []

  const captures: DamaMove[] = []
  const quietMoves: DamaMove[] = []
  const fwd = forwardDir(player)

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = state.board[r][c]
      if (!piece || piece.owner !== player) continue
      const origin: Pos = { r, c }

      if (state.variant === 'turk') {
        if (piece.king) {
          getTurkKingCaptures(state.board, origin, origin, player, null, [], [], captures)
        } else {
          getTurkManCaptures(state.board, origin, origin, player, [], [], captures)
        }
      } else {
        getCaprazCaptures(state.board, origin, origin, player, piece.king, [], [], captures)
      }
    }
  }

  if (captures.length > 0) {
    if (state.variant === 'turk') {
      // Turkish Dama: MUST take the maximum number of pieces!
      let maxCap = 0
      for (const m of captures) {
        if (m.captured.length > maxCap) maxCap = m.captured.length
      }
      return captures.filter((m) => m.captured.length === maxCap)
    }
    return captures
  }

  // Quiet (non-capturing) moves
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = state.board[r][c]
      if (!piece || piece.owner !== player) continue
      const from: Pos = { r, c }

      if (state.variant === 'turk') {
        if (piece.king) {
          for (const d of ORTHO_DIRS) {
            let nr = r + d.r
            let nc = c + d.c
            while (inBounds(nr, nc) && state.board[nr][nc] === null) {
              quietMoves.push({ from, path: [{ r: nr, c: nc }], captured: [], promotes: false })
              nr += d.r
              nc += d.c
            }
          }
        } else {
          const dirs: Pos[] = [
            { r: fwd, c: 0 },
            { r: 0, c: -1 },
            { r: 0, c: 1 },
          ]
          for (const d of dirs) {
            const nr = r + d.r
            const nc = c + d.c
            if (inBounds(nr, nc) && state.board[nr][nc] === null) {
              quietMoves.push({
                from,
                path: [{ r: nr, c: nc }],
                captured: [],
                promotes: nr === promotionRow(player),
              })
            }
          }
        }
      } else {
        const dirs = piece.king
          ? DIAG_DIRS
          : [
              { r: fwd, c: -1 },
              { r: fwd, c: 1 },
            ]
        for (const d of dirs) {
          const nr = r + d.r
          const nc = c + d.c
          if (inBounds(nr, nc) && state.board[nr][nc] === null) {
            quietMoves.push({
              from,
              path: [{ r: nr, c: nc }],
              captured: [],
              promotes: !piece.king && nr === promotionRow(player),
            })
          }
        }
      }
    }
  }

  return quietMoves
}

const samePos = (a: Pos, b: Pos) => a.r === b.r && a.c === b.c

/**
 * Applies a move only if it is one of the current legal moves (same origin and
 * path). Illegal input — teleports, fake captures, ignoring the mandatory
 * maximum capture — returns the state unchanged. The canonical legal move is
 * applied, so `captured`/`promotes` from the caller are never trusted.
 */
export function applyMove(state: DamaState, move: DamaMove): DamaState {
  if (state.winner !== null) return state
  const legal = getLegalMoves(state).find(
    (m) =>
      samePos(m.from, move.from) &&
      m.path.length === move.path.length &&
      m.path.every((p, i) => samePos(p, move.path[i])),
  )
  if (!legal) return state
  return applyMoveUnchecked(state, legal)
}

/** Internal fast path for search: `move` must come from getLegalMoves(state). */
function applyMoveUnchecked(state: DamaState, move: DamaMove): DamaState {
  if (state.winner !== null) return state
  const piece = state.board[move.from.r][move.from.c]
  if (!piece || piece.owner !== state.turn) return state

  const nextBoard = cloneBoard(state.board)
  nextBoard[move.from.r][move.from.c] = null
  for (const cap of move.captured) {
    nextBoard[cap.r][cap.c] = null
  }
  const dest = move.path[move.path.length - 1]
  nextBoard[dest.r][dest.c] = {
    owner: piece.owner,
    king: piece.king || move.promotes || dest.r === promotionRow(piece.owner),
  }

  const nextTurn = opponentOf(state.turn)
  const noCaptureMoves = move.captured.length > 0 ? 0 : state.noCaptureMoves + 1

  const nextState: DamaState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    moveCount: state.moveCount + 1,
    noCaptureMoves,
    lastMove: move,
  }

  const p1Counts = countPieces(nextBoard, 1)
  const p2Counts = countPieces(nextBoard, 2)

  if (p1Counts.total === 0) {
    return { ...nextState, winner: 2 }
  }
  if (p2Counts.total === 0) {
    return { ...nextState, winner: 1 }
  }
  // 1 King vs 1 King is a draw
  if (p1Counts.total === 1 && p2Counts.total === 1 && p1Counts.kings === 1 && p2Counts.kings === 1) {
    return { ...nextState, winner: 'draw' }
  }
  if (noCaptureMoves >= 60) {
    return { ...nextState, winner: 'draw' }
  }

  const oppMoves = getLegalMoves(nextState, nextTurn)
  if (oppMoves.length === 0) {
    return { ...nextState, winner: state.turn }
  }

  return nextState
}

function evaluateBoard(state: DamaState, bot: Player): number {
  const opp = opponentOf(bot)
  if (state.winner === bot) return 10000 - state.moveCount
  if (state.winner === opp) return -10000 + state.moveCount
  if (state.winner === 'draw') return 0

  let score = 0
  const kingVal = state.variant === 'turk' ? 42 : 24
  const manVal = 10

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = state.board[r][c]
      if (!p) continue
      const advance = p.owner === 1 ? 7 - r : r
      const centerBonus = c >= 2 && c <= 5 ? 0.6 : 0
      const val = p.king ? kingVal + centerBonus : manVal + advance * 0.75 + centerBonus
      score += p.owner === bot ? val : -val
    }
  }
  return score
}

function alphaBeta(
  state: DamaState,
  depth: number,
  alpha: number,
  beta: number,
  bot: Player,
): number {
  if (depth === 0 || state.winner !== null) {
    return evaluateBoard(state, bot)
  }
  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) return evaluateBoard(state, bot)

  const maximizing = state.turn === bot
  // Order captures and promotions first
  const ordered =
    moves.length > 1
      ? [...moves].sort(
          (a, b) =>
            b.captured.length * 10 + (b.promotes ? 5 : 0) - (a.captured.length * 10 + (a.promotes ? 5 : 0)),
        )
      : moves

  if (maximizing) {
    let best = -Infinity
    for (const m of ordered) {
      const val = alphaBeta(applyMoveUnchecked(state, m), depth - 1, alpha, beta, bot)
      if (val > best) best = val
      if (val > alpha) alpha = val
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const m of ordered) {
      const val = alphaBeta(applyMoveUnchecked(state, m), depth - 1, alpha, beta, bot)
      if (val < best) best = val
      if (val < beta) beta = val
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotMove(state: DamaState, difficulty: Difficulty = 'orta'): DamaMove | null {
  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const bot = state.turn
  const depth = difficulty === 'kolay' ? 2 : difficulty === 'orta' ? 3 : 4

  const scored = moves.map((move) => ({
    move,
    score: alphaBeta(applyMoveUnchecked(state, move), depth - 1, -Infinity, Infinity, bot),
  }))
  scored.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(3, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }
  return scored[0].move
}
