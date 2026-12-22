import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  loadAllStats,
  loadGameState,
  loadSettings,
  recordGameResult,
  saveGameState,
} from './storage'

function installMemoryStorage() {
  const map = new Map<string, string>()
  const storage = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  return storage
}

describe('storage stats', () => {
  let storage: ReturnType<typeof installMemoryStorage>
  beforeEach(() => {
    storage = installMemoryStorage()
  })

  it('sanitizes corrupt stats instead of producing NaN', () => {
    storage.setItem(
      'akil_atolyesi_stats_v1',
      JSON.stringify({ g01: { played: 'x', wins: null }, g02: 'bad', g03: { played: 3, wins: 1 } }),
    )
    const stats = loadAllStats()
    expect(stats.g01).toMatchObject({ played: 0, wins: 0 })
    expect(stats.g02).toBeUndefined()
    expect(stats.g03).toMatchObject({ played: 3, wins: 1 })

    const updated = recordGameResult('g01', { title: 't', winner: 'win' })
    expect(updated.g01.played).toBe(1)
    expect(updated.g01.wins).toBe(1)
  })

  it('returns empty stats for non-object JSON', () => {
    storage.setItem('akil_atolyesi_stats_v1', '42')
    expect(loadAllStats()).toEqual({})
  })

  it('validates corrupt settings fields against defaults', () => {
    storage.setItem(
      'akil_atolyesi_settings_v1',
      JSON.stringify({
        soundEnabled: 'nope',
        musicTrack: 'disco',
        teacherMode: true,
        teacherP1Name: null,
        teacherP2Name: 123,
      }),
    )
    expect(loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      teacherMode: true,
    })

    storage.setItem('akil_atolyesi_settings_v1', '[]')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('ignores non-finite score/time/level and records pinned dailyDateKey', () => {
    const first = recordGameResult(
      'g25',
      { title: 't', winner: 'win', score: 120, timeSec: 45, levelCompleted: 3 },
      true,
      '2026-12-21',
    )
    expect(first.g25).toMatchObject({
      played: 1,
      wins: 1,
      bestScore: 120,
      bestTimeSec: 45,
      highestLevel: 3,
      dailyCompletedDate: '2026-12-21',
    })

    const second = recordGameResult('g25', {
      title: 't',
      winner: 'win',
      score: Number.NaN,
      timeSec: Number.POSITIVE_INFINITY,
      levelCompleted: Number.NaN,
    })
    expect(second.g25).toMatchObject({
      played: 2,
      wins: 2,
      bestScore: 120,
      bestTimeSec: 45,
      highestLevel: 3,
    })
  })

  it('migrates missing hapticsEnabled from soundEnabled for legacy settings', () => {
    storage.setItem('akil_atolyesi_settings_v1', JSON.stringify({ soundEnabled: false }))
    expect(loadSettings().hapticsEnabled).toBe(false)

    storage.setItem(
      'akil_atolyesi_settings_v1',
      JSON.stringify({ soundEnabled: false, hapticsEnabled: true }),
    )
    expect(loadSettings().hapticsEnabled).toBe(true)
  })

  it('validates saved game state version and schema, clearing invalid entries', () => {
    const isScoreSave = (raw: unknown): raw is { score: number } =>
      Boolean(raw && typeof raw === 'object' && typeof (raw as { score?: unknown }).score === 'number')

    saveGameState('g99', { score: 42 }, 2)
    expect(loadGameState('g99', { version: 2, validate: isScoreSave })).toEqual({ score: 42 })
    expect(loadGameState('g99', { version: 1, validate: isScoreSave })).toBeNull()
    expect(storage.getItem('akil_atolyesi_save_v1_g99')).toBeNull()

    saveGameState('g98', { score: 'bad' })
    expect(loadGameState('g98', isScoreSave)).toBeNull()
    expect(storage.getItem('akil_atolyesi_save_v1_g98')).toBeNull()
  })
})
