import type { Difficulty } from '../../core/types'

export type Player = 1 | 2 // 1 = Siyah (Black), 2 = Beyaz (White)
export type Cell = 0 | Player
export type GoPhase = 'playing' | 'scoring' | 'finished'

export interface GoScore {
  blackStones: number
  whiteStones: number
  blackTerritory: number
  whiteTerritory: number
  komi: number
  blackTotal: number
  whiteTotal: number
  winner: Player
  territoryMap: Cell[]
}

export interface GoValidation {
  ok: boolean
  reason?: 'occupied' | 'suicide' | 'ko' | 'not_playing'
  message?: string
  nextBoard?: Cell[]
  capturedCount?: number
  nextHash?: string
}

export interface GoState {
  board: Cell[]
  turn: Player
  captures: Record<Player, number>
  consecutivePasses: number
  historyHashes: string[]
  phase: GoPhase
  deadIndices: number[]
  winner: Player | null
  moveCount: number
  lastMove: number | 'pass' | null
}

export const BOARD_SIZE = 9
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE
export const KOMI = 5.5

export const HOSHI_POINTS: readonly [number, number][] = [
  [2, 2],
  [2, 6],
  [4, 4],
  [6, 2],
  [6, 6],
]

export function toIdx(r: number, c: number): number {
  return r * BOARD_SIZE + c
}

export function fromIdx(idx: number): { r: number; c: number } {
  return { r: Math.floor(idx / BOARD_SIZE), c: idx % BOARD_SIZE }
}

export function opponentOf(player: Player): Player {
  return player === 1 ? 2 : 1
}

export function boardToHash(board: readonly Cell[]): string {
  let out = ''
  for (let i = 0; i < board.length; i++) out += board[i]
  return out
}

export function getNeighbors(idx: number): number[] {
  const r = Math.floor(idx / BOARD_SIZE)
  const c = idx % BOARD_SIZE
  const res: number[] = []
  if (r > 0) res.push(idx - BOARD_SIZE)
  if (r < BOARD_SIZE - 1) res.push(idx + BOARD_SIZE)
  if (c > 0) res.push(idx - 1)
  if (c < BOARD_SIZE - 1) res.push(idx + 1)
  return res
}

export function getGroupAndLiberties(
  board: readonly Cell[],
  startIdx: number,
): { stones: number[]; liberties: Set<number> } {
  const color = board[startIdx]
  if (color === 0) return { stones: [], liberties: new Set() }

  const visited = new Uint8Array(CELL_COUNT)
  const stack = [startIdx]
  visited[startIdx] = 1
  const stones: number[] = []
  const liberties = new Set<number>()

  while (stack.length > 0) {
    const cur = stack.pop()!
    stones.push(cur)
    const neighbors = getNeighbors(cur)
    for (let i = 0; i < neighbors.length; i++) {
      const nb = neighbors[i]
      const v = board[nb]
      if (v === 0) {
        liberties.add(nb)
      } else if (v === color && !visited[nb]) {
        visited[nb] = 1
        stack.push(nb)
      }
    }
  }
  return { stones, liberties }
}

export function createInitialState(): GoState {
  const board = Array<Cell>(CELL_COUNT).fill(0)
  return {
    board,
    turn: 1,
    captures: { 1: 0, 2: 0 },
    consecutivePasses: 0,
    historyHashes: [boardToHash(board)],
    phase: 'playing',
    deadIndices: [],
    winner: null,
    moveCount: 0,
    lastMove: null,
  }
}

/**
 * Validates a placement using capture-first, suicide-second order,
 * then checks both Simple Ko and Positional Superko via historyHashes.
 */
export function validatePlaceStone(
  state: GoState,
  idx: number,
  player: Player = state.turn,
): GoValidation {
  if (state.phase !== 'playing') {
    return { ok: false, reason: 'not_playing', message: 'Oyun şu an hamle aşamasında değil.' }
  }
  if (idx < 0 || idx >= CELL_COUNT || state.board[idx] !== 0) {
    return { ok: false, reason: 'occupied', message: 'Bu kesişim noktası dolu.' }
  }

  const opp = opponentOf(player)
  const nextBoard = [...state.board]
  nextBoard[idx] = player

  // 1. Capture opponent groups with 0 liberties FIRST
  let capturedCount = 0
  const neighbors = getNeighbors(idx)
  const checked = new Set<number>()
  for (const nb of neighbors) {
    if (nextBoard[nb] !== opp || checked.has(nb)) continue
    const group = getGroupAndLiberties(nextBoard, nb)
    for (const s of group.stones) checked.add(s)
    if (group.liberties.size === 0) {
      for (const s of group.stones) {
        nextBoard[s] = 0
        capturedCount++
      }
    }
  }

  // 2. Suicide check SECOND
  const ownGroup = getGroupAndLiberties(nextBoard, idx)
  if (ownGroup.liberties.size === 0) {
    return {
      ok: false,
      reason: 'suicide',
      message: 'İntihar hamlesi yasaktır — bu taşın nefesi kalmıyor.',
    }
  }

  // 3. Simple Ko & Positional Superko check
  const nextHash = boardToHash(nextBoard)
  if (state.historyHashes.includes(nextHash)) {
    return {
      ok: false,
      reason: 'ko',
      message: 'Ko / Superko kuralı: Önceki tahta konumu tekrarlanamaz.',
    }
  }

  return {
    ok: true,
    nextBoard,
    capturedCount,
    nextHash,
  }
}

export function applyPlaceStone(state: GoState, idx: number): GoState {
  const check = validatePlaceStone(state, idx, state.turn)
  if (!check.ok || !check.nextBoard || !check.nextHash) return state

  const nextCaptures: Record<Player, number> = {
    1: state.captures[1] + (state.turn === 1 ? (check.capturedCount ?? 0) : 0),
    2: state.captures[2] + (state.turn === 2 ? (check.capturedCount ?? 0) : 0),
  }

  return {
    ...state,
    board: check.nextBoard,
    turn: opponentOf(state.turn),
    captures: nextCaptures,
    consecutivePasses: 0,
    historyHashes: [...state.historyHashes, check.nextHash],
    moveCount: state.moveCount + 1,
    lastMove: idx,
  }
}

export function applyPass(state: GoState): GoState {
  if (state.phase !== 'playing') return state
  const passes = state.consecutivePasses + 1
  if (passes >= 2) {
    return {
      ...state,
      turn: opponentOf(state.turn),
      consecutivePasses: passes,
      phase: 'scoring',
      deadIndices: [],
      moveCount: state.moveCount + 1,
      lastMove: 'pass',
    }
  }
  return {
    ...state,
    turn: opponentOf(state.turn),
    consecutivePasses: passes,
    moveCount: state.moveCount + 1,
    lastMove: 'pass',
  }
}

export function toggleDeadGroup(state: GoState, idx: number): GoState {
  if (state.phase !== 'scoring') return state
  if (state.board[idx] === 0) return state
  const group = getGroupAndLiberties(state.board, idx)
  const deadSet = new Set(state.deadIndices)
  const isCurrentlyDead = deadSet.has(idx)
  for (const s of group.stones) {
    if (isCurrentlyDead) deadSet.delete(s)
    else deadSet.add(s)
  }
  return {
    ...state,
    deadIndices: Array.from(deadSet),
  }
}

export function resumeFromScoring(state: GoState): GoState {
  if (state.phase !== 'scoring') return state
  return {
    ...state,
    phase: 'playing',
    consecutivePasses: 0,
    deadIndices: [],
  }
}

/**
 * Chinese (Area) Scoring + 5.5 Komi:
 * Score = Living stones on board + Empty territory enclosed solely by that color (+ 5.5 for White).
 * Dead stones are removed (treated as empty intersections).
 */
export function calculateChineseScore(
  board: readonly Cell[],
  deadIndices: readonly number[] = [],
  komi = KOMI,
): GoScore {
  const deadSet = new Set(deadIndices)
  const effective: Cell[] = board.map((cell, idx) => (deadSet.has(idx) ? 0 : cell))

  let blackStones = 0
  let whiteStones = 0
  for (let i = 0; i < CELL_COUNT; i++) {
    if (effective[i] === 1) blackStones++
    else if (effective[i] === 2) whiteStones++
  }

  const visited = new Uint8Array(CELL_COUNT)
  const territoryMap = Array<Cell>(CELL_COUNT).fill(0)
  let blackTerritory = 0
  let whiteTerritory = 0

  for (let i = 0; i < CELL_COUNT; i++) {
    if (effective[i] !== 0 || visited[i]) continue
    const region: number[] = []
    const stack = [i]
    visited[i] = 1
    let touchesBlack = false
    let touchesWhite = false

    while (stack.length > 0) {
      const cur = stack.pop()!
      region.push(cur)
      for (const nb of getNeighbors(cur)) {
        const v = effective[nb]
        if (v === 0) {
          if (!visited[nb]) {
            visited[nb] = 1
            stack.push(nb)
          }
        } else if (v === 1) {
          touchesBlack = true
        } else {
          touchesWhite = true
        }
      }
    }

    if (touchesBlack && !touchesWhite) {
      blackTerritory += region.length
      for (const cell of region) territoryMap[cell] = 1
    } else if (touchesWhite && !touchesBlack) {
      whiteTerritory += region.length
      for (const cell of region) territoryMap[cell] = 2
    }
  }

  const blackTotal = blackStones + blackTerritory
  const whiteTotal = whiteStones + whiteTerritory + komi

  return {
    blackStones,
    whiteStones,
    blackTerritory,
    whiteTerritory,
    komi,
    blackTotal,
    whiteTotal,
    winner: blackTotal > whiteTotal ? 1 : 2,
    territoryMap,
  }
}

export function finalizeScoring(state: GoState): GoState {
  if (state.phase !== 'scoring') return state
  const score = calculateChineseScore(state.board, state.deadIndices, KOMI)
  return {
    ...state,
    phase: 'finished',
    winner: score.winner,
  }
}

function isTrueEye(board: readonly Cell[], idx: number, player: Player): boolean {
  const neighbors = getNeighbors(idx)
  for (const nb of neighbors) {
    if (board[nb] !== player) return false
  }
  const { r, c } = fromIdx(idx)
  const diags: number[] = []
  if (r > 0 && c > 0) diags.push(toIdx(r - 1, c - 1))
  if (r > 0 && c < BOARD_SIZE - 1) diags.push(toIdx(r - 1, c + 1))
  if (r < BOARD_SIZE - 1 && c > 0) diags.push(toIdx(r + 1, c - 1))
  if (r < BOARD_SIZE - 1 && c < BOARD_SIZE - 1) diags.push(toIdx(r + 1, c + 1))

  const opp = opponentOf(player)
  let oppDiags = 0
  for (const d of diags) {
    if (board[d] === opp) oppDiags++
  }
  // On edge/corner, 0 enemy diagonals allowed; in center, at most 1 enemy diagonal
  return diags.length < 4 ? oppDiags === 0 : oppDiags <= 1
}

export function chooseBotMove(state: GoState, difficulty: Difficulty = 'orta'): number | 'pass' {
  if (state.phase !== 'playing') return 'pass'
  const bot = state.turn
  const opp = opponentOf(bot)

  // If opponent just passed and board is well developed, pass if ahead
  if (state.consecutivePasses === 1 && state.moveCount >= 24) {
    const score = calculateChineseScore(state.board, [], KOMI)
    const ahead = bot === 1 ? score.blackTotal > score.whiteTotal : score.whiteTotal > score.blackTotal
    if (ahead) return 'pass'
  }

  const candidates: Array<{ idx: number; score: number }> = []

  // Pre-compute groups in atari before move
  const ownAtari = new Set<number>()
  const oppAtari = new Set<number>()
  const visitedPre = new Uint8Array(CELL_COUNT)
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] === 0 || visitedPre[i]) continue
    const g = getGroupAndLiberties(state.board, i)
    for (const s of g.stones) visitedPre[s] = 1
    if (g.liberties.size === 1) {
      const lib = Array.from(g.liberties)[0]
      if (state.board[i] === bot) ownAtari.add(lib)
      else oppAtari.add(lib)
    }
  }

  for (let idx = 0; idx < CELL_COUNT; idx++) {
    if (state.board[idx] !== 0) continue
    if (isTrueEye(state.board, idx, bot)) continue

    const check = validatePlaceStone(state, idx, bot)
    if (!check.ok || !check.nextBoard) continue

    const nextBoard = check.nextBoard
    const captured = check.capturedCount ?? 0
    const myGroup = getGroupAndLiberties(nextBoard, idx)
    const { r, c } = fromIdx(idx)

    let score = 0

    // 1. Capturing opponent stones is top priority
    if (captured > 0) {
      score += 48 + captured * 26
    }

    // 2. Saving own stones in atari
    if (ownAtari.has(idx) && myGroup.liberties.size >= 2) {
      score += 36 + myGroup.stones.length * 8
    }

    // 3. Avoid self-atari unless capturing
    if (myGroup.liberties.size === 1 && captured === 0) {
      score -= 40 + myGroup.stones.length * 10
    }

    // 4. Putting opponent groups into atari or reducing liberties
    let putsOppInAtari = 0
    let adjacentFriendly = 0
    let adjacentEnemy = 0
    for (const nb of getNeighbors(idx)) {
      if (nextBoard[nb] === opp) {
        adjacentEnemy++
        const g = getGroupAndLiberties(nextBoard, nb)
        if (g.liberties.size === 1) putsOppInAtari += g.stones.length
        else if (g.liberties.size === 2) score += 5
      } else if (nextBoard[nb] === bot) {
        adjacentFriendly++
      }
    }
    if (putsOppInAtari > 0) {
      score += 22 + putsOppInAtari * 9
    }

    // 5. Liberty richness
    score += Math.min(myGroup.liberties.size, 5) * 3.2

    // 6. Opening & positional value (3rd & 4th lines, hoshi points)
    const edgeDistR = Math.min(r, BOARD_SIZE - 1 - r)
    const edgeDistC = Math.min(c, BOARD_SIZE - 1 - c)
    const minEdge = Math.min(edgeDistR, edgeDistC)
    if (minEdge === 0) score -= 7
    else if (minEdge === 1) score += 2
    else if (minEdge === 2) score += 9
    else score += 7

    if (HOSHI_POINTS.some(([hr, hc]) => hr === r && hc === c) && state.moveCount < 14) {
      score += 10
    }

    // Contact fighting / connection bonus
    if (adjacentEnemy > 0) score += 5
    if (adjacentFriendly === 1 || adjacentFriendly === 2) score += 4
    if (adjacentFriendly === 4) score -= 18

    // On 'zor', evaluate Chinese area swing
    if (difficulty === 'zor') {
      const before = calculateChineseScore(state.board, [], KOMI)
      const after = calculateChineseScore(nextBoard, [], KOMI)
      const delta =
        bot === 1
          ? after.blackTotal - after.whiteTotal - (before.blackTotal - before.whiteTotal)
          : after.whiteTotal - after.blackTotal - (before.whiteTotal - before.blackTotal)
      score += delta * 2.2
    }

    // Small noise so bot plays varied openings
    score += Math.random() * (difficulty === 'kolay' ? 14 : difficulty === 'orta' ? 3.5 : 0.8)

    candidates.push({ idx, score })
  }

  if (candidates.length === 0) return 'pass'
  candidates.sort((a, b) => b.score - a.score)

  // Pass when best remaining move is unproductive late in the game
  if (candidates[0].score < 0 && state.moveCount >= 30) {
    return 'pass'
  }
  if (state.moveCount >= 76 && candidates[0].score < 8) {
    return 'pass'
  }

  return candidates[0].idx
}

export type GoLogEntry = number | 'pass' | 'resume'

export interface GoReplayResult {
  state: GoState
  history: Array<{ state: GoState; logLen: number }>
}

export function isGoLogEntry(raw: unknown): raw is GoLogEntry {
  return (
    raw === 'pass' ||
    raw === 'resume' ||
    (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < CELL_COUNT)
  )
}

/**
 * Reconstructs full GoState (including historyHashes for Positional Superko)
 * and bounded undo history from a compact move log.
 */
export function replayGoLog(
  moves: readonly GoLogEntry[],
  deadIndices?: readonly number[],
  maxHistory = 81,
): GoReplayResult {
  let state = createInitialState()
  const history: Array<{ state: GoState; logLen: number }> = []

  for (let i = 0; i < moves.length; i++) {
    const entry = moves[i]
    if (entry === 'resume') {
      const next = resumeFromScoring(state)
      if (next !== state) {
        state = next
      }
      continue
    }
    const prev = state
    const next = entry === 'pass' ? applyPass(prev) : applyPlaceStone(prev, entry)
    if (next !== prev) {
      history.push({ state: prev, logLen: i })
      if (history.length > maxHistory) history.shift()
      state = next
    }
  }

  if (state.phase === 'scoring' && Array.isArray(deadIndices) && deadIndices.length > 0) {
    const validDead = deadIndices.filter(
      (idx) => Number.isInteger(idx) && idx >= 0 && idx < CELL_COUNT && state.board[idx] !== 0,
    )
    state = { ...state, deadIndices: Array.from(new Set(validDead)) }
  }

  return { state, history }
}
