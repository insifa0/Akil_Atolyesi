import { describe, expect, it } from 'vitest'
import { RESIMLI_SOZLER_DATA } from './data'
import {
  MAX_BULBS,
  MAX_QUESTION_SCORE,
  TURKISH_KEYBOARD_ROWS,
  advanceQuestion,
  createInitialState,
  extractUniqueLetters,
  finishSession,
  getCurrentItem,
  normalizePhrase,
  pickLetter,
  revealAnswer,
  skipQuestion,
  submitPhraseGuess,
  toTrUpper,
  useLetterHint,
} from './rules'

describe('g39_resimli_sozler', () => {
  it('has 83 unique proverbs and idioms (59 atasozu + 24 deyim)', () => {
    expect(RESIMLI_SOZLER_DATA).toHaveLength(83)
    const atasozleri = RESIMLI_SOZLER_DATA.filter((i) => i.type === 'atasozu')
    const deyimler = RESIMLI_SOZLER_DATA.filter((i) => i.type === 'deyim')
    expect(atasozleri).toHaveLength(59)
    expect(deyimler).toHaveLength(24)
    expect(new Set(RESIMLI_SOZLER_DATA.map((i) => i.id)).size).toBe(83)
    expect(RESIMLI_SOZLER_DATA.filter((i) => Boolean(i.imagePath))).toHaveLength(81)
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

  it('normalizes Turkish characters, circumflexes, and punctuation accurately', () => {
    expect(normalizePhrase('  İpe   un sermek! ')).toBe('İPE UN SERMEK')
    expect(normalizePhrase('ipe un sermek')).toBe('İPE UN SERMEK')
    expect(normalizePhrase('Rüzgâr eken fırtına biçer')).toBe('RÜZGAR EKEN FIRTINA BİÇER')
    expect(normalizePhrase('Söz gümüşse sükût altındır')).toBe('SÖZ GÜMÜŞSE SÜKUT ALTINDIR')
  })

  it('uses only Turkish keyboard letters for all new proverbs so every tile can be revealed', () => {
    const keyboardSet = new Set(TURKISH_KEYBOARD_ROWS.flat())
    for (const item of RESIMLI_SOZLER_DATA) {
      const unique = extractUniqueLetters(item.text)
      expect(unique.every((ch) => keyboardSet.has(ch))).toBe(true)
      if (item.id >= 51) {
        const chars = toTrUpper(item.text).replace(/ /g, '').split('')
        expect(chars.every((ch) => keyboardSet.has(ch))).toBe(true)
      }
    }
  })

  it('includes all matching items in deck without 5-question limit and finishes on finishSession or deck end', () => {
    const mixed = createInitialState('gorsel', 'karisik', 99)
    expect(mixed.deck).toHaveLength(83)

    let idioms = createInitialState('gorsel', 'deyim', 99)
    expect(idioms.deck).toHaveLength(24)

    for (let i = 0; i < 24; i++) {
      idioms = skipQuestion(idioms)
      idioms = advanceQuestion(idioms)
    }
    expect(idioms.finished).toBe(true)

    const revealed = revealAnswer(mixed)
    expect(revealed.questionStatus).toBe('won')
    expect(revealed.solvedCount).toBe(1)

    const endedEarly = finishSession(revealed)
    expect(endedEarly.finished).toBe(true)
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

  it('puts cards with an image first in Görselden mode', () => {
    const withImage = RESIMLI_SOZLER_DATA.filter((item) => item.imagePath).length
    for (const seed of [1, 7, 42, 2026]) {
      const { deck } = createInitialState('gorsel', 'karisik', seed)
      expect(deck).toHaveLength(RESIMLI_SOZLER_DATA.length)
      expect(deck.slice(0, withImage).every((item) => Boolean(item.imagePath))).toBe(true)
      expect(deck.slice(withImage).every((item) => !item.imagePath)).toBe(true)
    }
    const anlam = createInitialState('anlam', 'karisik', 5).deck
    expect(anlam).toHaveLength(RESIMLI_SOZLER_DATA.length)
  })

  it('reveals answer without awarding points when awardPoints is false', () => {
    const s0 = createInitialState('gorsel', 'karisik', 21)
    const revealed = revealAnswer(s0, false)
    expect(revealed.questionStatus).toBe('skipped')
    expect(revealed.totalScore).toBe(0)
    expect(revealed.solvedCount).toBe(0)
  })

  it('marks question lost if letter hint consumes the last bulb without solving', () => {
    let state = createInitialState('anlam', 'atasozu', 33)
    const item = getCurrentItem(state)
    const present = new Set(item.text.toLocaleUpperCase('tr-TR'))
    const absent = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'.split('').filter((ch) => !present.has(ch))
    for (const ch of absent.slice(0, MAX_BULBS - 1)) {
      state = pickLetter(state, ch)
    }
    expect(state.bulbsLeft).toBe(1)
    expect(state.questionStatus).toBe('playing')
    const afterHint = useLetterHint(state)
    if (afterHint.questionStatus !== 'won') {
      expect(afterHint.bulbsLeft).toBe(0)
      expect(afterHint.questionStatus).toBe('lost')
    }
  })
})
