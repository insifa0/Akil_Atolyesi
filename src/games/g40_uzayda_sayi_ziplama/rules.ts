export type CountingMode = 'ones' | 'tens'

export type AstronautType = 'girl' | 'boy'

export type AutoSpeed = 'slow' | 'normal' | 'fast'

export const AUTO_SPEED_MS: Record<AutoSpeed, number> = {
  slow: 1650,
  normal: 1050,
  fast: 650,
}

export interface SpaceJumpState {
  mode: CountingMode
  /** -1 = launchpad (before first star), 0..len-1 = index in sequence */
  currentIndex: number
  jumps: number
  completed: boolean
}

const ONES_WORDS = [
  '',
  'bir',
  'iki',
  'üç',
  'dört',
  'beş',
  'altı',
  'yedi',
  'sekiz',
  'dokuz',
] as const

const TENS_WORDS = [
  '',
  'on',
  'yirmi',
  'otuz',
  'kırk',
  'elli',
  'altmış',
  'yetmiş',
  'seksen',
  'doksan',
] as const

/**
 * Converts an integer 0..100 into its Turkish spoken form for reliable TTS pronunciation.
 */
export function numberToTurkish(n: number): string {
  if (!Number.isFinite(n)) return ''
  const val = Math.trunc(n)
  if (val === 0) return 'sıfır'
  if (val === 100) return 'yüz'
  if (val < 0 || val > 100) return String(val)

  const tens = Math.floor(val / 10)
  const ones = val % 10
  if (tens === 0) return ONES_WORDS[ones]
  if (ones === 0) return TENS_WORDS[tens]
  return `${TENS_WORDS[tens]} ${ONES_WORDS[ones]}`
}

export function getSequence(mode: CountingMode): number[] {
  if (mode === 'tens') {
    return Array.from({ length: 10 }, (_, i) => (i + 1) * 10)
  }
  return Array.from({ length: 100 }, (_, i) => i + 1)
}

export function isMultipleOfTen(n: number): boolean {
  return n > 0 && n % 10 === 0
}

export function createInitialState(mode: CountingMode = 'ones'): SpaceJumpState {
  return {
    mode,
    currentIndex: -1,
    jumps: 0,
    completed: false,
  }
}

export function getCurrentNumber(state: SpaceJumpState): number | null {
  if (state.currentIndex < 0) return null
  const seq = getSequence(state.mode)
  return seq[state.currentIndex] ?? null
}

export function getNextNumber(state: SpaceJumpState): number | null {
  const seq = getSequence(state.mode)
  const nextIdx = state.currentIndex + 1
  if (nextIdx >= seq.length) return null
  return seq[nextIdx] ?? null
}

export function advanceStep(state: SpaceJumpState): SpaceJumpState {
  const seq = getSequence(state.mode)
  if (state.completed || state.currentIndex >= seq.length - 1) {
    return state
  }
  const nextIndex = state.currentIndex + 1
  return {
    ...state,
    currentIndex: nextIndex,
    jumps: state.jumps + 1,
    completed: nextIndex === seq.length - 1,
  }
}

export function stepBack(state: SpaceJumpState): SpaceJumpState {
  if (state.currentIndex < 0) return state
  return {
    ...state,
    currentIndex: state.currentIndex - 1,
    completed: false,
  }
}

export function getNextTenGoal(state: SpaceJumpState): number {
  const current = getCurrentNumber(state) ?? 0
  if (current >= 100) return 100
  return Math.min(100, Math.floor(current / 10) * 10 + 10)
}
