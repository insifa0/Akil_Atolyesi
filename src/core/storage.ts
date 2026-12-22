import type { AppSettings, GameResultPayload, GameStats } from './types'
import { getTodayKey } from './daily'

const SETTINGS_KEY = 'akil_atolyesi_settings_v1'
const STATS_KEY = 'akil_atolyesi_stats_v1'
const SAVE_PREFIX = 'akil_atolyesi_save_v1_'
const TUTORIAL_PREFIX = 'akil_atolyesi_tutorial_v1_'

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  musicEnabled: true,
  musicTrack: 'auto',
  reducedMotion: false,
  colorblindPatterns: true,
  grayscaleTest: false,
  teacherMode: false,
  teacherP1Name: '1. Oyuncu',
  teacherP2Name: '2. Oyuncu',
  teacherRelaxedTimer: false,
  teacherLargeText: false,
}

const VALID_MUSIC_TRACKS = new Set<AppSettings['musicTrack']>(['auto', 'atolye', 'bulmaca', 'yaris'])

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      return { ...DEFAULT_SETTINGS, reducedMotion: Boolean(prefersReduced) }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_SETTINGS }
    }
    const v = parsed as Record<string, unknown>
    const bool = (key: keyof AppSettings): boolean =>
      typeof v[key] === 'boolean' ? (v[key] as boolean) : (DEFAULT_SETTINGS[key] as boolean)
    const str = (key: 'teacherP1Name' | 'teacherP2Name'): string =>
      typeof v[key] === 'string' ? (v[key] as string) : DEFAULT_SETTINGS[key]
    const track =
      typeof v.musicTrack === 'string' &&
      VALID_MUSIC_TRACKS.has(v.musicTrack as AppSettings['musicTrack'])
        ? (v.musicTrack as AppSettings['musicTrack'])
        : DEFAULT_SETTINGS.musicTrack
    const soundEnabled = bool('soundEnabled')

    return {
      soundEnabled,
      hapticsEnabled: typeof v.hapticsEnabled === 'boolean' ? v.hapticsEnabled : soundEnabled,
      musicEnabled: bool('musicEnabled'),
      musicTrack: track,
      reducedMotion: bool('reducedMotion'),
      colorblindPatterns: bool('colorblindPatterns'),
      grayscaleTest: bool('grayscaleTest'),
      teacherMode: bool('teacherMode'),
      teacherP1Name: str('teacherP1Name'),
      teacherP2Name: str('teacherP2Name'),
      teacherRelaxedTimer: bool('teacherRelaxedTimer'),
      teacherLargeText: bool('teacherLargeText'),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAllStats(): Record<string, GameStats> {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    // Sanitize: a corrupt entry used to produce NaN counters (cur.played + 1).
    const out: Record<string, GameStats> = {}
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue
      const v = value as Partial<GameStats>
      const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined)
      out[id] = {
        ...v,
        played: Math.max(0, num(v.played) ?? 0),
        wins: Math.max(0, num(v.wins) ?? 0),
        bestScore: num(v.bestScore),
        bestTimeSec: num(v.bestTimeSec),
        highestLevel: num(v.highestLevel),
      }
    }
    return out
  } catch {
    return {}
  }
}

export function recordGameResult(
  gameId: string,
  result: GameResultPayload,
  isDaily = false,
  dailyDateKey?: string,
): Record<string, GameStats> {
  const all = loadAllStats()
  const cur: GameStats = all[gameId] ?? { played: 0, wins: 0 }
  const next: GameStats = {
    ...cur,
    played: cur.played + 1,
    wins: cur.wins + (result.winner === 'p1' || result.winner === 'win' ? 1 : 0),
  }
  if (typeof result.score === 'number' && Number.isFinite(result.score)) {
    next.bestScore = cur.bestScore === undefined ? result.score : Math.max(cur.bestScore, result.score)
  }
  if (typeof result.timeSec === 'number' && Number.isFinite(result.timeSec) && result.timeSec > 0) {
    next.bestTimeSec =
      cur.bestTimeSec === undefined ? result.timeSec : Math.min(cur.bestTimeSec, result.timeSec)
  }
  if (typeof result.levelCompleted === 'number' && Number.isFinite(result.levelCompleted)) {
    next.highestLevel = Math.max(cur.highestLevel ?? 0, result.levelCompleted)
  }
  if (isDaily && (result.winner === 'win' || result.winner === 'p1')) {
    next.dailyCompletedDate = dailyDateKey ?? getTodayKey()
  }
  const updated = { ...all, [gameId]: next }
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
  return updated
}

export interface LoadGameStateOptions<T> {
  version?: number | readonly number[]
  validate?: (raw: unknown) => raw is T
}

export function saveGameState<T>(gameId: string, state: T, version = 1): void {
  try {
    localStorage.setItem(
      SAVE_PREFIX + gameId,
      JSON.stringify({ v: version, ts: Date.now(), state }),
    )
  } catch {
    // Quota exceeded: drop the now-stale save instead of resuming an old position later.
    try {
      localStorage.removeItem(SAVE_PREFIX + gameId)
    } catch {
      // Ignore
    }
  }
}

export function loadGameState<T>(
  gameId: string,
  options?: ((raw: unknown) => raw is T) | LoadGameStateOptions<T>,
): T | null {
  try {
    const raw = localStorage.getItem(SAVE_PREFIX + gameId)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { v?: number; state?: unknown }
    const expectedVersion =
      typeof options === 'function' ? undefined : options?.version
    const validate =
      typeof options === 'function' ? options : options?.validate

    const versionOk =
      expectedVersion === undefined
        ? parsed?.v === 1
        : Array.isArray(expectedVersion)
          ? expectedVersion.includes(parsed?.v ?? -1)
          : parsed?.v === expectedVersion
    if (!parsed || !versionOk || parsed.state === undefined) {
      clearGameState(gameId)
      return null
    }
    if (validate && !validate(parsed.state)) {
      clearGameState(gameId)
      return null
    }
    return parsed.state as T
  } catch {
    clearGameState(gameId)
    return null
  }
}

export function clearGameState(gameId: string): void {
  try {
    localStorage.removeItem(SAVE_PREFIX + gameId)
  } catch {
    // Ignore
  }
}

export function hasSavedGame(gameId: string): boolean {
  try {
    return localStorage.getItem(SAVE_PREFIX + gameId) !== null
  } catch {
    return false
  }
}

export function hasSeenTutorial(gameId: string): boolean {
  try {
    return localStorage.getItem(TUTORIAL_PREFIX + gameId) === '1'
  } catch {
    return false
  }
}

export function markTutorialSeen(gameId: string): void {
  try {
    localStorage.setItem(TUTORIAL_PREFIX + gameId, '1')
  } catch {
    // Ignore storage errors
  }
}
