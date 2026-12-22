export const BOARD_SIZE = 9
export const INITIAL_WALLS = 10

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

export type QuoridorMove =
  | { type: 'pawn'; to: Pos }
  | { type: 'wall'; wall: Wall }

export interface WallValidation {
  ok: boolean
  reason?: 'no_walls' | 'out_of_bounds' | 'overlap' | 'blocks_path'
  message?: string
}

export interface WallValidationMessages {
  gameOver: string
  noWalls: string
  outOfBounds: string
  overlap: string
  blocksPlayer1: string
  blocksPlayer2: string
}

export interface QuoridorState {
  pawns: Record<Player, Pos>
  wallsLeft: Record<Player, number>
  walls: Wall[]
  turn: Player
  winner: Player | null
  moveCount: number
  lastMove: QuoridorMove | null
}

const DEFAULT_WALL_MESSAGES: WallValidationMessages = {
  gameOver: 'Oyun sona erdi.',
  noWalls: 'Kalan duvarın yok!',
  outOfBounds: 'Duvar tahta sınırları dışında.',
  overlap: 'Bu konumda başka bir duvarla çakışıyor.',
  blocksPlayer1: '1. oyuncunun hedefe ulaşan son yolunu kapatıyor!',
  blocksPlayer2: '2. oyuncunun hedefe ulaşan son yolunu kapatıyor!',
}

const DIRS: readonly Pos[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
]

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE
}

export function goalRowFor(player: Player): number {
  return player === 1 ? 0 : BOARD_SIZE - 1
}

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function createInitialState(): QuoridorState {
  return {
    pawns: {
      1: { r: BOARD_SIZE - 1, c: 4 },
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
  const dr = r2 - r1
  const dc = c2 - c1
  if (Math.abs(dr) + Math.abs(dc) !== 1) return true

  if (dc === 0) {
    // Vertical step across horizontal groove at row = min(r1, r2)
    const hr = Math.min(r1, r2)
    const col = c1
    for (const w of walls) {
      if (w.orientation === 'h' && w.r === hr && (w.c === col || w.c === col - 1)) {
        return true
      }
    }
  } else {
    // Horizontal step across vertical groove at col = min(c1, c2)
    const row = r1
    const vc = Math.min(c1, c2)
    for (const w of walls) {
      if (w.orientation === 'v' && w.c === vc && (w.r === row || w.r === row - 1)) {
        return true
      }
    }
  }
  return false
}

export function bfsShortestDistance(
  start: Pos,
  goalRow: number,
  walls: readonly Wall[],
): number | null {
  if (start.r === goalRow) return 0
  const visited = new Uint8Array(BOARD_SIZE * BOARD_SIZE)
  const queueR = new Int8Array(BOARD_SIZE * BOARD_SIZE)
  const queueC = new Int8Array(BOARD_SIZE * BOARD_SIZE)
  const queueD = new Int8Array(BOARD_SIZE * BOARD_SIZE)

  let head = 0
  let tail = 0
  visited[start.r * BOARD_SIZE + start.c] = 1
  queueR[tail] = start.r
  queueC[tail] = start.c
  queueD[tail] = 0
  tail++

  while (head < tail) {
    const r = queueR[head]
    const c = queueC[head]
    const d = queueD[head]
    head++

    for (const dir of DIRS) {
      const nr = r + dir.r
      const nc = c + dir.c
      if (!inBounds(nr, nc)) continue
      const idx = nr * BOARD_SIZE + nc
      if (visited[idx]) continue
      if (isEdgeBlocked(r, c, nr, nc, walls)) continue
      if (nr === goalRow) return d + 1
      visited[idx] = 1
      queueR[tail] = nr
      queueC[tail] = nc
      queueD[tail] = d + 1
      tail++
    }
  }
  return null
}

export function bfsShortestPath(
  start: Pos,
  goalRow: number,
  walls: readonly Wall[],
): Pos[] | null {
  if (start.r === goalRow) return [start]
  const size = BOARD_SIZE * BOARD_SIZE
  const visited = new Uint8Array(size)
  const parent = new Int16Array(size).fill(-1)
  const queue = new Int16Array(size)

  let head = 0
  let tail = 0
  const startIdx = start.r * BOARD_SIZE + start.c
  visited[startIdx] = 1
  queue[tail++] = startIdx

  while (head < tail) {
    const cur = queue[head++]
    const r = Math.floor(cur / BOARD_SIZE)
    const c = cur % BOARD_SIZE

    for (const dir of DIRS) {
      const nr = r + dir.r
      const nc = c + dir.c
      if (!inBounds(nr, nc)) continue
      const idx = nr * BOARD_SIZE + nc
      if (visited[idx]) continue
      if (isEdgeBlocked(r, c, nr, nc, walls)) continue
      visited[idx] = 1
      parent[idx] = cur
      if (nr === goalRow) {
        const path: Pos[] = []
        let step = idx
        while (step !== -1) {
          path.push({ r: Math.floor(step / BOARD_SIZE), c: step % BOARD_SIZE })
          step = parent[step]
        }
        path.reverse()
        return path
      }
      queue[tail++] = idx
    }
  }
  return null
}

export function getLegalPawnMoves(state: QuoridorState, player: Player = state.turn): Pos[] {
  if (state.winner !== null) return []
  const me = state.pawns[player]
  const opp = state.pawns[opponentOf(player)]
  const moves: Pos[] = []
  const seen = new Set<string>()

  const pushUnique = (r: number, c: number) => {
    const k = `${r},${c}`
    if (!seen.has(k)) {
      seen.add(k)
      moves.push({ r, c })
    }
  }

  for (const dir of DIRS) {
    const nr = me.r + dir.r
    const nc = me.c + dir.c
    if (!inBounds(nr, nc)) continue
    if (isEdgeBlocked(me.r, me.c, nr, nc, state.walls)) continue

    if (nr === opp.r && nc === opp.c) {
      // Straight jump over opponent if unblocked and on board
      const jr = opp.r + dir.r
      const jc = opp.c + dir.c
      if (inBounds(jr, jc) && !isEdgeBlocked(opp.r, opp.c, jr, jc, state.walls)) {
        pushUnique(jr, jc)
      } else {
        // Diagonal side-step jumps around opponent
        const sides: Pos[] =
          dir.r === 0
            ? [
                { r: -1, c: 0 },
                { r: 1, c: 0 },
              ]
            : [
                { r: 0, c: -1 },
                { r: 0, c: 1 },
              ]
        for (const s of sides) {
          const sr = opp.r + s.r
          const sc = opp.c + s.c
          if (inBounds(sr, sc) && !isEdgeBlocked(opp.r, opp.c, sr, sc, state.walls)) {
            pushUnique(sr, sc)
          }
        }
      }
    } else {
      pushUnique(nr, nc)
    }
  }
  return moves
}

export function wallsCollide(a: Wall, b: Wall): boolean {
  if (a.r === b.r && a.c === b.c) {
    // Same anchor blocks either exact overlap or H/V center crossing
    return true
  }
  if (a.orientation === 'h' && b.orientation === 'h') {
    return a.r === b.r && Math.abs(a.c - b.c) === 1
  }
  if (a.orientation === 'v' && b.orientation === 'v') {
    return a.c === b.c && Math.abs(a.r - b.r) === 1
  }
  return false
}

export function validateWallPlacement(
  state: QuoridorState,
  wall: Wall,
  player: Player = state.turn,
  messages?: Partial<WallValidationMessages>,
): WallValidation {
  const msg = { ...DEFAULT_WALL_MESSAGES, ...messages }
  if (state.winner !== null) {
    return { ok: false, message: msg.gameOver }
  }
  if (state.wallsLeft[player] <= 0) {
    return { ok: false, reason: 'no_walls', message: msg.noWalls }
  }
  if (wall.r < 0 || wall.r > BOARD_SIZE - 2 || wall.c < 0 || wall.c > BOARD_SIZE - 2) {
    return { ok: false, reason: 'out_of_bounds', message: msg.outOfBounds }
  }
  for (const existing of state.walls) {
    if (wallsCollide(existing, wall)) {
      return { ok: false, reason: 'overlap', message: msg.overlap }
    }
  }

  const nextWalls = [...state.walls, wall]
  const d1 = bfsShortestDistance(state.pawns[1], goalRowFor(1), nextWalls)
  if (d1 === null) {
    return { ok: false, reason: 'blocks_path', message: msg.blocksPlayer1 }
  }
  const d2 = bfsShortestDistance(state.pawns[2], goalRowFor(2), nextWalls)
  if (d2 === null) {
    return { ok: false, reason: 'blocks_path', message: msg.blocksPlayer2 }
  }
  return { ok: true }
}

export function applyMove(state: QuoridorState, move: QuoridorMove): QuoridorState {
  if (state.winner !== null) return state
  const player = state.turn

  if (move.type === 'pawn') {
    const legal = getLegalPawnMoves(state, player)
    if (!legal.some((m) => m.r === move.to.r && m.c === move.to.c)) {
      return state
    }
    const nextPawns: Record<Player, Pos> = {
      1: player === 1 ? { ...move.to } : { ...state.pawns[1] },
      2: player === 2 ? { ...move.to } : { ...state.pawns[2] },
    }
    const won = move.to.r === goalRowFor(player)
    return {
      ...state,
      pawns: nextPawns,
      turn: won ? player : opponentOf(player),
      winner: won ? player : null,
      moveCount: state.moveCount + 1,
      lastMove: move,
    }
  }

  const check = validateWallPlacement(state, move.wall, player)
  if (!check.ok) return state
  return {
    ...state,
    walls: [...state.walls, { ...move.wall }],
    wallsLeft: {
      1: player === 1 ? state.wallsLeft[1] - 1 : state.wallsLeft[1],
      2: player === 2 ? state.wallsLeft[2] - 1 : state.wallsLeft[2],
    },
    turn: opponentOf(player),
    winner: null,
    moveCount: state.moveCount + 1,
    lastMove: move,
  }
}

export function collectCandidateWalls(
  state: QuoridorState,
  player: Player,
  options?: { maxOppSteps?: number; maxSelfSteps?: number },
): Wall[] {
  const maxOppSteps = options?.maxOppSteps ?? 6
  const maxSelfSteps = options?.maxSelfSteps ?? 0
  const opp = opponentOf(player)
  const oppPath = bfsShortestPath(state.pawns[opp], goalRowFor(opp), state.walls) ?? []
  const myPath =
    maxSelfSteps > 0 ? (bfsShortestPath(state.pawns[player], goalRowFor(player), state.walls) ?? []) : []

  const seen = new Set<string>()
  const result: Wall[] = []

  const addNear = (r: number, c: number) => {
    for (let dr = -1; dr <= 0; dr++) {
      for (let dc = -1; dc <= 0; dc++) {
        const wr = r + dr
        const wc = c + dc
        if (wr < 0 || wr > BOARD_SIZE - 2 || wc < 0 || wc > BOARD_SIZE - 2) continue
        for (const orientation of ['h', 'v'] as const) {
          const key = `${wr},${wc},${orientation}`
          if (!seen.has(key)) {
            seen.add(key)
            result.push({ r: wr, c: wc, orientation })
          }
        }
      }
    }
  }

  for (let i = 0; i < Math.min(maxOppSteps, oppPath.length); i++) {
    addNear(oppPath[i].r, oppPath[i].c)
  }
  for (let i = 0; i < Math.min(maxSelfSteps, myPath.length); i++) {
    addNear(myPath[i].r, myPath[i].c)
  }
  addNear(state.pawns[player].r, state.pawns[player].c)
  return result
}
