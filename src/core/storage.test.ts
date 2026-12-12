import { beforeEach, describe, expect, it } from 'vitest'
import { loadAllStats, recordGameResult } from './storage'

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
})
