import { mulberry32, seededShuffle } from '../../core/daily'

export type CupId = 'coral' | 'amber' | 'sky' | 'jade' | 'rose'
export type CardOrientation = 'horizontal' | 'vertical'
export type CardTheme = 'lanterns' | 'books' | 'birds' | 'tower' | 'totem' | 'stack'

export interface CupMeta {
  id: CupId
  name: string
  hex: string
  stroke: string
  patternId: string
  symbol: string
}

export const CUPS: readonly CupMeta[] = [
  { id: 'coral', name: 'Mercan', hex: '#DB6858', stroke: '#6E251B', patternId: 'pat-coral', symbol: '◆' },
  { id: 'amber', name: 'Kehribar', hex: '#E69F00', stroke: '#754F00', patternId: 'pat-amber', symbol: '▲' },
  { id: 'sky', name: 'Gök', hex: '#56B4E9', stroke: '#19547A', patternId: 'pat-sky', symbol: '■' },
  { id: 'jade', name: 'Yeşim', hex: '#009E73', stroke: '#004D38', patternId: 'pat-jade', symbol: '★' },
  { id: 'rose', name: 'Gül', hex: '#CC79A7', stroke: '#6B2C50', patternId: 'pat-rose', symbol: '✚' },
]

export const CUP_MAP: Record<CupId, CupMeta> = {
  coral: CUPS[0],
  amber: CUPS[1],
  sky: CUPS[2],
  jade: CUPS[3],
  rose: CUPS[4],
}

export interface CupTaskCard {
  roundIndex: number
  orientation: CardOrientation
  theme: CardTheme
  /**
   * Canonical sequence of 5 distinct cups:
   * - horizontal: index 0 = leftmost -> index 4 = rightmost
   * - vertical:   index 0 = bottom   -> index 4 = top
   */
  order: CupId[]
  /** Indices hidden after 3s when Memory Mode is active (2 or 3 slots) */
  memoryHiddenIndices: number[]
}

const HORIZONTAL_THEMES: readonly CardTheme[] = ['lanterns', 'books', 'birds']
const VERTICAL_THEMES: readonly CardTheme[] = ['tower', 'totem', 'stack']

export function generateCupTaskCard(baseSeed: number, roundIndex: number): CupTaskCard {
  const rng = mulberry32((baseSeed ^ Math.imul(roundIndex + 31, 1597334677)) >>> 0)
  const orientation: CardOrientation = rng() < 0.5 ? 'horizontal' : 'vertical'
  const themes = orientation === 'horizontal' ? HORIZONTAL_THEMES : VERTICAL_THEMES
  const theme = themes[Math.floor(rng() * themes.length)]
  const order = seededShuffle(
    CUPS.map((c) => c.id),
    rng,
  )

  const hideCount = roundIndex >= 4 ? 3 : 2
  const memoryHiddenIndices = seededShuffle([0, 1, 2, 3, 4], rng)
    .slice(0, hideCount)
    .sort((a, b) => a - b)

  return {
    roundIndex,
    orientation,
    theme,
    order,
    memoryHiddenIndices,
  }
}

export function validateCupArrangement(
  slots: readonly (CupId | null)[],
  target: readonly CupId[],
): { valid: boolean; matchedCount: number } {
  if (slots.length !== target.length) return { valid: false, matchedCount: 0 }
  let matchedCount = 0
  for (let i = 0; i < target.length; i++) {
    if (slots[i] === target[i]) matchedCount++
  }
  return { valid: matchedCount === target.length, matchedCount }
}

export function calculateCupScore(streak: number, memoryMode: boolean): number {
  const base = memoryMode ? 22 : 15
  const bonus = Math.min(25, streak * 4)
  return base + bonus
}
