import { mulberry32, seededShuffle } from '../../core/daily'
import type { Difficulty } from '../../core/types'

export type SymbolShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'hex'
export type SymbolColor = 'coral' | 'amber' | 'sky' | 'jade' | 'rose'
export type SymbolCount = 1 | 2 | 3

export interface LookCell {
  id: number
  shape: SymbolShape
  color: SymbolColor
  count: SymbolCount
}

export type LookTaskKind =
  | 'exact_triple'
  | 'unique_shape'
  | 'unique_color'
  | 'color_and_count'
  | 'shape_and_count'
  | 'max_count_of_color'
  | 'not_color_shape'

export interface LookTask {
  kind: LookTaskKind
  prompt: string
  hintBadge: string
  shape?: SymbolShape
  color?: SymbolColor
  excludeColor?: SymbolColor
  count?: SymbolCount
}

export interface LookRound {
  roundIndex: number
  grid: LookCell[]
  task: LookTask
  answerIndex: number
}

export const ALL_SHAPES: readonly SymbolShape[] = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'star',
  'hex',
]

export const ALL_COLORS: readonly SymbolColor[] = [
  'coral',
  'amber',
  'sky',
  'jade',
  'rose',
]

export const ALL_COUNTS: readonly SymbolCount[] = [1, 2, 3]

export const SHAPE_LABELS: Record<SymbolShape, string> = {
  circle: 'Daire',
  square: 'Kare',
  triangle: 'Üçgen',
  diamond: 'Elmas',
  star: 'Yıldız',
  hex: 'Altıgen',
}

export const COLOR_META: Record<
  SymbolColor,
  { name: string; hex: string; stroke: string; patternId: string }
> = {
  coral: { name: 'Mercan', hex: '#DB6858', stroke: '#7A271B', patternId: 'pat-coral' },
  amber: { name: 'Kehribar', hex: '#E69F00', stroke: '#754F00', patternId: 'pat-amber' },
  sky: { name: 'Gök Mavisi', hex: '#56B4E9', stroke: '#19547A', patternId: 'pat-sky' },
  jade: { name: 'Yeşim', hex: '#009E73', stroke: '#004D38', patternId: 'pat-jade' },
  rose: { name: 'Gül', hex: '#CC79A7', stroke: '#6B2C50', patternId: 'pat-rose' },
}

export function findMatchingCells(grid: readonly LookCell[], task: LookTask): number[] {
  switch (task.kind) {
    case 'exact_triple':
      return grid
        .map((c, idx) =>
          c.shape === task.shape && c.color === task.color && c.count === task.count ? idx : -1,
        )
        .filter((idx) => idx >= 0)

    case 'unique_shape': {
      const counts = new Map<SymbolShape, number>()
      for (const c of grid) counts.set(c.shape, (counts.get(c.shape) ?? 0) + 1)
      return grid
        .map((c, idx) => (counts.get(c.shape) === 1 ? idx : -1))
        .filter((idx) => idx >= 0)
    }

    case 'unique_color': {
      const counts = new Map<SymbolColor, number>()
      for (const c of grid) counts.set(c.color, (counts.get(c.color) ?? 0) + 1)
      return grid
        .map((c, idx) => (counts.get(c.color) === 1 ? idx : -1))
        .filter((idx) => idx >= 0)
    }

    case 'color_and_count':
      return grid
        .map((c, idx) => (c.color === task.color && c.count === task.count ? idx : -1))
        .filter((idx) => idx >= 0)

    case 'shape_and_count':
      return grid
        .map((c, idx) => (c.shape === task.shape && c.count === task.count ? idx : -1))
        .filter((idx) => idx >= 0)

    case 'max_count_of_color': {
      let maxVal = 0
      for (const c of grid) {
        if (c.color === task.color && c.count > maxVal) maxVal = c.count
      }
      if (maxVal === 0) return []
      return grid
        .map((c, idx) => (c.color === task.color && c.count === maxVal ? idx : -1))
        .filter((idx) => idx >= 0)
    }

    case 'not_color_shape':
      return grid
        .map((c, idx) =>
          c.shape === task.shape && c.color !== task.excludeColor ? idx : -1,
        )
        .filter((idx) => idx >= 0)
  }
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]
}

function buildRoundForKind(
  kind: LookTaskKind,
  gridSize: number,
  rng: () => number,
): { grid: LookCell[]; task: LookTask } {
  const answerSlot = Math.floor(rng() * gridSize)
  const targetShape = pick(ALL_SHAPES, rng)
  const targetColor = pick(ALL_COLORS, rng)
  const targetCount = pick(ALL_COUNTS, rng)

  const otherShapes = ALL_SHAPES.filter((s) => s !== targetShape)
  const otherColors = ALL_COLORS.filter((c) => c !== targetColor)

  const cells: LookCell[] = []

  if (kind === 'exact_triple') {
    for (let i = 0; i < gridSize; i++) {
      if (i === answerSlot) {
        cells.push({ id: i, shape: targetShape, color: targetColor, count: targetCount })
      } else {
        // Make rich distractors sharing 1 or 2 traits, never all 3
        let s = pick(ALL_SHAPES, rng)
        let c = pick(ALL_COLORS, rng)
        let n = pick(ALL_COUNTS, rng)
        const mode = i % 3
        if (mode === 0) {
          s = targetShape
          c = targetColor
          n = pick(ALL_COUNTS.filter((v) => v !== targetCount), rng)
        } else if (mode === 1) {
          s = targetShape
          c = pick(otherColors, rng)
          n = targetCount
        } else if (s === targetShape && c === targetColor && n === targetCount) {
          s = pick(otherShapes, rng)
        }
        cells.push({ id: i, shape: s, color: c, count: n })
      }
    }
    return {
      grid: cells,
      task: {
        kind,
        shape: targetShape,
        color: targetColor,
        count: targetCount,
        prompt: `Tam ${targetCount} adet ${COLOR_META[targetColor].name} ${SHAPE_LABELS[targetShape]}`,
        hintBadge: `${targetCount}× ${COLOR_META[targetColor].name}`,
      },
    }
  }

  if (kind === 'unique_shape') {
    // Remaining gridSize - 1 cells must use shapes from otherShapes where EACH used shape appears >= 2 times
    const poolShapes = seededShuffle(otherShapes, rng).slice(0, Math.min(4, Math.floor((gridSize - 1) / 2)))
    const assignedShapes: SymbolShape[] = []
    for (const s of poolShapes) {
      assignedShapes.push(s, s)
    }
    while (assignedShapes.length < gridSize - 1) {
      assignedShapes.push(pick(poolShapes, rng))
    }
    const shuffled = seededShuffle(assignedShapes, rng)
    let k = 0
    for (let i = 0; i < gridSize; i++) {
      const shape = i === answerSlot ? targetShape : shuffled[k++]
      cells.push({
        id: i,
        shape,
        color: pick(ALL_COLORS, rng),
        count: pick(ALL_COUNTS, rng),
      })
    }
    return {
      grid: cells,
      task: {
        kind,
        prompt: 'Izgarada YALNIZCA 1 kez geçen şekli bul',
        hintBadge: 'Tekil Şekil',
      },
    }
  }

  if (kind === 'unique_color') {
    const poolColors = seededShuffle(otherColors, rng).slice(0, Math.min(4, Math.floor((gridSize - 1) / 2)))
    const assignedColors: SymbolColor[] = []
    for (const c of poolColors) {
      assignedColors.push(c, c)
    }
    while (assignedColors.length < gridSize - 1) {
      assignedColors.push(pick(poolColors, rng))
    }
    const shuffled = seededShuffle(assignedColors, rng)
    let k = 0
    for (let i = 0; i < gridSize; i++) {
      const color = i === answerSlot ? targetColor : shuffled[k++]
      cells.push({
        id: i,
        shape: pick(ALL_SHAPES, rng),
        color,
        count: pick(ALL_COUNTS, rng),
      })
    }
    return {
      grid: cells,
      task: {
        kind,
        prompt: 'Izgarada YALNIZCA 1 kartta geçen rengi bul',
        hintBadge: 'Tekil Renk',
      },
    }
  }

  if (kind === 'color_and_count') {
    const otherCounts = ALL_COUNTS.filter((v) => v !== targetCount)
    for (let i = 0; i < gridSize; i++) {
      if (i === answerSlot) {
        cells.push({ id: i, shape: pick(ALL_SHAPES, rng), color: targetColor, count: targetCount })
      } else {
        const useTargetColor = i % 3 === 0
        const color = useTargetColor ? targetColor : pick(otherColors, rng)
        const count = useTargetColor ? pick(otherCounts, rng) : pick(ALL_COUNTS, rng)
        cells.push({ id: i, shape: pick(ALL_SHAPES, rng), color, count })
      }
    }
    return {
      grid: cells,
      task: {
        kind,
        color: targetColor,
        count: targetCount,
        prompt: `İçinde tam ${targetCount} sembol olan ${COLOR_META[targetColor].name} kartı bul`,
        hintBadge: `${COLOR_META[targetColor].name} • ${targetCount}`,
      },
    }
  }

  if (kind === 'shape_and_count') {
    const otherCounts = ALL_COUNTS.filter((v) => v !== targetCount)
    for (let i = 0; i < gridSize; i++) {
      if (i === answerSlot) {
        cells.push({ id: i, shape: targetShape, color: pick(ALL_COLORS, rng), count: targetCount })
      } else {
        const useTargetShape = i % 3 === 0
        const shape = useTargetShape ? targetShape : pick(otherShapes, rng)
        const count = useTargetShape ? pick(otherCounts, rng) : pick(ALL_COUNTS, rng)
        cells.push({ id: i, shape, color: pick(ALL_COLORS, rng), count })
      }
    }
    return {
      grid: cells,
      task: {
        kind,
        shape: targetShape,
        count: targetCount,
        prompt: `Tam ${targetCount} adet ${SHAPE_LABELS[targetShape]} içeren kartı bul`,
        hintBadge: `${SHAPE_LABELS[targetShape]} • ${targetCount}`,
      },
    }
  }

  if (kind === 'max_count_of_color') {
    // Target has count 3 (or 2 while all other targetColor cells have strictly smaller count)
    const maxCount: SymbolCount = rng() > 0.35 ? 3 : 2
    const lowerCounts: SymbolCount[] = maxCount === 3 ? [1, 2] : [1]
    for (let i = 0; i < gridSize; i++) {
      if (i === answerSlot) {
        cells.push({ id: i, shape: pick(ALL_SHAPES, rng), color: targetColor, count: maxCount })
      } else if (i % 4 === 0) {
        cells.push({
          id: i,
          shape: pick(ALL_SHAPES, rng),
          color: targetColor,
          count: pick(lowerCounts, rng),
        })
      } else {
        cells.push({
          id: i,
          shape: pick(ALL_SHAPES, rng),
          color: pick(otherColors, rng),
          count: pick(ALL_COUNTS, rng),
        })
      }
    }
    return {
      grid: cells,
      task: {
        kind,
        color: targetColor,
        prompt: `En çok sembol içeren ${COLOR_META[targetColor].name} kartı bul`,
        hintBadge: `En Çok ${COLOR_META[targetColor].name}`,
      },
    }
  }

  // 'not_color_shape'
  const excludeColor = pick(otherColors, rng)
  for (let i = 0; i < gridSize; i++) {
    if (i === answerSlot) {
      cells.push({
        id: i,
        shape: targetShape,
        color: targetColor,
        count: pick(ALL_COUNTS, rng),
      })
    } else if (i % 3 === 0) {
      // Same shape, excluded color
      cells.push({
        id: i,
        shape: targetShape,
        color: excludeColor,
        count: pick(ALL_COUNTS, rng),
      })
    } else {
      cells.push({
        id: i,
        shape: pick(otherShapes, rng),
        color: pick(ALL_COLORS, rng),
        count: pick(ALL_COUNTS, rng),
      })
    }
  }
  return {
    grid: cells,
    task: {
      kind: 'not_color_shape',
      shape: targetShape,
      excludeColor,
      prompt: `${COLOR_META[excludeColor].name} OLMAYAN ${SHAPE_LABELS[targetShape]} kartını bul`,
      hintBadge: `¬${COLOR_META[excludeColor].name} ${SHAPE_LABELS[targetShape]}`,
    },
  }
}

export function generateLookRound(
  baseSeed: number,
  roundIndex: number,
  difficulty: Difficulty = 'orta',
): LookRound {
  const rng = mulberry32((baseSeed ^ Math.imul(roundIndex + 1, 2654435761)) >>> 0)
  const gridSize = difficulty === 'kolay' ? 9 : 12

  const easyKinds: readonly LookTaskKind[] = ['exact_triple', 'color_and_count', 'shape_and_count']
  const medKinds: readonly LookTaskKind[] = [
    'exact_triple',
    'color_and_count',
    'shape_and_count',
    'unique_shape',
    'unique_color',
  ]
  const hardKinds: readonly LookTaskKind[] = [
    'unique_shape',
    'unique_color',
    'max_count_of_color',
    'not_color_shape',
    'exact_triple',
    'color_and_count',
  ]

  const pool = difficulty === 'kolay' ? easyKinds : difficulty === 'orta' ? medKinds : hardKinds
  const kind = pool[(roundIndex + Math.floor(rng() * pool.length)) % pool.length]

  const { grid, task } = buildRoundForKind(kind, gridSize, rng)
  const matches = findMatchingCells(grid, task)
  if (matches.length !== 1) {
    // Fallback deterministic construction guaranteed to have 1 match
    const fallback = buildRoundForKind('exact_triple', gridSize, rng)
    const fbMatches = findMatchingCells(fallback.grid, fallback.task)
    return {
      roundIndex,
      grid: fallback.grid,
      task: fallback.task,
      answerIndex: fbMatches[0],
    }
  }

  return {
    roundIndex,
    grid,
    task,
    answerIndex: matches[0],
  }
}

export function calculateRoundScore(streak: number, responseMs: number): number {
  const speedBonus = Math.max(0, Math.round((4000 - Math.min(4000, responseMs)) / 250))
  const streakBonus = Math.min(20, streak * 3)
  return 10 + speedBonus + streakBonus
}
