import { describe, expect, it } from 'vitest'
import { getBotTurnDelay } from './useBotTurn'

describe('core hooks helpers', () => {
  it('computes standard bot turn delays for default, teacher, and reduced motion modes', () => {
    expect(getBotTurnDelay(false, false)).toBe(850)
    expect(getBotTurnDelay(false, true)).toBe(1100)
    expect(getBotTurnDelay(true, false)).toBe(160)
    expect(getBotTurnDelay(true, true)).toBe(160)
    expect(getBotTurnDelay(false, true, 1250)).toBe(1250)
  })
})
