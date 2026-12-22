import { Children, Fragment, isValidElement, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Clock,
  GraduationCap,
  HelpCircle,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react'
import type { AppSettings, GameMeta, GameResultPayload } from '../core/types'
import { useSettingsUpdater } from '../core/settingsContext'
import { sfx, unlockAudio } from '../core/audio'
import { setMusicEnabled, unlockMusic } from '../core/music'
import { ConfettiOverlay } from '../core/fx'
import { hasSeenTutorial, markTutorialSeen } from '../core/storage'
import { GameCoverArt } from './GameCoverArt'
import kasifErkekImg from '../assets/site/kasif-erkek.webp'
import kasifKizImg from '../assets/site/kasif-kiz.webp'

const TUTORIAL_STEP_ICONS = ['👆', '🎯', '🏆'] as const
const TUTORIAL_STEP_TITLES = ['Başlangıç Hamlesi', 'Akıllı Strateji', 'Kazanma Hedefi'] as const

const BOARD_CLASS_HINTS = ['oak-frame', 'canvas-3d-wrap', 'frog-game', 'board-stage']

function hasBoardDescendant(node: ReactNode): boolean {
  if (!isValidElement(node)) return false
  const props = node.props as { className?: string; children?: ReactNode }
  const cls = typeof props.className === 'string' ? props.className : ''
  if (BOARD_CLASS_HINTS.some((hint) => cls.includes(hint))) return true
  const typeObj = node.type as { name?: string; displayName?: string } | string
  const typeName = typeof typeObj === 'string' ? typeObj : (typeObj.displayName ?? typeObj.name ?? '')
  if (
    typeName === 'Tabletop3DView' ||
    typeName === 'Stage25D' ||
    typeName.endsWith('Stage25D') ||
    typeName.endsWith('Stage3D')
  ) {
    return true
  }
  if (props.children) {
    let found = false
    Children.forEach(props.children, (child) => {
      if (!found && hasBoardDescendant(child)) found = true
    })
    return found
  }
  return false
}

function splitGameChildren(children: ReactNode): {
  controls: ReactNode[]
  boards: ReactNode[]
} {
  const flat: ReactNode[] = []
  const collect = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (child === null || child === undefined || typeof child === 'boolean') return
      if (isValidElement(child) && child.type === Fragment) {
        collect((child.props as { children?: ReactNode }).children)
      } else {
        flat.push(child)
      }
    })
  }
  collect(children)

  const controls: ReactNode[] = []
  const boards: ReactNode[] = []
  for (const item of flat) {
    if (hasBoardDescendant(item)) {
      boards.push(item)
    } else {
      controls.push(item)
    }
  }
  return { controls, boards }
}

export interface GameFrameProps {
  meta: GameMeta
  settings: AppSettings
  subtitle?: string
  canUndo?: boolean
  onUndo?: () => void
  onRestart: () => void
  onBack: () => void
  onToggleSound?: () => void
  onToggleMusic?: () => void
  isPaused?: boolean
  onPauseChange?: (paused: boolean) => void
  toast?: { text: string; kind?: 'info' | 'error' | 'success' } | null
  result?: GameResultPayload | null
  onDismissResult?: () => void
  extraHeaderActions?: ReactNode
  backdropUrl?: string
  disableFullscreenShortcut?: boolean
  board?: ReactNode
  children?: ReactNode
}

export function GameFrame({
  meta,
  settings,
  subtitle,
  canUndo = false,
  onUndo,
  onRestart,
  onBack,
  onToggleSound,
  onToggleMusic,
  isPaused = false,
  onPauseChange,
  toast,
  result,
  onDismissResult,
  extraHeaderActions,
  backdropUrl,
  disableFullscreenShortcut = false,
  board,
  children,
}: GameFrameProps) {
  const updateSettings = useSettingsUpdater()
  const [prevGameId, setPrevGameId] = useState(meta.id)
  const [showHelp, setShowHelp] = useState(() => !settings.teacherMode && !hasSeenTutorial(meta.id))
  const [stepIdx, setStepIdx] = useState(0)
  const [autoPaused, setAutoPaused] = useState(false)
  const [isShaking, setIsShaking] = useState(false)
  const [editingNames, setEditingNames] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  )
  const wasPausedBeforeHelpRef = useRef(false)
  const prevShowHelpRef = useRef(showHelp)

  if (prevGameId !== meta.id) {
    setPrevGameId(meta.id)
    setShowHelp(!settings.teacherMode && !hasSeenTutorial(meta.id))
    setStepIdx(0)
  }

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && (meta.isTimedMemory || meta.category === 'dikkat')) {
        setAutoPaused(true)
        onPauseChange?.(true)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [meta.category, meta.isTimedMemory, onPauseChange])

  useEffect(() => {
    const prevShowHelp = prevShowHelpRef.current
    prevShowHelpRef.current = showHelp
    if (!onPauseChange || result) return
    if (showHelp && !prevShowHelp) {
      wasPausedBeforeHelpRef.current = isPaused
      onPauseChange(true)
    } else if (!showHelp && prevShowHelp) {
      if (!autoPaused && !wasPausedBeforeHelpRef.current) {
        onPauseChange(false)
      }
      wasPausedBeforeHelpRef.current = false
    } else if (showHelp) {
      onPauseChange(true)
    }
  }, [showHelp, autoPaused, isPaused, onPauseChange, result])

  useEffect(() => {
    if (toast?.kind !== 'error') return
    const startId = window.setTimeout(() => setIsShaking(true), 0)
    const endId = window.setTimeout(() => setIsShaking(false), 380)
    return () => {
      window.clearTimeout(startId)
      window.clearTimeout(endId)
    }
  }, [toast])

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const paused = isPaused || autoPaused
  const hasExplicitBoardProp = board !== undefined
  const split = hasExplicitBoardProp ? null : splitGameChildren(children)
  const controlsContent = hasExplicitBoardProp ? children : split!.controls
  const boardContent = hasExplicitBoardProp ? board : split!.boards
  const hasBoard = hasExplicitBoardProp ? Boolean(board) : split!.boards.length > 0
  const isVictory = Boolean(
    result && (result.winner === 'win' || result.winner === 'p1' || result.winner === 'p2'),
  )
  const totalSteps = meta.tutorialSteps.length
  const safeStepIdx = Math.min(Math.max(stepIdx, 0), Math.max(0, totalSteps - 1))

  const handleUnlockMedia = () => {
    unlockAudio()
    unlockMusic()
  }

  const toggleFullscreen = () => {
    handleUnlockMedia()
    sfx.tap()
    if (!document.fullscreenEnabled) return
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    } else {
      void document.documentElement.requestFullscreen().catch(() => {})
    }
  }

  const handleOpenHelp = () => {
    handleUnlockMedia()
    sfx.tap()
    setStepIdx(0)
    setShowHelp(true)
  }

  const handleCloseHelp = (celebrate = false) => {
    handleUnlockMedia()
    if (celebrate) {
      sfx.correct()
    } else {
      sfx.tap()
    }
    markTutorialSeen(meta.id)
    setShowHelp(false)
  }

  const keyHandlerRef = useRef({
    showHelp,
    canUndo,
    onUndo,
    result,
    disableFullscreenShortcut,
    handleCloseHelp,
    toggleFullscreen,
  })
  useEffect(() => {
    keyHandlerRef.current = {
      showHelp,
      canUndo,
      onUndo,
      result,
      disableFullscreenShortcut,
      handleCloseHelp,
      toggleFullscreen,
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const cur = keyHandlerRef.current
      if (e.key === 'Escape' && cur.showHelp) {
        e.preventDefault()
        cur.handleCloseHelp()
        return
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        cur.canUndo &&
        cur.onUndo &&
        !cur.showHelp &&
        !cur.result
      ) {
        e.preventDefault()
        sfx.tap()
        cur.onUndo()
        return
      }
      if (
        !e.defaultPrevented &&
        !cur.disableFullscreenShortcut &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'f' &&
        !cur.showHelp
      ) {
        e.preventDefault()
        cur.toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleToggleSound = () => {
    handleUnlockMedia()
    const nextEnabled = !settings.soundEnabled
    if (onToggleSound) {
      onToggleSound()
    } else if (updateSettings) {
      updateSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
    }
    if (nextEnabled) {
      sfx.tap()
    }
  }

  const handleToggleMusic = () => {
    unlockAudio()
    unlockMusic()
    sfx.tap()
    if (onToggleMusic) {
      onToggleMusic()
    } else {
      setMusicEnabled(!settings.musicEnabled)
    }
  }

  const handleResume = () => {
    handleUnlockMedia()
    sfx.tap()
    setAutoPaused(false)
    wasPausedBeforeHelpRef.current = false
    onPauseChange?.(false)
  }

  return (
    <div
      className="game-shell"
      onPointerDown={handleUnlockMedia}
      style={
        backdropUrl
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(255, 251, 240, 0.08) 0%, rgba(16, 41, 48, 0.16) 100%), url(${backdropUrl})`,
              backgroundSize: 'cover, cover',
              backgroundPosition: 'center center, center center',
              backgroundAttachment: 'fixed, fixed',
            }
          : undefined
      }
    >
      <ConfettiOverlay active={isVictory && !settings.reducedMotion} />

      <header className="game-topbar">
        <button
          type="button"
          className="btn btn-icon"
          aria-label="Kataloğa Dön"
          onClick={() => {
            sfx.tap()
            onBack()
          }}
        >
          <ArrowLeft size={20} />
        </button>

        <div className="game-topbar-title">
          <h2>
            <span aria-hidden="true" style={{ marginRight: 5 }}>
              {meta.icon}
            </span>
            {meta.name}
          </h2>
          <span>{subtitle ?? `#${String(meta.num).padStart(2, '0')} • ${meta.playersLabel}`}</span>
        </div>

        <div className="game-actions-row">
          {extraHeaderActions}
          {onUndo && (
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Geri Al"
              title="Geri Al"
              disabled={!canUndo}
              onClick={() => {
                sfx.tap()
                onUndo()
              }}
            >
              <Undo2 size={18} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Yeniden Başlat"
            title="Yeniden Başlat"
            onClick={() => {
              sfx.tap()
              onRestart()
            }}
          >
            <RotateCcw size={18} />
          </button>
          {onPauseChange && (
            <button
              type="button"
              className="btn btn-icon"
              aria-label={paused ? 'Devam Et' : 'Duraklat'}
              title={paused ? 'Devam Et' : 'Duraklat'}
              onClick={() => {
                sfx.tap()
                const next = !paused
                setAutoPaused(false)
                onPauseChange(next)
              }}
            >
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          {(onToggleSound || updateSettings) && (
            <button
              type="button"
              className="btn btn-icon"
              aria-label={settings.soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
              aria-pressed={settings.soundEnabled}
              title={settings.soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
              onClick={handleToggleSound}
              style={{ opacity: settings.soundEnabled ? 1 : 0.6 }}
            >
              {settings.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          )}
          <button
            type="button"
            className="btn btn-icon"
            aria-label={settings.musicEnabled ? 'Müziği Kapat' : 'Müziği Aç'}
            aria-pressed={settings.musicEnabled}
            title={settings.musicEnabled ? 'Müziği Kapat' : 'Müziği Aç'}
            onClick={handleToggleMusic}
            style={{
              position: 'relative',
              opacity: settings.musicEnabled ? 1 : 0.55,
            }}
          >
            <Music size={18} />
            {!settings.musicEnabled && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  width: 22,
                  height: 2,
                  background: 'currentColor',
                  borderRadius: 2,
                  transform: 'rotate(-45deg)',
                  pointerEvents: 'none',
                }}
              />
            )}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
            title={isFullscreen ? 'Tam Ekrandan Çık (F)' : 'Tam Ekran (F)'}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Nasıl Oynanır?"
            title="Nasıl Oynanır?"
            onClick={handleOpenHelp}
            style={{
              background: 'linear-gradient(180deg, #FFF5D6 0%, #FFE09E 100%)',
              borderColor: '#E5A84B',
              color: '#7A460D',
            }}
          >
            <HelpCircle size={19} strokeWidth={2.4} />
          </button>
        </div>
      </header>

      {settings.teacherMode && (
        <section className="teacher-bar" aria-label="Öğretmen sınıf çubuğu">
          <div className="teacher-bar-left">
            <span className="teacher-badge">
              <GraduationCap size={15} />
              <span>Öğretmen Modu</span>
            </span>

            {meta.playersLabel.includes('2') && (
              editingNames && updateSettings ? (
                <div className="teacher-inline-names">
                  <input
                    type="text"
                    maxLength={18}
                    aria-label="1. Oyuncu veya Takım Adı"
                    value={settings.teacherP1Name}
                    onChange={(e) =>
                      updateSettings((prev) => ({ ...prev, teacherP1Name: e.target.value }))
                    }
                    placeholder="1. Oyuncu"
                  />
                  <span>vs</span>
                  <input
                    type="text"
                    maxLength={18}
                    aria-label="2. Oyuncu veya Takım Adı"
                    value={settings.teacherP2Name}
                    onChange={(e) =>
                      updateSettings((prev) => ({ ...prev, teacherP2Name: e.target.value }))
                    }
                    placeholder="2. Oyuncu"
                  />
                  <button
                    type="button"
                    className="teacher-chip active"
                    onClick={() => setEditingNames(false)}
                  >
                    Tamam
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="teacher-chip"
                  title="Öğrenci / takım isimlerini düzenle"
                  onClick={() => updateSettings && setEditingNames(true)}
                >
                  <img className="teacher-avatar" src={kasifErkekImg} alt="" aria-hidden="true" />
                  <span>{settings.teacherP1Name.trim() || '1. Oyuncu'}</span>
                  <span style={{ opacity: 0.55 }}>vs</span>
                  <img className="teacher-avatar" src={kasifKizImg} alt="" aria-hidden="true" />
                  <span>{settings.teacherP2Name.trim() || '2. Oyuncu'}</span>
                </button>
              )
            )}
          </div>

          {updateSettings && (
            <div className="teacher-bar-actions">
              {(meta.category === 'dikkat' || meta.isTimedMemory) && (
                <button
                  type="button"
                  className={`teacher-chip ${settings.teacherRelaxedTimer ? 'active' : ''}`}
                  aria-pressed={settings.teacherRelaxedTimer}
                  title="Dikkat ve hafıza oyunlarında geri sayımı durdurur"
                  onClick={() => {
                    sfx.tap()
                    updateSettings((prev) => ({
                      ...prev,
                      teacherRelaxedTimer: !prev.teacherRelaxedTimer,
                    }))
                  }}
                >
                  <Clock size={14} />
                  <span>{settings.teacherRelaxedTimer ? 'Süresiz: Açık' : 'Rahat Mod'}</span>
                </button>
              )}
              <button
                type="button"
                className={`teacher-chip ${settings.teacherLargeText ? 'active' : ''}`}
                aria-pressed={settings.teacherLargeText}
                title="Büyük yazı ve yüksek kontrast"
                onClick={() => {
                  sfx.tap()
                  updateSettings((prev) => ({
                    ...prev,
                    teacherLargeText: !prev.teacherLargeText,
                  }))
                }}
              >
                <ZoomIn size={14} />
                <span>Büyük Yazı</span>
              </button>
            </div>
          )}
        </section>
      )}

      <main
        className={`game-main ${hasBoard ? 'game-main--split' : ''} ${isShaking ? 'anim-shake' : ''}`}
      >
        {hasBoard ? (
          <>
            <div className="game-controls-pane">
              {toast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`toast-banner ${toast.kind === 'error' ? 'error' : toast.kind === 'success' ? 'success' : ''}`}
                >
                  {toast.text}
                </div>
              )}
              {controlsContent}
            </div>
            <div className="game-board-pane">{boardContent}</div>
          </>
        ) : (
          <>
            {toast && (
              <div
                role="status"
                aria-live="polite"
                className={`toast-banner ${toast.kind === 'error' ? 'error' : toast.kind === 'success' ? 'success' : ''}`}
              >
                {toast.text}
              </div>
            )}
            {children}
          </>
        )}
      </main>

      {/* Auto-Pause / Privacy Curtain for Timed & Memory Games */}
      {paused && !showHelp && !result && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2.4rem', marginBottom: 6 }}>⏸️</div>
            <h3>Oyun Duraklatıldı</h3>
            <p>
              {meta.isTimedMemory
                ? 'Hafıza akışını korumak için tahta gizlendi ve süre durduruldu.'
                : 'Hazır olduğunda kaldığın yerden devam edebilirsin.'}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={onBack}>
                Katalog
              </button>
              <button type="button" className="btn btn-primary" onClick={handleResume}>
                Devam Et
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nintendo Clubhouse Games-style 3-Step Interactive Quick Guide Modal */}
      {showHelp && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-modal-title"
          onClick={() => handleCloseHelp(false)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 430, padding: '20px 22px 22px' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header: Game Cover Thumbnail + Name + Step Badge + Skip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: 76,
                  height: 54,
                  borderRadius: 14,
                  overflow: 'hidden',
                  flexShrink: 0,
                  border: '2px solid #F5C97B',
                  boxShadow: '0 3px 0 rgba(186, 121, 49, 0.3)',
                  background: '#FFF4DF',
                }}
              >
                <GameCoverArt gameId={meta.id} name={meta.name} />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: 4,
                    bottom: 3,
                    fontSize: '0.95rem',
                    lineHeight: 1,
                    filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.45))',
                  }}
                >
                  {meta.icon}
                </span>
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'linear-gradient(180deg, #FFE8A3 0%, #FFD066 100%)',
                    border: '1.5px solid #D99B38',
                    color: '#6B3B0A',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    letterSpacing: '0.02em',
                    marginBottom: 4,
                  }}
                >
                  Adım {safeStepIdx + 1} / {totalSteps}
                </div>
                <h3
                  id="tutorial-modal-title"
                  style={{
                    margin: 0,
                    fontSize: '1.22rem',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {meta.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => handleCloseHelp(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-soft)',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  padding: '6px 8px',
                  borderRadius: 10,
                  alignSelf: 'flex-start',
                }}
              >
                Atla
              </button>
            </div>

            {/* Center: Spacious, High-Contrast Step Card */}
            <div
              key={safeStepIdx}
              className="tutorial-step-card"
              style={{
                background: '#FFFFFF',
                border: '2.5px solid #F2D399',
                borderBottom: '5px solid #DFB366',
                borderRadius: 20,
                padding: '22px 18px',
                textAlign: 'center',
                minHeight: 162,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.9)',
                animation: settings.reducedMotion ? undefined : 'popIn 240ms var(--anim-spring)',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 18,
                  background: 'linear-gradient(180deg, #FFF7E2 0%, #FFE4A8 100%)',
                  border: '2px solid #F2C46D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2rem',
                  boxShadow: '0 4px 10px rgba(186, 121, 49, 0.16)',
                }}
              >
                {TUTORIAL_STEP_ICONS[safeStepIdx] ?? '✨'}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  color: '#9C5C14',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {TUTORIAL_STEP_TITLES[safeStepIdx] ?? `Adım ${safeStepIdx + 1}`}
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  lineHeight: 1.5,
                  color: '#231A30',
                }}
              >
                {meta.tutorialSteps[safeStepIdx]}
              </p>
            </div>

            {/* Progress Dots */}
            <div
              className="tutorial-step-dots"
              role="tablist"
              aria-label="Rehber adımları"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                marginTop: 16,
              }}
            >
              {meta.tutorialSteps.map((_, idx) => {
                const active = idx === safeStepIdx
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Adım ${idx + 1}`}
                    onClick={() => {
                      sfx.tap()
                      setStepIdx(idx)
                    }}
                    style={{
                      width: active ? 28 : 10,
                      height: 10,
                      borderRadius: 999,
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      background: active ? 'var(--coral)' : '#E5CCA0',
                      transition: 'width 180ms ease, background 180ms ease',
                    }}
                  />
                )
              })}
            </div>

            {/* Footer Navigation Buttons */}
            <div className="modal-actions" style={{ marginTop: 16 }}>
              {safeStepIdx > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    sfx.tap()
                    setStepIdx((i) => Math.max(0, i - 1))
                  }}
                >
                  Geri
                </button>
              )}
              {safeStepIdx < totalSteps - 1 ? (
                <button
                  type="button"
                  className="btn btn-oak"
                  onClick={() => {
                    sfx.tap()
                    setStepIdx((i) => Math.min(totalSteps - 1, i + 1))
                  }}
                >
                  İleri →
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleCloseHelp(true)}
                >
                  Hadi Oyna!
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bouncy 3-Star Victory / Result Modal */}
      {result && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ textAlign: 'center' }}>
            {isVictory ? (
              <>
                <div className="victory-explorers" aria-hidden="true">
                  <img
                    src={result.winner === 'p2' ? kasifKizImg : kasifErkekImg}
                    alt=""
                  />
                </div>
                <div className="victory-stars" aria-hidden="true">
                  <span>⭐</span>
                  <span>🏆</span>
                  <span>⭐</span>
                </div>
              </>
            ) : (
              <div style={{ fontSize: '2.4rem', marginBottom: 8 }} aria-hidden="true">
                {result.winner === 'draw' ? '🤝' : '🎯'}
              </div>
            )}
            <h3>{result.title}</h3>
            {settings.teacherMode && (result.winner === 'p1' || result.winner === 'p2') && (
              <div className="teacher-winner-pill">
                🎓{' '}
                {result.winner === 'p1'
                  ? settings.teacherP1Name.trim() || '1. Oyuncu'
                  : settings.teacherP2Name.trim() || '2. Oyuncu'}
              </div>
            )}
            {result.subtitle && <p>{result.subtitle}</p>}
            {(result.score !== undefined || result.timeSec !== undefined) && (
              <div
                className="score-row"
                style={{
                  marginTop: 12,
                  gridTemplateColumns:
                    result.score !== undefined && result.timeSec !== undefined ? undefined : '1fr',
                }}
              >
                {result.score !== undefined && (
                  <div className="score-box active">
                    <span className="score-label">Skor</span>
                    <span className="score-val">{result.score}</span>
                  </div>
                )}
                {result.timeSec !== undefined && (
                  <div className="score-box">
                    <span className="score-label">Süre</span>
                    <span className="score-val">{result.timeSec.toFixed(1)}s</span>
                  </div>
                )}
              </div>
            )}
            <div className="modal-actions">
              {onDismissResult && (
                <button type="button" className="btn" onClick={onDismissResult}>
                  Tahtaya Bak
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  sfx.tap()
                  onRestart()
                }}
              >
                Tekrar Oyna
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
