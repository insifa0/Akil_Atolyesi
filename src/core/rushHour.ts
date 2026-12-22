export const GRID_SIZE = 6
export const EXIT_ROW = 2

export type Axis = 'h' | 'v'

export interface SlidingPiece {
  axis: Axis
  len: 2 | 3
  x: number
  y: number
}

export interface PieceRect {
  x: number
  y: number
  w: number
  h: number
}

export interface SlidingMove {
  pieceIndex: number
  toPos: number
}

export interface SlidingSolveResult {
  solvable: boolean
  minMoves: number
  moves: SlidingMove[]
}

export function getInitialPiecePositions(pieces: readonly SlidingPiece[]): number[] {
  return pieces.map((p) => (p.axis === 'h' ? p.x : p.y))
}

export function getPieceRect(piece: SlidingPiece, pos: number): PieceRect {
  if (piece.axis === 'h') {
    return { x: pos, y: piece.y, w: piece.len, h: 1 }
  }
  return { x: piece.x, y: pos, w: 1, h: piece.len }
}

export function buildOccupancyFlat(
  pieces: readonly SlidingPiece[],
  positions: readonly number[],
  out?: Int8Array,
  gridSize: number = GRID_SIZE,
): Int8Array {
  const grid = out && out.length === gridSize * gridSize ? out : new Int8Array(gridSize * gridSize)
  grid.fill(-1)
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]
    const pos = positions[i]
    if (p.axis === 'h') {
      const rowOffset = p.y * gridSize
      for (let d = 0; d < p.len; d++) {
        grid[rowOffset + pos + d] = i
      }
    } else {
      for (let d = 0; d < p.len; d++) {
        grid[(pos + d) * gridSize + p.x] = i
      }
    }
  }
  return grid
}

export function getValidSlideRange(
  pieces: readonly SlidingPiece[],
  positions: readonly number[],
  pieceIndex: number,
  gridSize: number = GRID_SIZE,
): { min: number; max: number } {
  const p = pieces[pieceIndex]
  const cur = positions[pieceIndex]
  const grid = buildOccupancyFlat(pieces, positions, undefined, gridSize)

  let min = cur
  while (min > 0) {
    const checkX = p.axis === 'h' ? min - 1 : p.x
    const checkY = p.axis === 'h' ? p.y : min - 1
    if (grid[checkY * gridSize + checkX] !== -1) break
    min--
  }

  let max = cur
  while (max + p.len < gridSize) {
    const checkX = p.axis === 'h' ? max + p.len : p.x
    const checkY = p.axis === 'h' ? p.y : max + p.len
    if (grid[checkY * gridSize + checkX] !== -1) break
    max++
  }

  return { min, max }
}

export function applySlideMove(
  pieces: readonly SlidingPiece[],
  positions: readonly number[],
  pieceIndex: number,
  toPos: number,
  gridSize: number = GRID_SIZE,
): number[] | null {
  if (pieceIndex < 0 || pieceIndex >= pieces.length) return null
  if (toPos === positions[pieceIndex]) return null
  const range = getValidSlideRange(pieces, positions, pieceIndex, gridSize)
  if (toPos < range.min || toPos > range.max) return null
  const next = positions.slice()
  next[pieceIndex] = toPos
  return next
}

export function isTargetAtExit(
  pieces: readonly SlidingPiece[],
  positions: readonly number[],
  targetIndex: number,
  gridSize: number = GRID_SIZE,
): boolean {
  if (targetIndex < 0 || targetIndex >= pieces.length) return false
  const target = pieces[targetIndex]
  return positions[targetIndex] + target.len === gridSize
}

function encodePositionsCompact(positions: readonly number[]): string {
  let key = ''
  for (let i = 0; i < positions.length; i++) {
    key += String.fromCharCode(48 + positions[i])
  }
  return key
}

export function solveSlidingBfs(
  pieces: readonly SlidingPiece[],
  startPositions: readonly number[],
  isGoal: (positions: readonly number[]) => boolean,
  options?: { maxStates?: number; gridSize?: number },
): SlidingSolveResult {
  const maxStates = options?.maxStates ?? 120000
  const gridSize = options?.gridSize ?? GRID_SIZE

  if (isGoal(startPositions)) {
    return { solvable: true, minMoves: 0, moves: [] }
  }

  const startKey = encodePositionsCompact(startPositions)
  const visited = new Set<string>([startKey])
  const queuePos: number[][] = [startPositions.slice()]
  const parents: number[] = [-1]
  const movePiece: number[] = [-1]
  const moveTo: number[] = [-1]
  const gridBuf = new Int8Array(gridSize * gridSize)

  const reconstruct = (idx: number): SlidingMove[] => {
    const path: SlidingMove[] = []
    let cur = idx
    while (parents[cur] !== -1) {
      path.push({ pieceIndex: movePiece[cur], toPos: moveTo[cur] })
      cur = parents[cur]
    }
    path.reverse()
    return path
  }

  let head = 0
  while (head < queuePos.length) {
    if (visited.size > maxStates) {
      return { solvable: false, minMoves: -1, moves: [] }
    }
    const curPos = queuePos[head]
    buildOccupancyFlat(pieces, curPos, gridBuf, gridSize)

    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i]
      const orig = curPos[i]

      let min = orig
      while (min > 0) {
        const cx = p.axis === 'h' ? min - 1 : p.x
        const cy = p.axis === 'h' ? p.y : min - 1
        if (gridBuf[cy * gridSize + cx] !== -1) break
        min--
      }

      let max = orig
      while (max + p.len < gridSize) {
        const cx = p.axis === 'h' ? max + p.len : p.x
        const cy = p.axis === 'h' ? p.y : max + p.len
        if (gridBuf[cy * gridSize + cx] !== -1) break
        max++
      }

      for (let to = min; to <= max; to++) {
        if (to === orig) continue
        const nextPos = curPos.slice()
        nextPos[i] = to
        const key = encodePositionsCompact(nextPos)
        if (visited.has(key)) continue
        visited.add(key)

        const newIdx = queuePos.length
        queuePos.push(nextPos)
        parents.push(head)
        movePiece.push(i)
        moveTo.push(to)

        if (isGoal(nextPos)) {
          const moves = reconstruct(newIdx)
          return { solvable: true, minMoves: moves.length, moves }
        }
      }
    }
    head++
  }

  return { solvable: false, minMoves: -1, moves: [] }
}
