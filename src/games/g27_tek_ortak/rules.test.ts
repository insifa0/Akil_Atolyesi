import { describe, expect, it } from 'vitest'
import {
  DOBBLE_SYMBOLS,
  createShuffledDobbleDeck,
  findCommonSymbols,
  generateProjectiveDeck,
  type ProjectiveOrder,
} from './rules'

describe('g27_tek_ortak — Finite Projective Plane PG(2, q) Dobble', () => {
  const cases: Array<{ q: ProjectiveOrder; cards: number; perCard: number }> = [
    { q: 3, cards: 13, perCard: 4 },
    { q: 5, cards: 31, perCard: 6 },
    { q: 7, cards: 57, perCard: 8 },
  ]

  for (const { q, cards, perCard } of cases) {
    it(`proves PG(2, ${q}) has ${cards} cards, ${perCard} symbols/card, and EVERY card pair intersects in EXACTLY 1 symbol`, () => {
      const deck = generateProjectiveDeck(q)
      expect(deck.length).toBe(cards)

      for (const card of deck) {
        expect(card.length).toBe(perCard)
        expect(new Set(card).size).toBe(perCard)
      }

      let pairsChecked = 0
      for (let i = 0; i < deck.length; i++) {
        for (let j = i + 1; j < deck.length; j++) {
          const common = findCommonSymbols(deck[i], deck[j])
          expect(common.length).toBe(1)
          pairsChecked++
        }
      }
      expect(pairsChecked).toBe((cards * (cards - 1)) / 2)
    })
  }

  it('provides 57 unique SVG symbols and deterministic daily decks', () => {
    expect(DOBBLE_SYMBOLS.length).toBe(57)
    expect(new Set(DOBBLE_SYMBOLS.map((s) => s.name)).size).toBe(57)

    const a = createShuffledDobbleDeck(7, 20261124)
    const b = createShuffledDobbleDeck(7, 20261124)
    expect(a).toEqual(b)
  })
})
