import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type Direction = 'out' | 'back'

export interface SquadroPiece {
  lane: number // 0..4
  pos: number // 0..6 (0 = home dock, 1..5 = crossing grid, 6 = turnaround dock)
  dir: Direction
  finished: boolean
}

export interface SquadroPreview {
  lane: number
  fromPos: number
  toPos: number
  nextDir: Direction
  willFinish: boolean
  jumpedOpponentLanes: number[]
}

export interface SquadroState {
  pieces: {
    1: SquadroPiece[] // 5 pieces moving horizontally on rows 1..5 (left -> right -> left)
    2: SquadroPiece[] // 5 pieces moving vertically on cols 1..5 (bottom -> top -> bottom)
  }
  currentPlayer: Player
  moveCount: number
  winner: Player | null
  lastMove: { player: Player; lane: number; jumpedCount: number } | null
}

export const OUT_SPEEDS: readonly number[] = [1, 3, 2, 3, 1]
export const BACK_SPEEDS: readonly number[] = [3, 1, 2, 1, 3]
export const P2_OUT_SPEEDS: readonly number[] = [3, 1, 2, 1, 3]
export const P2_BACK_SPEEDS: readonly number[] = [1, 3, 2, 3, 1]
export const WIN_FINISHED_TARGET = 4

export function createInitialSquadroState(): SquadroState {
  const makePieces = (): SquadroPiece[] =>
    Array.from({ length: 5 }, (_, lane) => ({
      lane,
      pos: 0,
      dir: 'out' as Direction,
      finished: false,
    }))

  return {
    pieces: {
      1: makePieces(),
      2: makePieces(),
    },
    currentPlayer: 1,
    moveCount: 0,
    winner: null,
    lastMove: null,
  }
}

export function getPieceSpeed(piece: SquadroPiece, player: Player = 1): number {
  const outSpeeds = player === 1 ? OUT_SPEEDS : P2_OUT_SPEEDS
  const backSpeeds = player === 1 ? BACK_SPEEDS : P2_BACK_SPEEDS
  return piece.dir === 'out' ? outSpeeds[piece.lane] : backSpeeds[piece.lane]
}

/**
 * Returns 7x7 grid coordinate (r, c) in 0..6 for a player's piece.
 */
export function getPieceGridCoord(player: Player, lane: number, pos: number): { r: number; c: number } {
  if (player === 1) {
    return { r: lane + 1, c: pos }
  }
  return { r: 6 - pos, c: lane + 1 }
}

/**
 * Checks if an opponent piece occupies the crossing cell at (player, lane, pos).
 * Returns the opponent's lane index (0..4) if occupied, else -1.
 */
function findOpponentAt(state: SquadroState, player: Player, lane: number, pos: number): number {
  if (pos <= 0 || pos >= 6) return -1
  if (player === 1) {
    // P1 is at (r = lane + 1, c = pos) -> intersects P2 lane = pos - 1 at P2.pos = 5 - lane
    const oppLane = pos - 1
    const oppPiece = state.pieces[2][oppLane]
    if (!oppPiece.finished && oppPiece.pos === 5 - lane) {
      return oppLane
    }
    return -1
  }
  // P2 is at (r = 6 - pos, c = lane + 1) -> intersects P1 lane = 5 - pos at P1.pos = lane + 1
  const oppLane = 5 - pos
  const oppPiece = state.pieces[1][oppLane]
  if (!oppPiece.finished && oppPiece.pos === lane + 1) {
    return oppLane
  }
  return -1
}

export function previewSquadroMove(state: SquadroState, lane: number): SquadroPreview | null {
  if (state.winner !== null) return null
  if (lane < 0 || lane > 4) return null

  const player = state.currentPlayer
  const piece = state.pieces[player][lane]
  if (piece.finished) return null

  const speed = getPieceSpeed(piece, player)
  const delta = piece.dir === 'out' ? 1 : -1
  let curPos = piece.pos
  let nextDir: Direction = piece.dir
  let willFinish = false
  const jumpedOpponentLanes: number[] = []

  for (let step = 0; step < speed; step++) {
    curPos += delta

    if (piece.dir === 'out' && curPos >= 6) {
      curPos = 6
      nextDir = 'back'
      break
    }
    if (piece.dir === 'back' && curPos <= 0) {
      curPos = 0
      willFinish = true
      break
    }

    const hitOpp = findOpponentAt(state, player, lane, curPos)
    if (hitOpp !== -1) {
      // Jump over all consecutive opponent pieces until the first empty cell or boundary, then STOP!
      jumpedOpponentLanes.push(hitOpp)
      while (true) {
        curPos += delta
        if (piece.dir === 'out' && curPos >= 6) {
          curPos = 6
          nextDir = 'back'
          break
        }
        if (piece.dir === 'back' && curPos <= 0) {
          curPos = 0
          willFinish = true
          break
        }
        const nextHit = findOpponentAt(state, player, lane, curPos)
        if (nextHit !== -1) {
          jumpedOpponentLanes.push(nextHit)
        } else {
          break // Landed on first empty cell immediately after jumped piece(s)
        }
      }
      break // Stop after jumping!
    }
  }

  return {
    lane,
    fromPos: piece.pos,
    toPos: curPos,
    nextDir,
    willFinish,
    jumpedOpponentLanes,
  }
}

export function getLegalSquadroLanes(state: SquadroState): number[] {
  if (state.winner !== null) return []
  const lanes: number[] = []
  for (let i = 0; i < 5; i++) {
    if (!state.pieces[state.currentPlayer][i].finished) lanes.push(i)
  }
  return lanes
}

export function countFinished(state: SquadroState, player: Player): number {
  return state.pieces[player].filter((p) => p.finished).length
}

export function applySquadroMove(state: SquadroState, lane: number): SquadroState {
  const preview = previewSquadroMove(state, lane)
  if (!preview) return state

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1

  const nextP1 = state.pieces[1].map((p) => ({ ...p }))
  const nextP2 = state.pieces[2].map((p) => ({ ...p }))
  const nextPieces = { 1: nextP1, 2: nextP2 }

  // Update moving piece
  const mover = nextPieces[player][lane]
  mover.pos = preview.toPos
  mover.dir = preview.nextDir
  mover.finished = preview.willFinish

  // Reset all jumped opponent pieces to the start of their current leg
  for (const oppLane of preview.jumpedOpponentLanes) {
    const oppPiece = nextPieces[opp][oppLane]
    oppPiece.pos = oppPiece.dir === 'out' ? 0 : 6
  }

  const finishedNow = nextPieces[player].filter((p) => p.finished).length
  const winner: Player | null = finishedNow >= WIN_FINISHED_TARGET ? player : null

  return {
    pieces: nextPieces,
    currentPlayer: opp,
    moveCount: state.moveCount + 1,
    winner,
    lastMove: { player, lane, jumpedCount: preview.jumpedOpponentLanes.length },
  }
}

/**
 * Estimates turns remaining for a single piece to finish its round trip.
 */
function turnsRemaining(piece: SquadroPiece, player: Player): number {
  if (piece.finished) return 0
  const outSpeed = (player === 1 ? OUT_SPEEDS : P2_OUT_SPEEDS)[piece.lane]
  const backSpeed = (player === 1 ? BACK_SPEEDS : P2_BACK_SPEEDS)[piece.lane]
  if (piece.dir === 'out') {
    const outTurns = Math.ceil((6 - piece.pos) / outSpeed)
    const backTurns = Math.ceil(6 / backSpeed)
    return outTurns + backTurns
  }
  return Math.ceil(piece.pos / backSpeed)
}

function evaluateSquadro(state: SquadroState, perspective: Player): number {
  const opp: Player = perspective === 1 ? 2 : 1
  if (state.winner === perspective) return 100000
  if (state.winner === opp) return -100000

  // Sort pieces by turns remaining and sum the best 4 (since only 4 need to finish!)
  const myRem = state.pieces[perspective].map((p) => turnsRemaining(p, perspective)).sort((a, b) => a - b)
  const oppRem = state.pieces[opp].map((p) => turnsRemaining(p, opp)).sort((a, b) => a - b)

  const myTop4 = myRem[0] + myRem[1] + myRem[2] + myRem[3]
  const oppTop4 = oppRem[0] + oppRem[1] + oppRem[2] + oppRem[3]

  const myFinished = countFinished(state, perspective)
  const oppFinished = countFinished(state, opp)

  return (oppTop4 - myTop4) * 35 + (myFinished - oppFinished) * 55 + (oppRem[4] - myRem[4]) * 4
}

function minimax(
  state: SquadroState,
  depth: number,
  alpha: number,
  beta: number,
  perspective: Player,
): number {
  if (depth === 0 || state.winner !== null) {
    return evaluateSquadro(state, perspective)
  }

  const lanes = getLegalSquadroLanes(state)
  const maximizing = state.currentPlayer === perspective

  if (maximizing) {
    let best = -Infinity
    for (const lane of lanes) {
      const val = minimax(applySquadroMove(state, lane), depth - 1, alpha, beta, perspective)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (beta <= alpha) break
    }
    return best
  }

  let best = Infinity
  for (const lane of lanes) {
    const val = minimax(applySquadroMove(state, lane), depth - 1, alpha, beta, perspective)
    if (val < best) best = val
    if (best < beta) beta = best
    if (beta <= alpha) break
  }
  return best
}

export function pickSquadroBotLane(state: SquadroState, difficulty: Difficulty): number | null {
  const lanes = getLegalSquadroLanes(state)
  if (lanes.length === 0) return null

  const bot = state.currentPlayer
  const depth = difficulty === 'zor' ? 4 : difficulty === 'orta' ? 2 : 1

  const scored = lanes.map((lane) => {
    const next = applySquadroMove(state, lane)
    if (next.winner === bot) return { lane, val: 100000 }
    const val =
      minimax(next, depth - 1, -Infinity, Infinity, bot) +
      (difficulty === 'kolay' ? (Math.random() - 0.5) * 90 : Math.random() * 2)
    return { lane, val }
  })

  scored.sort((a, b) => b.val - a.val)
  return scored[0].lane
}
