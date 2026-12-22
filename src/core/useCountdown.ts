import { useEffect, useRef } from 'react'

export interface UseCountdownOptions {
  active: boolean
  paused: boolean
  relaxed: boolean
  seconds: number
  onTick: () => void
  onExpire: () => void
  onWarn?: (secondsLeft: number) => void
  warnAt?: number
}

/**
 * StrictMode-safe 1-second countdown interval respecting pause and relaxed
 * Teacher Mode, with separate warning and expiry effects.
 */
export function useCountdown({
  active,
  paused,
  relaxed,
  seconds,
  onTick,
  onExpire,
  onWarn,
  warnAt = 5,
}: UseCountdownOptions): void {
  const onTickRef = useRef(onTick)
  const onExpireRef = useRef(onExpire)
  const onWarnRef = useRef(onWarn)

  useEffect(() => {
    onTickRef.current = onTick
    onExpireRef.current = onExpire
    onWarnRef.current = onWarn
  })

  const shouldRun = active && !paused && !relaxed && seconds > 0

  useEffect(() => {
    if (!shouldRun) return
    const id = window.setInterval(() => {
      onTickRef.current()
    }, 1000)
    return () => window.clearInterval(id)
  }, [shouldRun])

  useEffect(() => {
    if (!active || paused || relaxed) return
    if (seconds > 0 && seconds <= warnAt) {
      onWarnRef.current?.(seconds)
    } else if (seconds === 0) {
      onExpireRef.current()
    }
  }, [active, paused, relaxed, seconds, warnAt])
}
