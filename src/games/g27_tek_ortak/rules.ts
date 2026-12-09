import { mulberry32, seededShuffle } from '../../core/daily'
import type { Difficulty } from '../../core/types'

export type ProjectiveOrder = 3 | 5 | 7

export interface SymbolPlacement {
  symbolId: number
  x: number // viewBox 0..200
  y: number
  scale: number
  rotation: number // degrees
}

export interface DobbleCard {
  cardId: number
  symbols: number[]
  placements: SymbolPlacement[]
}

export interface DobbleSymbolMeta {
  id: number
  name: string
  color: string
  accent: string
}

const PALETTE: readonly [string, string][] = [
  ['#DB6858', '#7A271B'], // Mercan
  ['#E69F00', '#754F00'], // Kehribar
  ['#2A87BE', '#144B6E'], // Gök
  ['#009E73', '#004D38'], // Yeşim
  ['#B85990', '#632549'], // Gül
  ['#4A5D8F', '#202B48'], // Çivit
  ['#C87A2B', '#683A0B'], // Bakır
  ['#2D7E7E', '#124040'], // Turkuaz
]

const SYMBOL_NAMES: readonly string[] = [
  'Güneş', 'Hilal', 'Yıldız', 'Şimşek', 'Kalp', 'Elmas', 'Çapa', 'Yaprak', 'Taç', 'Şemsiye',
  'Anahtar', 'Çan', 'Kum Saati', 'Alev', 'Kar Tanesi', 'Roket', 'Balık', 'Yelkenli', 'Kelebek', 'Göz',
  'Yonca', 'Nota', 'Kalkan', 'Tüy', 'Kaktüs', 'Mantar', 'Çam', 'Elma', 'Kiraz', 'Pati',
  'Mıknatıs', 'Ampul', 'Kupa', 'Balon', 'Fener', 'Kamera', 'Kale', 'Sarmal', 'Kuyruklu Yıldız', 'Kristal',
  'Deniz Kabuğu', 'Palamut', 'Çadır', 'Uçurtma', 'Değirmen', 'Fincan', 'Kitap', 'Zar', 'Pusula', 'Dişli',
  'Gezegen', 'Dağ', 'Dalga', 'Bulut', 'Gökkuşağı', 'Baykuş', 'Kedi',
]

export const DOBBLE_SYMBOLS: readonly DobbleSymbolMeta[] = SYMBOL_NAMES.map((name, id) => {
  const [color, accent] = PALETTE[id % PALETTE.length]
  return { id, name, color, accent }
})

export function orderForDifficulty(difficulty: Difficulty): ProjectiveOrder {
  if (difficulty === 'kolay') return 3
  if (difficulty === 'orta') return 5
  return 7
}

/**
 * Generates the exact Finite Projective Plane PG(2, q) for prime q in {3, 5, 7}.
 * Total cards = q^2 + q + 1; symbols per card = q + 1.
 * Every pair of distinct cards shares EXACTLY 1 symbol.
 */
export function generateProjectiveDeck(q: ProjectiveOrder): number[][] {
  const cards: number[][] = []
  const q2 = q * q

  // 1) q^2 affine lines: y = (m * x + b) mod q, plus point at infinity (q^2 + m)
  for (let m = 0; m < q; m++) {
    for (let b = 0; b < q; b++) {
      const card: number[] = []
      for (let x = 0; x < q; x++) {
        const y = (m * x + b) % q
        card.push(x * q + y)
      }
      card.push(q2 + m)
      cards.push(card)
    }
  }

  // 2) q vertical lines: x = c, plus point at infinity (q^2 + q)
  for (let x = 0; x < q; x++) {
    const card: number[] = []
    for (let y = 0; y < q; y++) {
      card.push(x * q + y)
    }
    card.push(q2 + q)
    cards.push(card)
  }

  // 3) 1 line at infinity: all points at infinity
  const infLine: number[] = []
  for (let m = 0; m < q; m++) {
    infLine.push(q2 + m)
  }
  infLine.push(q2 + q)
  cards.push(infLine)

  return cards
}

export function findCommonSymbols(cardA: readonly number[], cardB: readonly number[]): number[] {
  const setB = new Set(cardB)
  return cardA.filter((sym) => setB.has(sym))
}

export function findUniqueCommonSymbol(cardA: readonly number[], cardB: readonly number[]): number {
  const common = findCommonSymbols(cardA, cardB)
  if (common.length !== 1) {
    throw new Error(`Expected exactly 1 common symbol, found ${common.length}`)
  }
  return common[0]
}

function layoutSymbolsOnCircle(symbols: readonly number[], rng: () => number): SymbolPlacement[] {
  const n = symbols.length
  const shuffled = seededShuffle(symbols, rng)
  const placements: SymbolPlacement[] = []
  const baseAngle = rng() * Math.PI * 2

  if (n === 4) {
    // 4 symbols evenly spaced in a circle with slight jitter
    for (let i = 0; i < 4; i++) {
      const angle = baseAngle + (i * Math.PI) / 2 + (rng() - 0.5) * 0.16
      const rad = 45 + (rng() - 0.5) * 5
      placements.push({
        symbolId: shuffled[i],
        x: 100 + Math.cos(angle) * rad,
        y: 100 + Math.sin(angle) * rad,
        scale: 0.92 + rng() * 0.24,
        rotation: Math.round((rng() - 0.5) * 70),
      })
    }
    return placements
  }

  if (n === 6) {
    // 1 center + 5 outer ring
    placements.push({
      symbolId: shuffled[0],
      x: 100 + (rng() - 0.5) * 6,
      y: 100 + (rng() - 0.5) * 6,
      scale: 0.88 + rng() * 0.18,
      rotation: Math.round((rng() - 0.5) * 80),
    })
    for (let i = 0; i < 5; i++) {
      const angle = baseAngle + (i * Math.PI * 2) / 5
      const rad = 57 + (rng() - 0.5) * 4
      placements.push({
        symbolId: shuffled[i + 1],
        x: 100 + Math.cos(angle) * rad,
        y: 100 + Math.sin(angle) * rad,
        scale: 0.78 + rng() * 0.2,
        rotation: Math.round((rng() - 0.5) * 90),
      })
    }
    return placements
  }

  // n === 8: 1 center + 7 outer ring
  placements.push({
    symbolId: shuffled[0],
    x: 100 + (rng() - 0.5) * 4,
    y: 100 + (rng() - 0.5) * 4,
    scale: 0.78 + rng() * 0.16,
    rotation: Math.round((rng() - 0.5) * 90),
  })
  for (let i = 0; i < 7; i++) {
    const angle = baseAngle + (i * Math.PI * 2) / 7
    const rad = 61 + (rng() - 0.5) * 3
    placements.push({
      symbolId: shuffled[i + 1],
      x: 100 + Math.cos(angle) * rad,
      y: 100 + Math.sin(angle) * rad,
      scale: 0.66 + rng() * 0.18,
      rotation: Math.round((rng() - 0.5) * 110),
    })
  }
  return placements
}

export function createShuffledDobbleDeck(q: ProjectiveOrder, seed: number): DobbleCard[] {
  const rng = mulberry32(seed >>> 0)
  const rawDeck = generateProjectiveDeck(q)
  // Permute symbol IDs across the 57-symbol catalog so every game uses fresh symbols
  const symPerm = seededShuffle(
    DOBBLE_SYMBOLS.map((s) => s.id),
    rng,
  )
  const mappedCards = rawDeck.map((syms, cardId) => {
    const remapped = syms.map((s) => symPerm[s])
    return {
      cardId,
      symbols: remapped,
      placements: layoutSymbolsOnCircle(remapped, rng),
    }
  })
  return seededShuffle(mappedCards, rng)
}
