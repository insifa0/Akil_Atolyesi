import { useCallback, useEffect, useRef } from 'react'

/**
 * setTimeout wrapper whose pending callbacks are cancelled on unmount and
 * whenever `clearAll()` is called (e.g. on restart / level change).
 * Prevents a stale timer from a previous round mutating the new game.
 */
export function useSafeTimeout() {
  const timersRef = useRef(new Set<number>())

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id)
      fn()
    }, ms)
    timersRef.current.add(id)
    return id
  }, [])

  const clearAll = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current.clear()
  }, [])

  useEffect(() => clearAll, [clearAll])

  return { schedule, clearAll }
}
