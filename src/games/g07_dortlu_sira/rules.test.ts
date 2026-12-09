import { describe, expect, it } from 'vitest'
import {
  CELL_COUNT,
  COLS,
  ROWS,
  chooseBotColumn,
  createInitialState,
  dropDisc,
  isValidColumn,
  toIndex,
} from './rules'
import type { Cell, Connect4State } from './rules'

describe('g07_dortlu_sira (Dörtlü Sıra / Connect 4)', () => {
  it('drops disc to the lowest empty row and switches player', () => {
    const s0 = createInitialState()
    const s1 = dropDisc(s0, 3)
    expect(s1.board[toIndex(ROWS - 1, 3)]).toBe(1)
    expect(s1.currentPlayer).toBe(2)

    const s2 = dropDisc(s1, 3)
    expect(s2.board[toIndex(ROWS - 2, 3)]).toBe(2)
    expect(s2.currentPlayer).toBe(1)
  })

  it('rejects full column without consuming turn or mutating state', () => {
    let s = createInitialState()
    for (let i = 0; i < ROWS; i++) {
      s = dropDisc(s, 0)
    }
    expect(isValidColumn(s, 0)).toBe(false)
    const turnBefore = s.currentPlayer
    const next = dropDisc(s, 0)
    expect(next).toBe(s)
    expect(next.currentPlayer).toBe(turnBefore)
    expect(dropDisc(s, -1)).toBe(s)
    expect(dropDisc(s, COLS)).toBe(s)
  })

  it('checks four-in-a-row win BEFORE draw on the very last (42nd) square', () => {
    // Construct a 41-disc board with no 4-in-a-row except dropping at (0, 6) completes P2 horizontal 4-in-a-row
    const grid: Cell[][] = [
      [1, 2, 1, 2, 2, 2, 0], // dropping P2 at col 6 gives row 0 cols 3,4,5,6!
      [2, 1, 2, 1, 1, 1, 2],
      [1, 2, 1, 2, 2, 2, 1],
      [2, 1, 2, 1, 1, 1, 2],
      [1, 2, 1, 2, 2, 2, 1],
      [2, 1, 2, 1, 1, 1, 2],
    ]
    const board = grid.flat()
    const state: Connect4State = {
      board,
      currentPlayer: 2,
      winner: null,
      winningCells: [],
      lastMove: null,
      moveCount: CELL_COUNT - 1,
    }
    const after = dropDisc(state, 6)
    expect(after.moveCount).toBe(CELL_COUNT)
    expect(after.winner).toBe(2)
    expect(after.winningCells).toEqual([
      toIndex(0, 3),
      toIndex(0, 4),
      toIndex(0, 5),
      toIndex(0, 6),
    ])
  })

  it('declares draw when 42nd disc does not form a four-in-a-row', () => {
    // Verified draw pattern with no 4-in-a-row anywhere
    const grid: Cell[][] = [
      [1, 1, 2, 1, 1, 2, 0],
      [2, 2, 1, 2, 2, 1, 2],
      [1, 1, 2, 1, 1, 2, 1],
      [2, 2, 1, 2, 2, 1, 2],
      [1, 1, 2, 1, 1, 2, 1],
      [2, 2, 1, 2, 2, 1, 2],
    ]
    const board = grid.flat()
    const state: Connect4State = {
      board,
      currentPlayer: 1,
      winner: null,
      winningCells: [],
      lastMove: null,
      moveCount: CELL_COUNT - 1,
    }
    const after = dropDisc(state, 6)
    expect(after.winner).toBe('draw')
  })

  it('alpha-beta bot takes immediate win and blocks immediate opponent threat', () => {
    // Immediate win for P2
    let s = createInitialState()
    s = dropDisc(s, 0) // P1
    s = dropDisc(s, 3) // P2
    s = dropDisc(s, 0) // P1
    s = dropDisc(s, 4) // P2
    s = dropDisc(s, 1) // P1
    s = dropDisc(s, 5) // P2
    s = dropDisc(s, 1) // P1
    // Now P2 has 3,4,5 on bottom row and can win at 2 or 6
    const winCol = chooseBotColumn(s, 4)
    expect(winCol === 2 || winCol === 6).toBe(true)

    // Immediate block for P2 against P1 vertical threat at col 2
    let sBlock = createInitialState()
    sBlock = dropDisc(sBlock, 2) // P1
    sBlock = dropDisc(sBlock, 3) // P2
    sBlock = dropDisc(sBlock, 2) // P1
    sBlock = dropDisc(sBlock, 4) // P2
    sBlock = dropDisc(sBlock, 2) // P1 (3 stacked vertically!)
    const blockCol = chooseBotColumn(sBlock, 4)
    expect(blockCol).toBe(2)
    expect(isValidColumn(sBlock, blockCol!)).toBe(true)
  })
})
