import { describe, expect, it } from 'vitest'
import { RESIMLI_SOZLER_DATA } from './data'
import {
  MAX_BULBS,
  MAX_QUESTION_SCORE,
  ROUND_SIZE,
  advanceQuestion,
  createInitialState,
  getCurrentItem,
  normalizePhrase,
  pickLetter,
  skipQuestion,
  submitPhraseGuess,
  useLetterHint,
} from './rules'

describe('g39_resimli_sozler', () => {
  it('has 50 unique proverbs and idioms (25 atasozu + 25 deyim)', () => {
    expect(RESIMLI_SOZLER_DATA).toHaveLength(50)
    const atasozleri = RESIMLI_SOZLER_DATA.filter((i) => i.type === 'atasozu')
    const deyimler = RESIMLI_SOZLER_DATA.filter((i) => i.type === 'deyim')
    expect(atasozleri).toHaveLength(25)
    expect(deyimler).toHaveLength(25)
    expect(new Set(RESIMLI_SOZLER_DATA.map((i) => i.id)).size).toBe(50)
  })

  it('awards full score when guessed directly with 0 letter hints', () => {
    const state = createInitialState('gorsel', 'karisik', 42)
    const item = getCurrentItem(state)
    const next = submitPhraseGuess(state, item.text.toLocaleLowerCase('tr-TR'))
    expect(next.questionStatus).toBe('won')
    expect(next.totalScore).toBe(MAX_QUESTION_SCORE)
    expect(next.solvedCount).toBe(1)
  })

  it('gives higher score with fewer letter hints', () => {
    const s0 = createInitialState('anlam', 'atasozu', 7)
    const item = getCurrentItem(s0)
    const directWin = submitPhraseGuess(s0, item.text)

    const s1 = useLetterHint(useLetterHint(s0))
    const hintWin = submitPhraseGuess(s1, item.text)

    expect(directWin.totalScore).toBeGreaterThan(hintWin.totalScore)
  })

  it('penalizes wrong phrase guess and reduces potential score and bulbs', () => {
    const s0 = createInitialState('gorsel', 'deyim', 15)
    const afterCorrectFirst = submitPhraseGuess(s0, getCurrentItem(s0).text)
    const s1 = advanceQuestion(afterCorrectFirst)
    const afterWrong = submitPhraseGuess(s1, 'tamamen alakasız bir tahmin')

    expect(afterWrong.questionStatus).toBe('playing')
    expect(afterWrong.bulbsLeft).toBe(MAX_BULBS - 1)
    expect(afterWrong.potentialScore).toBeLessThan(MAX_QUESTION_SCORE)
    expect(afterWrong.totalScore).toBeLessThan(afterCorrectFirst.totalScore)
  })

  it('normalizes Turkish characters and punctuation accurately', () => {
    expect(normalizePhrase('  İpe   un sermek! ')).toBe('İPE UN SERMEK')
    expect(normalizePhrase('ipe un sermek')).toBe('İPE UN SERMEK')
  })

  it('completes a 5-question round when advancing through all questions', () => {
    let state = createInitialState('gorsel', 'karisik', 99)
    expect(state.deck).toHaveLength(ROUND_SIZE)
    for (let i = 0; i < ROUND_SIZE; i++) {
      state = skipQuestion(state)
      state = advanceQuestion(state)
    }
    expect(state.finished).toBe(true)
  })

  it('loses question when all 6 bulbs are exhausted by wrong letters', () => {
    let state = createInitialState('gorsel', 'karisik', 12)
    const item = getCurrentItem(state)
    const present = new Set(item.text.toLocaleUpperCase('tr-TR'))
    const alphabet = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'.split('')
    const absent = alphabet.filter((ch) => !present.has(ch)).slice(0, MAX_BULBS)

    for (const ch of absent) {
      state = pickLetter(state, ch)
    }
    expect(state.bulbsLeft).toBe(0)
    expect(state.questionStatus).toBe('lost')
  })

  it('prefers cards that have an image in Görselden mode', () => {
    for (const seed of [1, 7, 42, 2026]) {
      const state = createInitialState('gorsel', 'karisik', seed)
      expect(state.deck).toHaveLength(ROUND_SIZE)
      expect(state.deck.every((item) => Boolean(item.imagePath))).toBe(true)
    }
    const deyim = createInitialState('gorsel', 'deyim', 3)
    expect(deyim.deck).toHaveLength(ROUND_SIZE)
  })
})
