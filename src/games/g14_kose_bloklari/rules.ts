import { allPolyominoOrientations, normalizeCells } from '../../core/geometry'
import type { Cell2D } from '../../core/geometry'
import type { Difficulty } from '../../core/types'

export type Player = 'p1' | 'p2'
export type BoardSize = 14 | 20

export interface PolyominoDef {
  id: string
  name: string
  cells: readonly Cell2D[]
  size: number
}

const RAW_PIECES: readonly { id: string; name: string; coords: readonly [number, number][] }[] = [
  { id: 'I5', name: 'I5', coords: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: 'L5', name: 'L5', coords: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]] },
  { id: 'Y5', name: 'Y5', coords: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]] },
  { id: 'N5', name: 'N5', coords: [[1, 0], [1, 1], [0, 1], [0, 2], [0, 3]] },
  { id: 'V5', name: 'V5', coords: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
  { id: 'T5', name: 'T5', coords: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]] },
  { id: 'U5', name: 'U5', coords: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'W5', name: 'W5', coords: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
  { id: 'Z5', name: 'Z5', coords: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] },
  { id: 'F5', name: 'F5', coords: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
  { id: 'P5', name: 'P5', coords: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  { id: 'X5', name: 'X5', coords: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'I4', name: 'I4', coords: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 'L4', name: 'L4', coords: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'T4', name: 'T4', coords: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 'Z4', name: 'Z4', coords: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'O4', name: 'O4', coords: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'I3', name: 'I3', coords: [[0, 0], [1, 0], [2, 0]] },
  { id: 'V3', name: 'V3', coords: [[0, 0], [1, 0], [0, 1]] },
  { id: 'D2', name: 'D2', coords: [[0, 0], [1, 0]] },
  { id: 'M1', name: 'M1', coords: [[0, 0]] },
]

export const POLYOMINOES: readonly PolyominoDef[] = RAW_PIECES.map((p) => {
  const cells = normalizeCells(p.coords.map(([x, y]) => ({ x, y })))
  return {
    id: p.id,
    name: p.name,
    cells,
    size: cells.length,
  }
})

export const POLYOMINO_MAP: Readonly<Record<string, PolyominoDef>> = Object.fromEntries(
  POLYOMINOES.map((p) => [p.id, p]),
)

export const PIECE_ORIENTATIONS: Readonly<Record<string, readonly (readonly Cell2D[])[]>> =
  Object.fromEntries(POLYOMINOES.map((p) => [p.id, allPolyominoOrientations(p.cells)]))

export interface BlokusMove {
  pieceId: string
  cells: readonly Cell2D[] // normalized shape
  ox: number
  oy: number
}

export interface BlokusState {
  size: BoardSize
  board: (Player | null)[][]
  turn: Player
  remaining: Record<Player, string[]>
  hasPlaced: Record<Player, boolean>
  passed: Record<Player, boolean>
  placedSquares: Record<Player, number>
  lastPieceId: Record<Player, string | null>
  winner: Player | 'draw' | null
  lastMove: { player: Player; pieceId: string; placedCells: Cell2D[] } | null
  moveCount: number
}

export function getStartAnchor(size: BoardSize, player: Player): Cell2D {
  if (size === 14) {
    return player === 'p1' ? { x: 4, y: 4 } : { x: 9, y: 9 }
  }
  return player === 'p1' ? { x: 0, y: 0 } : { x: 19, y: 19 }
}

export function createInitialState(size: BoardSize = 14): BlokusState {
  const board: (Player | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null),
  )
  const allIds = POLYOMINOES.map((p) => p.id)
  return {
    size,
    board,
    turn: 'p1',
    remaining: { p1: [...allIds], p2: [...allIds] },
    hasPlaced: { p1: false, p2: false },
    passed: { p1: false, p2: false },
    placedSquares: { p1: 0, p2: 0 },
    lastPieceId: { p1: null, p2: null },
    winner: null,
    lastMove: null,
    moveCount: 0,
  }
}

const ORTHO_DIRS: readonly Cell2D[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

const DIAG_DIRS: readonly Cell2D[] = [
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
]

function inBounds(size: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < size && y < size
}

function shapeKey(cells: readonly Cell2D[]): string {
  let minX = Infinity
  let minY = Infinity
  for (const c of cells) {
    if (c.x < minX) minX = c.x
    if (c.y < minY) minY = c.y
  }
  return cells
    .map((c) => `${c.x - minX},${c.y - minY}`)
    .sort()
    .join(';')
}

const ORIENTATION_KEYS: Readonly<Record<string, ReadonlySet<string>>> = Object.fromEntries(
  Object.entries(PIECE_ORIENTATIONS).map(([id, list]) => [id, new Set(list.map(shapeKey))]),
)

/** True when `cells` is a rotation/reflection of the given piece (any offset). */
export function isOrientationOf(pieceId: string, cells: readonly Cell2D[]): boolean {
  const known = PIECE_ORIENTATIONS[pieceId]
  if (!known) return false
  if (known.includes(cells)) return true // fast path for engine-generated shapes
  return ORIENTATION_KEYS[pieceId].has(shapeKey(cells))
}

export function validatePlacement(
  state: BlokusState,
  player: Player,
  pieceId: string,
  shapeCells: readonly Cell2D[],
  ox: number,
  oy: number,
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Oyun sona erdi.' }
  if (!state.remaining[player].includes(pieceId)) {
    return { ok: false, reason: 'Bu parça zaten kullanıldı.' }
  }
  if (!isOrientationOf(pieceId, shapeCells)) {
    return { ok: false, reason: 'Şekil bu parçaya ait değil.' }
  }

  const size = state.size
  const board = state.board
  let coversStart = false
  let touchesCorner = false
  const startAnchor = getStartAnchor(size, player)

  for (const c of shapeCells) {
    const x = ox + c.x
    const y = oy + c.y
    if (!inBounds(size, x, y)) {
      return { ok: false, reason: 'Parça tahta dışına taşıyor.' }
    }
    if (board[y][x] !== null) {
      return { ok: false, reason: 'Dolu bir kareyle çakışıyor.' }
    }
    if (x === startAnchor.x && y === startAnchor.y) {
      coversStart = true
    }

    if (state.hasPlaced[player]) {
      for (const d of ORTHO_DIRS) {
        const nx = x + d.x
        const ny = y + d.y
        if (inBounds(size, nx, ny) && board[ny][nx] === player) {
          return { ok: false, reason: 'Kendi taşına kenardan değemez!' }
        }
      }
      if (!touchesCorner) {
        for (const d of DIAG_DIRS) {
          const nx = x + d.x
          const ny = y + d.y
          if (inBounds(size, nx, ny) && board[ny][nx] === player) {
            touchesCorner = true
            break
          }
        }
      }
    }
  }

  if (!state.hasPlaced[player]) {
    if (!coversStart) {
      return { ok: false, reason: 'İlk hamle başlangıç yıldızını örtmelidir.' }
    }
    return { ok: true }
  }

  if (!touchesCorner) {
    return { ok: false, reason: 'Kendi taşına en az 1 köşeden değmelidir!' }
  }

  return { ok: true }
}

export function getCornerAnchors(state: BlokusState, player: Player): Cell2D[] {
  const size = state.size
  const board = state.board
  if (!state.hasPlaced[player]) {
    const s = getStartAnchor(size, player)
    return board[s.y][s.x] === null ? [s] : []
  }

  const anchors: Cell2D[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (board[y][x] !== null) continue
      let orthoOwn = false
      for (const d of ORTHO_DIRS) {
        const nx = x + d.x
        const ny = y + d.y
        if (inBounds(size, nx, ny) && board[ny][nx] === player) {
          orthoOwn = true
          break
        }
      }
      if (orthoOwn) continue
      let diagOwn = false
      for (const d of DIAG_DIRS) {
        const nx = x + d.x
        const ny = y + d.y
        if (inBounds(size, nx, ny) && board[ny][nx] === player) {
          diagOwn = true
          break
        }
      }
      if (diagOwn) anchors.push({ x, y })
    }
  }
  return anchors
}

export function hasAnyLegalMove(state: BlokusState, player: Player): boolean {
  const rem = state.remaining[player]
  if (rem.length === 0) return false
  const anchors = getCornerAnchors(state, player)
  if (anchors.length === 0) return false

  // Check smallest pieces first for fast positive detection
  const ordered = [...rem].reverse()
  for (const pieceId of ordered) {
    const orients = PIECE_ORIENTATIONS[pieceId]
    for (const anchor of anchors) {
      for (const orient of orients) {
        for (const c of orient) {
          const ox = anchor.x - c.x
          const oy = anchor.y - c.y
          if (validatePlacement(state, player, pieceId, orient, ox, oy).ok) {
            return true
          }
        }
      }
    }
  }
  return false
}

export function getFinalScore(state: BlokusState, player: Player): number {
  let score = state.placedSquares[player]
  if (state.remaining[player].length === 0) {
    score += 15
    if (state.lastPieceId[player] === 'M1') score += 5
  }
  return score
}

export function applyMove(state: BlokusState, move: BlokusMove): BlokusState {
  const player = state.turn
  const check = validatePlacement(state, player, move.pieceId, move.cells, move.ox, move.oy)
  if (!check.ok) return state

  const nextBoard = state.board.map((row) => [...row])
  const placedCells: Cell2D[] = []
  for (const c of move.cells) {
    const x = move.ox + c.x
    const y = move.oy + c.y
    nextBoard[y][x] = player
    placedCells.push({ x, y })
  }

  const nextRemaining: Record<Player, string[]> = {
    p1: player === 'p1' ? state.remaining.p1.filter((id) => id !== move.pieceId) : [...state.remaining.p1],
    p2: player === 'p2' ? state.remaining.p2.filter((id) => id !== move.pieceId) : [...state.remaining.p2],
  }

  const nextHasPlaced: Record<Player, boolean> = {
    ...state.hasPlaced,
    [player]: true,
  }

  const nextPlacedSquares: Record<Player, number> = {
    ...state.placedSquares,
    [player]: state.placedSquares[player] + move.cells.length,
  }

  const nextLastPiece: Record<Player, string | null> = {
    ...state.lastPieceId,
    [player]: move.pieceId,
  }

  const tempState: BlokusState = {
    ...state,
    board: nextBoard,
    remaining: nextRemaining,
    hasPlaced: nextHasPlaced,
    placedSquares: nextPlacedSquares,
    lastPieceId: nextLastPiece,
    passed: { ...state.passed },
    winner: null,
    lastMove: { player, pieceId: move.pieceId, placedCells },
    moveCount: state.moveCount + 1,
  }

  const opp: Player = player === 'p1' ? 'p2' : 'p1'
  const oppCanMove = !tempState.passed[opp] && hasAnyLegalMove(tempState, opp)
  const selfCanMove = hasAnyLegalMove(tempState, player)

  const nextPassed: Record<Player, boolean> = {
    p1: tempState.passed.p1,
    p2: tempState.passed.p2,
  }
  if (!oppCanMove) nextPassed[opp] = true
  if (!selfCanMove) nextPassed[player] = true

  let nextTurn: Player = opp
  let winner: Player | 'draw' | null = null

  if (!oppCanMove && !selfCanMove) {
    const s1 = getFinalScore(tempState, 'p1')
    const s2 = getFinalScore(tempState, 'p2')
    if (s1 > s2) winner = 'p1'
    else if (s2 > s1) winner = 'p2'
    else winner = 'draw'
  } else if (!oppCanMove) {
    nextTurn = player
  } else {
    nextTurn = opp
  }

  return {
    ...tempState,
    turn: nextTurn,
    passed: nextPassed,
    winner,
  }
}

export function chooseBotMove(state: BlokusState, difficulty: Difficulty): BlokusMove | null {
  if (state.winner !== null) return null
  const player = state.turn
  const opp: Player = player === 'p1' ? 'p2' : 'p1'
  const anchors = getCornerAnchors(state, player)
  if (anchors.length === 0) return null

  const oppAnchors = getCornerAnchors(state, opp)
  const oppAnchorsSet = new Set(oppAnchors.map((a) => `${a.x},${a.y}`))
  const center = (state.size - 1) / 2
  const orderedAnchors = [...anchors].sort((a, b) => {
    const distScore = (pt: { x: number; y: number }) => {
      let minOpp = 99
      for (const oa of oppAnchors) {
        const d = Math.abs(pt.x - oa.x) + Math.abs(pt.y - oa.y)
        if (d < minOpp) minOpp = d
      }
      const cd = Math.abs(pt.x - center) + Math.abs(pt.y - center)
      return minOpp * 1.4 + cd * 0.6
    }
    return distScore(a) - distScore(b)
  })

  const seen = new Set<string>()
  const candidates: { move: BlokusMove; score: number }[] = []

  // Prioritize larger pieces first; distribute evaluation budget across remaining pieces
  const rem = state.remaining[player]
  const maxEval = difficulty === 'kolay' ? 160 : difficulty === 'orta' ? 420 : 900
  const perPieceCap = Math.max(8, Math.ceil(maxEval / Math.max(1, rem.length)))
  let evaluated = 0

  for (const pieceId of rem) {
    const orients = PIECE_ORIENTATIONS[pieceId]
    const pieceSize = POLYOMINO_MAP[pieceId].size
    let pieceEvaluated = 0

    for (const anchor of orderedAnchors) {
      for (let oi = 0; oi < orients.length; oi++) {
        const orient = orients[oi]
        for (const c of orient) {
          const ox = anchor.x - c.x
          const oy = anchor.y - c.y
          const key = `${pieceId}:${oi}:${ox},${oy}`
          if (seen.has(key)) continue
          seen.add(key)

          if (!validatePlacement(state, player, pieceId, orient, ox, oy).ok) continue

          // Score placement heuristically
          let score = pieceSize * 15
          let blockedOpp = 0
          let centerSum = 0
          const placedSet = new Set<string>()
          for (const pc of orient) {
            const px = ox + pc.x
            const py = oy + pc.y
            placedSet.add(`${px},${py}`)
            if (oppAnchorsSet.has(`${px},${py}`)) blockedOpp++
            const dist = Math.abs(px - center) + Math.abs(py - center)
            centerSum += Math.max(0, state.size - dist)
          }

          // Count new diagonal corners opened by this placement
          const newCorners = new Set<string>()
          for (const pc of orient) {
            const px = ox + pc.x
            const py = oy + pc.y
            for (const d of DIAG_DIRS) {
              const nx = px + d.x
              const ny = py + d.y
              const nk = `${nx},${ny}`
              if (
                inBounds(state.size, nx, ny) &&
                state.board[ny][nx] === null &&
                !placedSet.has(nk)
              ) {
                let adjOwn = false
                for (const od of ORTHO_DIRS) {
                  const ax = nx + od.x
                  const ay = ny + od.y
                  if (
                    inBounds(state.size, ax, ay) &&
                    (state.board[ay][ax] === player || placedSet.has(`${ax},${ay}`))
                  ) {
                    adjOwn = true
                    break
                  }
                }
                if (!adjOwn) newCorners.add(nk)
              }
            }
          }

          score += newCorners.size * 3.4
          score += blockedOpp * 6.5
          score += (centerSum / pieceSize) * (state.moveCount < 12 ? 1.4 : 0.4)

          candidates.push({ move: { pieceId, cells: orient, ox, oy }, score })
          evaluated++
          pieceEvaluated++
          if (pieceEvaluated >= perPieceCap || evaluated >= maxEval) break
        }
        if (pieceEvaluated >= perPieceCap || evaluated >= maxEval) break
      }
      if (pieceEvaluated >= perPieceCap || evaluated >= maxEval) break
    }
    if (evaluated >= maxEval && candidates.length > 0) break
  }

  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.score - a.score)

  if (difficulty === 'kolay') {
    const pool = candidates.slice(0, Math.min(8, candidates.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }
  if (difficulty === 'orta') {
    const pool = candidates.slice(0, Math.min(3, candidates.length))
    return pool[Math.floor(Math.random() * pool.length)].move
  }

  const best = candidates[0].score
  const top = candidates.filter((c) => c.score >= best - 0.5)
  return top[Math.floor(Math.random() * top.length)].move
}
