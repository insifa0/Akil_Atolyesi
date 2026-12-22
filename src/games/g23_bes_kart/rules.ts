import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type PieceRole = 'master' | 'student'
export type WinReason = 'stone' | 'stream'

export interface Pos {
  r: number
  c: number
}

export interface Offset {
  dr: number
  dc: number
}

export interface MoveCard {
  id: string
  name: string
  offsets: readonly Offset[]
}

export interface OnitamaPiece {
  owner: Player
  role: PieceRole
}

export type OnitamaBoard = (OnitamaPiece | null)[][]

export type OnitamaMove =
  | { type: 'move'; cardId: string; from: Pos; to: Pos }
  | { type: 'pass'; cardId: string }

export interface OnitamaState {
  board: OnitamaBoard
  hands: Record<Player, [string, string]>
  centerCard: string
  turn: Player
  winner: Player | null
  winReason: WinReason | null
  moveCount: number
  lastMove: OnitamaMove | null
}

export const BOARD_SIZE = 5

export const TEMPLES: Record<Player, Pos> = {
  1: { r: 4, c: 2 },
  2: { r: 0, c: 2 },
}

/** 12 unique movement cards (offsets defined from Player 1's bottom-up perspective) */
export const CARD_DECK: readonly MoveCard[] = [
  {
    id: 'kaplan',
    name: 'Kaplan',
    offsets: [
      { dr: -2, dc: 0 },
      { dr: 1, dc: 0 },
    ],
  },
  {
    id: 'ejderha',
    name: 'Ejderha',
    offsets: [
      { dr: -1, dc: -2 },
      { dr: -1, dc: 2 },
      { dr: 1, dc: -1 },
      { dr: 1, dc: 1 },
    ],
  },
  {
    id: 'kurbaga',
    name: 'Kurbağa',
    offsets: [
      { dr: 0, dc: -2 },
      { dr: -1, dc: -1 },
      { dr: 1, dc: 1 },
    ],
  },
  {
    id: 'tavsan',
    name: 'Tavşan',
    offsets: [
      { dr: 0, dc: 2 },
      { dr: -1, dc: 1 },
      { dr: 1, dc: -1 },
    ],
  },
  {
    id: 'yengec',
    name: 'Yengeç',
    offsets: [
      { dr: -1, dc: 0 },
      { dr: 0, dc: -2 },
      { dr: 0, dc: 2 },
    ],
  },
  {
    id: 'fil',
    name: 'Fil',
    offsets: [
      { dr: -1, dc: -1 },
      { dr: -1, dc: 1 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 },
    ],
  },
  {
    id: 'kaz',
    name: 'Kaz',
    offsets: [
      { dr: -1, dc: -1 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 },
      { dr: 1, dc: 1 },
    ],
  },
  {
    id: 'horoz',
    name: 'Horoz',
    offsets: [
      { dr: -1, dc: 1 },
      { dr: 0, dc: 1 },
      { dr: 0, dc: -1 },
      { dr: 1, dc: -1 },
    ],
  },
  {
    id: 'maymun',
    name: 'Maymun',
    offsets: [
      { dr: -1, dc: -1 },
      { dr: -1, dc: 1 },
      { dr: 1, dc: -1 },
      { dr: 1, dc: 1 },
    ],
  },
  {
    id: 'peygamberdevesi',
    name: 'Mantis',
    offsets: [
      { dr: -1, dc: -1 },
      { dr: -1, dc: 1 },
      { dr: 1, dc: 0 },
    ],
  },
  {
    id: 'turna',
    name: 'Turna',
    offsets: [
      { dr: -1, dc: 0 },
      { dr: 1, dc: -1 },
      { dr: 1, dc: 1 },
    ],
  },
  {
    id: 'domuz',
    name: 'Yaban Domuzu',
    offsets: [
      { dr: -1, dc: 0 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 },
    ],
  },
]

const CARD_MAP = new Map<string, MoveCard>(CARD_DECK.map((c) => [c.id, c]))

export function getCardById(id: string): MoveCard {
  const card = CARD_MAP.get(id)
  if (!card) return CARD_DECK[0]
  return card
}

/** Returns card movement offsets rotated 180° for Player 2 */
export function getCardOffsetsForPlayer(cardId: string, player: Player): Offset[] {
  const card = getCardById(cardId)
  if (player === 1) {
    return card.offsets.map((o) => ({ dr: o.dr, dc: o.dc }))
  }
  return card.offsets.map((o) => ({
    dr: o.dr === 0 ? 0 : -o.dr,
    dc: o.dc === 0 ? 0 : -o.dc,
  }))
}

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE
}

function seededShuffle<T>(items: readonly T[], seed?: number): T[] {
  const arr = [...items]
  let s = seed ?? Math.floor(Math.random() * 2147483647)
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

export function createInitialBoard(): OnitamaBoard {
  const board: OnitamaBoard = Array.from({ length: BOARD_SIZE }, () =>
    Array<OnitamaPiece | null>(BOARD_SIZE).fill(null),
  )
  for (let c = 0; c < BOARD_SIZE; c++) {
    board[0][c] = { owner: 2, role: c === 2 ? 'master' : 'student' }
    board[4][c] = { owner: 1, role: c === 2 ? 'master' : 'student' }
  }
  return board
}

export function createInitialState(
  options?: { seed?: number; fixedCards?: [string, string, string, string, string] },
): OnitamaState {
  let dealt: string[]
  if (options?.fixedCards) {
    dealt = [...options.fixedCards]
  } else {
    dealt = seededShuffle(
      CARD_DECK.map((c) => c.id),
      options?.seed,
    ).slice(0, 5)
  }

  return {
    board: createInitialBoard(),
    hands: {
      1: [dealt[0], dealt[1]],
      2: [dealt[2], dealt[3]],
    },
    centerCard: dealt[4],
    turn: 1,
    winner: null,
    winReason: null,
    moveCount: 0,
    lastMove: null,
  }
}

export function getLegalMovesForCard(
  state: OnitamaState,
  cardId: string,
  player: Player = state.turn,
): Extract<OnitamaMove, { type: 'move' }>[] {
  if (state.winner !== null) return []
  if (!state.hands[player].includes(cardId)) return []

  const offsets = getCardOffsetsForPlayer(cardId, player)
  const moves: Extract<OnitamaMove, { type: 'move' }>[] = []

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = state.board[r][c]
      if (!piece || piece.owner !== player) continue

      for (const o of offsets) {
        const nr = r + o.dr
        const nc = c + o.dc
        if (!inBounds(nr, nc)) continue
        const target = state.board[nr][nc]
        if (target && target.owner === player) continue
        moves.push({ type: 'move', cardId, from: { r, c }, to: { r: nr, c: nc } })
      }
    }
  }
  return moves
}

export function getLegalMoves(state: OnitamaState, player: Player = state.turn): OnitamaMove[] {
  if (state.winner !== null) return []
  const [c1, c2] = state.hands[player]
  const moves: OnitamaMove[] = [
    ...getLegalMovesForCard(state, c1, player),
    ...getLegalMovesForCard(state, c2, player),
  ]
  if (moves.length === 0) {
    // Rare rule: if no piece can move, player must still swap a card with center
    return [
      { type: 'pass', cardId: c1 },
      { type: 'pass', cardId: c2 },
    ]
  }
  return moves
}

export function applyMove(state: OnitamaState, move: OnitamaMove): OnitamaState {
  if (state.winner !== null) return state
  const player = state.turn
  const hand = state.hands[player]
  const cardIdx = hand.indexOf(move.cardId)
  if (cardIdx === -1) return state

  const nextHand: [string, string] =
    cardIdx === 0 ? [state.centerCard, hand[1]] : [hand[0], state.centerCard]
  const nextHands: Record<Player, [string, string]> = {
    1: player === 1 ? nextHand : [...state.hands[1]],
    2: player === 2 ? nextHand : [...state.hands[2]],
  }

  if (move.type === 'pass') {
    // Passing (card swap only) is legal only when no piece can move.
    const canMove =
      getLegalMovesForCard(state, hand[0], player).length > 0 ||
      getLegalMovesForCard(state, hand[1], player).length > 0
    if (canMove) return state
    return {
      ...state,
      hands: nextHands,
      centerCard: move.cardId,
      turn: opponentOf(player),
      moveCount: state.moveCount + 1,
      lastMove: move,
    }
  }

  const piece = state.board[move.from.r]?.[move.from.c]
  if (!piece || piece.owner !== player) return state
  const offsets = getCardOffsetsForPlayer(move.cardId, player)
  const validOffset = offsets.some(
    (o) => move.from.r + o.dr === move.to.r && move.from.c + o.dc === move.to.c,
  )
  if (!validOffset || !inBounds(move.to.r, move.to.c)) return state

  const target = state.board[move.to.r][move.to.c]
  if (target && target.owner === player) return state

  const nextBoard = state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
  nextBoard[move.from.r][move.from.c] = null
  nextBoard[move.to.r][move.to.c] = { ...piece }

  const opp = opponentOf(player)
  const oppTemple = TEMPLES[opp]

  let winner: Player | null = null
  let winReason: WinReason | null = null

  if (target && target.role === 'master') {
    winner = player
    winReason = 'stone'
  } else if (piece.role === 'master' && move.to.r === oppTemple.r && move.to.c === oppTemple.c) {
    winner = player
    winReason = 'stream'
  }

  return {
    board: nextBoard,
    hands: nextHands,
    centerCard: move.cardId,
    turn: winner ? player : opp,
    winner,
    winReason,
    moveCount: state.moveCount + 1,
    lastMove: move,
  }
}

function evaluateState(state: OnitamaState, bot: Player): number {
  const opp = opponentOf(bot)
  if (state.winner === bot) return 10000 - state.moveCount
  if (state.winner === opp) return -10000 + state.moveCount

  let score = 0
  const oppTemple = TEMPLES[opp]
  const myTemple = TEMPLES[bot]

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = state.board[r][c]
      if (!p) continue
      const centerBonus = (2 - Math.abs(r - 2)) * 2.2 + (2 - Math.abs(c - 2)) * 2.5
      if (p.owner === bot) {
        if (p.role === 'master') {
          const distToGoal = Math.abs(r - oppTemple.r) + Math.abs(c - oppTemple.c)
          score += 500 + (6 - distToGoal) * 14 + centerBonus
        } else {
          const advance = bot === 1 ? 4 - r : r
          score += 100 + advance * 6 + centerBonus
        }
      } else {
        if (p.role === 'master') {
          const distToMyTemple = Math.abs(r - myTemple.r) + Math.abs(c - myTemple.c)
          score -= 500 + (6 - distToMyTemple) * 14 + centerBonus
        } else {
          const advance = opp === 1 ? 4 - r : r
          score -= 100 + advance * 6 + centerBonus
        }
      }
    }
  }
  return score
}

function alphaBeta(
  state: OnitamaState,
  depth: number,
  alpha: number,
  beta: number,
  bot: Player,
): number {
  if (depth === 0 || state.winner !== null) {
    return evaluateState(state, bot)
  }
  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) return evaluateState(state, bot)

  // Move ordering: captures & temple moves first
  const oppTemple = state.turn === 1 ? { r: 0, c: 2 } : { r: 4, c: 2 }
  const ordered = [...moves].sort((a, b) => {
    const scoreOf = (m: OnitamaMove) => {
      if (m.type === 'pass') return -10
      const target = state.board[m.to.r][m.to.c]
      if (target?.role === 'master') return 100
      const mover = state.board[m.from.r][m.from.c]
      if (mover?.role === 'master' && m.to.r === oppTemple.r && m.to.c === oppTemple.c) return 95
      if (target) return 40
      return 0
    }
    return scoreOf(b) - scoreOf(a)
  })

  const maximizing = state.turn === bot
  if (maximizing) {
    let best = -Infinity
    for (const m of ordered) {
      const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, bot)
      if (val > best) best = val
      if (val > alpha) alpha = val
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const m of ordered) {
      const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, bot)
      if (val < best) best = val
      if (val < beta) beta = val
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotMove(state: OnitamaState, difficulty: Difficulty = 'orta'): OnitamaMove | null {
  const moves = getLegalMoves(state, state.turn)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const bot = state.turn
  const depth = difficulty === 'kolay' ? 2 : difficulty === 'orta' ? 3 : 4
  const oppTemple = bot === 1 ? { r: 0, c: 2 } : { r: 4, c: 2 }

  const ordered = [...moves].sort((a, b) => {
    const scoreOf = (m: OnitamaMove) => {
      if (m.type === 'pass') return -10
      const target = state.board[m.to.r][m.to.c]
      if (target?.role === 'master') return 100
      const mover = state.board[m.from.r][m.from.c]
      if (mover?.role === 'master' && m.to.r === oppTemple.r && m.to.c === oppTemple.c) return 95
      if (target) return 40
      return 0
    }
    return scoreOf(b) - scoreOf(a)
  })

  const scored: { move: OnitamaMove; score: number }[] = []
  let alpha = -Infinity
  const useRootAlpha = difficulty !== 'kolay'
  for (const move of ordered) {
    const score = alphaBeta(applyMove(state, move), depth - 1, useRootAlpha ? alpha : -Infinity, Infinity, bot)
    scored.push({ move, score })
    if (useRootAlpha && score > alpha) alpha = score
  }
  scored.sort((a, b) => b.score - a.score)

  if (scored[0].score >= 9000) {
    return scored[0].move
  }

  if (difficulty === 'kolay' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(3, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }
  return scored[0].move
}
