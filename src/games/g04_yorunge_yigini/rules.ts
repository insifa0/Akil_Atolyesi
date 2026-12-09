import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'
export type DiskColor = 0 | 1 | 2 | 3

export const PIT_COUNT = 12

export interface OrbitMovePreview {
  pitIndex: number
  path: number[]
  landingPit: number
  droppedDisks: { pit: number; color: DiskColor }[]
  willCapture: number
  captureColor: DiskColor | null
}

export interface OrbitState {
  pits: DiskColor[][]
  turn: Player
  scores: Record<Player, number>
  capturedDisks: Record<Player, DiskColor[]>
  winner: Player | 'draw' | null
  lastMove: {
    pitIndex: number
    player: Player
    path: number[]
    landingPit: number
    captured: number
    capturedColor: DiskColor | null
  } | null
  turnsSinceCapture: number
  moveCount: number
}

const INITIAL_HALF: readonly (readonly [DiskColor, DiskColor])[] = [
  [0, 1],
  [2, 3],
  [1, 2],
  [3, 0],
  [0, 2],
  [1, 3],
]

export function createInitialState(): OrbitState {
  const pits: DiskColor[][] = []
  for (let i = 0; i < 6; i++) {
    pits.push([...INITIAL_HALF[i]])
  }
  for (let i = 0; i < 6; i++) {
    pits.push([...INITIAL_HALF[i]])
  }
  return {
    pits,
    turn: 'p1',
    scores: { p1: 0, p2: 0 },
    capturedDisks: { p1: [], p2: [] },
    winner: null,
    lastMove: null,
    turnsSinceCapture: 0,
    moveCount: 0,
  }
}

export function getPlayerPits(player: Player): number[] {
  return player === 'p1' ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11]
}

export function isOwnPit(player: Player, pitIndex: number): boolean {
  return player === 'p1' ? pitIndex >= 0 && pitIndex <= 5 : pitIndex >= 6 && pitIndex <= 11
}

export function getLegalMoves(state: OrbitState): number[] {
  if (state.winner !== null) return []
  return getPlayerPits(state.turn).filter((idx) => state.pits[idx].length > 0)
}

export function previewMove(state: OrbitState, pitIndex: number): OrbitMovePreview | null {
  if (state.winner !== null) return null
  if (!isOwnPit(state.turn, pitIndex)) return null
  const stack = state.pits[pitIndex]
  if (!stack || stack.length === 0) return null

  const simPits = state.pits.map((p) => [...p])
  const picked = simPits[pitIndex]
  simPits[pitIndex] = []

  const path: number[] = []
  const droppedDisks: { pit: number; color: DiskColor }[] = []

  for (let k = 0; k < picked.length; k++) {
    const target = (pitIndex + 1 + k) % PIT_COUNT
    const disk = picked[k]
    simPits[target].push(disk)
    path.push(target)
    droppedDisks.push({ pit: target, color: disk })
  }

  const landingPit = path[path.length - 1]
  const landingStack = simPits[landingPit]
  let willCapture = 0
  let captureColor: DiskColor | null = null

  if (
    landingStack.length >= 2 &&
    landingStack[landingStack.length - 1] === landingStack[landingStack.length - 2]
  ) {
    captureColor = landingStack[landingStack.length - 1]
    let idx = landingStack.length - 1
    while (idx >= 0 && landingStack[idx] === captureColor) {
      willCapture++
      idx--
    }
  }

  return {
    pitIndex,
    path,
    landingPit,
    droppedDisks,
    willCapture,
    captureColor,
  }
}

function hasAnyRemainingPair(pits: readonly (readonly DiskColor[])[]): boolean {
  const counts = [0, 0, 0, 0]
  for (const pit of pits) {
    for (const d of pit) {
      counts[d]++
      if (counts[d] >= 2) return true
    }
  }
  return false
}

export function applyMove(state: OrbitState, pitIndex: number): OrbitState {
  if (state.winner !== null) return state
  if (!isOwnPit(state.turn, pitIndex)) return state
  const sourceStack = state.pits[pitIndex]
  if (!sourceStack || sourceStack.length === 0) return state

  const nextPits = state.pits.map((p) => [...p])
  const picked = nextPits[pitIndex]
  nextPits[pitIndex] = []

  const path: number[] = []
  for (let k = 0; k < picked.length; k++) {
    const target = (pitIndex + 1 + k) % PIT_COUNT
    nextPits[target].push(picked[k])
    path.push(target)
  }

  const landingPit = path[path.length - 1]
  const landingStack = nextPits[landingPit]
  let captured = 0
  let capturedColor: DiskColor | null = null
  const nextCaptured: Record<Player, DiskColor[]> = {
    p1: [...state.capturedDisks.p1],
    p2: [...state.capturedDisks.p2],
  }

  if (
    landingStack.length >= 2 &&
    landingStack[landingStack.length - 1] === landingStack[landingStack.length - 2]
  ) {
    capturedColor = landingStack[landingStack.length - 1]
    while (landingStack.length > 0 && landingStack[landingStack.length - 1] === capturedColor) {
      landingStack.pop()
      captured++
      nextCaptured[state.turn].push(capturedColor)
    }
  }

  const nextScores: Record<Player, number> = {
    p1: state.scores.p1 + (state.turn === 'p1' ? captured : 0),
    p2: state.scores.p2 + (state.turn === 'p2' ? captured : 0),
  }

  const nextTurn: Player = state.turn === 'p1' ? 'p2' : 'p1'
  const nextTurnsSinceCapture = captured > 0 ? 0 : state.turnsSinceCapture + 1

  const nextHasMoves = getPlayerPits(nextTurn).some((i) => nextPits[i].length > 0)
  const pairExists = hasAnyRemainingPair(nextPits)

  let winner: Player | 'draw' | null = null
  if (!nextHasMoves || !pairExists || nextTurnsSinceCapture >= 40) {
    if (nextScores.p1 > nextScores.p2) winner = 'p1'
    else if (nextScores.p2 > nextScores.p1) winner = 'p2'
    else winner = 'draw'
  }

  return {
    pits: nextPits,
    turn: nextTurn,
    scores: nextScores,
    capturedDisks: nextCaptured,
    winner,
    lastMove: {
      pitIndex,
      player: state.turn,
      path,
      landingPit,
      captured,
      capturedColor,
    },
    turnsSinceCapture: nextTurnsSinceCapture,
    moveCount: state.moveCount + 1,
  }
}

function evaluate(state: OrbitState, perspective: Player): number {
  const opp: Player = perspective === 'p1' ? 'p2' : 'p1'
  if (state.winner === perspective) return 1000 + (state.scores[perspective] - state.scores[opp]) * 10
  if (state.winner === opp) return -1000 + (state.scores[perspective] - state.scores[opp]) * 10
  if (state.winner === 'draw') return 0

  let score = (state.scores[perspective] - state.scores[opp]) * 18

  // Mobility and disk control on own side
  const myPits = getPlayerPits(perspective)
  const oppPits = getPlayerPits(opp)
  let myNonEmpty = 0
  let oppNonEmpty = 0
  let myCaptureThreats = 0
  let oppCaptureThreats = 0

  for (const idx of myPits) {
    if (state.pits[idx].length > 0) {
      myNonEmpty++
      const sim: OrbitState = { ...state, turn: perspective }
      const p = previewMove(sim, idx)
      if (p && p.willCapture > 0) myCaptureThreats = Math.max(myCaptureThreats, p.willCapture)
    }
  }
  for (const idx of oppPits) {
    if (state.pits[idx].length > 0) {
      oppNonEmpty++
      const sim: OrbitState = { ...state, turn: opp }
      const p = previewMove(sim, idx)
      if (p && p.willCapture > 0) oppCaptureThreats = Math.max(oppCaptureThreats, p.willCapture)
    }
  }

  score += (myNonEmpty - oppNonEmpty) * 1.5
  score += myCaptureThreats * 3 - oppCaptureThreats * 3.5

  return score
}

function alphaBeta(
  state: OrbitState,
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
      const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, perspective)
      if (val > best) best = val
      if (best > alpha) alpha = best
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const m of moves) {
      const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, perspective)
      if (val < best) best = val
      if (best < beta) beta = best
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotMove(state: OrbitState, difficulty: Difficulty): number | null {
  const moves = getLegalMoves(state)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const depth = difficulty === 'kolay' ? 2 : difficulty === 'orta' ? 3 : 5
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
  const topMoves = scored.filter((s) => s.score >= topScore - 0.5)
  return topMoves[Math.floor(Math.random() * topMoves.length)].move
}
