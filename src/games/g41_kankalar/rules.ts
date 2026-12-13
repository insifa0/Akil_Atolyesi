import { mulberry32, seededShuffle } from '../../core/daily'

export type KankaMode = 'ordered' | 'mixed'

export interface AnimalFriend {
  id: string
  name: string
  bg: string
  accent: string
}

export const ANIMAL_FRIENDS: readonly AnimalFriend[] = [
  { id: 'rabbit', name: 'Tavşan', bg: '#FCE7F3', accent: '#EC4899' },
  { id: 'bear', name: 'Ayıcık', bg: '#FEF3C7', accent: '#D97706' },
  { id: 'cat', name: 'Kedi', bg: '#E0F2FE', accent: '#0284C7' },
  { id: 'fox', name: 'Tilki', bg: '#FFEDD5', accent: '#EA580C' },
  { id: 'panda', name: 'Panda', bg: '#F1F5F9', accent: '#334155' },
  { id: 'frog', name: 'Kurbağa', bg: '#DCFCE7', accent: '#16A34A' },
]

export interface KankaQuestion {
  given: number
  answer: number
  animalIndex: number
}

export const KANKA_ROUND_COUNT = 11

export function generateKankaDeck(mode: KankaMode, seed: number): KankaQuestion[] {
  const baseNums = Array.from({ length: KANKA_ROUND_COUNT }, (_, i) => i) // 0..10
  const rng = mulberry32(seed >>> 0)
  const order = mode === 'ordered' ? baseNums : seededShuffle(baseNums, rng)

  return order.map((given, idx) => ({
    given,
    answer: 10 - given,
    animalIndex: idx % ANIMAL_FRIENDS.length,
  }))
}

export function evaluateKankaChoice(
  question: KankaQuestion,
  choice: number,
): { correct: boolean; hint: 'exact' | 'too_small' | 'too_large' } {
  if (choice === question.answer) {
    return { correct: true, hint: 'exact' }
  }
  return {
    correct: false,
    hint: choice < question.answer ? 'too_small' : 'too_large',
  }
}
