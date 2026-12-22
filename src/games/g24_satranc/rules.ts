import type { Difficulty } from '../../core/types'

export type Color = 'w' | 'b'
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type PromoType = 'q' | 'r' | 'b' | 'n'

export interface ChessPiece {
  color: Color
  type: PieceType
}

export interface CastlingRights {
  wK: boolean
  wQ: boolean
  bK: boolean
  bQ: boolean
}

export interface ChessMove {
  from: number
  to: number
  promotion?: PromoType
  isEnPassant?: boolean
  castle?: 'K' | 'Q'
  captured?: PieceType
}

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_insufficient'
  | 'draw_fifty'
  | 'draw_repetition'

export interface ChessState {
  board: (ChessPiece | null)[]
  turn: Color
  castling: CastlingRights
  enPassant: number | null
  halfMoveClock: number
  fullMoveNumber: number
  status: GameStatus
  winner: Color | 'draw' | null
  lastMove: ChessMove | null
  captured: Record<Color, PieceType[]>
  positionCounts?: Record<string, number>
}

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const KNIGHT_OFFSETS: readonly [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
]

const KING_OFFSETS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
]

const BISHOP_DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
]

const ROOK_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]

const PROMO_TYPES: readonly PromoType[] = ['q', 'r', 'b', 'n']

export function oppositeColor(c: Color): Color {
  return c === 'w' ? 'b' : 'w'
}

export function sqToRC(sq: number): { r: number; c: number } {
  return { r: sq >> 3, c: sq & 7 }
}

export function rcToSq(r: number, c: number): number {
  return (r << 3) | c
}

export function algebraicToSq(alg: string): number {
  const c = alg.charCodeAt(0) - 97
  const r = 8 - Number(alg[1])
  return rcToSq(r, c)
}

export function sqToAlgebraic(sq: number): string {
  const { r, c } = sqToRC(sq)
  return `${String.fromCharCode(97 + c)}${8 - r}`
}

export function getPositionKey(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
): string {
  let key = ''
  for (let i = 0; i < 64; i++) {
    const p = state.board[i]
    key += p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.'
  }
  const c = state.castling
  return `${key}|${state.turn}|${c.wK ? 'K' : ''}${c.wQ ? 'Q' : ''}${c.bK ? 'k' : ''}${c.bQ ? 'q' : ''}|${state.enPassant ?? '-'}`
}

export function stateFromFen(fen: string): ChessState {
  const parts = fen.trim().split(/\s+/)
  const board = Array<ChessPiece | null>(64).fill(null)

  const rows = parts[0].split('/')
  for (let r = 0; r < 8; r++) {
    let c = 0
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += Number(ch)
      } else {
        const lower = ch.toLowerCase() as PieceType
        const color: Color = ch === lower ? 'b' : 'w'
        board[rcToSq(r, c)] = { color, type: lower }
        c++
      }
    }
  }

  const turn: Color = parts[1] === 'b' ? 'b' : 'w'
  const castStr = parts[2] ?? '-'
  const castling: CastlingRights = {
    wK: castStr.includes('K'),
    wQ: castStr.includes('Q'),
    bK: castStr.includes('k'),
    bQ: castStr.includes('q'),
  }
  const epStr = parts[3] ?? '-'
  const enPassant = epStr === '-' ? null : algebraicToSq(epStr)
  const halfMoveClock = Number(parts[4] ?? '0') || 0
  const fullMoveNumber = Number(parts[5] ?? '1') || 1

  const base: ChessState = {
    board,
    turn,
    castling,
    enPassant,
    halfMoveClock,
    fullMoveNumber,
    status: 'playing',
    winner: null,
    lastMove: null,
    captured: { w: [], b: [] },
  }
  base.positionCounts = { [getPositionKey(base)]: 1 }
  return computeStatus(base)
}

export function createInitialState(): ChessState {
  return stateFromFen(INITIAL_FEN)
}

export function findKingSq(board: readonly (ChessPiece | null)[], color: Color): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i]
    if (p && p.color === color && p.type === 'k') return i
  }
  return -1
}

export function isSquareAttacked(
  board: readonly (ChessPiece | null)[],
  sq: number,
  byColor: Color,
): boolean {
  const r = sq >> 3
  const c = sq & 7

  // Pawn attacks
  const pawnRow = byColor === 'w' ? r + 1 : r - 1
  if (pawnRow >= 0 && pawnRow < 8) {
    if (c > 0) {
      const p = board[rcToSq(pawnRow, c - 1)]
      if (p && p.color === byColor && p.type === 'p') return true
    }
    if (c < 7) {
      const p = board[rcToSq(pawnRow, c + 1)]
      if (p && p.color === byColor && p.type === 'p') return true
    }
  }

  // Knight attacks
  for (let i = 0; i < KNIGHT_OFFSETS.length; i++) {
    const nr = r + KNIGHT_OFFSETS[i][0]
    const nc = c + KNIGHT_OFFSETS[i][1]
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[rcToSq(nr, nc)]
      if (p && p.color === byColor && p.type === 'n') return true
    }
  }

  // King attacks
  for (let i = 0; i < KING_OFFSETS.length; i++) {
    const nr = r + KING_OFFSETS[i][0]
    const nc = c + KING_OFFSETS[i][1]
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[rcToSq(nr, nc)]
      if (p && p.color === byColor && p.type === 'k') return true
    }
  }

  // Bishop / Queen diagonal rays
  for (let d = 0; d < BISHOP_DIRS.length; d++) {
    const dr = BISHOP_DIRS[d][0]
    const dc = BISHOP_DIRS[d][1]
    let nr = r + dr
    let nc = c + dc
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[rcToSq(nr, nc)]
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true
        break
      }
      nr += dr
      nc += dc
    }
  }

  // Rook / Queen orthogonal rays
  for (let d = 0; d < ROOK_DIRS.length; d++) {
    const dr = ROOK_DIRS[d][0]
    const dc = ROOK_DIRS[d][1]
    let nr = r + dr
    let nc = c + dc
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[rcToSq(nr, nc)]
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true
        break
      }
      nr += dr
      nc += dc
    }
  }

  return false
}

export function isKingInCheck(board: readonly (ChessPiece | null)[], color: Color): boolean {
  const kSq = findKingSq(board, color)
  if (kSq === -1) return false
  return isSquareAttacked(board, kSq, oppositeColor(color))
}

function applyMoveToBoard(board: readonly (ChessPiece | null)[], move: ChessMove): (ChessPiece | null)[] {
  const next = board.slice()
  const piece = next[move.from]
  if (!piece) return next

  next[move.from] = null
  if (move.isEnPassant) {
    const fromR = move.from >> 3
    const toC = move.to & 7
    next[rcToSq(fromR, toC)] = null
  }

  if (move.castle) {
    const row = piece.color === 'w' ? 7 : 0
    if (move.castle === 'K') {
      next[rcToSq(row, 5)] = next[rcToSq(row, 7)]
      next[rcToSq(row, 7)] = null
    } else {
      next[rcToSq(row, 3)] = next[rcToSq(row, 0)]
      next[rcToSq(row, 0)] = null
    }
  }

  next[move.to] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : piece

  return next
}

export function getLegalMoves(state: ChessState, color: Color = state.turn): ChessMove[] {
  const board = state.board
  const opp = oppositeColor(color)
  const pseudo: ChessMove[] = []

  const pawnDir = color === 'w' ? -1 : 1
  const pawnStartRow = color === 'w' ? 6 : 1
  const promoRow = color === 'w' ? 0 : 7

  for (let sq = 0; sq < 64; sq++) {
    const piece = board[sq]
    if (!piece || piece.color !== color) continue
    const r = sq >> 3
    const c = sq & 7

    if (piece.type === 'p') {
      const nr = r + pawnDir
      if (nr >= 0 && nr < 8) {
        const fwdSq = rcToSq(nr, c)
        if (!board[fwdSq]) {
          if (nr === promoRow) {
            for (const pr of PROMO_TYPES) {
              pseudo.push({ from: sq, to: fwdSq, promotion: pr })
            }
          } else {
            pseudo.push({ from: sq, to: fwdSq })
            if (r === pawnStartRow) {
              const dblSq = rcToSq(r + pawnDir * 2, c)
              if (!board[dblSq]) {
                pseudo.push({ from: sq, to: dblSq })
              }
            }
          }
        }

        // Captures + En Passant
        for (const dc of [-1, 1]) {
          const nc = c + dc
          if (nc < 0 || nc > 7) continue
          const capSq = rcToSq(nr, nc)
          const target = board[capSq]
          if (target && target.color === opp) {
            if (nr === promoRow) {
              for (const pr of PROMO_TYPES) {
                pseudo.push({ from: sq, to: capSq, promotion: pr, captured: target.type })
              }
            } else {
              pseudo.push({ from: sq, to: capSq, captured: target.type })
            }
          } else if (state.enPassant !== null && capSq === state.enPassant) {
            pseudo.push({ from: sq, to: capSq, isEnPassant: true, captured: 'p' })
          }
        }
      }
    } else if (piece.type === 'n') {
      for (const [dr, dc] of KNIGHT_OFFSETS) {
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue
        const to = rcToSq(nr, nc)
        const t = board[to]
        if (!t || t.color === opp) {
          pseudo.push({ from: sq, to, captured: t?.type })
        }
      }
    } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const dirs =
        piece.type === 'b'
          ? BISHOP_DIRS
          : piece.type === 'r'
            ? ROOK_DIRS
            : [...BISHOP_DIRS, ...ROOK_DIRS]
      for (const [dr, dc] of dirs) {
        let nr = r + dr
        let nc = c + dc
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = rcToSq(nr, nc)
          const t = board[to]
          if (!t) {
            pseudo.push({ from: sq, to })
          } else {
            if (t.color === opp) {
              pseudo.push({ from: sq, to, captured: t.type })
            }
            break
          }
          nr += dr
          nc += dc
        }
      }
    } else if (piece.type === 'k') {
      for (const [dr, dc] of KING_OFFSETS) {
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue
        const to = rcToSq(nr, nc)
        const t = board[to]
        if (!t || t.color === opp) {
          pseudo.push({ from: sq, to, captured: t?.type })
        }
      }

      // Castling checks: king not in check, transit & destination squares not attacked
      const homeRow = color === 'w' ? 7 : 0
      const kingHome = rcToSq(homeRow, 4)
      if (sq === kingHome && !isSquareAttacked(board, kingHome, opp)) {
        const canK = color === 'w' ? state.castling.wK : state.castling.bK
        const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ
        const rookK = board[rcToSq(homeRow, 7)]
        const rookQ = board[rcToSq(homeRow, 0)]

        if (
          canK &&
          rookK?.color === color &&
          rookK.type === 'r' &&
          !board[rcToSq(homeRow, 5)] &&
          !board[rcToSq(homeRow, 6)] &&
          !isSquareAttacked(board, rcToSq(homeRow, 5), opp) &&
          !isSquareAttacked(board, rcToSq(homeRow, 6), opp)
        ) {
          pseudo.push({ from: kingHome, to: rcToSq(homeRow, 6), castle: 'K' })
        }

        if (
          canQ &&
          rookQ?.color === color &&
          rookQ.type === 'r' &&
          !board[rcToSq(homeRow, 3)] &&
          !board[rcToSq(homeRow, 2)] &&
          !board[rcToSq(homeRow, 1)] &&
          !isSquareAttacked(board, rcToSq(homeRow, 3), opp) &&
          !isSquareAttacked(board, rcToSq(homeRow, 2), opp)
        ) {
          pseudo.push({ from: kingHome, to: rcToSq(homeRow, 2), castle: 'Q' })
        }
      }
    }
  }

  // Filter every move for strict king safety (handles pins + en passant horizontal discovered check!)
  const legal: ChessMove[] = []
  for (let i = 0; i < pseudo.length; i++) {
    const m = pseudo[i]
    const nextBoard = applyMoveToBoard(board, m)
    if (!isKingInCheck(nextBoard, color)) {
      legal.push(m)
    }
  }
  return legal
}

export function isInsufficientMaterial(board: readonly (ChessPiece | null)[]): boolean {
  const minors: Array<{ color: Color; type: PieceType; sqColor: number }> = []
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]
    if (!p || p.type === 'k') continue
    if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false
    const r = sq >> 3
    const c = sq & 7
    minors.push({ color: p.color, type: p.type, sqColor: (r + c) & 1 })
  }
  if (minors.length <= 1) return true
  if (
    minors.length === 2 &&
    minors[0].type === 'b' &&
    minors[1].type === 'b' &&
    minors[0].color !== minors[1].color &&
    minors[0].sqColor === minors[1].sqColor
  ) {
    return true
  }
  return false
}

function computeStatus(state: ChessState): ChessState {
  const inCheck = isKingInCheck(state.board, state.turn)
  const legal = getLegalMoves(state, state.turn)

  if (legal.length === 0) {
    if (inCheck) {
      return {
        ...state,
        status: 'checkmate',
        winner: oppositeColor(state.turn),
      }
    }
    return {
      ...state,
      status: 'stalemate',
      winner: 'draw',
    }
  }

  if (isInsufficientMaterial(state.board)) {
    return {
      ...state,
      status: 'draw_insufficient',
      winner: 'draw',
    }
  }

  if (state.halfMoveClock >= 100) {
    return {
      ...state,
      status: 'draw_fifty',
      winner: 'draw',
    }
  }

  const repKey = getPositionKey(state)
  if ((state.positionCounts?.[repKey] ?? 0) >= 3) {
    return {
      ...state,
      status: 'draw_repetition',
      winner: 'draw',
    }
  }

  return {
    ...state,
    status: inCheck ? 'check' : 'playing',
    winner: null,
  }
}

export function applyMoveFast(state: ChessState, move: ChessMove): ChessState {
  const piece = state.board[move.from]!
  const nextBoard = applyMoveToBoard(state.board, move)

  const castling: CastlingRights = { ...state.castling }
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false
      castling.wQ = false
    } else {
      castling.bK = false
      castling.bQ = false
    }
  }
  if (move.from === 56 || move.to === 56) castling.wQ = false
  if (move.from === 63 || move.to === 63) castling.wK = false
  if (move.from === 0 || move.to === 0) castling.bQ = false
  if (move.from === 7 || move.to === 7) castling.bK = false

  // Update en passant square if double pawn push
  let enPassant: number | null = null
  if (piece.type === 'p' && Math.abs((move.from >> 3) - (move.to >> 3)) === 2) {
    enPassant = (move.from + move.to) >> 1
  }

  const isCapture = Boolean(move.captured) || Boolean(move.isEnPassant)
  const halfMoveClock = piece.type === 'p' || isCapture ? 0 : state.halfMoveClock + 1
  const fullMoveNumber = state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber

  const captured: Record<Color, PieceType[]> = {
    w: state.captured.w,
    b: state.captured.b,
  }
  if (isCapture) {
    const capPiece: PieceType = move.captured ?? 'p'
    captured[state.turn] = [...captured[state.turn], capPiece]
  }

  return {
    board: nextBoard,
    turn: oppositeColor(state.turn),
    castling,
    enPassant,
    halfMoveClock,
    fullMoveNumber,
    status: 'playing',
    winner: null,
    lastMove: move,
    captured,
  }
}

export function applyMove(state: ChessState, move: ChessMove): ChessState {
  if (state.winner !== null) return state
  const legal = getLegalMoves(state, state.turn)
  const matched = legal.find(
    (m) =>
      m.from === move.from &&
      m.to === move.to &&
      (m.promotion ?? null) === (move.promotion ?? null),
  )
  if (!matched) return state
  const movedPiece = state.board[matched.from]!
  const next = applyMoveFast(state, matched)
  const isIrreversible = movedPiece.type === 'p' || Boolean(matched.captured) || Boolean(matched.isEnPassant)
  const baseCounts: Record<string, number> = isIrreversible
    ? {}
    : { ...(state.positionCounts ?? { [getPositionKey(state)]: 1 }) }
  const nextKey = getPositionKey(next)
  baseCounts[nextKey] = (baseCounts[nextKey] ?? 0) + 1
  next.positionCounts = baseCounts
  return computeStatus(next)
}

/** Standard Perft node counter for move-generator correctness verification */
export function perft(state: ChessState, depth: number): number {
  if (depth === 0) return 1
  const moves = getLegalMoves(state, state.turn)
  if (depth === 1) return moves.length
  let nodes = 0
  for (let i = 0; i < moves.length; i++) {
    nodes += perft(applyMoveFast(state, moves[i]), depth - 1)
  }
  return nodes
}

// === Alpha-Beta Bot with Piece-Square Tables ===

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

// Classic simplified Piece-Square Tables (White's perspective, index 0 = a8, 63 = h1)
const PST: Record<PieceType, readonly number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
}

export function evaluatePosition(board: readonly (ChessPiece | null)[], perspective: Color): number {
  let score = 0
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]
    if (!p) continue
    const r = sq >> 3
    const c = sq & 7
    const pstSq = p.color === 'w' ? sq : rcToSq(7 - r, c)
    const val = PIECE_VALUES[p.type] + PST[p.type][pstSq]
    score += p.color === perspective ? val : -val
  }
  return score
}

function orderMoves(board: readonly (ChessPiece | null)[], moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const scoreOf = (m: ChessMove) => {
      let s = 0
      if (m.captured) {
        const attacker = board[m.from]
        s += PIECE_VALUES[m.captured] * 10 - (attacker ? PIECE_VALUES[attacker.type] : 0)
      }
      if (m.promotion) s += PIECE_VALUES[m.promotion] * 8
      if (m.castle) s += 60
      return s
    }
    return scoreOf(b) - scoreOf(a)
  })
}

function quiescence(
  state: ChessState,
  alpha: number,
  beta: number,
  qDepth: number,
): number {
  const inCheck = isKingInCheck(state.board, state.turn)
  if (inCheck) {
    const legal = getLegalMoves(state, state.turn)
    if (legal.length === 0) return -50000 - qDepth
    if (qDepth === 0) return evaluatePosition(state.board, state.turn)
    const ordered = orderMoves(state.board, legal)
    for (let i = 0; i < ordered.length; i++) {
      const next = applyMoveFast(state, ordered[i])
      const score = -quiescence(next, -beta, -alpha, qDepth - 1)
      if (score >= beta) return beta
      if (score > alpha) alpha = score
    }
    return alpha
  }

  const standPat = evaluatePosition(state.board, state.turn)
  if (standPat >= beta) return beta
  if (standPat > alpha) alpha = standPat
  if (qDepth === 0) return alpha

  const captures = orderMoves(
    state.board,
    getLegalMoves(state, state.turn).filter((m) => Boolean(m.captured) || Boolean(m.promotion)),
  )

  for (let i = 0; i < captures.length; i++) {
    const next = applyMoveFast(state, captures[i])
    const score = -quiescence(next, -beta, -alpha, qDepth - 1)
    if (score >= beta) return beta
    if (score > alpha) alpha = score
  }
  return alpha
}

function negamax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  useQuiescence: boolean,
): number {
  if (state.halfMoveClock >= 100 || isInsufficientMaterial(state.board)) {
    return 0
  }
  if (depth === 0) {
    if (useQuiescence) {
      return quiescence(state, alpha, beta, 4)
    }
    const leafMoves = getLegalMoves(state, state.turn)
    if (leafMoves.length === 0) {
      return isKingInCheck(state.board, state.turn) ? -50000 : 0
    }
    return evaluatePosition(state.board, state.turn)
  }

  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return -50000 - depth * 10
    }
    return 0
  }

  const ordered = orderMoves(state.board, moves)
  let best = -Infinity
  for (let i = 0; i < ordered.length; i++) {
    const next = applyMoveFast(state, ordered[i])
    const val = -negamax(next, depth - 1, -beta, -alpha, useQuiescence)
    if (val > best) best = val
    if (val > alpha) alpha = val
    if (alpha >= beta) break
  }
  return best
}

export function chooseBotMove(state: ChessState, difficulty: Difficulty = 'orta'): ChessMove | null {
  if (state.winner !== null) return null
  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const depth = difficulty === 'kolay' ? 2 : 3
  const useQ = difficulty === 'zor'
  const ordered = orderMoves(state.board, moves)

  const scored: Array<{ move: ChessMove; score: number }> = []
  let alpha = -Infinity
  const beta = Infinity

  for (let i = 0; i < ordered.length; i++) {
    const m = ordered[i]
    const next = applyMoveFast(state, m)
    const val = -negamax(next, depth - 1, -beta, -alpha, useQ)
    scored.push({ move: m, score: val })
    if (val > alpha && difficulty !== 'kolay') {
      alpha = val
    }
  }

  scored.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(4, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }
  return scored[0].move
}
