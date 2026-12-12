import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  getMatchingEmptyCells,
  getValidFactorsForPlayer,
  placeBall,
  selectFactor,
} from './rules'

describe('g38_carpisan_sayilar rules', () => {
  it('başlangıçta sırayla iki oyuncu sayı seçer ve basketbolcu ilk topu çarpıma koyar', () => {
    let s = createInitialState()
    expect(s.phase).toBe('pick_f1')
    expect(s.turn).toBe('basket')

    s = selectFactor(s, 5)!
    expect(s.phase).toBe('pick_f2')
    expect(s.turn).toBe('futbol')
    expect(s.f1).toBe(5)

    s = selectFactor(s, 2)!
    expect(s.phase).toBe('place_ball')
    expect(s.turn).toBe('basket')
    expect(s.f2).toBe(2)

    // 5 * 2 = 10 -> (4, 1) veya (1, 4) geçerli olmalı
    const empties = getMatchingEmptyCells(s.board, 10)
    expect(empties.length).toBe(4)

    // Yanlış sayıya konulamaz
    expect(placeBall(s, 0, 0)).toBeNull()

    // Doğru 10 karesine koyulur ve sıra futbola geçer
    s = placeBall(s, 4, 1)!
    expect(s.board[4][1]).toBe('basket')
    expect(s.turn).toBe('futbol')

    // Futbol 2 -> 4 seçip 5 * 4 = 20 karesine koyar
    s = selectFactor(s, 4)!
    expect(s.f1).toBe(5)
    expect(s.f2).toBe(4)
    s = placeBall(s, 4, 3)!
    expect(s.board[4][3]).toBe('futbol')
    expect(s.turn).toBe('basket')
  })

  it('tüm eşleşen kareler doluysa o çarpan seçilemez', () => {
    let s = createInitialState()
    s = selectFactor(s, 5)!
    s = selectFactor(s, 5)!
    // 25 sadece (4,4) karesindedir
    s = placeBall(s, 4, 4)!
    // Şimdi f1=5, sıra futbolda; 5 seçmeye çalışırsa 5*5=25 dolu olduğu için reddedilmeli
    expect(selectFactor(s, 5)).toBeNull()
    expect(getValidFactorsForPlayer(s)).not.toContain(5)
  })

  it('yatay, dikey ve çapraz 4 top birleştirildiğinde kazanan belirlenir', () => {
    let s = createInitialState()
    s.f1 = 1
    s.f2 = 1
    s.phase = 'place_ball'
    s.turn = 'basket'
    // Basketbolcu (0,0), (0,1), (0,2) karelerine sahip olsun
    s.board[0][0] = 'basket'
    s.board[0][1] = 'basket'
    s.board[0][2] = 'basket'
    // 1 * 4 = 4 -> (0,3)
    s = selectFactor(s, 4)!
    // İlk f1=4, f2=1 => 4
    s = placeBall(s, 0, 3)!
    expect(s.winner).toBe('basket')
    expect(s.winLine).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ])
  })

  it('oyuncu sonraki turda isterse kendi önceki çarpanını yeniden seçebilir', () => {
    let s = createInitialState()
    s = selectFactor(s, 2)!
    s = selectFactor(s, 5)!
    // 2 * 5 = 10 -> (1, 4)
    s = placeBall(s, 1, 4)!
    expect(s.turn).toBe('futbol')
    // Futbol kendi çarpanı olan 5'i değiştirmeden tekrar seçebilir (2 * 5 = 10 için hala boş kare var)
    s = selectFactor(s, 5)!
    expect(s.f1).toBe(2)
    expect(s.f2).toBe(5)
    expect(s.phase).toBe('place_ball')
    s = placeBall(s, 4, 1)!
    expect(s.board[4][1]).toBe('futbol')
  })

  it('çapraz 4-in-a-row tespit edilir', () => {
    const s = createInitialState()
    s.f1 = 4
    s.f2 = 4
    s.phase = 'place_ball'
    s.turn = 'futbol'
    s.board[0][0] = 'futbol'
    s.board[1][1] = 'futbol'
    s.board[2][2] = 'futbol'
    const next = placeBall(s, 3, 3)!
    expect(next.winner).toBe('futbol')
    expect(next.winLine?.length).toBe(4)
  })
})
