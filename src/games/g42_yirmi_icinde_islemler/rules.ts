import { mulberry32 } from '../../core/daily'

export type Math20Mode = 'add' | 'sub' | 'mixed'

export interface Math20Question {
  op: '+' | '-'
  a: number
  b: number
  answer: number
}

export const MATH20_ROUND_COUNT = 10

export function generateMath20Deck(mode: Math20Mode, seed: number): Math20Question[] {
  const rng = mulberry32(seed >>> 0)
  const deck: Math20Question[] = []

  for (let i = 0; i < MATH20_ROUND_COUNT; i++) {
    const op: '+' | '-' =
      mode === 'add' ? '+' : mode === 'sub' ? '-' : rng() < 0.5 ? '+' : '-'

    if (op === '+') {
      const a = 2 + Math.floor(rng() * 16) // 2..17
      const maxB = Math.min(10, 20 - a)
      const b = 1 + Math.floor(rng() * Math.max(1, maxB))
      deck.push({ op: '+', a, b, answer: a + b })
    } else {
      const a = 5 + Math.floor(rng() * 16) // 5..20
      const b = 1 + Math.floor(rng() * (a - 1)) // 1..a-1 so answer >= 1
      deck.push({ op: '-', a, b, answer: a - b })
    }
  }

  return deck
}

export function getKankaBridgeHint(q: Math20Question): string {
  if (q.op === '+') {
    if (q.a < 10 && q.answer > 10) {
      const need = 10 - q.a
      const rest = q.b - need
      return `Kanka İpucu: ${q.a}’in kankası ${need}! Önce ${q.a} + ${need} = 10 yap, kalan ${rest}’i ekle → ${q.answer}`
    }
    return `İpucu: ${q.a} sayısının üzerine ${q.b} adım daha sayarak ${q.answer}’a ulaşabilirsin.`
  }

  if (q.a > 10 && q.answer < 10) {
    const toTen = q.a - 10
    const rest = q.b - toTen
    return `Kanka İpucu: Önce ${q.a}’dan ${toTen} çıkarıp 10’a in, sonra ${rest} daha çıkar → ${q.answer}`
  }
  return `İpucu: ${q.a} noktadan ${q.b} tanesini çıkarıp geriye kalanları say!`
}
