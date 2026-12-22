import { Component, Suspense, useEffect, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { CatalogView } from './components/CatalogView'
import { setSoundEnabled } from './core/audio'
import { setHapticsEnabled } from './core/haptics'
import {
  setMusicEnabled,
  setMusicMood,
  subscribeMusicEnabled,
  unlockMusic,
} from './core/music'
import type { MusicMood } from './core/music'
import { getDailySeed, getTodayKey } from './core/daily'
import { SettingsUpdateContext } from './core/settingsContext'
import { clearGameState, loadAllStats, loadSettings, recordGameResult, saveSettings } from './core/storage'
import type { AppSettings, GameCategory, GameMeta, GameResultPayload, GameStats } from './core/types'

function resolveMusicMood(track: AppSettings['musicTrack'], category?: GameCategory): MusicMood {
  if (track !== 'auto') return track
  if (category === 'mantik') return 'bulmaca'
  if (category === 'dikkat') return 'yaris'
  return 'atolye'
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class GameErrorBoundary extends Component<
  { onReset: () => void; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled by fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="loader-wrap">
          <h3 className="font-display">Bir hata oluştu</h3>
          <p style={{ fontSize: '0.84rem', textAlign: 'center' }}>{this.state.message}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              this.setState({ hasError: false, message: '' })
              this.props.onReset()
            }}
          >
            Kataloğa Dön
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [systemReducedMotion, setSystemReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [stats, setStats] = useState<Record<string, GameStats>>(() => loadAllStats())
  // dailySeed and dailyKey are fixed when the game opens, so crossing midnight
  // mid-game does not swap the daily puzzle or mark the wrong day completed.
  const [active, setActive] = useState<{
    meta: GameMeta
    isDaily: boolean
    dailySeed?: number
    dailyKey?: string
  } | null>(null)
  const catalogScroll = useRef(0)

  useLayoutEffect(() => {
    window.scrollTo(0, active ? 0 : catalogScroll.current)
  }, [active])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setSystemReducedMotion(preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    setSoundEnabled(settings.soundEnabled)
    setHapticsEnabled(settings.hapticsEnabled)
    setMusicEnabled(settings.musicEnabled)
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    const mood = resolveMusicMood(settings.musicTrack, active?.meta.category)
    setMusicMood(mood)
  }, [settings.musicTrack, active?.meta.category])

  useEffect(() => {
    return subscribeMusicEnabled((nextEnabled) => {
      setSettings((prev) =>
        prev.musicEnabled === nextEnabled ? prev : { ...prev, musicEnabled: nextEnabled },
      )
    })
  }, [])

  const ActiveGame = active ? active.meta.component : null
  const gameSettings = useMemo(
    () => systemReducedMotion && !settings.reducedMotion ? { ...settings, reducedMotion: true } : settings,
    [settings, systemReducedMotion],
  )

  const viewportClasses = [
    'app-viewport',
    gameSettings.reducedMotion ? 'reduced-motion' : '',
    settings.grayscaleTest ? 'grayscale-test' : '',
    settings.teacherMode ? 'teacher-mode' : '',
    settings.teacherMode && settings.teacherLargeText ? 'teacher-large-text' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const handleRecordResult = (result: GameResultPayload) => {
    if (!active) return
    const updated = recordGameResult(active.meta.id, result, active.isDaily, active.dailyKey)
    setStats(updated)
  }

  return (
    <div className={viewportClasses} onPointerDown={unlockMusic}>
      {!active || !ActiveGame ? (
        <CatalogView
          settings={settings}
          stats={stats}
          onUpdateSettings={setSettings}
          onSelectGame={(meta, isDaily = false) => {
            catalogScroll.current = window.scrollY
            const today = isDaily ? getTodayKey() : undefined
            setActive({
              meta,
              isDaily,
              dailySeed: today ? getDailySeed(meta.id, today) : undefined,
              dailyKey: today,
            })
          }}
        />
      ) : (
        <GameErrorBoundary
          onReset={() => {
            // A corrupt or outdated save would crash the game again on reopen.
            clearGameState(active.meta.id)
            setActive(null)
          }}
        >
          <SettingsUpdateContext.Provider value={setSettings}>
            <Suspense
              fallback={
                <div className="loader-wrap" role="status" aria-live="polite">
                  <h3 className="font-display">{active.meta.name} yükleniyor…</h3>
                </div>
              }
            >
              <ActiveGame
                meta={active.meta}
                settings={gameSettings}
                isDaily={active.isDaily}
                dailySeed={active.dailySeed}
                onBack={() => setActive(null)}
                onRecordResult={handleRecordResult}
              />
            </Suspense>
          </SettingsUpdateContext.Provider>
        </GameErrorBoundary>
      )}
    </div>
  )
}
