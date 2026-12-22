import { mulberry32 } from '../../core/daily'

export type Math20Mode = 'add' | 'sub' | 'mixed'

export interface Math20Question {
  op: '+' | '-'
  a: number
  b: number
  answer: number
}

export const MATH20_ROUND_COUNT = 10

const TR_GEN = [
  '0’ın', '1’in', '2’nin', '3’ün', '4’ün', '5’in', '6’nın', '7’nin', '8’in', '9’un', '10’un',
  '11’in', '12’nin', '13’ün', '14’ün', '15’in', '16’nın', '17’nin', '18’in', '19’un', '20’nin',
] as const

const TR_ACC = [
  '0’ı', '1’i', '2’yi', '3’ü', '4’ü', '5’i', '6’yı', '7’yi', '8’i', '9’u', '10’u',
  '11’i', '12’yi', '13’ü', '14’ü', '15’i', '16’yı', '17’yi', '18’i', '19’u', '20’yi',
] as const

const TR_ABL = [
  '0’dan', '1’den', '2’den', '3’ten', '4’ten', '5’ten', '6’dan', '7’den', '8’den', '9’dan', '10’dan',
  '11’den', '12’den', '13’ten', '14’ten', '15’ten', '16’dan', '17’den', '18’den', '19’dan', '20’den',
] as const

function trGen(n: number): string {
  return TR_GEN[n] ?? `${n}`
}
function trAcc(n: number): string {
  return TR_ACC[n] ?? `${n}`
}
function trAbl(n: number): string {
  return TR_ABL[n] ?? `${n}`
}

export function generateMath20Deck(mode: Math20Mode, seed: number): Math20Question[] {
  const rng = mulberry32(seed >>> 0)
  const deck: Math20Question[] = []
  const seen = new Set<string>()
  let attempts = 0

  while (deck.length < MATH20_ROUND_COUNT && attempts < 200) {
    attempts += 1
    const op: '+' | '-' =
      mode === 'add' ? '+' : mode === 'sub' ? '-' : rng() < 0.5 ? '+' : '-'

    let q: Math20Question
    if (op === '+') {
      const a = 2 + Math.floor(rng() * 16) // 2..17
      const maxB = Math.min(10, 20 - a)
      const b = 1 + Math.floor(rng() * Math.max(1, maxB))
      q = { op: '+', a, b, answer: a + b }
    } else {
      const a = 5 + Math.floor(rng() * 16) // 5..20
      const b = 1 + Math.floor(rng() * (a - 1)) // 1..a-1 so answer >= 1
      q = { op: '-', a, b, answer: a - b }
    }

    const key = `${q.op}:${q.a}:${q.b}`
    if (seen.has(key)) continue
    seen.add(key)
    deck.push(q)
  }

  return deck
}

export function getKankaBridgeHint(q: Math20Question): string {
  if (q.op === '+') {
    if (q.a < 10 && q.answer > 10) {
      const need = 10 - q.a
      const rest = q.b - need
      return `Kanka İpucu: ${trGen(q.a)} kankası ${need}! Önce ${q.a} + ${need} = 10 yap, sonra kalan ${trAcc(rest)} ekle: 10 + ${rest} = ?`
    }
    return `İpucu: ${q.a} sayısının üzerine ${q.b} adım daha ileri say: ${q.a} + ${q.b} = ?`
  }

  if (q.a > 10 && q.answer < 10) {
    const toTen = q.a - 10
    const rest = q.b - toTen
    return `Kanka İpucu: Önce ${trAbl(q.a)} ${toTen} çıkarıp 10’a in, sonra kalan ${trAcc(rest)} çıkar: 10 - ${rest} = ?`
  }
  return `İpucu: ${q.a} noktadan ${q.b} tanesini geriye doğru sayarak çıkar!`
}
