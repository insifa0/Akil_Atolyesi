import { RESIMLI_SOZLER_DATA, type ResimliSozItem, type SozTuru } from './data'

export type SozMode = 'gorsel' | 'anlam'
export type SozFilter = 'karisik' | SozTuru

export const MAX_BULBS = 6
export const MAX_QUESTION_SCORE = 120
export const MIN_QUESTION_SCORE = 20
export const HINT_PENALTY = 15
export const WRONG_LETTER_PENALTY = 15
export const WRONG_GUESS_PENALTY = 25
export const WRONG_GUESS_TOTAL_PENALTY = 10

export const TURKISH_KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H'],
  ['I', 'İ', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P'],
  ['R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'],
]

export function toTrUpper(value: string): string {
  return value.toLocaleUpperCase('tr-TR')
}

export function normalizePhrase(value: string): string {
  return toTrUpper(value)
    .replace(/Â/g, 'A')
    .replace(/Î/g, 'İ')
    .replace(/Û/g, 'U')
    .replace(/[.,!?;:'"’“”\-()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractUniqueLetters(phrase: string): string[] {
  const seen = new Set<string>()
  for (const ch of toTrUpper(phrase)) {
    if (ch !== ' ' && /[A-ZÇĞİÖŞÜ]/.test(ch)) {
      seen.add(ch)
    }
  }
  return [...seen]
}

export interface ResimliSozlerState {
  mode: SozMode
  filter: SozFilter
  deck: ResimliSozItem[]
  questionIndex: number
  revealedLetters: string[]
  wrongLetters: string[]
  hintsUsed: number
  wrongGuesses: number
  bulbsLeft: number
  potentialScore: number
  totalScore: number
  questionStatus: 'playing' | 'won' | 'lost' | 'skipped'
  lastEarned: number
  solvedCount: number
  feedback: string | null
  finished: boolean
}

function seededShuffle<T>(items: readonly T[], seed?: number): T[] {
  const arr = [...items]
  let s = seed ?? Date.now()
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function buildDeck(
  filter: SozFilter,
  seed?: number,
  mode: SozMode = 'anlam',
): ResimliSozItem[] {
  const pool =
    filter === 'karisik'
      ? RESIMLI_SOZLER_DATA
      : RESIMLI_SOZLER_DATA.filter((item) => item.type === filter)
  const shuffled = seededShuffle(pool, seed)
  if (mode !== 'gorsel') return shuffled
  // Görselden modunda görseli hazır kartlar öne alınır; görseli olmayanlar
  // sahne metniyle anlatılarak destenin sonuna eklenir.
  const withImage = shuffled.filter((item) => item.imagePath)
  const withoutImage = shuffled.filter((item) => !item.imagePath)
  return [...withImage, ...withoutImage]
}

export function createInitialState(
  mode: SozMode = 'gorsel',
  filter: SozFilter = 'karisik',
  seed?: number,
): ResimliSozlerState {
  const deck = buildDeck(filter, seed, mode)
  return {
    mode,
    filter,
    deck,
    questionIndex: 0,
    revealedLetters: [],
    wrongLetters: [],
    hintsUsed: 0,
    wrongGuesses: 0,
    bulbsLeft: MAX_BULBS,
    potentialScore: MAX_QUESTION_SCORE,
    totalScore: 0,
    questionStatus: 'playing',
    lastEarned: 0,
    solvedCount: 0,
    feedback: null,
    finished: false,
  }
}

export function getCurrentItem(state: ResimliSozlerState): ResimliSozItem {
  return state.deck[state.questionIndex] ?? state.deck[0]
}

export function isPhraseFullyRevealed(phrase: string, revealedLetters: readonly string[]): boolean {
  const set = new Set(revealedLetters)
  return extractUniqueLetters(phrase).every((ch) => set.has(ch))
}

export function pickLetter(state: ResimliSozlerState, rawLetter: string): ResimliSozlerState {
  if (state.questionStatus !== 'playing' || state.finished) return state
  const letter = toTrUpper(rawLetter)
  if (state.revealedLetters.includes(letter) || state.wrongLetters.includes(letter)) {
    return state
  }

  const item = getCurrentItem(state)
  const uniqueLetters = extractUniqueLetters(item.text)

  if (uniqueLetters.includes(letter)) {
    const revealedLetters = [...state.revealedLetters, letter]
    const solved = isPhraseFullyRevealed(item.text, revealedLetters)
    const earned = solved ? state.potentialScore : 0
    return {
      ...state,
      revealedLetters,
      questionStatus: solved ? 'won' : 'playing',
      lastEarned: earned,
      totalScore: state.totalScore + earned,
      solvedCount: solved ? state.solvedCount + 1 : state.solvedCount,
      feedback: solved ? `Harika! +${earned} puan kazandın.` : null,
    }
  }

  const wrongLetters = [...state.wrongLetters, letter]
  const bulbsLeft = Math.max(0, state.bulbsLeft - 1)
  const potentialScore = Math.max(MIN_QUESTION_SCORE, state.potentialScore - WRONG_LETTER_PENALTY)
  const lost = bulbsLeft === 0
  return {
    ...state,
    wrongLetters,
    bulbsLeft,
    potentialScore,
    revealedLetters: lost ? uniqueLetters : state.revealedLetters,
    questionStatus: lost ? 'lost' : 'playing',
    lastEarned: 0,
    feedback: lost ? `Ampuller tükendi! Doğru söz: "${item.text}"` : `"${letter}" harfi yok.`,
  }
}

export function useLetterHint(state: ResimliSozlerState): ResimliSozlerState {
  if (state.questionStatus !== 'playing' || state.finished) return state
  const item = getCurrentItem(state)
  const unrevealed = extractUniqueLetters(item.text).filter(
    (ch) => !state.revealedLetters.includes(ch),
  )
  if (unrevealed.length === 0) return state

  const nextLetter = unrevealed[0]
  const revealedLetters = [...state.revealedLetters, nextLetter]
  const hintsUsed = state.hintsUsed + 1
  const bulbsLeft = Math.max(0, state.bulbsLeft - 1)
  const potentialScore = Math.max(MIN_QUESTION_SCORE, state.potentialScore - HINT_PENALTY)
  const solved = isPhraseFullyRevealed(item.text, revealedLetters)
  const lost = !solved && bulbsLeft === 0
  const earned = solved ? potentialScore : 0

  return {
    ...state,
    revealedLetters: lost ? extractUniqueLetters(item.text) : revealedLetters,
    hintsUsed,
    bulbsLeft,
    potentialScore,
    questionStatus: solved ? 'won' : lost ? 'lost' : 'playing',
    lastEarned: earned,
    totalScore: state.totalScore + earned,
    solvedCount: solved ? state.solvedCount + 1 : state.solvedCount,
    feedback: solved
      ? `Tamamlandı! İpucu sonrası +${earned} puan.`
      : lost
        ? `Ampuller tükendi! Doğru söz: "${item.text}"`
        : `İpucu açıldı: "${nextLetter}" (Olası puan: ${potentialScore})`,
  }
}

export function submitPhraseGuess(state: ResimliSozlerState, guess: string): ResimliSozlerState {
  if (state.questionStatus !== 'playing' || state.finished) return state
  const normalizedGuess = normalizePhrase(guess)
  if (!normalizedGuess) return state

  const item = getCurrentItem(state)
  const normalizedAnswer = normalizePhrase(item.text)

  if (normalizedGuess === normalizedAnswer) {
    const allLetters = extractUniqueLetters(item.text)
    const earned = state.potentialScore
    return {
      ...state,
      revealedLetters: allLetters,
      questionStatus: 'won',
      lastEarned: earned,
      totalScore: state.totalScore + earned,
      solvedCount: state.solvedCount + 1,
      feedback: `Doğru tahmin! +${earned} puan kazandın.`,
    }
  }

  const wrongGuesses = state.wrongGuesses + 1
  const bulbsLeft = Math.max(0, state.bulbsLeft - 1)
  const potentialScore = Math.max(MIN_QUESTION_SCORE, state.potentialScore - WRONG_GUESS_PENALTY)
  const totalScore = Math.max(0, state.totalScore - WRONG_GUESS_TOTAL_PENALTY)
  const lost = bulbsLeft === 0

  return {
    ...state,
    wrongGuesses,
    bulbsLeft,
    potentialScore,
    totalScore,
    revealedLetters: lost ? extractUniqueLetters(item.text) : state.revealedLetters,
    questionStatus: lost ? 'lost' : 'playing',
    lastEarned: 0,
    feedback: lost
      ? `Yanlış tahmin ve ampuller tükendi! Doğru söz: "${item.text}"`
      : `Yanlış tahmin! (${potentialScore} olası puan kaldı, -${WRONG_GUESS_TOTAL_PENALTY} puan)`,
  }
}

export function skipQuestion(state: ResimliSozlerState): ResimliSozlerState {
  if (state.questionStatus !== 'playing' || state.finished) return state
  const item = getCurrentItem(state)
  return {
    ...state,
    revealedLetters: extractUniqueLetters(item.text),
    questionStatus: 'skipped',
    lastEarned: 0,
    feedback: `Geçildi. Doğru söz: "${item.text}"`,
  }
}

export function revealAnswer(state: ResimliSozlerState, awardPoints = true): ResimliSozlerState {
  if (state.questionStatus !== 'playing' || state.finished) return state
  const item = getCurrentItem(state)
  const earned = awardPoints ? state.potentialScore : 0
  return {
    ...state,
    revealedLetters: extractUniqueLetters(item.text),
    questionStatus: awardPoints ? 'won' : 'skipped',
    lastEarned: earned,
    totalScore: state.totalScore + earned,
    solvedCount: awardPoints ? state.solvedCount + 1 : state.solvedCount,
    feedback: awardPoints
      ? `Buldun! +${earned} puan kazandın.`
      : `Cevap gösterildi: "${item.text}" (Öğretmen Modu dışında puan eklenmez).`,
  }
}

export function finishSession(state: ResimliSozlerState): ResimliSozlerState {
  if (state.finished) return state
  return {
    ...state,
    finished: true,
  }
}

export function advanceQuestion(state: ResimliSozlerState): ResimliSozlerState {
  if (state.finished) return state
  const nextIndex = state.questionIndex + 1
  if (nextIndex >= state.deck.length) {
    return {
      ...state,
      finished: true,
    }
  }
  return {
    ...state,
    questionIndex: nextIndex,
    revealedLetters: [],
    wrongLetters: [],
    hintsUsed: 0,
    wrongGuesses: 0,
    bulbsLeft: MAX_BULBS,
    potentialScore: MAX_QUESTION_SCORE,
    questionStatus: 'playing',
    lastEarned: 0,
    feedback: null,
  }
}
