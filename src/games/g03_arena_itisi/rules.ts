import { HEX_DIRS, hexDistance, hexKey, parseHexKey } from '../../core/geometry'
import type { Axial } from '../../core/geometry'
import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type PieceWeight = 1 | 2 | 3

export interface ArenaPiece {
  owner: Player
  weight: PieceWeight
}

export interface ArenaState {
  board: Record<string, ArenaPiece>
  currentPlayer: Player
  ejected: { 1: number; 2: number } // Opponent pieces pushed off by each player
  arenaPoints: { 1: number; 2: number } // Golden 7-hex center control points
  winner: Player | null
  winReason: 'eject' | 'points' | null
  moveCount: number
}

export interface ArenaMove {
  cells: string[] // 1-3 collinear contiguous hex keys belonging to currentPlayer
  dirIndex: number // 0..5
  kind: 'inline' | 'broadside'
  myForce: number
  enemyForce: number
  pushedCount: number
  ejected: boolean
}

export const ARENA_RADIUS = 4
export const WIN_EJECT_TARGET = 4
export const WIN_POINTS_TARGET = 10

export function isOnArena(q: number, r: number): boolean {
  return Math.abs(q) <= ARENA_RADIUS && Math.abs(r) <= ARENA_RADIUS && Math.abs(q + r) <= ARENA_RADIUS
}

export function isGoldenCell(q: number, r: number): boolean {
  return hexDistance({ q, r }, { q: 0, r: 0 }) <= 1
}

export const ALL_ARENA_HEXES: readonly Axial[] = (() => {
  const list: Axial[] = []
  for (let r = -ARENA_RADIUS; r <= ARENA_RADIUS; r++) {
    for (let q = -ARENA_RADIUS; q <= ARENA_RADIUS; q++) {
      if (isOnArena(q, r)) list.push({ q, r })
    }
  }
  return list
})()

export const GOLDEN_HEX_KEYS: ReadonlySet<string> = new Set(
  ALL_ARENA_HEXES.filter((h) => isGoldenCell(h.q, h.r)).map((h) => hexKey(h.q, h.r)),
)

export function createInitialArenaState(): ArenaState {
  const board: Record<string, ArenaPiece> = {}

  // Symmetric 9-piece weighted formation per player: two 3s, three 2s, four 1s (total force = 16)
  const p2Formation: Array<{ q: number; r: number; weight: PieceWeight }> = [
    // Back line (r = -3): Heavy titans flanked by nimble 1s
    { q: 0, r: -3, weight: 1 },
    { q: 1, r: -3, weight: 3 },
    { q: 2, r: -3, weight: 3 },
    { q: 3, r: -3, weight: 1 },
    // Front line (r = -2): Bruisers ready to contest the 7 golden hexes
    { q: -1, r: -2, weight: 1 },
    { q: 0, r: -2, weight: 2 },
    { q: 1, r: -2, weight: 2 },
    { q: 2, r: -2, weight: 2 },
    { q: 3, r: -2, weight: 1 },
  ]

  for (const item of p2Formation) {
    board[hexKey(item.q, item.r)] = { owner: 2, weight: item.weight }
    board[hexKey(-item.q, -item.r)] = { owner: 1, weight: item.weight }
  }

  return {
    board,
    currentPlayer: 1,
    ejected: { 1: 0, 2: 0 },
    arenaPoints: { 1: 0, 2: 0 },
    winner: null,
    winReason: null,
    moveCount: 0,
  }
}

export function sortArenaKeys(keys: readonly string[]): string[] {
  return [...keys].sort((a, b) => {
    const pa = parseHexKey(a)
    const pb = parseHexKey(b)
    return pa.r !== pb.r ? pa.r - pb.r : pa.q - pb.q
  })
}

export function getArenaLineAxis(keys: readonly string[]): number | null {
  if (keys.length === 0 || keys.length > 3) return null
  if (keys.length === 1) return -1
  if (new Set(keys).size !== keys.length) return null

  const pts = keys.map(parseHexKey)
  for (let axis = 0; axis < 3; axis++) {
    const d = HEX_DIRS[axis]
    const sorted = [...pts].sort((a, b) => a.q * d.q + a.r * d.r - (b.q * d.q + b.r * d.r))
    let ok = true
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].q - sorted[i - 1].q !== d.q || sorted[i].r - sorted[i - 1].r !== d.r) {
        ok = false
        break
      }
    }
    if (ok) return axis
  }
  return null
}

export function getGoldenZoneStrength(board: Record<string, ArenaPiece>): { 1: number; 2: number } {
  const totals = { 1: 0, 2: 0 }
  for (const k of GOLDEN_HEX_KEYS) {
    const piece = board[k]
    if (piece) {
      totals[piece.owner] += piece.weight
    }
  }
  return totals
}

export function validateArenaMove(
  state: ArenaState,
  keys: readonly string[],
  dirIndex: number,
): ArenaMove | null {
  if (state.winner !== null) return null
  if (dirIndex < 0 || dirIndex > 5) return null
  if (keys.length === 0 || keys.length > 3) return null

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1

  let myForce = 0
  for (const k of keys) {
    const piece = state.board[k]
    if (!piece || piece.owner !== player) return null
    myForce += piece.weight
  }

  const axis = getArenaLineAxis(keys)
  if (axis === null) return null

  const dir = HEX_DIRS[dirIndex]
  const isInline = keys.length === 1 || dirIndex % 3 === axis

  if (!isInline) {
    for (const k of keys) {
      const p = parseHexKey(k)
      const nq = p.q + dir.q
      const nr = p.r + dir.r
      if (!isOnArena(nq, nr)) return null
      if (state.board[hexKey(nq, nr)] !== undefined) return null
    }
    return {
      cells: sortArenaKeys(keys),
      dirIndex,
      kind: 'broadside',
      myForce,
      enemyForce: 0,
      pushedCount: 0,
      ejected: false,
    }
  }

  // Inline: locate front-most selected piece along `dir`
  const keySet = new Set(keys)
  let front: Axial | null = null
  for (const k of keys) {
    const p = parseHexKey(k)
    if (!keySet.has(hexKey(p.q + dir.q, p.r + dir.r))) {
      front = p
      break
    }
  }
  if (!front) return null

  const leadQ = front.q + dir.q
  const leadR = front.r + dir.r
  if (!isOnArena(leadQ, leadR)) return null

  const leadPiece = state.board[hexKey(leadQ, leadR)]
  if (!leadPiece) {
    return {
      cells: sortArenaKeys(keys),
      dirIndex,
      kind: 'inline',
      myForce,
      enemyForce: 0,
      pushedCount: 0,
      ejected: false,
    }
  }

  if (leadPiece.owner === player) return null

  // Weighted push: sum strength of contiguous opponent pieces ahead
  let enemyForce = 0
  let pushedCount = 0
  let curQ = leadQ
  let curR = leadR

  while (isOnArena(curQ, curR)) {
    const curPiece = state.board[hexKey(curQ, curR)]
    if (!curPiece || curPiece.owner !== opp) break
    enemyForce += curPiece.weight
    pushedCount++
    if (enemyForce >= myForce) return null // Need strictly greater total force!
    curQ += dir.q
    curR += dir.r
  }

  if (!isOnArena(curQ, curR)) {
    return {
      cells: sortArenaKeys(keys),
      dirIndex,
      kind: 'inline',
      myForce,
      enemyForce,
      pushedCount,
      ejected: true,
    }
  }

  if (state.board[hexKey(curQ, curR)] === undefined) {
    return {
      cells: sortArenaKeys(keys),
      dirIndex,
      kind: 'inline',
      myForce,
      enemyForce,
      pushedCount,
      ejected: false,
    }
  }

  // Blocked behind enemy chain by an own piece
  return null
}

export function getAllLegalArenaMoves(state: ArenaState): ArenaMove[] {
  if (state.winner !== null) return []
  const player = state.currentPlayer
  const ownedKeys = Object.keys(state.board).filter((k) => state.board[k]?.owner === player)
  const groups: string[][] = []
  const seen = new Set<string>()

  const add = (g: string[]) => {
    const s = sortArenaKeys(g)
    const sig = s.join('|')
    if (!seen.has(sig)) {
      seen.add(sig)
      groups.push(s)
    }
  }

  for (const k of ownedKeys) {
    add([k])
    const p = parseHexKey(k)
    for (let axis = 0; axis < 3; axis++) {
      const d = HEX_DIRS[axis]
      const k2 = hexKey(p.q + d.q, p.r + d.r)
      if (state.board[k2]?.owner === player) {
        add([k, k2])
        const k3 = hexKey(p.q + d.q * 2, p.r + d.r * 2)
        if (state.board[k3]?.owner === player) {
          add([k, k2, k3])
        }
      }
    }
  }

  const moves: ArenaMove[] = []
  for (const g of groups) {
    for (let d = 0; d < 6; d++) {
      const mv = validateArenaMove(state, g, d)
      if (mv) moves.push(mv)
    }
  }
  return moves
}

export function applyArenaMove(state: ArenaState, move: ArenaMove): ArenaState {
  const checked = validateArenaMove(state, move.cells, move.dirIndex)
  if (!checked) return state

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1
  const dir = HEX_DIRS[checked.dirIndex]
  const nextBoard: Record<string, ArenaPiece> = { ...state.board }

  if (checked.kind === 'broadside') {
    const movingPieces = checked.cells.map((k) => ({ key: k, piece: state.board[k] }))
    for (const item of movingPieces) delete nextBoard[item.key]
    for (const item of movingPieces) {
      const p = parseHexKey(item.key)
      nextBoard[hexKey(p.q + dir.q, p.r + dir.r)] = item.piece
    }
  } else {
    const selSet = new Set(checked.cells)
    let front: Axial = parseHexKey(checked.cells[0])
    for (const k of checked.cells) {
      const p = parseHexKey(k)
      if (!selSet.has(hexKey(p.q + dir.q, p.r + dir.r))) {
        front = p
        break
      }
    }

    const movingOwn = checked.cells.map((k) => ({ pos: parseHexKey(k), piece: state.board[k] }))
    const movingOpp: Array<{ pos: Axial; piece: ArenaPiece }> = []
    for (let i = 1; i <= checked.pushedCount; i++) {
      const pos = { q: front.q + dir.q * i, r: front.r + dir.r * i }
      movingOpp.push({ pos, piece: state.board[hexKey(pos.q, pos.r)] })
    }

    for (const item of movingOwn) delete nextBoard[hexKey(item.pos.q, item.pos.r)]
    for (const item of movingOpp) delete nextBoard[hexKey(item.pos.q, item.pos.r)]

    for (const item of movingOwn) {
      nextBoard[hexKey(item.pos.q + dir.q, item.pos.r + dir.r)] = item.piece
    }
    for (const item of movingOpp) {
      const nq = item.pos.q + dir.q
      const nr = item.pos.r + dir.r
      if (isOnArena(nq, nr)) {
        nextBoard[hexKey(nq, nr)] = item.piece
      }
    }
  }

  const nextEjected = {
    1: state.ejected[1] + (player === 1 && checked.ejected ? 1 : 0),
    2: state.ejected[2] + (player === 2 && checked.ejected ? 1 : 0),
  }

  // End-of-turn golden zone control (+1 point if active player has strictly higher total strength in 7 golden hexes)
  const gold = getGoldenZoneStrength(nextBoard)
  const earnedGoldPoint = gold[player] > gold[opp]
  const nextPoints = {
    1: state.arenaPoints[1] + (player === 1 && earnedGoldPoint ? 1 : 0),
    2: state.arenaPoints[2] + (player === 2 && earnedGoldPoint ? 1 : 0),
  }

  let winner: Player | null = null
  let winReason: 'eject' | 'points' | null = null
  if (nextEjected[player] >= WIN_EJECT_TARGET) {
    winner = player
    winReason = 'eject'
  } else if (nextPoints[player] >= WIN_POINTS_TARGET) {
    winner = player
    winReason = 'points'
  }

  return {
    board: nextBoard,
    currentPlayer: opp,
    ejected: nextEjected,
    arenaPoints: nextPoints,
    winner,
    winReason,
    moveCount: state.moveCount + 1,
  }
}

function evaluateArena(state: ArenaState, perspective: Player): number {
  const opp: Player = perspective === 1 ? 2 : 1
  if (state.winner === perspective) return 100000
  if (state.winner === opp) return -100000

  let score =
    (state.ejected[perspective] - state.ejected[opp]) * 480 +
    (state.arenaPoints[perspective] - state.arenaPoints[opp]) * 165

  const gold = getGoldenZoneStrength(state.board)
  score += (gold[perspective] - gold[opp]) * 48

  for (const [k, piece] of Object.entries(state.board)) {
    const p = parseHexKey(k)
    const dist = hexDistance(p, { q: 0, r: 0 })
    const mult = piece.owner === perspective ? 1 : -1
    score += mult * ((ARENA_RADIUS - dist) * (10 + piece.weight * 4))
    if (dist === ARENA_RADIUS) {
      score -= mult * (25 + piece.weight * 8)
    }
  }
  return score
}

export function pickArenaBotMove(state: ArenaState, difficulty: Difficulty): ArenaMove | null {
  const moves = getAllLegalArenaMoves(state)
  if (moves.length === 0) return null

  const bot = state.currentPlayer
  const scored = moves.map((move) => {
    const next = applyArenaMove(state, move)
    let val = evaluateArena(next, bot)
    if (move.ejected) val += 260
    else if (move.pushedCount > 0) val += 30 * move.enemyForce
    return { move, next, val }
  })

  scored.sort((a, b) => b.val - a.val)

  if (scored[0].next.winner === bot) {
    return scored[0].move
  }

  if (difficulty === 'kolay') {
    const pool = scored.slice(0, Math.min(12, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }
  if (difficulty === 'orta') {
    const pool = scored.slice(0, Math.min(4, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  // 'zor': 2-ply check over top 14 moves
  const top = scored.slice(0, Math.min(14, scored.length))
  let bestMove = top[0].move
  let bestVal = -Infinity
  for (const cand of top) {
    if (cand.next.winner === bot) return cand.move
    const oppMoves = getAllLegalArenaMoves(cand.next)
    const oppPriority = [...oppMoves].sort((a, b) => {
      const scoreReply = (m: ArenaMove) => {
        const dir = HEX_DIRS[m.dirIndex]
        let goldenHits = 0
        for (const key of m.cells) {
          const pos = parseHexKey(key)
          if (GOLDEN_HEX_KEYS.has(hexKey(pos.q + dir.q, pos.r + dir.r))) goldenHits++
        }
        return (m.ejected ? 1000 : 0) + goldenHits * 150 + m.pushedCount * 40 + m.enemyForce * 15
      }
      return scoreReply(b) - scoreReply(a)
    })
    const sample = oppPriority.slice(0, 12)
    let worst = sample.length === 0 ? cand.val : Infinity
    for (const om of sample) {
      const v = evaluateArena(applyArenaMove(cand.next, om), bot)
      if (v < worst) worst = v
    }
    const combined = worst + cand.val * 0.15 + Math.random() * 2
    if (combined > bestVal) {
      bestVal = combined
      bestMove = cand.move
    }
  }
  return bestMove
}
