import {
  BOARD_SIZE,
  INITIAL_WALLS,
  applyMove,
  bfsShortestDistance,
  bfsShortestPath,
  collectCandidateWalls,
  createInitialState,
  getLegalPawnMoves,
  goalRowFor,
  inBounds,
  isEdgeBlocked,
  opponentOf,
  validateWallPlacement as validateQuoridorWall,
  wallsCollide,
} from '../../core/quoridor'
import type {
  Player,
  Pos,
  QuoridorMove,
  QuoridorState,
  Wall,
  WallOrientation,
  WallValidation,
  WallValidationMessages,
} from '../../core/quoridor'

export {
  BOARD_SIZE,
  INITIAL_WALLS,
  applyMove,
  bfsShortestDistance,
  bfsShortestPath,
  createInitialState,
  getLegalPawnMoves,
  goalRowFor,
  inBounds,
  isEdgeBlocked,
  opponentOf,
  wallsCollide,
}
export type {
  Player,
  Pos,
  Wall,
  WallOrientation,
  WallValidation,
}
export type PeynirMove = QuoridorMove
export type PeynirState = QuoridorState

export type OpponentId = 'spark' | 'eddie' | 'caddy' | 'anatoli'

export interface OpponentProfile {
  id: OpponentId
  name: string
  levelLabel: string
  badge?: string
  darkCard: boolean
  flavor: string
  accent: string
}

export interface HintSuggestion {
  move: PeynirMove
  path: Pos[]
  reason: string
}

const PEYNIR_WALL_MESSAGES: WallValidationMessages = {
  gameOver: 'Oyun sona erdi.',
  noWalls: 'Kalan engelin yok!',
  outOfBounds: 'Engel tahta sınırları dışında.',
  overlap: 'Bu konumda başka bir engelle çakışıyor.',
  blocksPlayer1: '1. farenin peynire giden son yolunu kapatıyor!',
  blocksPlayer2: '2. farenin peynire giden son yolunu kapatıyor!',
}

export const OPPONENTS: readonly OpponentProfile[] = [
  {
    id: 'spark',
    name: 'Spark',
    levelLabel: 'Kolay',
    badge: 'İpucu',
    darkCard: false,
    flavor: 'Yol gösterici sevimli rakip',
    accent: '#F59E0B',
  },
  {
    id: 'eddie',
    name: 'Eddie',
    levelLabel: 'Orta',
    darkCard: false,
    flavor: 'Dengeli duvarlar kurar',
    accent: '#EA8C3A',
  },
  {
    id: 'caddy',
    name: 'Caddy',
    levelLabel: 'Zor',
    darkCard: false,
    flavor: 'Kurnaz tuzaklar hazırlar',
    accent: '#B45309',
  },
  {
    id: 'anatoli',
    name: 'Anatoli',
    levelLabel: 'Acımasız',
    darkCard: true,
    flavor: 'En kısa yolu acımasızca keser',
    accent: '#D97706',
  },
] as const

export function getOpponentProfile(id: OpponentId): OpponentProfile {
  return OPPONENTS.find((o) => o.id === id) ?? OPPONENTS[0]
}

export function validateWallPlacement(
  state: PeynirState,
  wall: Wall,
  player: Player = state.turn,
): WallValidation {
  return validateQuoridorWall(state, wall, player, PEYNIR_WALL_MESSAGES)
}

function evaluateState(state: PeynirState, perspective: Player): number {
  const opp = opponentOf(perspective)
  if (state.winner === perspective) return 10000
  if (state.winner === opp) return -10000
  const myDist = bfsShortestDistance(state.pawns[perspective], goalRowFor(perspective), state.walls) ?? 99
  const oppDist = bfsShortestDistance(state.pawns[opp], goalRowFor(opp), state.walls) ?? 99
  const wallBonus = (state.wallsLeft[perspective] - state.wallsLeft[opp]) * 0.45
  const centerBias = (4 - Math.abs(state.pawns[perspective].c - 4)) * 0.05
  return (oppDist - myDist) * 10 + wallBonus + centerBias
}

function bestPawnScore(state: PeynirState, perspective: Player): number {
  const actor = state.turn
  const pawnMoves = getLegalPawnMoves(state, actor)
  if (pawnMoves.length === 0) return evaluateState(state, perspective)
  let best = actor === perspective ? -Infinity : Infinity
  for (const to of pawnMoves) {
    const next = applyMove(state, { type: 'pawn', to })
    const s = evaluateState(next, perspective)
    if (actor === perspective) {
      if (s > best) best = s
    } else if (s < best) {
      best = s
    }
  }
  return best
}

export function chooseOpponentMove(
  state: PeynirState,
  opponentId: OpponentId = 'eddie',
): PeynirMove | null {
  if (state.winner !== null) return null
  const bot = state.turn
  const opp = opponentOf(bot)

  const pawnMoves = getLegalPawnMoves(state, bot)
  if (pawnMoves.length === 0) return null

  // Immediate winning pawn move
  for (const to of pawnMoves) {
    if (to.r === goalRowFor(bot)) {
      return { type: 'pawn', to }
    }
  }

  const baseMyDist = bfsShortestDistance(state.pawns[bot], goalRowFor(bot), state.walls) ?? 99
  const baseOppDist = bfsShortestDistance(state.pawns[opp], goalRowFor(opp), state.walls) ?? 99

  const scoredMoves: Array<{ move: PeynirMove; score: number }> = []

  // Evaluate pawn moves
  for (const to of pawnMoves) {
    const move: PeynirMove = { type: 'pawn', to }
    const next = applyMove(state, move)
    let score = evaluateState(next, bot)
    score -= Math.abs(to.c - 4) * 0.08
    scoredMoves.push({ move, score })
  }

  // Determine wall evaluation depth per opponent
  const allowWalls =
    state.wallsLeft[bot] > 0 &&
    (opponentId !== 'spark' || (baseOppDist <= baseMyDist && state.moveCount >= 3 && state.wallsLeft[bot] > 6))

  const wallCandidatesScored: Array<{ move: PeynirMove; next: PeynirState; baseScore: number }> = []

  if (allowWalls) {
    const maxOppSteps = opponentId === 'anatoli' ? 9 : opponentId === 'caddy' ? 6 : 4
    const candidateWalls = collectCandidateWalls(state, bot, { maxOppSteps, maxSelfSteps: 3 })

    for (const wall of candidateWalls) {
      const check = validateWallPlacement(state, wall, bot)
      if (!check.ok) continue
      const move: PeynirMove = { type: 'wall', wall }
      const next: PeynirState = {
        ...state,
        walls: [...state.walls, wall],
        wallsLeft: { ...state.wallsLeft, [bot]: state.wallsLeft[bot] - 1 },
        turn: opp,
        moveCount: state.moveCount + 1,
        lastMove: move,
      }
      const nextOppDist = bfsShortestDistance(next.pawns[opp], goalRowFor(opp), next.walls) ?? 99
      const nextMyDist = bfsShortestDistance(next.pawns[bot], goalRowFor(bot), next.walls) ?? 99
      const netGain = (nextOppDist - baseOppDist) - (nextMyDist - baseMyDist)

      if (opponentId === 'spark' && netGain < 2) continue
      if (opponentId === 'eddie' && netGain < 1) continue
      if (opponentId === 'caddy' && netGain <= 0) continue
      if (opponentId === 'anatoli' && netGain <= 0 && nextOppDist > 3) continue

      const baseScore = (nextOppDist - nextMyDist) * 10 + (next.wallsLeft[bot] - next.wallsLeft[opp]) * 0.42
      wallCandidatesScored.push({ move, next, baseScore })
    }
  }

  if (opponentId === 'anatoli') {
    // Prune to top 10 strongest wall candidates + all pawn moves for 2-ply minimax (even when wallsLeft === 0)
    wallCandidatesScored.sort((a, b) => b.baseScore - a.baseScore)
    const topWalls = wallCandidatesScored.slice(0, 10)

    scoredMoves.length = 0
    const evalReply = (afterBot: PeynirState): number => {
      if (afterBot.winner === bot) return 10000
      let worst = bestPawnScore(afterBot, bot)
      if (afterBot.wallsLeft[opp] > 0) {
        const botBaseDist = bfsShortestDistance(afterBot.pawns[bot], goalRowFor(bot), afterBot.walls) ?? 99
        const oppWalls = collectCandidateWalls(afterBot, opp, { maxOppSteps: 4, maxSelfSteps: 3 })
        let checked = 0
        for (const ow of oppWalls) {
          if (checked >= 8) break
          const chk = validateWallPlacement(afterBot, ow, opp)
          if (!chk.ok) continue
          const afterWalls = [...afterBot.walls, ow]
          const botNextDist = bfsShortestDistance(afterBot.pawns[bot], goalRowFor(bot), afterWalls) ?? 99
          if (botNextDist - botBaseDist <= 0) continue
          const oppNextDist = bfsShortestDistance(afterBot.pawns[opp], goalRowFor(opp), afterWalls) ?? 99
          checked++
          const s =
            (oppNextDist - botNextDist) * 10 +
            (afterBot.wallsLeft[bot] - (afterBot.wallsLeft[opp] - 1)) * 0.42
          if (s < worst) worst = s
        }
      }
      return worst
    }

    for (const to of pawnMoves) {
      const move: PeynirMove = { type: 'pawn', to }
      const next = applyMove(state, move)
      scoredMoves.push({ move, score: evalReply(next) - Math.abs(to.c - 4) * 0.05 })
    }
    for (const wc of topWalls) {
      scoredMoves.push({ move: wc.move, score: evalReply(wc.next) })
    }
  } else if (opponentId === 'caddy') {
    const scoreWithOppPawnReply = (afterBot: PeynirState, fallback: number): number => {
      if (afterBot.winner === bot) return 10000
      const oppReplies = getLegalPawnMoves(afterBot, opp)
      let worstReply = oppReplies.length === 0 ? fallback : Infinity
      for (const oppTo of oppReplies) {
        const afterOpp = applyMove(afterBot, { type: 'pawn', to: oppTo })
        const s = evaluateState(afterOpp, bot)
        if (s < worstReply) worstReply = s
      }
      return worstReply
    }

    scoredMoves.length = 0
    for (const to of pawnMoves) {
      const move: PeynirMove = { type: 'pawn', to }
      const next = applyMove(state, move)
      const fallback = evaluateState(next, bot)
      scoredMoves.push({ move, score: scoreWithOppPawnReply(next, fallback) - Math.abs(to.c - 4) * 0.08 })
    }
    for (const wc of wallCandidatesScored) {
      scoredMoves.push({ move: wc.move, score: scoreWithOppPawnReply(wc.next, wc.baseScore) })
    }
  } else {
    for (const wc of wallCandidatesScored) {
      scoredMoves.push({ move: wc.move, score: wc.baseScore })
    }
  }

  scoredMoves.sort((a, b) => b.score - a.score)

  if (opponentId === 'spark' && scoredMoves.length > 1) {
    const pool = scoredMoves.slice(0, Math.min(3, scoredMoves.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  return scoredMoves[0]?.move ?? { type: 'pawn', to: pawnMoves[0] }
}

/**
 * Returns a helpful tactical hint for the current player (`İpucu`).
 */
export function getHintMove(state: PeynirState): HintSuggestion | null {
  if (state.winner !== null) return null
  const player = state.turn
  const path = bfsShortestPath(state.pawns[player], goalRowFor(player), state.walls)
  if (!path) return null

  const bestMove = chooseOpponentMove(state, 'caddy')
  if (!bestMove) return null

  if (bestMove.type === 'pawn') {
    return {
      move: bestMove,
      path,
      reason: 'Peynire en kısa yoldan bir adım daha yaklaş!',
    }
  }

  return {
    move: bestMove,
    path,
    reason: 'Rakibin yolunu uzatan akıllı bir engel önerisi!',
  }
}
