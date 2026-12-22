import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'

export interface PyramidNode {
  key: string
  z: number // 0 (4x4), 1 (3x3), 2 (2x2), 3 (1x1 apex)
  x: number
  y: number
}

export const LEVEL_SIZES = [4, 3, 2, 1] as const
export const APEX_KEY = '3,0,0'

export function nodeKey(z: number, x: number, y: number): string {
  return `${z},${x},${y}`
}

export const ALL_NODES: readonly PyramidNode[] = (() => {
  const list: PyramidNode[] = []
  for (let z = 0; z < LEVEL_SIZES.length; z++) {
    const s = LEVEL_SIZES[z]
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        list.push({ key: nodeKey(z, x, y), z, x, y })
      }
    }
  }
  return list
})()

export const NODE_MAP: Readonly<Record<string, PyramidNode>> = Object.fromEntries(
  ALL_NODES.map((n) => [n.key, n]),
)

export function getSupportKeys(key: string): string[] {
  const n = NODE_MAP[key]
  if (!n || n.z === 0) return []
  const z = n.z - 1
  return [
    nodeKey(z, n.x, n.y),
    nodeKey(z, n.x + 1, n.y),
    nodeKey(z, n.x, n.y + 1),
    nodeKey(z, n.x + 1, n.y + 1),
  ]
}

export function getParentKeys(key: string): string[] {
  const n = NODE_MAP[key]
  if (!n || n.z >= 3) return []
  const pz = n.z + 1
  const ps = LEVEL_SIZES[pz]
  const parents: string[] = []
  for (const dx of [-1, 0]) {
    for (const dy of [-1, 0]) {
      const px = n.x + dx
      const py = n.y + dy
      if (px >= 0 && py >= 0 && px < ps && py < ps) {
        parents.push(nodeKey(pz, px, py))
      }
    }
  }
  return parents
}

export interface PylosState {
  board: Record<string, Player | null>
  turn: Player
  reserves: Record<Player, number>
  phase: 'play' | 'reclaim'
  reclaimedThisTurn: number
  winner: Player | null
  lastNodeKey: string | null
  lastAction: string | null
  moveCount: number
}

export type PylosAction =
  | { type: 'place'; target: string }
  | { type: 'elevate'; from: string; target: string }
  | { type: 'reclaim'; target: string }
  | { type: 'finish-reclaim' }

export function createInitialState(): PylosState {
  const board: Record<string, Player | null> = {}
  for (const n of ALL_NODES) board[n.key] = null
  return {
    board,
    turn: 'p1',
    reserves: { p1: 15, p2: 15 },
    phase: 'play',
    reclaimedThisTurn: 0,
    winner: null,
    lastNodeKey: null,
    lastAction: null,
    moveCount: 0,
  }
}

export function isSupported(board: Readonly<Record<string, Player | null>>, key: string): boolean {
  const n = NODE_MAP[key]
  if (!n) return false
  if (n.z === 0) return true
  return getSupportKeys(key).every((sk) => board[sk] !== null)
}

export function isPlayableTarget(
  board: Readonly<Record<string, Player | null>>,
  key: string,
): boolean {
  return board[key] === null && isSupported(board, key)
}

export function isFreeSphere(
  board: Readonly<Record<string, Player | null>>,
  key: string,
): boolean {
  if (board[key] === null) return false
  return getParentKeys(key).every((pk) => board[pk] === null)
}

export function getFreeOwnSpheres(
  board: Readonly<Record<string, Player | null>>,
  player: Player,
): string[] {
  return ALL_NODES.filter((n) => board[n.key] === player && isFreeSphere(board, n.key)).map(
    (n) => n.key,
  )
}

export function getPlayableTargets(board: Readonly<Record<string, Player | null>>): string[] {
  return ALL_NODES.filter((n) => isPlayableTarget(board, n.key)).map((n) => n.key)
}

export function getValidElevationTargets(
  board: Readonly<Record<string, Player | null>>,
  fromKey: string,
  player: Player,
): string[] {
  const fromNode = NODE_MAP[fromKey]
  if (!fromNode || board[fromKey] !== player || !isFreeSphere(board, fromKey)) return []

  const targets: string[] = []
  for (const n of ALL_NODES) {
    if (n.z <= fromNode.z) continue
    if (board[n.key] !== null) continue
    const supports = getSupportKeys(n.key)
    if (supports.includes(fromKey)) continue
    if (supports.every((sk) => board[sk] !== null)) {
      targets.push(n.key)
    }
  }
  return targets
}

export function formsOwnSquareAt(
  board: Readonly<Record<string, Player | null>>,
  player: Player,
  key: string,
): boolean {
  const n = NODE_MAP[key]
  if (!n || n.z >= 3) return false
  const s = LEVEL_SIZES[n.z]
  for (let sy = Math.max(0, n.y - 1); sy <= Math.min(s - 2, n.y); sy++) {
    for (let sx = Math.max(0, n.x - 1); sx <= Math.min(s - 2, n.x); sx++) {
      const keys = [
        nodeKey(n.z, sx, sy),
        nodeKey(n.z, sx + 1, sy),
        nodeKey(n.z, sx, sy + 1),
        nodeKey(n.z, sx + 1, sy + 1),
      ]
      if (keys.every((k) => board[k] === player)) return true
    }
  }
  return false
}

function hasAnyPlayAction(
  board: Readonly<Record<string, Player | null>>,
  reserves: Readonly<Record<Player, number>>,
  player: Player,
): boolean {
  if (reserves[player] > 0 && getPlayableTargets(board).length > 0) return true
  const free = getFreeOwnSpheres(board, player)
  for (const fk of free) {
    if (getValidElevationTargets(board, fk, player).length > 0) return true
  }
  return false
}

export function getLegalActions(state: PylosState): PylosAction[] {
  if (state.winner !== null) return []
  const actions: PylosAction[] = []

  if (state.phase === 'reclaim') {
    const free = getFreeOwnSpheres(state.board, state.turn)
    for (const k of free) {
      actions.push({ type: 'reclaim', target: k })
    }
    if (state.reclaimedThisTurn >= 1) {
      actions.push({ type: 'finish-reclaim' })
    }
    return actions
  }

  // Play phase: place from reserve
  if (state.reserves[state.turn] > 0) {
    for (const tk of getPlayableTargets(state.board)) {
      actions.push({ type: 'place', target: tk })
    }
  }

  // Play phase: elevate free own sphere
  for (const fk of getFreeOwnSpheres(state.board, state.turn)) {
    for (const tk of getValidElevationTargets(state.board, fk, state.turn)) {
      actions.push({ type: 'elevate', from: fk, target: tk })
    }
  }

  return actions
}

export function applyAction(state: PylosState, action: PylosAction): PylosState {
  if (state.winner !== null) return state
  const player = state.turn
  const opp: Player = player === 'p1' ? 'p2' : 'p1'

  if (state.phase === 'reclaim') {
    if (action.type === 'finish-reclaim') {
      if (state.reclaimedThisTurn < 1) return state
      const oppHasMove = hasAnyPlayAction(state.board, state.reserves, opp)
      return {
        ...state,
        turn: oppHasMove ? opp : player,
        phase: 'play',
        reclaimedThisTurn: 0,
        winner: oppHasMove ? null : player,
        lastAction: 'Küre iadesi tamamlandı.',
      }
    }

    if (action.type === 'reclaim') {
      if (state.board[action.target] !== player || !isFreeSphere(state.board, action.target)) {
        return state
      }
      const nextBoard = { ...state.board, [action.target]: null }
      const nextReserves = { ...state.reserves, [player]: state.reserves[player] + 1 }
      const nextCount = state.reclaimedThisTurn + 1
      const moreFree = getFreeOwnSpheres(nextBoard, player).length > 0

      if (nextCount >= 2 || !moreFree) {
        const oppHasMove = hasAnyPlayAction(nextBoard, nextReserves, opp)
        return {
          ...state,
          board: nextBoard,
          reserves: nextReserves,
          turn: oppHasMove ? opp : player,
          phase: 'play',
          reclaimedThisTurn: 0,
          winner: oppHasMove ? null : player,
          lastNodeKey: action.target,
          lastAction: `${nextCount} küre rezerve iade edildi!`,
          moveCount: state.moveCount + 1,
        }
      }

      return {
        ...state,
        board: nextBoard,
        reserves: nextReserves,
        reclaimedThisTurn: nextCount,
        lastNodeKey: action.target,
        lastAction: '1 küre iade edildi — 1 küre daha alabilir veya turu bitirebilirsin.',
        moveCount: state.moveCount + 1,
      }
    }

    return state
  }

  // Play phase
  if (action.type === 'place') {
    if (state.reserves[player] <= 0) return state
    if (!isPlayableTarget(state.board, action.target)) return state

    const nextBoard = { ...state.board, [action.target]: player }
    const nextReserves = { ...state.reserves, [player]: state.reserves[player] - 1 }

    if (action.target === APEX_KEY) {
      return {
        ...state,
        board: nextBoard,
        reserves: nextReserves,
        winner: player,
        lastNodeKey: action.target,
        lastAction: 'Tepe küresi yerleştirildi!',
        moveCount: state.moveCount + 1,
      }
    }

    const madeSquare = formsOwnSquareAt(nextBoard, player, action.target)
    if (madeSquare && getFreeOwnSpheres(nextBoard, player).length > 0) {
      return {
        ...state,
        board: nextBoard,
        reserves: nextReserves,
        phase: 'reclaim',
        reclaimedThisTurn: 0,
        lastNodeKey: action.target,
        lastAction: '2×2 kare kuruldu! 1 veya 2 serbest küreni geri al.',
        moveCount: state.moveCount + 1,
      }
    }

    const oppHasMove = hasAnyPlayAction(nextBoard, nextReserves, opp)
    return {
      ...state,
      board: nextBoard,
      reserves: nextReserves,
      turn: oppHasMove ? opp : player,
      winner: oppHasMove ? null : player,
      lastNodeKey: action.target,
      lastAction: null,
      moveCount: state.moveCount + 1,
    }
  }

  if (action.type === 'elevate') {
    const validTargets = getValidElevationTargets(state.board, action.from, player)
    if (!validTargets.includes(action.target)) return state

    const nextBoard = { ...state.board, [action.from]: null, [action.target]: player }

    if (action.target === APEX_KEY) {
      return {
        ...state,
        board: nextBoard,
        winner: player,
        lastNodeKey: action.target,
        lastAction: 'Küre tepeye yükseltildi!',
        moveCount: state.moveCount + 1,
      }
    }

    const madeSquare = formsOwnSquareAt(nextBoard, player, action.target)
    if (madeSquare && getFreeOwnSpheres(nextBoard, player).length > 0) {
      return {
        ...state,
        board: nextBoard,
        phase: 'reclaim',
        reclaimedThisTurn: 0,
        lastNodeKey: action.target,
        lastAction: 'Yükseltmeyle 2×2 kare kuruldu! 1–2 küre iade et.',
        moveCount: state.moveCount + 1,
      }
    }

    const oppHasMove = hasAnyPlayAction(nextBoard, state.reserves, opp)
    return {
      ...state,
      board: nextBoard,
      turn: oppHasMove ? opp : player,
      winner: oppHasMove ? null : player,
      lastNodeKey: action.target,
      lastAction: 'Küre üst kata yükseltildi (taş tasarrufu!).',
      moveCount: state.moveCount + 1,
    }
  }

  return state
}

function evaluateState(state: PylosState, perspective: Player): number {
  const opp: Player = perspective === 'p1' ? 'p2' : 'p1'
  if (state.winner === perspective) return 10000
  if (state.winner === opp) return -10000

  // Reserve count is the primary strategic resource in Pylos!
  let score = (state.reserves[perspective] - state.reserves[opp]) * 25

  // Prefer higher-level presence and potential 3-of-4 squares
  for (const n of ALL_NODES) {
    const owner = state.board[n.key]
    if (owner === perspective) score += 2 + n.z * 2.5
    else if (owner === opp) score -= 2 + n.z * 2.5
  }

  // Count 2x2 square threats (3 of 4 own, 1 empty playable)
  for (let z = 0; z < 3; z++) {
    const s = LEVEL_SIZES[z]
    for (let y = 0; y < s - 1; y++) {
      for (let x = 0; x < s - 1; x++) {
        const keys = [
          nodeKey(z, x, y),
          nodeKey(z, x + 1, y),
          nodeKey(z, x, y + 1),
          nodeKey(z, x + 1, y + 1),
        ]
        let myCount = 0
        let oppCount = 0
        for (const k of keys) {
          if (state.board[k] === perspective) myCount++
          else if (state.board[k] === opp) oppCount++
        }
        if (myCount === 3 && oppCount === 0) score += 9
        if (oppCount === 3 && myCount === 0) score -= 11
      }
    }
  }

  return score
}

export function chooseBotAction(state: PylosState, difficulty: Difficulty): PylosAction | null {
  const actions = getLegalActions(state)
  if (actions.length === 0) return null
  if (actions.length === 1) return actions[0]

  const perspective = state.turn

  // During reclaim phase, almost always reclaim 2 spheres (maximizing reserve!) preferring lower-level spheres
  if (state.phase === 'reclaim') {
    const reclaimActions = actions.filter((a) => a.type === 'reclaim')
    if (reclaimActions.length > 0) {
      const scored = reclaimActions.map((a) => {
        const next = applyAction(state, a)
        return { action: a, score: evaluateState(next, perspective) + (a.type === 'reclaim' ? (3 - NODE_MAP[a.target].z) * 2 : 0) }
      })
      scored.sort((a, b) => b.score - a.score)
      return scored[0].action
    }
    return { type: 'finish-reclaim' }
  }

  // Immediate winning action (apex)
  for (const a of actions) {
    if ((a.type === 'place' || a.type === 'elevate') && a.target === APEX_KEY) {
      return a
    }
  }

  // Evaluate actions with 1-ply (plus automatic greedy reclaim resolution) and optional opponent reply check on 'zor'
  const resolveReclaim = (s: PylosState): PylosState => {
    let cur = s
    let guard = 0
    while (cur.phase === 'reclaim' && cur.winner === null && guard < 3) {
      const nextAct = chooseBotAction(cur, 'orta')
      if (!nextAct) break
      cur = applyAction(cur, nextAct)
      guard++
    }
    return cur
  }

  const scored: { action: PylosAction; score: number }[] = []
  for (const a of actions) {
    const next = resolveReclaim(applyAction(state, a))
    if (next.winner === perspective) return a
    const elevBonus = a.type === 'elevate' ? 16 : 0
    let score = evaluateState(next, perspective) + elevBonus

    if (
      (difficulty === 'zor' || difficulty === 'orta') &&
      next.winner === null &&
      next.turn !== perspective
    ) {
      // Check opponent's strongest reply (prioritize apex and elevations before slicing)
      const oppActions = getLegalActions(next)
      if (difficulty === 'orta') {
        const oppHasImmediateWin = oppActions.some((oa) => {
          if (oa.type === 'finish-reclaim') return false
          if (oa.target === APEX_KEY) return true
          return resolveReclaim(applyAction(next, oa)).winner === next.turn
        })
        if (oppHasImmediateWin) {
          score = -9500
        }
      } else {
        const orderedOpp = [...oppActions].sort((x, y) => {
          const prio = (act: PylosAction) => {
            if (act.type === 'finish-reclaim') return -1
            if (act.target === APEX_KEY) return 100
            const z = NODE_MAP[act.target]?.z ?? 0
            return (act.type === 'elevate' ? 20 : 0) + z * 4
          }
          return prio(y) - prio(x)
        })
        let worstForMe = Infinity
        const sample = orderedOpp.slice(0, 18)
        for (const oa of sample) {
          const afterOpp = resolveReclaim(applyAction(next, oa))
          const val = evaluateState(afterOpp, perspective)
          if (val < worstForMe) worstForMe = val
        }
        if (worstForMe < Infinity) {
          score = worstForMe > -9000 ? worstForMe + elevBonus : worstForMe
        }
      }
    }

    scored.push({ action: a, score })
  }

  scored.sort((a, b) => b.score - a.score)

  if (scored[0].score >= 10000) {
    return scored[0].action
  }

  if (difficulty === 'kolay') {
    const pool = scored.slice(0, Math.min(5, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].action
  }
  if (difficulty === 'orta') {
    const safeOrta = scored.filter((s) => s.score > -9000)
    const source = safeOrta.length > 0 ? safeOrta : scored
    const pool = source.slice(0, Math.min(2, source.length))
    return pool[Math.floor(Math.random() * pool.length)].action
  }

  const best = scored[0].score
  const top = scored.filter((s) => s.score >= best - 0.5)
  return top[Math.floor(Math.random() * top.length)].action
}
