import { useEffect, useRef } from 'react'

/**
 * Clears transient UI values (toasts, callouts, sparkle arrays, flash flags)
 * after `delayMs` when active.
 */
export function useAutoClear<T>(
  value: T,
  onClear: () => void,
  delayMs: number,
): void {
  const clearRef = useRef(onClear)
  useEffect(() => {
    clearRef.current = onClear
  })

  const hasValue = Array.isArray(value) ? value.length > 0 : Boolean(value)

  useEffect(() => {
    if (!hasValue) return
    const id = window.setTimeout(() => {
      clearRef.current()
    }, delayMs)
    return () => window.clearTimeout(id)
  }, [value, hasValue, delayMs])
}
