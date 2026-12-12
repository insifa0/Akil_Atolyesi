import { useCallback, useEffect, useRef } from 'react'
import type { GameResultPayload } from './types'

/**
 * Records a game result at most once per game session.
 *
 * Undo used to reset the per-game "recorded" flag, so "win → close result →
 * undo → win again" inflated statistics without limit. The lock here is only
 * released by `resetRecord()`, which games call when a genuinely new game,
 * mode or level starts — never on undo.
 *
 * `recordResult` is stable, so it can live in effect dependency lists without
 * re-running effects every time the App re-renders.
 */
export function useResultRecorder(onRecordResult: (result: GameResultPayload) => void) {
  const lockedRef = useRef(false)
  const callbackRef = useRef(onRecordResult)

  useEffect(() => {
    callbackRef.current = onRecordResult
  }, [onRecordResult])

  const recordResult = useCallback((result: GameResultPayload) => {
    if (lockedRef.current) return
    lockedRef.current = true
    callbackRef.current(result)
  }, [])

  const resetRecord = useCallback(() => {
    lockedRef.current = false
  }, [])

  return { recordResult, resetRecord }
}
