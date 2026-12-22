import { useEffect } from 'react'
import { clearGameState, saveGameState } from './storage'

export interface UsePersistedGameOptions<T> {
  gameId: string
  enabled: boolean
  shouldClear: boolean
  value: T
  version?: number
}

/**
 * Synchronizes a game's active session to localStorage and removes the saved
 * snapshot automatically when a match finishes.
 */
export function usePersistedGame<T>({
  gameId,
  enabled,
  shouldClear,
  value,
  version = 1,
}: UsePersistedGameOptions<T>): void {
  useEffect(() => {
    if (shouldClear) {
      clearGameState(gameId)
      return
    }
    if (!enabled) return
    saveGameState(gameId, value, version)
  }, [gameId, enabled, shouldClear, value, version])
}
