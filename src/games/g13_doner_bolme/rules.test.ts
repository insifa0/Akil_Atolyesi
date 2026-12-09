import { describe, expect, it } from 'vitest'
import {
  CELL_COUNT,
  chooseBotRotation,
  chooseBotTurn,
  createInitialState,
  placeStone,
  rotateQuadrant,
  rotateQuadrantBoard,
  toIndex,
} from './rules'
import type { Cell, PentagoState } from './rules'

describe('g13_doner_bolme (Döner Bölme / Pentago)', () => {
  it('enforces 2-phase turn: place stone then rotate quadrant', () => {
    const s0 = createInitialState()
    expect(s0.phase).toBe('place')

    // Rotating during place phase does nothing
    expect(rotateQuadrant(s0, 0, 'cw')).toBe(s0)

    const s1 = placeStone(s0, toIndex(0, 0))
    expect(s1.phase).toBe('rotate')
    expect(s1.currentPlayer).toBe(1)
    expect(s1.board[toIndex(0, 0)]).toBe(1)

    // Placing again during rotate phase does nothing
    expect(placeStone(s1, toIndex(0, 1))).toBe(s1)

    // Rotate quadrant 0 clockwise: (0,0) -> (0,2)
    const s2 = rotateQuadrant(s1, 0, 'cw')
    expect(s2.phase).toBe('place')
    expect(s2.currentPlayer).toBe(2)
    expect(s2.board[toIndex(0, 0)]).toBe(0)
    expect(s2.board[toIndex(0, 2)]).toBe(1)
  })

  it('rotates a 3x3 quadrant 90 degrees CW and CCW accurately', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    board[toIndex(0, 0)] = 1 // top-left of Q0
    board[toIndex(0, 1)] = 2 // top-mid of Q0

    const cw = rotateQuadrantBoard(board, 0, 'cw')
    expect(cw[toIndex(0, 2)]).toBe(1)
    expect(cw[toIndex(1, 2)]).toBe(2)

    const back = rotateQuadrantBoard(cw, 0, 'ccw')
    expect(back).toEqual(board)
  })

  it('detects instant 5-in-a-row win immediately on placement without needing rotation', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    board[toIndex(2, 0)] = 1
    board[toIndex(2, 1)] = 1
    board[toIndex(2, 2)] = 1
    board[toIndex(2, 3)] = 1
    const state: PentagoState = {
      board,
      currentPlayer: 1,
      phase: 'place',
      winner: null,
      winningCells: [],
      lastPlaced: null,
      lastRotation: null,
      moveCount: 4,
    }
    const won = placeStone(state, toIndex(2, 4))
    expect(won.winner).toBe(1)
    expect(won.winningCells).toHaveLength(5)
  })

  it('declares draw when rotation creates 5-in-a-row for BOTH players simultaneously', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    // After rotating Q0 (0..2, 0..2) clockwise:
    // col 0 of Q0 (rows 0,1,2) -> row 0 of Q0 (cols 2,1,0)
    // col 2 of Q0 (rows 0,1,2) -> row 2 of Q0 (cols 2,1,0)
    // Put P1 at Q0 col 0: (0,0),(1,0),(2,0) AND row 0 cols 3,4 -> after Q0 CW, row 0 has 5 of P1!
    board[toIndex(0, 0)] = 1
    board[toIndex(1, 0)] = 1
    board[toIndex(2, 0)] = 1
    board[toIndex(0, 3)] = 1
    board[toIndex(0, 4)] = 1

    // Put P2 at Q0 col 2: (0,2),(1,2),(2,2) AND row 2 cols 3,4 -> after Q0 CW, row 2 has 5 of P2!
    board[toIndex(0, 2)] = 2
    board[toIndex(1, 2)] = 2
    board[toIndex(2, 2)] = 2
    board[toIndex(2, 3)] = 2
    board[toIndex(2, 4)] = 2

    const state: PentagoState = {
      board,
      currentPlayer: 1,
      phase: 'rotate',
      winner: null,
      winningCells: [],
      lastPlaced: toIndex(0, 0),
      lastRotation: null,
      moveCount: 10,
    }

    const res = rotateQuadrant(state, 0, 'cw')
    expect(res.winner).toBe('draw')
    expect(res.winningCells.length).toBe(10)
  })

  it('bot returns valid winning turn and valid rotation', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    // P2 has 4 on row 5 (cols 0,1,2,3) -> placing at (5,4) wins immediately
    board[toIndex(5, 0)] = 2
    board[toIndex(5, 1)] = 2
    board[toIndex(5, 2)] = 2
    board[toIndex(5, 3)] = 2
    const state: PentagoState = {
      board,
      currentPlayer: 2,
      phase: 'place',
      winner: null,
      winningCells: [],
      lastPlaced: null,
      lastRotation: null,
      moveCount: 4,
    }
    const move = chooseBotTurn(state)
    expect(move).not.toBeNull()
    expect(move!.placeIndex).toBe(toIndex(5, 4))

    // Also test chooseBotRotation
    const s1 = placeStone(createInitialState(), toIndex(1, 1))
    const rot = chooseBotRotation(s1)
    expect(rot).not.toBeNull()
    expect(rot!.quadrant).toBeGreaterThanOrEqual(0)
    expect(rot!.quadrant).toBeLessThanOrEqual(3)
  })
})
