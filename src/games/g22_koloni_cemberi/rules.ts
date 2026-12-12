import { HEX_DIRS, hexKey, parseHexKey } from '../../core/geometry'
import type { Axial } from '../../core/geometry'
import type { Difficulty } from '../../core/types'

export type Player = 1 | 2
export type BugType = 'queen' | 'beetle' | 'grasshopper' | 'spider' | 'ant'

export interface HivePiece {
  id: string
  owner: Player
  bug: BugType
}

export type HiveReserve = Record<BugType, number>

export type HiveAction =
  | { type: 'place'; bug: BugType; to: string }
  | { type: 'move'; from: string; to: string }
  | { type: 'pass' }

export interface HiveState {
  board: Record<string, HivePiece[]> // sparse axial hexKey -> non-empty stack (bottom to top)
  reserves: { 1: HiveReserve; 2: HiveReserve }
  currentPlayer: Player
  turnsTaken: { 1: number; 2: number }
  winner: Player | 'draw' | null
  moveCount: number
  lastAction: HiveAction | null
  nextPieceNum: number
}

export const BUG_ORDER: readonly BugType[] = ['queen', 'beetle', 'grasshopper', 'spider', 'ant']

export const BUG_META: Record<BugType, { name: string; short: string; count: number; hint: string }> = {
  queen: { name: 'Kraliçe', short: 'KR', count: 1, hint: '1 adım kayar (ilk 4 turda zorunlu)' },
  beetle: { name: 'Böcek', short: 'BÖ', count: 2, hint: '1 adım kayar veya taşların üstüne çıkar' },
  grasshopper: { name: 'Çekirge', short: 'ÇE', count: 3, hint: 'Düz çizgide dolu taşların üstünden atlar' },
  spider: { name: 'Örümcek', short: 'ÖR', count: 2, hint: 'Kenar boyunca tam 3 adım kayar' },
  ant: { name: 'Karınca', short: 'KA', count: 3, hint: 'Kenar boyunca sınırsız adım kayar' },
}

function createInitialReserve(): HiveReserve {
  return {
    queen: 1,
    beetle: 2,
    grasshopper: 3,
    spider: 2,
    ant: 3,
  }
}

export function createInitialHiveState(): HiveState {
  return {
    board: {},
    reserves: {
      1: createInitialReserve(),
      2: createInitialReserve(),
    },
    currentPlayer: 1,
    turnsTaken: { 1: 0, 2: 0 },
    winner: null,
    moveCount: 0,
    lastAction: null,
    nextPieceNum: 1,
  }
}

export function getTopPiece(board: Record<string, HivePiece[]>, key: string): HivePiece | undefined {
  const stack = board[key]
  if (!stack || stack.length === 0) return undefined
  return stack[stack.length - 1]
}

export function getStackHeight(board: Record<string, HivePiece[]>, key: string): number {
  return board[key]?.length ?? 0
}

export function findQueenHex(board: Record<string, HivePiece[]>, player: Player): string | null {
  for (const [k, stack] of Object.entries(board)) {
    for (const piece of stack) {
      if (piece.owner === player && piece.bug === 'queen') return k
    }
  }
  return null
}

export function countOccupiedNeighbors(board: Record<string, HivePiece[]>, key: string): number {
  const { q, r } = parseHexKey(key)
  let count = 0
  for (const d of HEX_DIRS) {
    if (getStackHeight(board, hexKey(q + d.q, r + d.r)) > 0) count++
  }
  return count
}

export function isQueenMustBePlaced(state: HiveState, player: Player): boolean {
  return findQueenHex(state.board, player) === null && state.turnsTaken[player] >= 3
}

/**
 * One-Hive BFS check: returns true if lifting the top piece from `fromKey` leaves all remaining
 * occupied hexes as a single connected component.
 * If stack height at `fromKey` > 1 (Beetle sitting on top), lifting never empties `fromKey`, so always true!
 */
export function canLiftWithoutBreakingHive(board: Record<string, HivePiece[]>, fromKey: string): boolean {
  const stack = board[fromKey]
  if (!stack || stack.length === 0) return false
  if (stack.length > 1) return true

  const remaining = new Set<string>()
  for (const [k, st] of Object.entries(board)) {
    if (st.length > 0 && k !== fromKey) remaining.add(k)
  }
  if (remaining.size <= 1) return true

  const start = remaining.values().next().value as string
  const visited = new Set<string>([start])
  const queue: string[] = [start]

  while (queue.length > 0) {
    const cur = queue.shift()!
    const { q, r } = parseHexKey(cur)
    for (const d of HEX_DIRS) {
      const nk = hexKey(q + d.q, r + d.r)
      if (remaining.has(nk) && !visited.has(nk)) {
        visited.add(nk)
        queue.push(nk)
      }
    }
  }

  return visited.size === remaining.size
}

/**
 * Freedom to Move + Hive Contact check for a single ground-level slide from `from` in `dirIdx`,
 * given the set `occupied` of hexes currently occupied (with the sliding bug lifted).
 * Legal iff destination is empty AND exactly 1 of the two common neighbors is occupied:
 * - 2 occupied => narrow gate blocked (Freedom to Move violated)
 * - 0 occupied => loses contact with the hive (jumping across open air)
 * - 1 occupied => slides smoothly hugging the hive!
 */
function canGroundSlide(occupied: ReadonlySet<string>, from: Axial, dirIdx: number): string | null {
  const d = HEX_DIRS[dirIdx]
  const toKey = hexKey(from.q + d.q, from.r + d.r)
  if (occupied.has(toKey)) return null

  const leftDir = HEX_DIRS[(dirIdx + 5) % 6]
  const rightDir = HEX_DIRS[(dirIdx + 1) % 6]
  const leftOcc = occupied.has(hexKey(from.q + leftDir.q, from.r + leftDir.r)) ? 1 : 0
  const rightOcc = occupied.has(hexKey(from.q + rightDir.q, from.r + rightDir.r)) ? 1 : 0

  return leftOcc + rightOcc === 1 ? toKey : null
}

/**
 * Returns all legal empty hex keys where `player` can place a new piece from reserve.
 */
export function getLegalPlacementCells(state: HiveState, player: Player): string[] {
  const occupiedKeys = Object.keys(state.board).filter((k) => state.board[k].length > 0)
  const totalPieces = occupiedKeys.reduce((acc, k) => acc + state.board[k].length, 0)

  if (totalPieces === 0) {
    return [hexKey(0, 0)]
  }

  if (totalPieces === 1) {
    const first = parseHexKey(occupiedKeys[0])
    return HEX_DIRS.map((d) => hexKey(first.q + d.q, first.r + d.r))
  }

  // Collect all empty hexes adjacent to any occupied hex
  const candidates = new Set<string>()
  for (const k of occupiedKeys) {
    const { q, r } = parseHexKey(k)
    for (const d of HEX_DIRS) {
      const nk = hexKey(q + d.q, r + d.r)
      if (getStackHeight(state.board, nk) === 0) {
        candidates.add(nk)
      }
    }
  }

  const opp: Player = player === 1 ? 2 : 1
  const legal: string[] = []
  for (const ck of candidates) {
    const { q, r } = parseHexKey(ck)
    let touchesOwn = false
    let touchesOpp = false
    for (const d of HEX_DIRS) {
      const top = getTopPiece(state.board, hexKey(q + d.q, r + d.r))
      if (!top) continue
      if (top.owner === player) touchesOwn = true
      if (top.owner === opp) touchesOpp = true
    }
    if (touchesOwn && !touchesOpp) {
      legal.push(ck)
    }
  }
  return legal
}

/**
 * Returns all legal destination hex keys for the top piece sitting at `fromKey`.
 */
export function getLegalPieceDestinations(state: HiveState, fromKey: string): string[] {
  if (state.winner !== null) return []
  const top = getTopPiece(state.board, fromKey)
  if (!top || top.owner !== state.currentPlayer) return []

  // Cannot move any board piece until own Queen is on the board
  if (findQueenHex(state.board, state.currentPlayer) === null) return []

  // One-Hive articulation point check
  if (!canLiftWithoutBreakingHive(state.board, fromKey)) return []

  const from = parseHexKey(fromKey)
  const bug = top.bug

  // Build occupied set with top piece removed
  const occupiedWithout = new Set<string>()
  for (const [k, st] of Object.entries(state.board)) {
    const h = k === fromKey ? st.length - 1 : st.length
    if (h > 0) occupiedWithout.add(k)
  }

  if (bug === 'queen') {
    const dests: string[] = []
    for (let d = 0; d < 6; d++) {
      const toKey = canGroundSlide(occupiedWithout, from, d)
      if (toKey) dests.push(toKey)
    }
    return dests
  }

  if (bug === 'ant') {
    const visited = new Set<string>([fromKey])
    const queue: string[] = [fromKey]
    const dests: string[] = []

    while (queue.length > 0) {
      const curKey = queue.shift()!
      const cur = parseHexKey(curKey)
      for (let d = 0; d < 6; d++) {
        const nextKey = canGroundSlide(occupiedWithout, cur, d)
        if (nextKey && !visited.has(nextKey)) {
          visited.add(nextKey)
          dests.push(nextKey)
          queue.push(nextKey)
        }
      }
    }
    return dests
  }

  if (bug === 'spider') {
    const dests = new Set<string>()
    const pathVisited = new Set<string>([fromKey])

    const dfs = (curKey: string, depth: number) => {
      if (depth === 3) {
        dests.add(curKey)
        return
      }
      const cur = parseHexKey(curKey)
      for (let d = 0; d < 6; d++) {
        const nextKey = canGroundSlide(occupiedWithout, cur, d)
        if (nextKey && !pathVisited.has(nextKey)) {
          pathVisited.add(nextKey)
          dfs(nextKey, depth + 1)
          pathVisited.delete(nextKey)
        }
      }
    }

    dfs(fromKey, 0)
    return Array.from(dests)
  }

  if (bug === 'grasshopper') {
    const dests: string[] = []
    for (const d of HEX_DIRS) {
      let nq = from.q + d.q
      let nr = from.r + d.r
      let jumped = 0
      while (occupiedWithout.has(hexKey(nq, nr))) {
        jumped++
        nq += d.q
        nr += d.r
      }
      if (jumped >= 1) {
        dests.push(hexKey(nq, nr))
      }
    }
    return dests
  }

  // Beetle: 1 step in any direction with height-aware Freedom to Move & hive-contact check
  const dests: string[] = []
  const hFrom = getStackHeight(state.board, fromKey) - 1
  for (let d = 0; d < 6; d++) {
    const dir = HEX_DIRS[d]
    const toKey = hexKey(from.q + dir.q, from.r + dir.r)
    const hTo = getStackHeight(state.board, toKey)

    const leftDir = HEX_DIRS[(d + 5) % 6]
    const rightDir = HEX_DIRS[(d + 1) % 6]
    const hLeft = getStackHeight(state.board, hexKey(from.q + leftDir.q, from.r + leftDir.r))
    const hRight = getStackHeight(state.board, hexKey(from.q + rightDir.q, from.r + rightDir.r))

    const maxLevel = Math.max(hFrom, hTo)
    // Blocked by taller gates on both sides
    if (hLeft > maxLevel && hRight > maxLevel) continue
    // Ground-to-ground crawl must maintain contact with the hive
    if (hFrom === 0 && hTo === 0 && hLeft === 0 && hRight === 0) continue

    dests.push(toKey)
  }
  return dests
}

export function getAllLegalHiveActions(state: HiveState): HiveAction[] {
  if (state.winner !== null) return []
  const player = state.currentPlayer
  const actions: HiveAction[] = []

  const mustQueen = isQueenMustBePlaced(state, player)
  const placeCells = getLegalPlacementCells(state, player)

  if (placeCells.length > 0) {
    const bugsToTry: readonly BugType[] = mustQueen
      ? ['queen']
      : BUG_ORDER.filter((b) => state.reserves[player][b] > 0)
    for (const bug of bugsToTry) {
      if (state.reserves[player][bug] <= 0) continue
      for (const to of placeCells) {
        actions.push({ type: 'place', bug, to })
      }
    }
  }

  if (!mustQueen && findQueenHex(state.board, player) !== null) {
    for (const k of Object.keys(state.board)) {
      const top = getTopPiece(state.board, k)
      if (!top || top.owner !== player) continue
      const dests = getLegalPieceDestinations(state, k)
      for (const to of dests) {
        actions.push({ type: 'move', from: k, to })
      }
    }
  }

  if (actions.length === 0) {
    return [{ type: 'pass' }]
  }

  return actions
}

export function applyHiveAction(state: HiveState, action: HiveAction): HiveState {
  if (state.winner !== null) return state

  const player = state.currentPlayer
  const opp: Player = player === 1 ? 2 : 1
  const nextBoard: Record<string, HivePiece[]> = {}
  for (const [k, st] of Object.entries(state.board)) {
    nextBoard[k] = [...st]
  }
  const nextReserves = {
    1: { ...state.reserves[1] },
    2: { ...state.reserves[2] },
  }
  let nextPieceNum = state.nextPieceNum

  if (action.type === 'place') {
    if (nextReserves[player][action.bug] <= 0) return state
    if (isQueenMustBePlaced(state, player) && action.bug !== 'queen') return state
    const legalCells = getLegalPlacementCells(state, player)
    if (!legalCells.includes(action.to)) return state

    nextReserves[player][action.bug] -= 1
    nextBoard[action.to] = [
      {
        id: `p${player}_${action.bug}_${nextPieceNum++}`,
        owner: player,
        bug: action.bug,
      },
    ]
  } else if (action.type === 'move') {
    if (isQueenMustBePlaced(state, player)) return state
    const dests = getLegalPieceDestinations(state, action.from)
    if (!dests.includes(action.to)) return state

    const fromStack = nextBoard[action.from]
    const movingPiece = fromStack.pop()!
    if (fromStack.length === 0) {
      delete nextBoard[action.from]
    }
    if (!nextBoard[action.to]) nextBoard[action.to] = []
    nextBoard[action.to].push(movingPiece)
  } else {
    // Pass is only valid if no other actions exist
    const legal = getAllLegalHiveActions(state)
    if (!(legal.length === 1 && legal[0].type === 'pass')) return state
  }

  // Evaluate surrounding victory for both Queens
  const q1 = findQueenHex(nextBoard, 1)
  const q2 = findQueenHex(nextBoard, 2)
  const q1Surrounded = q1 !== null && countOccupiedNeighbors(nextBoard, q1) === 6
  const q2Surrounded = q2 !== null && countOccupiedNeighbors(nextBoard, q2) === 6

  let winner: Player | 'draw' | null = null
  if (q1Surrounded && q2Surrounded) winner = 'draw'
  else if (q2Surrounded) winner = 1
  else if (q1Surrounded) winner = 2

  return {
    board: nextBoard,
    reserves: nextReserves,
    currentPlayer: opp,
    turnsTaken: {
      1: state.turnsTaken[1] + (player === 1 ? 1 : 0),
      2: state.turnsTaken[2] + (player === 2 ? 1 : 0),
    },
    winner,
    moveCount: state.moveCount + 1,
    lastAction: action,
    nextPieceNum,
  }
}

function evaluateHive(state: HiveState, perspective: Player): number {
  const opp: Player = perspective === 1 ? 2 : 1
  if (state.winner === perspective) return 100000
  if (state.winner === opp) return -100000
  if (state.winner === 'draw') return 0

  const myQ = findQueenHex(state.board, perspective)
  const oppQ = findQueenHex(state.board, opp)

  const mySurr = myQ ? countOccupiedNeighbors(state.board, myQ) : 0
  const oppSurr = oppQ ? countOccupiedNeighbors(state.board, oppQ) : 0

  let score = oppSurr * oppSurr * 38 - mySurr * mySurr * 44

  // Bonus for placing Queen early (turn 2-3)
  if (myQ) score += 25

  // Count mobile pieces and Beetle-on-top advantage
  let myMobile = 0
  let oppMobile = 0
  for (const [k, st] of Object.entries(state.board)) {
    const top = st[st.length - 1]
    if (st.length > 1) {
      // Top beetle pinning opponent piece is strong (especially on opponent's Queen!)
      const pinsOppQueen = st.some((p) => p.owner === opp && p.bug === 'queen')
      if (top.owner === perspective) {
        score += pinsOppQueen ? 110 : 28
      } else {
        score -= st.some((p) => p.owner === perspective && p.bug === 'queen') ? 115 : 28
      }
    }
    if (canLiftWithoutBreakingHive(state.board, k)) {
      const weight = top.bug === 'ant' ? 14 : top.bug === 'beetle' ? 10 : top.bug === 'grasshopper' ? 9 : 6
      if (top.owner === perspective) myMobile += weight
      else oppMobile += weight
    }
  }

  score += myMobile - oppMobile * 0.9
  return score
}

/** Picks `limit` actions, splitting the budget between placements and moves. */
function sampleActions(actions: HiveAction[], limit: number): HiveAction[] {
  const shuffle = <T,>(arr: T[]): T[] => {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const places = shuffle(actions.filter((a) => a.type === 'place'))
  const moves = shuffle(actions.filter((a) => a.type !== 'place'))
  const half = Math.floor(limit / 2)
  const takeMoves = Math.min(moves.length, Math.max(half, limit - places.length))
  const takePlaces = Math.min(places.length, limit - takeMoves)
  return [...moves.slice(0, takeMoves), ...places.slice(0, takePlaces)]
}

export function pickHiveBotAction(state: HiveState, difficulty: Difficulty): HiveAction | null {
  const actions = getAllLegalHiveActions(state)
  if (actions.length === 0) return null
  if (actions.length === 1) return actions[0]

  const bot = state.currentPlayer
  const opp = bot === 1 ? 2 : 1

  // Always take an immediate win. This scan covers every legal action: the
  // evaluation sample below is capped, and the action list starts with
  // placements, so winning piece moves used to be cut off mid-game.
  for (const action of actions) {
    if (applyHiveAction(state, action).winner === bot) return action
  }

  // Cap the expensive evaluation for responsiveness, but sample placements and
  // piece moves fairly instead of taking the first N (which were all placements).
  const sample = actions.length > 75 ? sampleActions(actions, 75) : actions

  const scored = sample.map((action) => {
    const next = applyHiveAction(state, action)
    let val = evaluateHive(next, bot)
    // Prefer placing Queen on turn 2 or 3
    if (action.type === 'place' && action.bug === 'queen' && state.turnsTaken[bot] >= 1) {
      val += 35
    }
    val += Math.random() * (difficulty === 'kolay' ? 45 : difficulty === 'orta' ? 10 : 3)
    return { action, next, val }
  })

  scored.sort((a, b) => b.val - a.val)
  if (scored[0].next.winner === bot) return scored[0].action

  if (difficulty === 'kolay') {
    const pool = scored.slice(0, Math.min(8, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].action
  }
  if (difficulty === 'orta') {
    const pool = scored.slice(0, Math.min(3, scored.length))
    return pool[Math.floor(Math.random() * pool.length)].action
  }

  // 'zor': avoid letting opponent win on next turn by scanning top 8 moves
  const top = scored.slice(0, Math.min(8, scored.length))
  let bestAction = top[0].action
  let bestVal = -Infinity

  for (const cand of top) {
    const oppActions = getAllLegalHiveActions(cand.next)
    let oppCanWin = false
    for (const oa of oppActions) {
      const afterOpp = applyHiveAction(cand.next, oa)
      if (afterOpp.winner === opp) {
        oppCanWin = true
        break
      }
    }
    const adjusted = cand.val - (oppCanWin ? 50000 : 0)
    if (adjusted > bestVal) {
      bestVal = adjusted
      bestAction = cand.action
    }
  }
  return bestAction
}
