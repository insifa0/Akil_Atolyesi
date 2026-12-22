import { describe, expect, it } from 'vitest'
import {
  BIT_COLOR,
  BIT_HOLLOW,
  BIT_SHAPE,
  BIT_SIZE,
  chooseBotGivePiece,
  chooseBotPlacement,
  createInitialState,
  givePiece,
  placePiece,
  sharedAttributeMask,
} from './rules'
import type { PieceId, QuartoState } from './rules'

describe('g15_dort_ozellik (Dört Özellik / Quarto)', () => {
  it('computes single-line bitwise shared attribute mask accurately', () => {
    // All 4 have BIT_COLOR=0 (even numbers): 0, 2, 4, 14
    expect(sharedAttributeMask(0, 2, 4, 14) & BIT_COLOR).toBe(BIT_COLOR)
    // All 4 have BIT_HOLLOW=1: 8, 9, 10, 15
    expect(sharedAttributeMask(8, 9, 10, 15) & BIT_HOLLOW).toBe(BIT_HOLLOW)
    // No shared bit: 0 (0000), 3 (0011), 12 (1100), 15 (1111)
    expect(sharedAttributeMask(0, 3, 12, 15)).toBe(0)
    // All 4 share BIT_SHAPE=1 and BIT_SIZE=0: 2 (0010), 3 (0011), 10 (1010), 11 (1011)
    const mask = sharedAttributeMask(2, 3, 10, 11)
    expect(mask & BIT_SHAPE).toBe(BIT_SHAPE)
    expect(mask & BIT_SIZE).toBe(BIT_SIZE)
    expect(mask & BIT_COLOR).toBe(0)
    expect(mask & BIT_HOLLOW).toBe(0)
  })

  it('enforces 2-phase give -> place -> give flow and ignores invalid moves', () => {
    const s0 = createInitialState()
    expect(s0.phase).toBe('give')
    expect(s0.currentPlayer).toBe(1)

    // Placing during give phase does nothing
    expect(placePiece(s0, 0)).toBe(s0)

    const s1 = givePiece(s0, 5)
    expect(s1.phase).toBe('place')
    expect(s1.currentPlayer).toBe(2)
    expect(s1.activePiece).toBe(5)
    expect(s1.available).not.toContain(5)

    // Giving during place phase does nothing
    expect(givePiece(s1, 6)).toBe(s1)

    const s2 = placePiece(s1, 0)
    expect(s2.phase).toBe('give')
    expect(s2.currentPlayer).toBe(2)
    expect(s2.board[0]).toBe(5)

    // Giving an already used piece does nothing
    expect(givePiece(s2, 5)).toBe(s2)
  })

  it('detects Quarto win immediately when placing 4th matching piece', () => {
    const board: (PieceId | null)[] = Array<PieceId | null>(16).fill(null)
    // Top row has 3 Ivory (bit 0 = 0) pieces: 0, 2, 4
    board[0] = 0
    board[1] = 2
    board[2] = 4

    const state: QuartoState = {
      board,
      available: [1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      activePiece: 6, // also Ivory (0110)
      currentPlayer: 1,
      phase: 'place',
      winner: null,
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: 2,
      moveCount: 3,
    }

    const won = placePiece(state, 3)
    expect(won.winner).toBe(1)
    expect(won.winningLine).toEqual([0, 1, 2, 3])
    expect(won.winningAttrMask & BIT_COLOR).toBe(BIT_COLOR)
  })

  it('declares draw when 16th piece is placed without any Quarto', () => {
    // Verified 4x4 Quarto-free arrangement where none of the 10 lines shares any attribute bit
    const validDraw: (PieceId | null)[] = [
      0, 15, 5, 10,
      3, 12, 6, 9,
      14, 1, 11, 4,
      13, 2, 8, null,
    ]
    const state: QuartoState = {
      board: validDraw,
      available: [],
      activePiece: 7,
      currentPlayer: 2,
      phase: 'place',
      winner: null,
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: 14,
      moveCount: 15,
    }
    const done = placePiece(state, 15)
    expect(done.winner).toBe('draw')
  })

  it('bot takes immediate Quarto win and avoids giving winning piece to opponent', () => {
    // Immediate win placement
    const board: (PieceId | null)[] = Array<PieceId | null>(16).fill(null)
    board[0] = 0
    board[5] = 2
    board[10] = 4 // diagonal has 3 Ivory pieces; activePiece=8 (Ivory) wins at 15!
    const placeState: QuartoState = {
      board,
      available: [1, 3, 6, 7, 9, 10, 11, 12, 13, 14, 15],
      activePiece: 8,
      currentPlayer: 2,
      phase: 'place',
      winner: null,
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: 10,
      moveCount: 3,
    }
    expect(chooseBotPlacement(placeState)).toBe(15)

    // Give phase: avoid giving any Ivory (even) piece because diag 0,5,10 already has 3 Ivory pieces;
    // available has one losing even piece (6) and one safe odd piece (15: Coral, Square, Small, Hollow)
    const giveState: QuartoState = {
      board,
      available: [6, 15], // 0(0000), 2(0010), 4(0100) share bit0=0 and bit3=0 -> 6(0110) wins, 15(1111) does NOT!
      activePiece: null,
      currentPlayer: 2,
      phase: 'give',
      winner: null,
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: 10,
      moveCount: 3,
    }
    expect(chooseBotGivePiece(giveState)).toBe(15)
  })

  it('chooses giveaway piece that forces opponent into fewer safe replies', () => {
    const board: (PieceId | null)[] = Array<PieceId | null>(16).fill(null)
    board[0] = 0
    board[1] = 1
    const available: PieceId[] = [2, 3, 12]
    for (let i = 4; i < 16; i++) {
      board[i] = i as PieceId
    }
    board[2] = null
    board[3] = null
    board[12] = null
    board[13] = 13
    const state: QuartoState = {
      board,
      available,
      activePiece: null,
      currentPlayer: 1,
      phase: 'give',
      winner: null,
      winningLine: [],
      winningAttrMask: 0,
      lastPlaced: 1,
      moveCount: 13,
    }
    const chosen = chooseBotGivePiece(state)
    expect(chosen).not.toBeNull()
    expect(available).toContain(chosen)
    // Giving 2 or 3 creates a 3-piece threat on row 0, minimizing the opponent's safe giveaway count
    expect(chosen === 2 || chosen === 3).toBe(true)
  })
})
