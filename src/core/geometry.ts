// Shared Axial Hex Math, Polyomino D4 Transforms, and Non-Blocking Bot Helper

export interface Axial {
  q: number
  r: number
}

export const HEX_DIRS: readonly Axial[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

export function hexKey(q: number, r: number): string {
  return `${q},${r}`
}

export function parseHexKey(key: string): Axial {
  const [q, r] = key.split(',').map(Number)
  return { q, r }
}

export function hexDistance(a: Axial, b: Axial): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2
}

export function hexNeighbors(a: Axial): Axial[] {
  return HEX_DIRS.map((d) => ({ q: a.q + d.q, r: a.r + d.r }))
}

export function axialToPixelPointy(q: number, r: number, size: number): { x: number; y: number } {
  const x = size * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r)
  const y = size * (1.5 * r)
  return { x, y }
}

export function axialToPixelFlat(q: number, r: number, size: number): { x: number; y: number } {
  const x = size * (1.5 * q)
  const y = size * ((Math.sqrt(3) / 2) * q + Math.sqrt(3) * r)
  return { x, y }
}

export function hexPolygonPoints(cx: number, cy: number, size: number, pointy = true): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i++) {
    const angleDeg = 60 * i + (pointy ? -30 : 0)
    const rad = (Math.PI / 180) * angleDeg
    pts.push(`${(cx + size * Math.cos(rad)).toFixed(2)},${(cy + size * Math.sin(rad)).toFixed(2)}`)
  }
  return pts.join(' ')
}

export interface Cell2D {
  x: number
  y: number
}

export function normalizeCells(cells: readonly Cell2D[]): Cell2D[] {
  const minX = Math.min(...cells.map((c) => c.x))
  const minY = Math.min(...cells.map((c) => c.y))
  return cells
    .map((c) => ({ x: c.x - minX, y: c.y - minY }))
    .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x))
}

export function rotateCells90(cells: readonly Cell2D[]): Cell2D[] {
  return normalizeCells(cells.map((c) => ({ x: -c.y, y: c.x })))
}

export function flipCellsX(cells: readonly Cell2D[]): Cell2D[] {
  return normalizeCells(cells.map((c) => ({ x: -c.x, y: c.y })))
}

export function cellsSignature(cells: readonly Cell2D[]): string {
  return normalizeCells(cells)
    .map((c) => `${c.x},${c.y}`)
    .join(';')
}

export function allPolyominoOrientations(cells: readonly Cell2D[]): Cell2D[][] {
  const seen = new Set<string>()
  const result: Cell2D[][] = []
  let cur = normalizeCells(cells)
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      const sig = cellsSignature(cur)
      if (!seen.has(sig)) {
        seen.add(sig)
        result.push(cur)
      }
      cur = rotateCells90(cur)
    }
    cur = flipCellsX(cur)
  }
  return result
}

export function scheduleBotMove(fn: () => void, delayMs = 260): () => void {
  const id = window.setTimeout(fn, delayMs)
  return () => window.clearTimeout(id)
}
