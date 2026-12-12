// Shared undo helpers.
//
// History arrays store the state *before* each move. In bot games the player
// must land on a state where it is their turn again, otherwise the bot would
// immediately replay the same move (classic bug: undo after the bot wins).

/**
 * Returns the history index to restore on undo, or -1 when nothing can be undone.
 * - pvp / solo: one step back.
 * - bot: the most recent history entry where it is the human's turn.
 */
export function findUndoIndex<T>(
  history: readonly T[],
  isBotMode: boolean,
  isHumanTurn: (s: T) => boolean,
): number {
  if (history.length === 0) return -1
  if (!isBotMode) return history.length - 1
  for (let i = history.length - 1; i >= 0; i--) {
    if (isHumanTurn(history[i])) return i
  }
  return -1
}
