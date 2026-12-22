import { useCallback, useState } from 'react'
import { findUndoIndex } from './undo'

export interface UseUndoHistoryOptions<T> {
  initialHistory?: readonly T[]
  maxLength?: number
  isBotMode: boolean
  isHumanTurn: (state: T) => boolean
}

/**
 * Manages game undo history backed by findUndoIndex so bot games always
 * unwind cleanly back to a human turn.
 */
export function useUndoHistory<T>({
  initialHistory = [],
  maxLength = 60,
  isBotMode,
  isHumanTurn,
}: UseUndoHistoryOptions<T>) {
  const [history, setHistory] = useState<T[]>(() => initialHistory.slice(-maxLength))

  const push = useCallback(
    (entry: T) => {
      setHistory((prev) => [...prev.slice(-(maxLength - 1)), entry])
    },
    [maxLength],
  )

  const popToHuman = useCallback((): T | null => {
    const idx = findUndoIndex(history, isBotMode, isHumanTurn)
    if (idx < 0) return null
    const restored = history[idx]
    setHistory((prev) => prev.slice(0, idx))
    return restored
  }, [history, isBotMode, isHumanTurn])

  const reset = useCallback(() => {
    setHistory([])
  }, [])

  return {
    history,
    setHistory,
    push,
    popToHuman,
    reset,
    canUndo: history.length > 0,
  }
}
