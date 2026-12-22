import { describe, expect, it } from 'vitest'
import {
  KOMI,
  applyPass,
  applyPlaceStone,
  calculateChineseScore,
  chooseBotMove,
  createInitialState,
  finalizeScoring,
  resumeFromScoring,
  toIdx,
  toggleDeadGroup,
  validatePlaceStone,
} from './rules'

describe('g11_go (Go 9×9)', () => {
  it('captures opponent group first even when played into 0-liberty pocket (capture-before-suicide)', () => {
    let state = createInitialState()
    // Surround (0,0) white stone with black at (0,1), then black captures by playing (1,0)
    // Wait: let's build a snapback/eye capture where black plays into 0 own liberties to capture a white stone
    // White at (0,1), (1,0) surrounded by Black at (0,2), (1,1), (2,0); White at (0,0) is empty -> actually:
    // Put White at (0,0), Black at (0,1). White is in atari with liberty (1,0).
    // Surround (1,0) with White at (2,0) and (1,1) so (1,0) has 0 own liberties for Black EXCEPT capturing White at (0,0)!
    state = applyPlaceStone(state, toIdx(0, 1)) // B
    state = applyPlaceStone(state, toIdx(0, 0)) // W
    state = applyPlaceStone(state, toIdx(8, 8)) // B filler
    state = applyPlaceStone(state, toIdx(2, 0)) // W
    state = applyPlaceStone(state, toIdx(8, 7)) // B filler
    state = applyPlaceStone(state, toIdx(1, 1)) // W

    // Now Black playing (1,0) has no adjacent empty points and no friendly neighbors,
    // yet it captures White at (0,0) -> MUST be legal!
    const check = validatePlaceStone(state, toIdx(1, 0), 1)
    expect(check.ok).toBe(true)
    expect(check.capturedCount).toBe(1)

    const next = applyPlaceStone(state, toIdx(1, 0))
    expect(next.board[toIdx(0, 0)]).toBe(0)
    expect(next.board[toIdx(1, 0)]).toBe(1)
    expect(next.captures[1]).toBe(1)
  })

  it('forbids suicide when no opponent stones are captured', () => {
    let state = createInitialState()
    // Black surrounds corner (0,0) at (0,1) and (1,0)
    state = applyPlaceStone(state, toIdx(0, 1)) // B
    state = applyPlaceStone(state, toIdx(4, 4)) // W
    state = applyPlaceStone(state, toIdx(1, 0)) // B

    // White trying to play (0,0) is suicide
    const check = validatePlaceStone(state, toIdx(0, 0), 2)
    expect(check.ok).toBe(false)
    expect(check.reason).toBe('suicide')
  })

  it('prevents immediate Ko recapture via history hash', () => {
    let state = createInitialState()
    // Build classic Ko shape around (2,2) and (2,3):
    // B at (1,2), (3,2), (2,1)
    // W at (1,3), (3,3), (2,4), (2,2)
    const moves: number[] = [
      toIdx(1, 2), // B
      toIdx(1, 3), // W
      toIdx(3, 2), // B
      toIdx(3, 3), // W
      toIdx(2, 1), // B
      toIdx(2, 4), // W
      toIdx(8, 8), // B filler
      toIdx(2, 2), // W in atari
    ]
    for (const m of moves) {
      state = applyPlaceStone(state, m)
    }

    // Black captures W at (2,2) by playing (2,3)
    state = applyPlaceStone(state, toIdx(2, 3))
    expect(state.board[toIdx(2, 2)]).toBe(0)
    expect(state.turn).toBe(2)

    // Immediate White recapture at (2,2) repeats previous board -> forbidden by Ko/Superko!
    const koCheck = validatePlaceStone(state, toIdx(2, 2), 2)
    expect(koCheck.ok).toBe(false)
    expect(koCheck.reason).toBe('ko')
  })

  it('enters scoring phase after double pass and calculates Chinese area score + 5.5 Komi with dead group toggle', () => {
    let state = createInitialState()
    // Black puts stones partitioning top-left corner (0,0)
    state = applyPlaceStone(state, toIdx(0, 1)) // B
    state = applyPlaceStone(state, toIdx(8, 8)) // W (will mark dead)
    state = applyPlaceStone(state, toIdx(1, 0)) // B

    // Double pass
    state = applyPass(state) // W passes
    expect(state.phase).toBe('playing')
    state = applyPass(state) // B passes
    expect(state.phase).toBe('scoring')

    // Mark W at (8,8) as dead -> whole board belongs to Black!
    state = toggleDeadGroup(state, toIdx(8, 8))
    const score = calculateChineseScore(state.board, state.deadIndices, KOMI)
    expect(score.blackStones).toBe(2)
    expect(score.blackTerritory).toBe(79)
    expect(score.blackTotal).toBe(81)
    expect(score.whiteTotal).toBe(KOMI)
    expect(score.winner).toBe(1)

    const finished = finalizeScoring(state)
    expect(finished.phase).toBe('finished')
    expect(finished.winner).toBe(1)
  })

  it('switches turn on the second pass so resumeFromScoring hands play to the opponent', () => {
    let state = createInitialState()
    state = applyPlaceStone(state, toIdx(4, 4)) // B plays, W turn
    expect(state.turn).toBe(2)
    state = applyPass(state) // W passes -> B turn
    expect(state.turn).toBe(1)
    state = applyPass(state) // B passes -> scoring, turn advances to W (2)
    expect(state.phase).toBe('scoring')
    expect(state.turn).toBe(2)

    const resumed = resumeFromScoring(state)
    expect(resumed.phase).toBe('playing')
    expect(resumed.consecutivePasses).toBe(0)
    expect(resumed.turn).toBe(2)
  })

  it('heuristic bot returns legal moves', () => {
    let state = createInitialState()
    state = applyPlaceStone(state, toIdx(4, 4)) // Black center
    const botMove = chooseBotMove(state, 'orta')
    expect(botMove).not.toBe('pass')
    if (botMove !== 'pass') {
      expect(validatePlaceStone(state, botMove, 2).ok).toBe(true)
    }
  })
})
