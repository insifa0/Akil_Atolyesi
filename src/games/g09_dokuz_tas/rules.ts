import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type Cell = 0 | Player
export type MorrisPhase = 'place' | 'move' | 'fly'

export type MorrisAction =
  | { type: 'place'; to: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'capture'; target: number }

export const NO_CAPTURE_DRAW_PLIES = 50

export interface MorrisState {
  board: Cell[]
  inHand: Record<Player, number>
  turn: Player
  pendingCapture: boolean
  winner: Player | 'draw' | null
  drawReason?: 'repetition' | 'fifty-move' | null
  noCaptureMoves?: number
  positionCounts?: Record<string, number>
  moveCount: number
  lastMill: readonly [number, number, number] | null
  lastAction: MorrisAction | null
}

export function getMorrisPositionKey(
  board: readonly Cell[],
  inHand: Record<Player, number>,
  turn: Player,
): string {
  return `${board.join('')}:${inHand[1]},${inHand[2]}:${turn}`
}

/** 24-node coordinates on a 0..6 logical grid */
export const NODE_COORDS: readonly { x: number; y: number }[] = [
  // Outer ring (0..7)
  { x: 0, y: 0 },
  { x: 3, y: 0 },
  { x: 6, y: 0 },
  { x: 6, y: 3 },
  { x: 6, y: 6 },
  { x: 3, y: 6 },
  { x: 0, y: 6 },
  { x: 0, y: 3 },
  // Middle ring (8..15)
  { x: 1, y: 1 },
  { x: 3, y: 1 },
  { x: 5, y: 1 },
  { x: 5, y: 3 },
  { x: 5, y: 5 },
  { x: 3, y: 5 },
  { x: 1, y: 5 },
  { x: 1, y: 3 },
  // Inner ring (16..23)
  { x: 2, y: 2 },
  { x: 3, y: 2 },
  { x: 4, y: 2 },
  { x: 4, y: 3 },
  { x: 4, y: 4 },
  { x: 3, y: 4 },
  { x: 2, y: 4 },
  { x: 2, y: 3 },
]

/** Real 24-point adjacency graph (32 undirected edges) */
export const ADJACENCY: readonly (readonly number[])[] = [
  /* 0  */ [1, 7],
  /* 1  */ [0, 2, 9],
  /* 2  */ [1, 3],
  /* 3  */ [2, 4, 11],
  /* 4  */ [3, 5],
  /* 5  */ [4, 6, 13],
  /* 6  */ [5, 7],
  /* 7  */ [6, 0, 15],
  /* 8  */ [9, 15],
  /* 9  */ [8, 10, 1, 17],
  /* 10 */ [9, 11],
  /* 11 */ [10, 12, 3, 19],
  /* 12 */ [11, 13],
  /* 13 */ [12, 14, 5, 21],
  /* 14 */ [13, 15],
  /* 15 */ [14, 8, 7, 23],
  /* 16 */ [17, 23],
  /* 17 */ [16, 18, 9],
  /* 18 */ [17, 19],
  /* 19 */ [18, 20, 11],
  /* 20 */ [19, 21],
  /* 21 */ [20, 22, 13],
  /* 22 */ [21, 23],
  /* 23 */ [22, 16, 15],
]

/** All 16 mill triplets */
export const MILLS: readonly (readonly [number, number, number])[] = [
  // Outer square
  [0, 1, 2],
  [2, 3, 4],
  [4, 5, 6],
  [6, 7, 0],
  // Middle square
  [8, 9, 10],
  [10, 11, 12],
  [12, 13, 14],
  [14, 15, 8],
  // Inner square
  [16, 17, 18],
  [18, 19, 20],
  [20, 21, 22],
  [22, 23, 16],
  // Spokes
  [1, 9, 17],
  [3, 11, 19],
  [5, 13, 21],
  [7, 15, 23],
]

export const BOARD_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = []
  for (let u = 0; u < ADJACENCY.length; u++) {
    for (const v of ADJACENCY[u]) {
      if (u < v) edges.push([u, v])
    }
  }
  return edges
})()

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(): MorrisState {
  const board = Array<Cell>(24).fill(0)
  const inHand: Record<Player, number> = { 1: 9, 2: 9 }
  return {
    board,
    inHand,
    turn: 1,
    pendingCapture: false,
    winner: null,
    drawReason: null,
    noCaptureMoves: 0,
    positionCounts: { [getMorrisPositionKey(board, inHand, 1)]: 1 },
    moveCount: 0,
    lastMill: null,
    lastAction: null,
  }
}

export function countStones(board: readonly Cell[], player: Player): number {
  let count = 0
  for (let i = 0; i < board.length; i++) {
    if (board[i] === player) count++
  }
  return count
}

export function getPlayerPhase(state: MorrisState, player: Player = state.turn): MorrisPhase {
  if (state.inHand[player] > 0) return 'place'
  if (countStones(state.board, player) === 3) return 'fly'
  return 'move'
}

export function findMillContaining(
  board: readonly Cell[],
  node: number,
  player: Player,
): readonly [number, number, number] | null {
  for (let i = 0; i < MILLS.length; i++) {
    const m = MILLS[i]
    if (
      (m[0] === node || m[1] === node || m[2] === node) &&
      board[m[0]] === player &&
      board[m[1]] === player &&
      board[m[2]] === player
    ) {
      return m
    }
  }
  return null
}

export function isNodeInMill(board: readonly Cell[], node: number): boolean {
  const owner = board[node]
  if (owner === 0) return false
  return findMillContaining(board, node, owner) !== null
}

/**
 * Returns opponent stone indices that can legally be captured.
 * Rule: Only stones NOT in a mill are capturable, UNLESS all opponent stones are in mills.
 */
export function getCapturableNodes(board: readonly Cell[], capturingPlayer: Player): number[] {
  const opp = opponentOf(capturingPlayer)
  const allOpp: number[] = []
  const outsideMill: number[] = []

  for (let i = 0; i < board.length; i++) {
    if (board[i] === opp) {
      allOpp.push(i)
      if (!isNodeInMill(board, i)) {
        outsideMill.push(i)
      }
    }
  }
  return outsideMill.length > 0 ? outsideMill : allOpp
}

export function getLegalDestinations(state: MorrisState, from: number): number[] {
  if (state.winner !== null || state.pendingCapture) return []
  const phase = getPlayerPhase(state, state.turn)
  if (phase === 'place') return []
  if (state.board[from] !== state.turn) return []

  if (phase === 'fly') {
    const dests: number[] = []
    for (let i = 0; i < 24; i++) {
      if (state.board[i] === 0) dests.push(i)
    }
    return dests
  }
  return ADJACENCY[from].filter((n) => state.board[n] === 0)
}

export function getLegalActions(state: MorrisState): MorrisAction[] {
  if (state.winner !== null) return []

  if (state.pendingCapture) {
    return getCapturableNodes(state.board, state.turn).map((target) => ({
      type: 'capture',
      target,
    }))
  }

  const phase = getPlayerPhase(state, state.turn)
  const actions: MorrisAction[] = []

  if (phase === 'place') {
    for (let i = 0; i < 24; i++) {
      if (state.board[i] === 0) actions.push({ type: 'place', to: i })
    }
    return actions
  }

  for (let from = 0; from < 24; from++) {
    if (state.board[from] !== state.turn) continue
    const dests = getLegalDestinations(state, from)
    for (const to of dests) {
      actions.push({ type: 'move', from, to })
    }
  }
  return actions
}

function finalizeTurn(
  stateAfterMove: MorrisState,
  mover: Player,
  wasIrreversible: boolean,
  prevPositionKey: string,
): MorrisState {
  const nextTurn = opponentOf(mover)
  // Check if opponent is reduced to < 3 stones after placement phase
  if (stateAfterMove.inHand[nextTurn] === 0 && countStones(stateAfterMove.board, nextTurn) < 3) {
    return {
      ...stateAfterMove,
      turn: mover,
      pendingCapture: false,
      winner: mover,
      drawReason: null,
    }
  }
  const switched: MorrisState = {
    ...stateAfterMove,
    turn: nextTurn,
    pendingCapture: false,
  }
  // Check if next player has any legal move
  if (getLegalActions(switched).length === 0) {
    return {
      ...switched,
      turn: mover,
      winner: mover,
      drawReason: null,
    }
  }

  const nextKey = getMorrisPositionKey(switched.board, switched.inHand, nextTurn)
  if (wasIrreversible) {
    return {
      ...switched,
      noCaptureMoves: 0,
      positionCounts: { [nextKey]: 1 },
      drawReason: null,
    }
  }

  const noCaptureMoves = (stateAfterMove.noCaptureMoves ?? 0) + 1
  const baseCounts = stateAfterMove.positionCounts ?? { [prevPositionKey]: 1 }
  const nextCounts: Record<string, number> = {
    ...baseCounts,
    [nextKey]: (baseCounts[nextKey] ?? 0) + 1,
  }

  if (nextCounts[nextKey] >= 3) {
    return {
      ...switched,
      noCaptureMoves,
      positionCounts: nextCounts,
      winner: 'draw',
      drawReason: 'repetition',
    }
  }

  if (noCaptureMoves >= NO_CAPTURE_DRAW_PLIES) {
    return {
      ...switched,
      noCaptureMoves,
      positionCounts: nextCounts,
      winner: 'draw',
      drawReason: 'fifty-move',
    }
  }

  return {
    ...switched,
    noCaptureMoves,
    positionCounts: nextCounts,
    drawReason: null,
  }
}

export function applyAction(state: MorrisState, action: MorrisAction): MorrisState {
  if (state.winner !== null) return state
  const prevPositionKey = getMorrisPositionKey(state.board, state.inHand, state.turn)

  if (action.type === 'capture') {
    if (!state.pendingCapture) return state
    const legalTargets = getCapturableNodes(state.board, state.turn)
    if (!legalTargets.includes(action.target)) return state
    const nextBoard = [...state.board]
    nextBoard[action.target] = 0
    return finalizeTurn(
      {
        ...state,
        board: nextBoard,
        moveCount: state.moveCount + 1,
        lastAction: action,
      },
      state.turn,
      true,
      prevPositionKey,
    )
  }

  if (state.pendingCapture) return state
  const phase = getPlayerPhase(state, state.turn)

  if (action.type === 'place') {
    if (phase !== 'place') return state
    if (action.to < 0 || action.to >= 24 || state.board[action.to] !== 0) return state

    const nextBoard = [...state.board]
    nextBoard[action.to] = state.turn
    const nextInHand: Record<Player, number> = {
      1: state.inHand[1] - (state.turn === 1 ? 1 : 0),
      2: state.inHand[2] - (state.turn === 2 ? 1 : 0),
    }
    const mill = findMillContaining(nextBoard, action.to, state.turn)
    const canCapture = mill !== null && getCapturableNodes(nextBoard, state.turn).length > 0

    if (canCapture) {
      return {
        ...state,
        board: nextBoard,
        inHand: nextInHand,
        pendingCapture: true,
        moveCount: state.moveCount + 1,
        lastMill: mill,
        lastAction: action,
      }
    }

    return finalizeTurn(
      {
        ...state,
        board: nextBoard,
        inHand: nextInHand,
        moveCount: state.moveCount + 1,
        lastMill: null,
        lastAction: action,
      },
      state.turn,
      true,
      prevPositionKey,
    )
  }

  // Move / Fly
  if (phase === 'place') return state
  const dests = getLegalDestinations(state, action.from)
  if (!dests.includes(action.to)) return state

  const nextBoard = [...state.board]
  nextBoard[action.from] = 0
  nextBoard[action.to] = state.turn
  const mill = findMillContaining(nextBoard, action.to, state.turn)
  const canCapture = mill !== null && getCapturableNodes(nextBoard, state.turn).length > 0

  if (canCapture) {
    return {
      ...state,
      board: nextBoard,
      pendingCapture: true,
      moveCount: state.moveCount + 1,
      lastMill: mill,
      lastAction: action,
    }
  }

  return finalizeTurn(
    {
      ...state,
      board: nextBoard,
      moveCount: state.moveCount + 1,
      lastMill: null,
      lastAction: action,
    },
    state.turn,
    false,
    prevPositionKey,
  )
}

function evaluateBoard(state: MorrisState, bot: Player): number {
  const opp = opponentOf(bot)
  if (state.winner === bot) return 10000
  if (state.winner === opp) return -10000
  if (state.winner === 'draw') return 0

  const myStones = countStones(state.board, bot) + state.inHand[bot]
  const oppStones = countStones(state.board, opp) + state.inHand[opp]

  let myMills = 0
  let oppMills = 0
  let myTwo = 0
  let oppTwo = 0

  for (let i = 0; i < MILLS.length; i++) {
    const [a, b, c] = MILLS[i]
    const va = state.board[a]
    const vb = state.board[b]
    const vc = state.board[c]
    const mc = (va === bot ? 1 : 0) + (vb === bot ? 1 : 0) + (vc === bot ? 1 : 0)
    const oc = (va === opp ? 1 : 0) + (vb === opp ? 1 : 0) + (vc === opp ? 1 : 0)
    if (mc === 3) myMills++
    else if (mc === 2 && oc === 0) myTwo++
    if (oc === 3) oppMills++
    else if (oc === 2 && mc === 0) oppTwo++
  }

  // Mobility & junction control (degree-4 intersections 9,11,13,15 are valuable)
  let mobility = 0
  let junction = 0
  for (let i = 0; i < 24; i++) {
    const v = state.board[i]
    if (v === 0) continue
    const deg = ADJACENCY[i].length
    const emptyAdj = ADJACENCY[i].filter((n) => state.board[n] === 0).length
    if (v === bot) {
      mobility += emptyAdj
      junction += deg
    } else {
      mobility -= emptyAdj
      junction -= deg
    }
  }

  let score =
    (myStones - oppStones) * 45 +
    (myMills - oppMills) * 28 +
    (myTwo - oppTwo) * 11 +
    mobility * 3.5 +
    junction * 1.4

  if (state.pendingCapture) {
    score += state.turn === bot ? 40 : -40
  }
  return score
}

function orderMorrisActions(state: MorrisState, actions: MorrisAction[]): MorrisAction[] {
  if (actions.length <= 1 || state.pendingCapture) return actions
  const player = state.turn
  const opp = opponentOf(player)

  const scoreAct = (act: MorrisAction): number => {
    if (act.type === 'capture') return 200
    const nextBoard = state.board.slice()
    if (act.type === 'move') nextBoard[act.from] = 0
    nextBoard[act.to] = player
    if (findMillContaining(nextBoard, act.to, player)) return 150
    nextBoard[act.to] = opp
    if (findMillContaining(nextBoard, act.to, opp)) return 80
    return ADJACENCY[act.to].length
  }

  return [...actions].sort((a, b) => scoreAct(b) - scoreAct(a))
}

function alphaBeta(
  state: MorrisState,
  depth: number,
  alpha: number,
  beta: number,
  bot: Player,
): number {
  if (depth === 0 || state.winner !== null) {
    return evaluateBoard(state, bot)
  }
  const actions = getLegalActions(state)
  if (actions.length === 0) return evaluateBoard(state, bot)

  const maximizing = state.turn === bot
  // Order mill-forming/blocking moves before capping branching in flying phase
  const ordered = orderMorrisActions(state, actions)
  const limited = ordered.length > 26 ? ordered.slice(0, 26) : ordered

  if (maximizing) {
    let best = -Infinity
    for (const act of limited) {
      const next = applyAction(state, act)
      // Don't burn full ply on forced capture step
      const nextDepth = state.pendingCapture ? depth : depth - 1
      const val = alphaBeta(next, nextDepth, alpha, beta, bot)
      if (val > best) best = val
      if (val > alpha) alpha = val
      if (beta <= alpha) break
    }
    return best
  } else {
    let best = Infinity
    for (const act of limited) {
      const next = applyAction(state, act)
      const nextDepth = state.pendingCapture ? depth : depth - 1
      const val = alphaBeta(next, nextDepth, alpha, beta, bot)
      if (val < best) best = val
      if (val < beta) beta = val
      if (beta <= alpha) break
    }
    return best
  }
}

export function chooseBotAction(state: MorrisState, difficulty: Difficulty = 'orta'): MorrisAction | null {
  const actions = getLegalActions(state)
  if (actions.length === 0) return null
  if (actions.length === 1) return actions[0]

  const bot = state.turn
  const depth = difficulty === 'kolay' ? 1 : difficulty === 'orta' ? 2 : 3
  const ordered = orderMorrisActions(state, actions)
  const useRootAlpha = difficulty !== 'kolay'
  let alpha = -Infinity

  const scored: { action: MorrisAction; val: number }[] = []
  for (const action of ordered) {
    const next = applyAction(state, action)
    const val = alphaBeta(next, Math.max(0, depth - 1), useRootAlpha ? alpha : -Infinity, Infinity, bot)
    scored.push({ action, val })
    if (useRootAlpha && val > alpha) alpha = val
  }

  scored.sort((a, b) => b.val - a.val)

  if (scored[0].val >= 10000) {
    return scored[0].action
  }

  if (difficulty === 'kolay' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(3, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].action
  }
  return scored[0].action
}
