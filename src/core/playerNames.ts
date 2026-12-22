import type { AppSettings } from './types'

export interface PlayerNameDefaults {
  p1: string
  p2: string
  bot?: string
}

/**
 * Resolves display labels for Player 1 and Player 2, applying Teacher Mode
 * custom names when enabled. In bot mode, Player 2 keeps the bot label.
 */
export function getPlayerNames(
  settings: Pick<AppSettings, 'teacherMode' | 'teacherP1Name' | 'teacherP2Name'>,
  isVsBot: boolean,
  defaults: PlayerNameDefaults,
): { p1: string; p2: string } {
  const customP1 = settings.teacherMode ? settings.teacherP1Name.trim() : ''
  const customP2 = settings.teacherMode ? settings.teacherP2Name.trim() : ''
  return {
    p1: customP1 || defaults.p1,
    p2: isVsBot ? (defaults.bot ?? 'Bot') : (customP2 || defaults.p2),
  }
}
