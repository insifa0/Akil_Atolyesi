import type { Difficulty } from '../../core/types'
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
  validateWallPlacement,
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
  validateWallPlacement,
  wallsCollide,
}
export type {
  Player,
  Pos,
  QuoridorMove,
  QuoridorState,
  Wall,
  WallOrientation,
  WallValidation,
}

function evaluateState(state: QuoridorState, bot: Player): number {
  const opp = opponentOf(bot)
  if (state.winner === bot) return 10000
  if (state.winner === opp) return -10000
  const myDist = bfsShortestDistance(state.pawns[bot], goalRowFor(bot), state.walls) ?? 99
  const oppDist = bfsShortestDistance(state.pawns[opp], goalRowFor(opp), state.walls) ?? 99
  const wallBonus = (state.wallsLeft[bot] - state.wallsLeft[opp]) * 0.42
  return (oppDist - myDist) * 10 + wallBonus
}

export function chooseBotMove(state: QuoridorState, difficulty: Difficulty = 'orta'): QuoridorMove | null {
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

  const scoredMoves: Array<{ move: QuoridorMove; score: number }> = []

  // Evaluate pawn moves
  for (const to of pawnMoves) {
    const move: QuoridorMove = { type: 'pawn', to }
    const next = applyMove(state, move)
    let score = evaluateState(next, bot)
    if (difficulty === 'zor') {
      const oppReplies = getLegalPawnMoves(next, opp)
      let worstReply = oppReplies.length === 0 ? score : Infinity
      for (const oppTo of oppReplies) {
        const afterOpp = applyMove(next, { type: 'pawn', to: oppTo })
        const s = evaluateState(afterOpp, bot)
        if (s < worstReply) worstReply = s
      }
      score = worstReply
    }
    // Slight preference to stay centered when tied
    score -= Math.abs(to.c - 4) * 0.08
    scoredMoves.push({ move, score })
  }

  // Evaluate candidate wall placements
  const allowWalls =
    state.wallsLeft[bot] > 0 &&
    (difficulty !== 'kolay' || (baseOppDist <= baseMyDist && state.moveCount >= 2))

  if (allowWalls) {
    const candidateWalls = collectCandidateWalls(state, bot, { maxOppSteps: 6, maxSelfSteps: 0 })
    for (const wall of candidateWalls) {
      const check = validateWallPlacement(state, wall, bot)
      if (!check.ok) continue
      const move: QuoridorMove = { type: 'wall', wall }
      const next = applyMove(state, move)
      const nextOppDist = bfsShortestDistance(next.pawns[opp], goalRowFor(opp), next.walls) ?? 99
      const nextMyDist = bfsShortestDistance(next.pawns[bot], goalRowFor(bot), next.walls) ?? 99

      // Only seriously consider walls that actually slow the opponent more than ourselves
      const netGain = (nextOppDist - baseOppDist) - (nextMyDist - baseMyDist)
      if (netGain <= 0 && difficulty !== 'zor') continue

      let score = evaluateState(next, bot)
      if (difficulty === 'zor') {
        // 1-ply opponent reply lookahead (best pawn move for opponent)
        const oppReplies = getLegalPawnMoves(next, opp)
        let worstReply = oppReplies.length === 0 ? score : Infinity
        for (const oppTo of oppReplies) {
          const afterOpp = applyMove(next, { type: 'pawn', to: oppTo })
          const s = evaluateState(afterOpp, bot)
          if (s < worstReply) worstReply = s
        }
        score = worstReply
      }
      scoredMoves.push({ move, score })
    }
  }

  scoredMoves.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay' && scoredMoves.length > 1) {
    const pool = scoredMoves.slice(0, Math.min(3, scoredMoves.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  return scoredMoves[0]?.move ?? { type: 'pawn', to: pawnMoves[0] }
}
