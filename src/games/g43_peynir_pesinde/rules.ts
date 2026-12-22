export type Player = 1 | 2
export type WallOrientation = 'h' | 'v'

export interface Pos {
  r: number
  c: number
}

export interface Wall {
  r: number
  c: number
  orientation: WallOrientation
}

export type PeynirMove =
  | { type: 'pawn'; to: Pos }
  | { type: 'wall'; wall: Wall }

export interface WallValidation {
  ok: boolean
  reason?: 'no_walls' | 'out_of_bounds' | 'overlap' | 'blocks_path'
  message?: string
}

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

export interface PeynirState {
  pawns: Record<Player, Pos>
  wallsLeft: Record<Player, number>
  walls: Wall[]
  turn: Player
  winner: Player | null
  moveCount: number
  lastMove: PeynirMove | null
}

export interface HintSuggestion {
  move: PeynirMove
  path: Pos[]
  reason: string
}

export const BOARD_SIZE = 9
export const INITIAL_WALLS = 10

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

const DIRS: readonly Pos[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
]

export function getOpponentProfile(id: OpponentId): OpponentProfile {
  return OPPONENTS.find((o) => o.id === id) ?? OPPONENTS[0]
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE
}

export function goalRowFor(player: Player): number {
  return player === 1 ? 0 : BOARD_SIZE - 1
}

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(): PeynirState {
  return {
    pawns: {
      1: { r: 8, c: 4 },
      2: { r: 0, c: 4 },
    },
    wallsLeft: {
      1: INITIAL_WALLS,
      2: INITIAL_WALLS,
    },
    walls: [],
    turn: 1,
    winner: null,
    moveCount: 0,
    lastMove: null,
  }
}

export function isEdgeBlocked(
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  walls: readonly Wall[],
): boolean {
  if (c1 === c2) {
    const topR = Math.min(r1, r2)
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i]
      if (w.orientation === 'h' && w.r === topR && (w.c === c1 || w.c === c1 - 1)) {
        return true
      }
    }
    return false
  }
  if (r1 === r2) {
    const leftC = Math.min(c1, c2)
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i]
      if (w.orientation === 'v' && w.c === leftC && (w.r === r1 || w.r === r1 - 1)) {
        return true
      }
    }
    return false
  }
  return true
}

/**
 * BFS shortest path distance from `start` to `goalRow`.
 * Returns `null` if no path exists.
 */
export function bfsShortestDistance(
  start: Pos,
  goalRow: number,
  walls: readonly Wall[],
): number | null {
  if (start.r === goalRow) return 0
  const visited = new Uint8Array(BOARD_SIZE * BOARD_SIZE)
  const queueR = new Int8Array(BOARD_SIZE * BOARD_SIZE)
  const queueC = new Int8Array(BOARD_SIZE * BOARD_SIZE)
  const dist = new Int16Array(BOARD_SIZE * BOARD_SIZE)

  let head = 0
  let tail = 0
  visited[start.r * BOARD_SIZE + start.c] = 1
  queueR[tail] = start.r
  queueC[tail] = start.c
  dist[tail] = 0
  tail++

  while (head < tail) {
    const cr = queueR[head]
    const cc = queueC[head]
    const cd = dist[head]
    head++

    for (let d = 0; d < 4; d++) {
      const nr = cr + DIRS[d].r
      const nc = cc + DIRS[d].c
      if (!inBounds(nr, nc)) continue
      const idx = nr * BOARD_SIZE + nc
      if (visited[idx]) continue
      if (isEdgeBlocked(cr, cc, nr, nc, walls)) continue
      if (nr === goalRow) return cd + 1
      visited[idx] = 1
      queueR[tail] = nr
      queueC[tail] = nc
      dist[tail] = cd + 1
      tail++
    }
  }
  return null
}

/**
 * Returns one shortest path (sequence of cells from start to goalRow) or null.
 */
export function bfsShortestPath(
  start: Pos,
  goalRow: number,
  walls: readonly Wall[],
): Pos[] | null {
  if (start.r === goalRow) return [start]
  const visited = new Uint8Array(BOARD_SIZE * BOARD_SIZE)
  const parent = new Int16Array(BOARD_SIZE * BOARD_SIZE).fill(-1)
  const queue = new Int16Array(BOARD_SIZE * BOARD_SIZE)

  let head = 0
  let tail = 0
  const startIdx = start.r * BOARD_SIZE + start.c
  visited[startIdx] = 1
  queue[tail++] = startIdx

  let targetIdx = -1
  while (head < tail) {
    const idx = queue[head++]
    const cr = Math.floor(idx / BOARD_SIZE)
    const cc = idx % BOARD_SIZE
    for (let d = 0; d < 4; d++) {
      const nr = cr + DIRS[d].r
      const nc = cc + DIRS[d].c
      if (!inBounds(nr, nc)) continue
      const nIdx = nr * BOARD_SIZE + nc
      if (visited[nIdx]) continue
      if (isEdgeBlocked(cr, cc, nr, nc, walls)) continue
      visited[nIdx] = 1
      parent[nIdx] = idx
      if (nr === goalRow) {
        targetIdx = nIdx
        head = tail
        break
      }
      queue[tail++] = nIdx
    }
  }

  if (targetIdx === -1) return null
  const path: Pos[] = []
  let cur = targetIdx
  while (cur !== -1) {
    path.push({ r: Math.floor(cur / BOARD_SIZE), c: cur % BOARD_SIZE })
    cur = parent[cur]
  }
  path.reverse()
  return path
}

export function getLegalPawnMoves(state: PeynirState, player: Player = state.turn): Pos[] {
  if (state.winner !== null) return []
  const me = state.pawns[player]
  const opp = state.pawns[opponentOf(player)]
  const moves: Pos[] = []
  const seen = new Set<number>()

  const pushUnique = (r: number, c: number) => {
    const key = r * BOARD_SIZE + c
    if (!seen.has(key)) {
      seen.add(key)
      moves.push({ r, c })
    }
  }

  for (const d of DIRS) {
    const nr = me.r + d.r
    const nc = me.c + d.c
    if (!inBounds(nr, nc)) continue
    if (isEdgeBlocked(me.r, me.c, nr, nc, state.walls)) continue

    if (nr !== opp.r || nc !== opp.c) {
      pushUnique(nr, nc)
    } else {
      const jr = nr + d.r
      const jc = nc + d.c
      if (inBounds(jr, jc) && !isEdgeBlocked(nr, nc, jr, jc, state.walls)) {
        pushUnique(jr, jc)
      } else {
        const sideDirs: Pos[] =
          d.r !== 0
            ? [
                { r: 0, c: -1 },
                { r: 0, c: 1 },
              ]
            : [
                { r: -1, c: 0 },
                { r: 1, c: 0 },
              ]
        for (const sd of sideDirs) {
          const sr = nr + sd.r
          const sc = nc + sd.c
          if (inBounds(sr, sc) && !isEdgeBlocked(nr, nc, sr, sc, state.walls)) {
            pushUnique(sr, sc)
          }
        }
      }
    }
  }

  return moves
}

export function wallsCollide(a: Wall, b: Wall): boolean {
  if (a.r === b.r && a.c === b.c) return true
  if (a.orientation === 'h' && b.orientation === 'h' && a.r === b.r && Math.abs(a.c - b.c) === 1) {
    return true
  }
  if (a.orientation === 'v' && b.orientation === 'v' && a.c === b.c && Math.abs(a.r - b.r) === 1) {
    return true
  }
  return false
}

export function validateWallPlacement(
  state: PeynirState,
  wall: Wall,
  player: Player = state.turn,
): WallValidation {
  if (state.winner !== null) {
    return { ok: false, reason: 'no_walls', message: 'Oyun sona erdi.' }
  }
  if (state.wallsLeft[player] <= 0) {
    return { ok: false, reason: 'no_walls', message: 'Kalan engel hakkın kalmadı!' }
  }
  if (wall.r < 0 || wall.r >= BOARD_SIZE - 1 || wall.c < 0 || wall.c >= BOARD_SIZE - 1) {
    return { ok: false, reason: 'out_of_bounds', message: 'Engel tahta sınırları dışında.' }
  }
  for (const existing of state.walls) {
    if (wallsCollide(existing, wall)) {
      return {
        ok: false,
        reason: 'overlap',
        message: 'Bu engel mevcut bir engelle çakışıyor veya kesişiyor.',
      }
    }
  }
  const nextWalls = [...state.walls, wall]
  const d1 = bfsShortestDistance(state.pawns[1], goalRowFor(1), nextWalls)
  if (d1 === null) {
    return {
      ok: false,
      reason: 'blocks_path',
      message: 'Bu engel 1. farenin peynire giden son yolunu kapatıyor!',
    }
  }
  const d2 = bfsShortestDistance(state.pawns[2], goalRowFor(2), nextWalls)
  if (d2 === null) {
    return {
      ok: false,
      reason: 'blocks_path',
      message: 'Bu engel 2. farenin peynire giden son yolunu kapatıyor!',
    }
  }
  return { ok: true }
}

export function applyMove(state: PeynirState, move: PeynirMove): PeynirState {
  if (state.winner !== null) return state

  if (move.type === 'pawn') {
    const legal = getLegalPawnMoves(state, state.turn)
    const ok = legal.some((p) => p.r === move.to.r && p.c === move.to.c)
    if (!ok) return state

    const nextPawns: Record<Player, Pos> = {
      1: state.turn === 1 ? { ...move.to } : { ...state.pawns[1] },
      2: state.turn === 2 ? { ...move.to } : { ...state.pawns[2] },
    }
    const winner: Player | null = move.to.r === goalRowFor(state.turn) ? state.turn : null
    return {
      ...state,
      pawns: nextPawns,
      turn: winner ? state.turn : opponentOf(state.turn),
      winner,
      moveCount: state.moveCount + 1,
      lastMove: move,
    }
  }

  const check = validateWallPlacement(state, move.wall, state.turn)
  if (!check.ok) return state
  const nextWallsLeft: Record<Player, number> = {
    1: state.wallsLeft[1] - (state.turn === 1 ? 1 : 0),
    2: state.wallsLeft[2] - (state.turn === 2 ? 1 : 0),
  }
  return {
    ...state,
    walls: [...state.walls, { ...move.wall }],
    wallsLeft: nextWallsLeft,
    turn: opponentOf(state.turn),
    moveCount: state.moveCount + 1,
    lastMove: move,
  }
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

function collectCandidateWalls(state: PeynirState, player: Player, maxOppSteps: number): Wall[] {
  if (state.wallsLeft[player] <= 0) return []
  const opp = opponentOf(player)
  const oppPath = bfsShortestPath(state.pawns[opp], goalRowFor(opp), state.walls) ?? []
  const myPath = bfsShortestPath(state.pawns[player], goalRowFor(player), state.walls) ?? []
  const seen = new Set<string>()
  const candidates: Wall[] = []

  const addNear = (r: number, c: number) => {
    for (let dr = -1; dr <= 0; dr++) {
      for (let dc = -1; dc <= 0; dc++) {
        const wr = r + dr
        const wc = c + dc
        if (wr < 0 || wr >= BOARD_SIZE - 1 || wc < 0 || wc >= BOARD_SIZE - 1) continue
        for (const orientation of ['h', 'v'] as const) {
          const key = `${wr},${wc},${orientation}`
          if (seen.has(key)) continue
          seen.add(key)
          candidates.push({ r: wr, c: wc, orientation })
        }
      }
    }
  }

  const oppLimit = Math.min(oppPath.length, maxOppSteps)
  for (let i = 0; i < oppLimit; i++) {
    addNear(oppPath[i].r, oppPath[i].c)
  }
  const myLimit = Math.min(myPath.length, 3)
  for (let i = 0; i < myLimit; i++) {
    addNear(myPath[i].r, myPath[i].c)
  }
  addNear(state.pawns[player].r, state.pawns[player].c)
  return candidates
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
    const candidateWalls = collectCandidateWalls(state, bot, maxOppSteps)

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
        const oppWalls = collectCandidateWalls(afterBot, opp, 4)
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
            (botNextDist - oppNextDist) * 10 +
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
