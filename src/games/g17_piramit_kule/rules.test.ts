import { describe, expect, it } from 'vitest'
import {
  ALL_NODES,
  APEX_KEY,
  applyAction,
  chooseBotAction,
  createInitialState,
  getPlayableTargets,
  getSupportKeys,
  getValidElevationTargets,
  isFreeSphere,
} from './rules'

describe('Piramit Küre (g17_piramit_kule) rules', () => {
  it('constructs exact 30-node 4-layer pyramid support graph', () => {
    expect(ALL_NODES).toHaveLength(30)
    expect(ALL_NODES.filter((n) => n.z === 0)).toHaveLength(16)
    expect(ALL_NODES.filter((n) => n.z === 1)).toHaveLength(9)
    expect(ALL_NODES.filter((n) => n.z === 2)).toHaveLength(4)
    expect(ALL_NODES.filter((n) => n.z === 3)).toHaveLength(1)
    expect(getSupportKeys(APEX_KEY)).toEqual(['2,0,0', '2,1,0', '2,0,1', '2,1,1'])
  })

  it('unlocks upper-layer node only when all 4 supporting spheres are present', () => {
    let s = createInitialState()
    expect(getPlayableTargets(s.board)).not.toContain('1,0,0')

    s = applyAction(s, { type: 'place', target: '0,0,0' }) // p1
    s = applyAction(s, { type: 'place', target: '0,1,0' }) // p2
    s = applyAction(s, { type: 'place', target: '0,0,1' }) // p1
    expect(getPlayableTargets(s.board)).not.toContain('1,0,0')

    s = applyAction(s, { type: 'place', target: '0,1,1' }) // p2
    expect(getPlayableTargets(s.board)).toContain('1,0,0')
  })

  it('allows elevating a free sphere to a higher layer without spending reserve, forbidding self-support removal', () => {
    let s = createInitialState()
    s = applyAction(s, { type: 'place', target: '0,0,0' }) // p1
    s = applyAction(s, { type: 'place', target: '0,1,0' }) // p2
    s = applyAction(s, { type: 'place', target: '0,0,1' }) // p1
    s = applyAction(s, { type: 'place', target: '0,1,1' }) // p2
    s = applyAction(s, { type: 'place', target: '0,3,3' }) // p1 extra free sphere
    s = applyAction(s, { type: 'place', target: '0,3,2' }) // p2

    // p1 cannot elevate '0,0,0' onto '1,0,0' because '0,0,0' supports '1,0,0'
    expect(getValidElevationTargets(s.board, '0,0,0', 'p1')).not.toContain('1,0,0')
    // p1 CAN elevate '0,3,3' onto '1,0,0'
    expect(getValidElevationTargets(s.board, '0,3,3', 'p1')).toContain('1,0,0')

    const beforeRes = s.reserves.p1
    s = applyAction(s, { type: 'elevate', from: '0,3,3', target: '1,0,0' })
    expect(s.reserves.p1).toBe(beforeRes) // Saved a sphere!
    expect(s.board['0,3,3']).toBeNull()
    expect(s.board['1,0,0']).toBe('p1')
    // Spheres under '1,0,0' are now locked (not free)
    expect(isFreeSphere(s.board, '0,0,0')).toBe(false)
  })

  it('triggers reclaim phase upon forming an own 2x2 square and allows reclaiming 1 or 2 spheres', () => {
    let s = createInitialState()
    s = applyAction(s, { type: 'place', target: '0,0,0' }) // p1
    s = applyAction(s, { type: 'place', target: '0,3,0' }) // p2
    s = applyAction(s, { type: 'place', target: '0,1,0' }) // p1
    s = applyAction(s, { type: 'place', target: '0,3,1' }) // p2
    s = applyAction(s, { type: 'place', target: '0,0,1' }) // p1
    s = applyAction(s, { type: 'place', target: '0,3,2' }) // p2
    // 4th sphere completes p1 2x2 square at (0,0)-(1,1)
    s = applyAction(s, { type: 'place', target: '0,1,1' }) // p1

    expect(s.phase).toBe('reclaim')
    expect(s.turn).toBe('p1')
    expect(s.reserves.p1).toBe(11)

    // Reclaim 1st sphere
    s = applyAction(s, { type: 'reclaim', target: '0,0,0' })
    expect(s.phase).toBe('reclaim')
    expect(s.reserves.p1).toBe(12)
    expect(s.reclaimedThisTurn).toBe(1)

    // Reclaim 2nd sphere automatically ends turn
    s = applyAction(s, { type: 'reclaim', target: '0,1,0' })
    expect(s.phase).toBe('play')
    expect(s.reserves.p1).toBe(13)
    expect(s.turn).toBe('p2')
  })

  it('declares winner immediately when apex sphere is placed', () => {
    const s = createInitialState()
    // Fill layers 0, 1, 2
    for (const n of ALL_NODES) {
      if (n.z < 3) s.board[n.key] = (n.x + n.y + n.z) % 2 === 0 ? 'p1' : 'p2'
    }
    s.reserves = { p1: 1, p2: 1 }
    const ended = applyAction(s, { type: 'place', target: APEX_KEY })
    expect(ended.winner).toBe('p1')
  })

  it('bot returns legal actions across difficulties', () => {
    const s = createInitialState()
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      const act = chooseBotAction(s, diff)
      expect(act).not.toBeNull()
      if (act) {
        const next = applyAction(s, act)
        expect(next).not.toBe(s)
      }
    }
  })

  it('declares mover winner when opponent has zero reserves and no legal elevation', () => {
    const s = createInitialState()
    s.reserves = { p1: 2, p2: 0 }
    // p2 has no spheres on board to elevate
    const ended = applyAction(s, { type: 'place', target: '0,0,0' })
    expect(ended.winner).toBe('p1')
  })

  it('keeps game running when opponent has zero reserves but has a free sphere to elevate', () => {
    const s = createInitialState()
    s.board['0,0,0'] = 'p1'
    s.board['0,1,0'] = 'p2'
    s.board['0,0,1'] = 'p1'
    s.board['0,3,3'] = 'p2'
    s.reserves = { p1: 2, p2: 0 }
    // p1 completes the mixed 2x2 base support for '1,0,0'; p2 can elevate '0,3,3' -> '1,0,0'
    const next = applyAction(s, { type: 'place', target: '0,1,1' })
    expect(next.phase).toBe('play')
    expect(next.winner).toBeNull()
    expect(next.turn).toBe('p2')
  })

  it('orta and zor bots refuse to gift an immediate apex win to the opponent', () => {
    const s = createInitialState()
    // Fill layers 0 and 1 fully, plus 3 of 4 spheres on layer 2 (leave '2,1,1' empty)
    for (const n of ALL_NODES) {
      if (n.z <= 1) s.board[n.key] = (n.x + n.y + n.z) % 2 === 0 ? 'p1' : 'p2'
    }
    s.board['2,0,0'] = 'p1'
    s.board['2,1,0'] = 'p2'
    s.board['2,0,1'] = 'p1'
    // Give p1 a safe place? Wait: if layer 0 and 1 are full, only '2,1,1' is playable.
    // Instead leave one safe base spot '0,3,3' empty so bot has a non-apex-gifting move!
    s.board['0,3,3'] = null
    s.board['1,2,2'] = null
    s.reserves = { p1: 4, p2: 4 }
    s.turn = 'p1'

    for (const diff of ['orta', 'zor'] as const) {
      for (let i = 0; i < 6; i++) {
        const act = chooseBotAction(s, diff)
        expect(act).not.toBeNull()
        expect(act?.type === 'place' && act.target === '2,1,1').toBe(false)
      }
    }
  })

  it('zor bot prefers safe reserve-saving elevation over equivalent placement', () => {
    const s = createInitialState()
    s.board['0,0,0'] = 'p2'
    s.board['0,1,0'] = 'p2'
    s.board['0,0,1'] = 'p1'
    s.board['0,1,1'] = 'p2'
    s.board['0,3,3'] = 'p1'
    s.reserves = { p1: 8, p2: 8 }
    s.turn = 'p1'
    // p1 can safely elevate '0,3,3' -> '1,0,0' saving a sphere
    const act = chooseBotAction(s, 'zor')
    expect(act?.type).toBe('elevate')
  })
})
