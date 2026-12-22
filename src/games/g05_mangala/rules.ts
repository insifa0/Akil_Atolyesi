import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'
export type MangalaVariant = 'turkish' | 'kalah'

export const P1_STORE = 6
export const P2_STORE = 13

export interface MangalaMovePreview {
  pitIndex: number
  stones: number
  path: number[]
  landingPit: number
  extraTurn: boolean
  captureType: 'even' | 'opposite' | null
  captureAmount: number
}

export interface MangalaState {
  pits: number[] // 0..5: P1 pits, 6: P1 store, 7..12: P2 pits, 13: P2 store
  turn: Player
  variant: MangalaVariant
  winner: Player | 'draw' | null
  extraTurn: boolean
  lastEvent: string | null
  lastMove: {
    pitIndex: number
    player: Player
    landingPit: number
    captured: number
    extraTurn: boolean
    captureType: 'even' | 'opposite' | null
  } | null
  moveCount: number
}

export function createInitialState(variant: MangalaVariant = 'turkish'): MangalaState {
  return {
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    turn: 'p1',
    variant,
    winner: null,
    extraTurn: false,
    lastEvent: null,
    lastMove: null,
    moveCount: 0,
  }
}

export function ownStoreOf(player: Player): number {
  return player === 'p1' ? P1_STORE : P2_STORE
}

export function oppStoreOf(player: Player): number {
  return player === 'p1' ? P2_STORE : P1_STORE
}

export function isOwnPit(player: Player, index: number): boolean {
  return player === 'p1' ? index >= 0 && index <= 5 : index >= 7 && index <= 12
}

export function isOppPit(player: Player, index: number): boolean {
  return player === 'p1' ? index >= 7 && index <= 12 : index >= 0 && index <= 5
}

export function oppositePit(index: number): number {
  return 12 - index
}

export function getLegalMoves(state: MangalaState): number[] {
  if (state.winner !== null) return []
  const start = state.turn === 'p1' ? 0 : 7
  const moves: number[] = []
  for (let i = start; i < start + 6; i++) {
    if (state.pits[i] > 0) moves.push(i)
  }
  return moves
}

function nextValidPit(idx: number, oppStore: number): number {
  let n = (idx + 1) % 14
  if (n === oppStore) n = (n + 1) % 14
  return n
}

export function previewMove(state: MangalaState, pitIndex: number): MangalaMovePreview | null {
  if (state.winner !== null) return null
  if (!isOwnPit(state.turn, pitIndex)) return null
  const stones = state.pits[pitIndex]
  if (stones <= 0) return null

  const sim = [...state.pits]
  const ownStore = ownStoreOf(state.turn)
  const oppStore = oppStoreOf(state.turn)
  const path: number[] = []
  let idx = pitIndex

  if (state.variant === 'turkish') {
    if (stones === 1) {
      sim[pitIndex] = 0
      idx = nextValidPit(pitIndex, oppStore)
      sim[idx] += 1
      path.push(idx)
    } else {
      // First stone stays in own starting pit, rest distributed counter-clockwise
      sim[pitIndex] = 1
      path.push(pitIndex)
      let remaining = stones - 1
      idx = pitIndex
      while (remaining > 0) {
        idx = nextValidPit(idx, oppStore)
        sim[idx] += 1
        path.push(idx)
        remaining--
      }
    }
  } else {
    // Kalah: all stones picked up, drop starting from next pit
    sim[pitIndex] = 0
    let remaining = stones
    idx = pitIndex
    while (remaining > 0) {
      idx = nextValidPit(idx, oppStore)
      sim[idx] += 1
      path.push(idx)
      remaining--
    }
  }

  const landingPit = idx
  const extraTurn = landingPit === ownStore
  let captureType: 'even' | 'opposite' | null = null
  let captureAmount = 0

  if (state.variant === 'turkish' && isOppPit(state.turn, landingPit) && sim[landingPit] % 2 === 0) {
    captureType = 'even'
    captureAmount = sim[landingPit]
  } else if (isOwnPit(state.turn, landingPit) && sim[landingPit] === 1) {
    const opp = oppositePit(landingPit)
    if (sim[opp] > 0) {
      captureType = 'opposite'
      captureAmount = sim[opp] + 1
    }
  }

  return {
    pitIndex,
    stones,
    path,
    landingPit,
    extraTurn,
    captureType,
    captureAmount,
  }
}

export function applyMove(state: MangalaState, pitIndex: number): MangalaState {
  if (state.winner !== null) return state
  if (!isOwnPit(state.turn, pitIndex)) return state
  const stones = state.pits[pitIndex]
  if (stones <= 0) return state

  const pits = [...state.pits]
  const player = state.turn
  const ownStore = ownStoreOf(player)
  const oppStore = oppStoreOf(player)
  let idx = pitIndex

  if (state.variant === 'turkish') {
    if (stones === 1) {
      pits[pitIndex] = 0
      idx = nextValidPit(pitIndex, oppStore)
      pits[idx] += 1
    } else {
      pits[pitIndex] = 1
      let remaining = stones - 1
      idx = pitIndex
      while (remaining > 0) {
        idx = nextValidPit(idx, oppStore)
        pits[idx] += 1
        remaining--
      }
    }
  } else {
    pits[pitIndex] = 0
    let remaining = stones
    idx = pitIndex
    while (remaining > 0) {
      idx = nextValidPit(idx, oppStore)
      pits[idx] += 1
      remaining--
    }
  }

  const landingPit = idx
  let extraTurn = landingPit === ownStore
  let captured = 0
  let captureType: 'even' | 'opposite' | null = null
  let lastEvent: string | null = null

  if (state.variant === 'turkish' && isOppPit(player, landingPit) && pits[landingPit] % 2 === 0) {
    captured = pits[landingPit]
    pits[ownStore] += captured
    pits[landingPit] = 0
    captureType = 'even'
    lastEvent = `Rakip kuyusu çift (${captured}) oldu — tüm taşlar alındı!`
  } else if (isOwnPit(player, landingPit) && pits[landingPit] === 1) {
    const opp = oppositePit(landingPit)
    if (pits[opp] > 0) {
      captured = pits[opp] + 1
      pits[ownStore] += captured
      pits[opp] = 0
      pits[landingPit] = 0
      captureType = 'opposite'
      lastEvent = `Boş kuyuda bitti — karşı kuyuyla +${captured} taş alındı!`
    }
  }

  if (extraTurn) {
    lastEvent = 'Son taş hazinede! Ek tur kazandın!'
  }

  // Check if either side has emptied all 6 pits
  const p1Remaining = pits.slice(0, 6).reduce((a, b) => a + b, 0)
  const p2Remaining = pits.slice(7, 13).reduce((a, b) => a + b, 0)

  let winner: Player | 'draw' | null = null
  if (p1Remaining === 0 || p2Remaining === 0) {
    if (state.variant === 'turkish') {
      // Official Turkish Mangala: the player who empties their pits first captures all opponent's remaining stones
      if (p1Remaining === 0 && p2Remaining > 0) {
        pits[P1_STORE] += p2Remaining
        for (let i = 7; i <= 12; i++) pits[i] = 0
        lastEvent =
          player === 'p1'
            ? `Tüm taşlar bitti! 1. Oyuncu kalan ${p2Remaining} taşı hazinesine aldı!`
            : `Hamleyle 1. Oyuncunun kuyuları boşaldı; kalan ${p2Remaining} taş 1. Oyuncunun hazinesine gitti!`
      } else if (p2Remaining === 0 && p1Remaining > 0) {
        pits[P2_STORE] += p1Remaining
        for (let i = 0; i <= 5; i++) pits[i] = 0
        lastEvent =
          player === 'p2'
            ? `Tüm taşlar bitti! 2. Oyuncu kalan ${p1Remaining} taşı hazinesine aldı!`
            : `Hamleyle 2. Oyuncunun kuyuları boşaldı; kalan ${p1Remaining} taş 2. Oyuncunun hazinesine gitti!`
      }
    } else {
      // Kalah: each player sweeps their own remaining stones
      pits[P1_STORE] += p1Remaining
      pits[P2_STORE] += p2Remaining
      for (let i = 0; i <= 5; i++) pits[i] = 0
      for (let i = 7; i <= 12; i++) pits[i] = 0
    }

    extraTurn = false
    if (pits[P1_STORE] > pits[P2_STORE]) winner = 'p1'
    else if (pits[P2_STORE] > pits[P1_STORE]) winner = 'p2'
    else winner = 'draw'
  }

  const nextTurn: Player =
    winner !== null ? player : extraTurn ? player : player === 'p1' ? 'p2' : 'p1'

  return {
    pits,
    turn: nextTurn,
    variant: state.variant,
    winner,
    extraTurn,
    lastEvent,
    lastMove: {
      pitIndex,
      player,
      landingPit,
      captured,
      extraTurn,
      captureType,
    },
    moveCount: state.moveCount + 1,
  }
}

function evaluate(state: MangalaState, perspective: Player): number {
  const ownStore = ownStoreOf(perspective)
  const oppStore = oppStoreOf(perspective)
  const storeDiff = state.pits[ownStore] - state.pits[oppStore]

  if (state.winner === perspective) return 5000 + storeDiff * 10
  if (state.winner !== null && state.winner !== 'draw') return -5000 + storeDiff * 10
  if (state.winner === 'draw') return 0

  const ownStart = perspective === 'p1' ? 0 : 7
  const oppStart = perspective === 'p1' ? 7 : 0
  let ownSide = 0
  let oppSide = 0
  let ownNonEmpty = 0
  for (let i = 0; i < 6; i++) {
    ownSide += state.pits[ownStart + i]
    if (state.pits[ownStart + i] > 0) ownNonEmpty++
    oppSide += state.pits[oppStart + i]
  }

  // Treasury stones dominate; side stones matter differently in Turkish vs Kalah
  const sideWeight = state.variant === 'turkish' ? 0.35 : 0.55
  return storeDiff * 12 + (ownSide - oppSide) * sideWeight + ownNonEmpty * 0.4
}

function alphaBeta(
  state: MangalaState,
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
  if (maximizing) {
    let best = -Infinity
    for (const m of moves) {
      const next = applyMove(state, m)
      const val = alphaBeta(next, depth - 1, alpha, beta, perspective)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const m of moves) {
      const next = applyMove(state, m)
      const val = alphaBeta(next, depth - 1, alpha, beta, perspective)
      if (val < best) best = val
      if (best < beta) beta = best
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotMove(state: MangalaState, difficulty: Difficulty): number | null {
  const moves = getLegalMoves(state)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const depth = difficulty === 'kolay' ? 2 : difficulty === 'orta' ? 4 : 6
  const perspective = state.turn

  const scored = moves.map((m) => ({
    move: m,
    score: alphaBeta(applyMove(state, m), depth - 1, -Infinity, Infinity, perspective),
  }))

  scored.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay' && scored.length > 1 && Math.random() < 0.35) {
    return scored[1].move
  }

  const topScore = scored[0].score
  const tied = scored.filter((s) => s.score >= topScore - 0.5)
  return tied[Math.floor(Math.random() * tied.length)].move
}
