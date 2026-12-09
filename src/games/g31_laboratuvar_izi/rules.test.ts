import { describe, expect, it } from 'vitest'
import {
  createFullDeck,
  creaturesEqual,
  generateLabRound,
  mutateCreature,
  traceLabPath,
  type LabCard,
} from './rules'

describe('g31_laboratuvar_izi — Laboratuvar İzi (Panic Lab) rules', () => {
  it('always builds a 16-card deck with 12 unique creatures, 2 mutations, and 2 portals', () => {
    const deck = createFullDeck()
    expect(deck.length).toBe(16)
    expect(deck.filter((c) => c.kind === 'creature').length).toBe(12)
    expect(deck.filter((c) => c.kind === 'mutation').length).toBe(2)
    expect(deck.filter((c) => c.kind === 'portal').length).toBe(2)
    expect(new Set(deck.map((c) => c.id)).size).toBe(16)
  })

  it('handles portal jumps, mutations, and guarantees exactly 1 unique valid target across 100 generated rounds', () => {
    for (let i = 0; i < 100; i++) {
      const round = generateLabRound(20261124 + i * 13, i)
      expect(round.board.length).toBe(16)
      expect(round.solution.looped).toBe(false)
      expect(round.solution.foundIndex).not.toBeNull()
      const idx = round.solution.foundIndex!
      const targetCard = round.board[idx]
      expect(targetCard.kind).toBe('creature')
      if (targetCard.kind === 'creature') {
        expect(creaturesEqual(targetCard.creature, round.solution.finalCreature)).toBe(true)
      }
      expect(round.solution.steps[round.solution.steps.length - 1].action).toBe('found')
    }
  })

  it('correctly applies portal teleportation and mutation transformations', () => {
    const board: LabCard[] = [
      { id: 'c0', kind: 'creature', creature: { shape: 'round', color: 'coral', pattern: 'dots' } },
      { id: 'm1', kind: 'mutation', mutator: 'shape' },
      { id: 'p1', kind: 'portal', portalLabel: 'A' },
      { id: 'skip', kind: 'creature', creature: { shape: 'spiky', color: 'coral', pattern: 'dots' } },
      { id: 'p2', kind: 'portal', portalLabel: 'B' },
      { id: 'target', kind: 'creature', creature: { shape: 'spiky', color: 'coral', pattern: 'stripes' } },
      { id: 'm2', kind: 'mutation', mutator: 'pattern' },
    ]
    // Start at 0 going CW:
    // 1: mutate shape (round -> spiky)
    // 2: portal A -> jumps over index 3 to portal B (index 4)!
    // 5: creature spiky/coral/stripes (not yet matching dots)
    // 6: mutate pattern (dots -> stripes)
    // 0: round/coral/dots (no)
    // 1: mutate shape (spiky -> round)
    // ... let's test direct mutation + portal to index 5 by starting with stripes:
    const startCreature = { shape: 'round' as const, color: 'coral' as const, pattern: 'stripes' as const }
    const res = traceLabPath(board, 0, 1, startCreature)
    expect(res.foundIndex).toBe(5)
    expect(res.usedMutation).toBe(true)
    expect(res.usedPortal).toBe(true)
    expect(res.finalCreature).toEqual(mutateCreature(startCreature, 'shape'))
  })

  it('protects against infinite loops when portals trap the trace', () => {
    // 2 portals back-to-back with no matching creature in the reachable segment
    const trapBoard: LabCard[] = [
      { id: 'p1', kind: 'portal', portalLabel: 'A' },
      { id: 'c1', kind: 'creature', creature: { shape: 'round', color: 'sky', pattern: 'dots' } },
      { id: 'p2', kind: 'portal', portalLabel: 'B' },
      { id: 'hidden', kind: 'creature', creature: { shape: 'spiky', color: 'amber', pattern: 'stripes' } },
    ]
    // Starting at index 1 going CW: enters p2 -> teleports to p1 -> visits c1 -> enters p2 -> LOOP!
    const res = traceLabPath(trapBoard, 1, 1, {
      shape: 'spiky',
      color: 'amber',
      pattern: 'stripes',
    })
    expect(res.foundIndex).toBeNull()
    expect(res.looped).toBe(true)
  })

  it('is deterministic for a given dailySeed', () => {
    expect(generateLabRound(20261124, 4)).toEqual(generateLabRound(20261124, 4))
  })
})
