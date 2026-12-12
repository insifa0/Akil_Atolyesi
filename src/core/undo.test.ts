import { describe, expect, it } from 'vitest'
import { findUndoIndex } from './undo'

type S = { turn: 1 | 2; id: string }
const human = (s: S) => s.turn === 1

describe('findUndoIndex', () => {
  it('returns -1 for empty history', () => {
    expect(findUndoIndex<S>([], true, human)).toBe(-1)
    expect(findUndoIndex<S>([], false, human)).toBe(-1)
  })

  it('steps back once in pvp', () => {
    const h: S[] = [{ turn: 1, id: 'a' }, { turn: 2, id: 'b' }]
    expect(findUndoIndex(h, false, human)).toBe(1)
  })

  it('returns to the human turn after the bot wins (bot left as current player)', () => {
    // a: human moves -> b: bot moves and wins. Winning state is not in history.
    const h: S[] = [{ turn: 1, id: 'a' }, { turn: 2, id: 'b' }]
    expect(findUndoIndex(h, true, human)).toBe(0)
  })

  it('undoes only the human winning move when the human won', () => {
    const h: S[] = [{ turn: 1, id: 'a' }, { turn: 2, id: 'b' }, { turn: 1, id: 'c' }]
    expect(findUndoIndex(h, true, human)).toBe(2)
  })

  it('returns -1 when the human never had a turn (bot opened)', () => {
    const h: S[] = [{ turn: 2, id: 'a' }]
    expect(findUndoIndex(h, true, human)).toBe(-1)
  })
})
