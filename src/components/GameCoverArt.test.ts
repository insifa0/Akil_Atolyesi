import { describe, expect, it } from 'vitest'
import { GAME_CATALOG } from '../core/catalog'
import { COVER_GAME_IDS } from './GameCoverArt'

describe('GameCoverArt', () => {
  it('covers all games in GAME_CATALOG without duplicates', () => {
    expect(GAME_CATALOG).toHaveLength(38)
    expect(COVER_GAME_IDS).toHaveLength(38)

    const coverSet = new Set(COVER_GAME_IDS)
    expect(coverSet.size).toBe(GAME_CATALOG.length)

    for (const game of GAME_CATALOG) {
      expect(coverSet.has(game.id)).toBe(true)
    }
  })
})
