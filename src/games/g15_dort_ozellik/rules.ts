export type Player = 1 | 2
export type PieceId = number // 0..15 (4-bit attribute bitmask)
export type QuartoPhase = 'place' | 'give'

export const BOARD_SIZE = 4
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

// 4-bit attribute encoding:
// Bit 0 (1): Color  -> 0 = Fildişi (Ivory), 1 = Mercan (Coral)
// Bit 1 (2): Shape  -> 0 = Daire (Circle),  1 = Kare (Square)
// Bit 2 (4): Size   -> 0 = Büyük (Large),   1 = Küçük (Small)
// Bit 3 (8): Center -> 0 = Dolu (Solid),    1 = Halka (Hollow)
export const BIT_COLOR = 1
export const BIT_SHAPE = 2
export const BIT_SIZE = 4
export const BIT_HOLLOW = 8

export interface QuartoState {
  board: (PieceId | null)[]
  available: PieceId[]
  activePiece: PieceId | null
  currentPlayer: Player
  phase: QuartoPhase
  winner: Player | 'draw' | null
  winningLine: number[]
  winningAttrMask: number
  lastPlaced: number | null
  moveCount: number
}

export const QUARTO_LINES: readonly (readonly [number, number, number, number])[] = [
  // 4 Rows
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
  [12, 13, 14, 15],
  // 4 Columns
  [0, 4, 8, 12],
  [1, 5, 9, 13],
  [2, 6, 10, 14],
  [3, 7, 11, 15],
  // 2 Diagonals
  [0, 5, 10, 15],
  [3, 6, 9, 12],
]

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1
}

/** Single-line bitwise 4-in-a-row shared attribute check (non-zero => Quarto!). */
export function sharedAttributeMask(a: number, b: number, c: number, d: number): number {
  return (a & b & c & d) | (~a & ~b & ~c & ~d & 0b1111)
}

export function describeSharedAttributes(board: readonly (PieceId | null)[], line: readonly number[], mask: number): string[] {
  if (line.length !== 4 || mask === 0) return []
  const sample = board[line[0]]
  if (sample === null) return []
  const labels: string[] = []
  if (mask & BIT_COLOR) labels.push((sample & BIT_COLOR) ? 'Mercan' : 'Fildişi')
  if (mask & BIT_SHAPE) labels.push((sample & BIT_SHAPE) ? 'Kare' : 'Daire')
  if (mask & BIT_SIZE) labels.push((sample & BIT_SIZE) ? 'Küçük' : 'Büyük')
  if (mask & BIT_HOLLOW) labels.push((sample & BIT_HOLLOW) ? 'Halka' : 'Dolu')
  return labels
}

export function describePiece(piece: PieceId): string {
  const color = piece & BIT_COLOR ? 'Mercan' : 'Fildişi'
  const shape = piece & BIT_SHAPE ? 'Kare' : 'Daire'
  const size = piece & BIT_SIZE ? 'Küçük' : 'Büyük'
  const center = piece & BIT_HOLLOW ? 'Halka' : 'Dolu'
  return `${color} • ${shape} • ${size} • ${center}`
}

export function createInitialState(): QuartoState {
  return {
    board: Array<PieceId | null>(CELL_COUNT).fill(null),
    available: Array.from({ length: 16 }, (_, i) => i),
    activePiece: null,
    currentPlayer: 1,
    phase: 'give',
    winner: null,
    winningLine: [],
    winningAttrMask: 0,
    lastPlaced: null,
    moveCount: 0,
  }
}

export function findQuartoWin(
  board: readonly (PieceId | null)[],
): { line: number[]; mask: number } | null {
  for (const line of QUARTO_LINES) {
    const a = board[line[0]]
    const b = board[line[1]]
    const c = board[line[2]]
    const d = board[line[3]]
    if (a === null || b === null || c === null || d === null) continue
    const mask = sharedAttributeMask(a, b, c, d)
    if (mask !== 0) {
      return { line: [...line], mask }
    }
  }
  return null
}

export function canGivePiece(state: QuartoState, piece: PieceId): boolean {
  if (state.winner !== null || state.phase !== 'give') return false
  return state.available.includes(piece)
}

export function givePiece(state: QuartoState, piece: PieceId): QuartoState {
  if (!canGivePiece(state, piece)) return state

  return {
    ...state,
    available: state.available.filter((p) => p !== piece),
    activePiece: piece,
    currentPlayer: otherPlayer(state.currentPlayer),
    phase: 'place',
  }
}

export function canPlacePiece(state: QuartoState, cellIndex: number): boolean {
  if (state.winner !== null || state.phase !== 'place' || state.activePiece === null) return false
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= CELL_COUNT) return false
  return state.board[cellIndex] === null
}

export function placePiece(state: QuartoState, cellIndex: number): QuartoState {
  if (!canPlacePiece(state, cellIndex) || state.activePiece === null) return state

  const board = state.board.slice()
  board[cellIndex] = state.activePiece
  const moveCount = state.moveCount + 1

  const win = findQuartoWin(board)
  if (win) {
    return {
      ...state,
      board,
      activePiece: null,
      phase: 'place',
      winner: state.currentPlayer,
      winningLine: win.line,
      winningAttrMask: win.mask,
      lastPlaced: cellIndex,
      moveCount,
    }
  }

  if (state.available.length === 0) {
    return {
      ...state,
      board,
      activePiece: null,
      phase: 'place',
      winner: 'draw',
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: cellIndex,
      moveCount,
    }
  }

  return {
    ...state,
    board,
    activePiece: null,
    phase: 'give',
    winner: null,
    winningLine: [],
    winningAttrMask: 0,
    lastPlaced: cellIndex,
    moveCount,
  }
}

function canPieceWinImmediately(board: readonly (PieceId | null)[], piece: PieceId): boolean {
  for (const line of QUARTO_LINES) {
    let emptyCount = 0
    let andMask = 0b1111
    let invAndMask = 0b1111
    for (const idx of line) {
      const p = board[idx]
      if (p === null) {
        emptyCount++
        if (emptyCount > 1) break
      } else {
        andMask &= p
        invAndMask &= ~p & 0b1111
      }
    }
    if (emptyCount === 1) {
      andMask &= piece
      invAndMask &= ~piece & 0b1111
      if ((andMask | invAndMask) !== 0) return true
    }
  }
  return false
}

function countSafePieces(board: readonly (PieceId | null)[], available: readonly PieceId[]): number {
  let safe = 0
  for (const p of available) {
    if (!canPieceWinImmediately(board, p)) safe++
  }
  return safe
}

function countThreeThreats(board: readonly (PieceId | null)[]): number {
  let threats = 0
  for (const line of QUARTO_LINES) {
    const pieces: PieceId[] = []
    for (const idx of line) {
      const p = board[idx]
      if (p !== null) pieces.push(p)
    }
    if (pieces.length === 3) {
      const [a, b, c] = pieces
      const shared = (a & b & c) | (~a & ~b & ~c & 0b1111)
      if (shared !== 0) threats++
    }
  }
  return threats
}

export function chooseBotPlacement(state: QuartoState): number | null {
  if (state.winner !== null || state.phase !== 'place' || state.activePiece === null) return null

  const emptyCells: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] === null) emptyCells.push(i)
  }
  if (emptyCells.length === 0) return null

  // 1. Immediate Quarto win!
  for (const idx of emptyCells) {
    const next = state.board.slice()
    next[idx] = state.activePiece
    if (findQuartoWin(next) !== null) return idx
  }

  // 2. Pick placement that leaves the most safe pieces to hand to opponent
  let bestCell = emptyCells[0]
  let bestScore = -Infinity

  for (const idx of emptyCells) {
    const next = state.board.slice()
    next[idx] = state.activePiece

    const safeCount = countSafePieces(next, state.available)
    const threats = countThreeThreats(next)
    // Prefer center slightly (5, 6, 9, 10) and avoid leaving 0 safe pieces
    const isCenter = idx === 5 || idx === 6 || idx === 9 || idx === 10
    const score =
      (safeCount > 0 ? 500 : -500) +
      safeCount * 22 -
      threats * 12 +
      (isCenter ? 6 : 0)

    if (score > bestScore) {
      bestScore = score
      bestCell = idx
    }
  }

  return bestCell
}

export function chooseBotGivePiece(state: QuartoState): PieceId | null {
  if (state.winner !== null || state.phase !== 'give' || state.available.length === 0) return null

  let placedCount = 0
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] !== null) placedCount++
  }
  if (placedCount < 2) {
    return state.available[0]
  }

  const safePieces = state.available.filter((p) => !canPieceWinImmediately(state.board, p))
  if (safePieces.length === 0) {
    return state.available[0]
  }
  if (safePieces.length === 1) {
    return safePieces[0]
  }

  // Minimize opponent's safe giveaway choices after their best placement (0 = forced win)
  let bestPiece = safePieces[0]
  let bestMaxSafeForOpp = Infinity

  for (const piece of safePieces) {
    const remaining = state.available.filter((p) => p !== piece)
    let maxSafeForOpp = 0
    for (let i = 0; i < CELL_COUNT; i++) {
      if (state.board[i] !== null) continue
      const next = state.board.slice()
      next[i] = piece
      const safeForOpp = countSafePieces(next, remaining)
      if (safeForOpp > maxSafeForOpp) maxSafeForOpp = safeForOpp
      if (maxSafeForOpp >= bestMaxSafeForOpp) break
    }
    if (maxSafeForOpp < bestMaxSafeForOpp) {
      bestMaxSafeForOpp = maxSafeForOpp
      bestPiece = piece
      if (bestMaxSafeForOpp === 0) return bestPiece
    }
  }

  return bestPiece
}
