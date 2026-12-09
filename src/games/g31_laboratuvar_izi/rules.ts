import { mulberry32, seededShuffle } from '../../core/daily'

export type CreatureShape = 'round' | 'spiky'
export type CreatureColor = 'coral' | 'sky' | 'amber'
export type CreaturePattern = 'dots' | 'stripes'
export type MutatorKind = 'shape' | 'pattern'
export type LabDirection = 1 | -1 // 1 = CW (saat yönü), -1 = CCW (saat yönü tersi)

export interface CreatureSpec {
  shape: CreatureShape
  color: CreatureColor
  pattern: CreaturePattern
}

export type LabCard =
  | { id: string; kind: 'creature'; creature: CreatureSpec }
  | { id: string; kind: 'mutation'; mutator: MutatorKind }
  | { id: string; kind: 'portal'; portalLabel: 'A' | 'B' }

export type TraceAction =
  | 'start'
  | 'move'
  | 'portal_enter'
  | 'portal_exit'
  | 'mutate'
  | 'found'

export interface TraceStep {
  index: number
  action: TraceAction
  creature: CreatureSpec
}

export interface TraceResult {
  foundIndex: number | null
  finalCreature: CreatureSpec
  steps: TraceStep[]
  looped: boolean
  usedPortal: boolean
  usedMutation: boolean
}

export interface LabRound {
  roundIndex: number
  board: LabCard[] // Always length 16
  startIndex: number
  direction: LabDirection
  initialTarget: CreatureSpec
  solution: TraceResult
}

export const ALL_CREATURE_SHAPES: readonly CreatureShape[] = ['round', 'spiky']
export const ALL_CREATURE_COLORS: readonly CreatureColor[] = ['coral', 'sky', 'amber']
export const ALL_CREATURE_PATTERNS: readonly CreaturePattern[] = ['dots', 'stripes']

export const CREATURE_COLOR_HEX: Record<CreatureColor, { fill: string; stroke: string; name: string }> = {
  coral: { fill: '#DB6858', stroke: '#7A271B', name: 'Mercan' },
  sky: { fill: '#56B4E9', stroke: '#19547A', name: 'Gök' },
  amber: { fill: '#E69F00', stroke: '#754F00', name: 'Kehribar' },
}

export function creatureKey(c: CreatureSpec): string {
  return `${c.shape}:${c.color}:${c.pattern}`
}

export function creaturesEqual(a: CreatureSpec, b: CreatureSpec): boolean {
  return a.shape === b.shape && a.color === b.color && a.pattern === b.pattern
}

export function mutateCreature(c: CreatureSpec, mutator: MutatorKind): CreatureSpec {
  if (mutator === 'shape') {
    return { ...c, shape: c.shape === 'round' ? 'spiky' : 'round' }
  }
  return { ...c, pattern: c.pattern === 'dots' ? 'stripes' : 'dots' }
}

export function createFullDeck(): LabCard[] {
  const cards: LabCard[] = []
  for (const shape of ALL_CREATURE_SHAPES) {
    for (const color of ALL_CREATURE_COLORS) {
      for (const pattern of ALL_CREATURE_PATTERNS) {
        cards.push({
          id: `c_${shape}_${color}_${pattern}`,
          kind: 'creature',
          creature: { shape, color, pattern },
        })
      }
    }
  }
  cards.push({ id: 'mut_shape', kind: 'mutation', mutator: 'shape' })
  cards.push({ id: 'mut_pattern', kind: 'mutation', mutator: 'pattern' })
  cards.push({ id: 'portal_a', kind: 'portal', portalLabel: 'A' })
  cards.push({ id: 'portal_b', kind: 'portal', portalLabel: 'B' })
  return cards
}

/**
 * Deterministic Panic Lab path solver with cycle/loop protection.
 * Starts at `startIndex` and advances step-by-step in `direction` (+1 CW, -1 CCW).
 */
export function traceLabPath(
  board: readonly LabCard[],
  startIndex: number,
  direction: LabDirection,
  initialTarget: CreatureSpec,
): TraceResult {
  const n = board.length
  let cur: CreatureSpec = { ...initialTarget }
  let pos = ((startIndex % n) + n) % n
  const steps: TraceStep[] = [{ index: pos, action: 'start', creature: { ...cur } }]
  const visited = new Set<string>()
  let usedPortal = false
  let usedMutation = false

  const maxSteps = n * 4
  for (let iter = 0; iter < maxSteps; iter++) {
    pos = (pos + direction + n) % n
    const stateKey = `${pos}|${creatureKey(cur)}`
    if (visited.has(stateKey)) {
      return {
        foundIndex: null,
        finalCreature: cur,
        steps,
        looped: true,
        usedPortal,
        usedMutation,
      }
    }
    visited.add(stateKey)

    const card = board[pos]
    if (card.kind === 'portal') {
      usedPortal = true
      steps.push({ index: pos, action: 'portal_enter', creature: { ...cur } })
      const otherIdx = board.findIndex((c, idx) => c.kind === 'portal' && idx !== pos)
      if (otherIdx === -1) {
        return {
          foundIndex: null,
          finalCreature: cur,
          steps,
          looped: true,
          usedPortal,
          usedMutation,
        }
      }
      pos = otherIdx
      steps.push({ index: pos, action: 'portal_exit', creature: { ...cur } })
      continue
    }

    if (card.kind === 'mutation') {
      usedMutation = true
      cur = mutateCreature(cur, card.mutator)
      steps.push({ index: pos, action: 'mutate', creature: { ...cur } })
      continue
    }

    // Creature card
    if (creaturesEqual(card.creature, cur)) {
      steps.push({ index: pos, action: 'found', creature: { ...cur } })
      return {
        foundIndex: pos,
        finalCreature: cur,
        steps,
        looped: false,
        usedPortal,
        usedMutation,
      }
    }

    steps.push({ index: pos, action: 'move', creature: { ...cur } })
  }

  return {
    foundIndex: null,
    finalCreature: cur,
    steps,
    looped: true,
    usedPortal,
    usedMutation,
  }
}

/** Perimeter grid coordinates (col, row) in a 5×5 layout for ring indices 0..15 clockwise */
export const RING_COORDS: readonly [number, number][] = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], // Top row (0..4)
  [4, 1], [4, 2], [4, 3],                 // Right col (5..7)
  [4, 4], [3, 4], [2, 4], [1, 4], [0, 4], // Bottom row (8..12)
  [0, 3], [0, 2], [0, 1],                 // Left col (13..15)
]

export function generateLabRound(baseSeed: number, roundIndex: number): LabRound {
  const rng = mulberry32((baseSeed ^ Math.imul(roundIndex + 97, 2654435761)) >>> 0)
  const allCreatures: CreatureSpec[] = []
  for (const shape of ALL_CREATURE_SHAPES) {
    for (const color of ALL_CREATURE_COLORS) {
      for (const pattern of ALL_CREATURE_PATTERNS) {
        allCreatures.push({ shape, color, pattern })
      }
    }
  }

  const baseDeck = createFullDeck()

  // Search for a rich, interesting solvable round (prefers portal/mutation involvement)
  let fallback: LabRound | null = null
  for (let attempt = 0; attempt < 60; attempt++) {
    const board = seededShuffle(baseDeck, rng)
    const startIndex = Math.floor(rng() * 16)
    const direction: LabDirection = rng() < 0.5 ? 1 : -1
    const initialTarget = allCreatures[Math.floor(rng() * allCreatures.length)]

    const solution = traceLabPath(board, startIndex, direction, initialTarget)
    if (solution.foundIndex === null || solution.looped) continue

    const candidate: LabRound = {
      roundIndex,
      board,
      startIndex,
      direction,
      initialTarget,
      solution,
    }

    if (!fallback) fallback = candidate

    // Prefer rounds with >= 4 steps and at least one portal or mutation
    if (
      solution.steps.length >= 4 &&
      (solution.usedPortal || solution.usedMutation) &&
      solution.foundIndex !== startIndex
    ) {
      return candidate
    }
  }

  if (fallback) return fallback

  // Deterministic guaranteed fallback (cannot happen in practice with 12 unique creatures, but safe)
  const board = createFullDeck()
  const target: CreatureSpec = { shape: 'spiky', color: 'amber', pattern: 'stripes' }
  const sol = traceLabPath(board, 0, 1, target)
  return {
    roundIndex,
    board,
    startIndex: 0,
    direction: 1,
    initialTarget: target,
    solution: sol,
  }
}
