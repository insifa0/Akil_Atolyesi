import { useEffect, useRef } from 'react'

export function getBotTurnDelay(
  reducedMotion: boolean,
  teacherMode: boolean,
  baseDelayMs = 850,
): number {
  if (reducedMotion) return 160
  if (teacherMode) return Math.max(baseDelayMs, 1100)
  return baseDelayMs
}

export interface UseBotTurnOptions {
  active: boolean
  reducedMotion: boolean
  teacherMode: boolean
  baseDelayMs?: number
  turnKey?: string | number
  onTurn: () => void
}

/**
 * Schedules a bot turn with standard Akıl Atölyesi pacing (160ms reduced motion,
 * 1100ms teacher mode, 850ms default) and cleans up cleanly on unmount or state change.
 * Pass `turnKey` (e.g. moveCount) so consecutive bot turns (extra turn / capture) re-arm.
 */
export function useBotTurn({
  active,
  reducedMotion,
  teacherMode,
  baseDelayMs = 850,
  turnKey,
  onTurn,
}: UseBotTurnOptions): void {
  const onTurnRef = useRef(onTurn)
  useEffect(() => {
    onTurnRef.current = onTurn
  })

  useEffect(() => {
    if (!active) return
    const delay = getBotTurnDelay(reducedMotion, teacherMode, baseDelayMs)
    const id = window.setTimeout(() => {
      onTurnRef.current()
    }, delay)
    return () => window.clearTimeout(id)
  }, [active, reducedMotion, teacherMode, baseDelayMs, turnKey])
}
