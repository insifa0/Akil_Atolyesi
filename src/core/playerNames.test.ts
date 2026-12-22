import { describe, expect, it } from 'vitest'
import { getPlayerNames } from './playerNames'

const DEFAULTS = { p1: 'Fildişi', p2: 'Mercan', bot: 'Bot' }

describe('getPlayerNames', () => {
  it('returns default labels when teacher mode is off', () => {
    expect(
      getPlayerNames(
        { teacherMode: false, teacherP1Name: 'Aslanlar', teacherP2Name: 'Kartallar' },
        false,
        DEFAULTS,
      ),
    ).toEqual({ p1: 'Fildişi', p2: 'Mercan' })
  })

  it('applies trimmed custom names in 2-player mode when teacher mode is on', () => {
    expect(
      getPlayerNames(
        { teacherMode: true, teacherP1Name: '  Aslanlar ', teacherP2Name: ' Kartallar  ' },
        false,
        DEFAULTS,
      ),
    ).toEqual({ p1: 'Aslanlar', p2: 'Kartallar' })
  })

  it('falls back to defaults when teacher names are blank/whitespace', () => {
    expect(
      getPlayerNames(
        { teacherMode: true, teacherP1Name: '   ', teacherP2Name: '' },
        false,
        DEFAULTS,
      ),
    ).toEqual({ p1: 'Fildişi', p2: 'Mercan' })
  })

  it('keeps the bot label for Player 2 in bot mode even when teacher mode is on', () => {
    expect(
      getPlayerNames(
        { teacherMode: true, teacherP1Name: 'Aslanlar', teacherP2Name: 'Kartallar' },
        true,
        { p1: 'Fildişi', p2: 'Mercan', bot: 'Bilgisayar' },
      ),
    ).toEqual({ p1: 'Aslanlar', p2: 'Bilgisayar' })
  })
})
