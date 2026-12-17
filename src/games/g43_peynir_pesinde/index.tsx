import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Lightbulb, Play, RotateCcw, RotateCw, Swords, Users, X } from 'lucide-react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { useResultRecorder } from '../../core/useResultRecorder'
import { findUndoIndex } from '../../core/undo'
import { CheeseIcon, MouseBadgeIcon, OpponentAvatar } from './Avatars'
import { PeynirKitchenScene } from './StagePeynir'
import {
  OPPONENTS,
  applyMove,
  chooseOpponentMove,
  createInitialState,
  getHintMove,
  getLegalPawnMoves,
  getOpponentProfile,
  validateWallPlacement,
} from './rules'
import type {
  HintSuggestion,
  OpponentId,
  PeynirMove,
  PeynirState,
  Pos,
  Wall,
  WallValidation,
} from './rules'
import './styles.css'

type ActionMode = 'auto' | 'wall-h' | 'wall-v'

interface SavedData {
  state: PeynirState
  history: PeynirState[]
  mode: Extract<PlayMode, 'bot' | 'pvp'>
  opponentId: OpponentId
}

export default function PeynirPesindeGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])
  const hasResumableMatch = Boolean(
    initialSaved && initialSaved.state.moveCount > 0 && initialSaved.state.winner === null,
  )

  const [state, setState] = useState<PeynirState>(() => initialSaved?.state ?? createInitialState())
  const [history, setHistory] = useState<PeynirState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<Extract<PlayMode, 'bot' | 'pvp'>>(() => initialSaved?.mode ?? 'bot')
  const [opponentId, setOpponentId] = useState<OpponentId>(() => initialSaved?.opponentId ?? 'spark')
  const [showPicker, setShowPicker] = useState<boolean>(() => !hasResumableMatch)
  const [pickerMode, setPickerMode] = useState<Extract<PlayMode, 'bot' | 'pvp'>>(mode)
  const [pickerOpponent, setPickerOpponent] = useState<OpponentId>(opponentId)

  const [viewMode, setViewMode] = useState<'3d' | '25d'>('3d')
  const [resetToken, setResetToken] = useState(0)
  const [actionMode, setActionMode] = useState<ActionMode>('auto')
  const [stagedWall, setStagedWall] = useState<Wall | null>(null)
  const [hint, setHint] = useState<HintSuggestion | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)

  const opponent = useMemo(() => getOpponentProfile(opponentId), [opponentId])

  const p1Label = useMemo(() => {
    const custom = settings.teacherMode ? settings.teacherP1Name.trim() : ''
    if (custom) return custom
    return mode === 'bot' ? 'Sen' : '1. Oyuncu'
  }, [settings.teacherMode, settings.teacherP1Name, mode])

  const p2Label = useMemo(() => {
    if (mode === 'bot') return opponent.name
    const custom = settings.teacherMode ? settings.teacherP2Name.trim() : ''
    return custom || '2. Oyuncu'
  }, [mode, opponent.name, settings.teacherMode, settings.teacherP2Name])

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(id)
  }, [toast])

  // Auto-save active match
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0) {
      saveGameState<SavedData>(meta.id, { state, history, mode, opponentId })
    }
  }, [state, history, mode, opponentId, meta.id])

  const resultPayload = useMemo<GameResultPayload | null>(() => {
    if (state.winner === null) return null
    const isP1Win = state.winner === 1
    return {
      title:
        mode === 'bot'
          ? isP1Win
            ? 'Peynire İlk Sen Ulaştın!'
            : `${opponent.name} Peynire Ulaştı`
          : `${isP1Win ? p1Label : p2Label} Peyniri Kaptı!`,
      subtitle: `${state.moveCount} hamle • Kalan engel: ${state.wallsLeft[1]} / ${state.wallsLeft[2]}`,
      winner: isP1Win ? 'p1' : 'p2',
    }
  }, [state.winner, state.moveCount, state.wallsLeft, mode, opponent.name, p1Label, p2Label])

  useEffect(() => {
    if (resultPayload && !recordedRef.current) {
      recordedRef.current = true
      if (mode === 'bot') {
        if (resultPayload.winner === 'p1') sfx.win()
        else sfx.lose()
      } else {
        sfx.win()
      }
      recordResult(resultPayload)
    }
  }, [resultPayload, mode, recordResult])

  const isBotTurn = mode === 'bot' && state.turn === 2 && state.winner === null && !showPicker

  const commitMove = useCallback(
    (move: PeynirMove) => {
      const next = applyMove(state, move)
      if (next === state) return
      setHistory((h) => [...h.slice(-60), state])
      setState(next)
      setStagedWall(null)
      setHint(null)
      if (move.type === 'wall') {
        sfx.place()
        setActionMode('auto')
      } else {
        sfx.slide()
      }
    },
    [state],
  )

  // Bot turn execution
  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const timer = window.setTimeout(() => {
      const botMove = chooseOpponentMove(state, opponentId)
      if (botMove) {
        commitMove(botMove)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [isBotTurn, state, opponentId, settings.reducedMotion, settings.teacherMode, commitMove])

  // Keyboard shortcuts: R rotates staged/wall orientation, Escape cancels staging or closes picker
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if (e.key === 'Escape') {
        if (stagedWall) {
          e.preventDefault()
          setStagedWall(null)
          return
        }
        if (showPicker && state.moveCount > 0) {
          e.preventDefault()
          setShowPicker(false)
          return
        }
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r' && !showPicker) {
        e.preventDefault()
        sfx.tap()
        if (stagedWall) {
          setStagedWall((prev) =>
            prev ? { ...prev, orientation: prev.orientation === 'h' ? 'v' : 'h' } : null,
          )
        } else {
          setActionMode((prev) => (prev === 'wall-h' ? 'wall-v' : 'wall-h'))
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stagedWall, showPicker, state.moveCount])

  const legalPawnMoves = useMemo(
    () => (isBotTurn || state.winner !== null || showPicker ? [] : getLegalPawnMoves(state)),
    [state, isBotTurn, showPicker],
  )

  const handleCellClick = (pos: Pos) => {
    if (isBotTurn || state.winner !== null || showPicker) return
    const isLegal = legalPawnMoves.some((m) => m.r === pos.r && m.c === pos.c)
    if (!isLegal) {
      sfx.invalid()
      return
    }
    setActionMode('auto')
    setStagedWall(null)
    commitMove({ type: 'pawn', to: pos })
  }

  const handleInvalidWall = useCallback(
    (check: WallValidation) => {
      sfx.invalid()
      showToast(check.message ?? 'Geçersiz engel konumu.', 'error')
    },
    [showToast],
  )

  const handleDirectWallClick = (wall: Wall) => {
    if (isBotTurn || state.winner !== null || showPicker) return
    const check = validateWallPlacement(state, wall, state.turn)
    if (!check.ok) {
      handleInvalidWall(check)
      return
    }
    commitMove({ type: 'wall', wall })
  }

  const handleStageWall = (wall: Wall) => {
    if (isBotTurn || state.winner !== null || showPicker) return
    sfx.tap()
    setStagedWall(wall)
  }

  const handleConfirmStaged = () => {
    if (!stagedWall || isBotTurn || state.winner !== null) return
    const check = validateWallPlacement(state, stagedWall, state.turn)
    if (!check.ok) {
      handleInvalidWall(check)
      return
    }
    commitMove({ type: 'wall', wall: stagedWall })
  }

  const handleRotateStaged = () => {
    if (!stagedWall) return
    sfx.tap()
    setStagedWall({
      ...stagedWall,
      orientation: stagedWall.orientation === 'h' ? 'v' : 'h',
    })
  }

  const handleUndo = () => {
    const targetIdx = findUndoIndex(history, mode === 'bot', (s) => s.turn === 1)
    if (targetIdx < 0) return
    setState(history[targetIdx])
    setHistory((h) => h.slice(0, targetIdx))
    setStagedWall(null)
    setHint(null)
    setResultDismissed(false)
    recordedRef.current = false
  }

  const startNewMatch = (
    nextMode: Extract<PlayMode, 'bot' | 'pvp'>,
    nextOpponent: OpponentId,
  ) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setOpponentId(nextOpponent)
    setState(createInitialState())
    setHistory([])
    setActionMode('auto')
    setStagedWall(null)
    setHint(null)
    setResultDismissed(false)
    recordedRef.current = false
    resetRecord()
    setToast(null)
    setShowPicker(false)
  }

  const handleRestart = () => {
    startNewMatch(mode, opponentId)
  }

  const handleToggleHint = () => {
    if (isBotTurn || state.winner !== null) return
    sfx.tap()
    if (hint) {
      setHint(null)
      return
    }
    const suggestion = getHintMove(state)
    if (suggestion) {
      setHint(suggestion)
      showToast(suggestion.reason, 'info')
    }
  }

  const handleCycleWallMode = () => {
    if (isBotTurn || state.winner !== null) return
    sfx.tap()
    setStagedWall(null)
    setActionMode((prev) =>
      prev === 'auto' ? 'wall-h' : prev === 'wall-h' ? 'wall-v' : 'auto',
    )
  }

  const turnText = useMemo(() => {
    if (state.winner !== null) {
      return state.winner === 1 ? `${p1Label} kazandı!` : `${p2Label} kazandı!`
    }
    if (isBotTurn) return `${opponent.name} düşünüyor...`
    if (mode === 'bot') return 'Sıra sende'
    return state.turn === 1 ? `${p1Label} sırası` : `${p2Label} sırası`
  }, [state.winner, state.turn, isBotTurn, opponent.name, mode, p1Label, p2Label])

  const stagedCheck = useMemo(() => {
    if (!stagedWall) return null
    return validateWallPlacement(state, stagedWall, state.turn)
  }, [stagedWall, state])

  const canUndo = useMemo(
    () => !isBotTurn && findUndoIndex(history, mode === 'bot', (s) => s.turn === 1) >= 0,
    [isBotTurn, history, mode],
  )

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={mode === 'bot' ? `${opponent.name} (${opponent.levelLabel})` : '2 Kişi Yan Yana'}
      canUndo={canUndo}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
      extraHeaderActions={
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            sfx.tap()
            setPickerMode(mode)
            setPickerOpponent(opponentId)
            setShowPicker(true)
          }}
          title="Rakip veya oyun modu değiştir"
        >
          <Swords size={15} />
          <span>Rakip</span>
        </button>
      }
    >
      <div className={`peynir-arena ${settings.teacherLargeText ? 'teacher-large-text' : ''}`}>
        <PeynirKitchenScene
          state={state}
          legalPawnMoves={legalPawnMoves}
          actionMode={actionMode}
          stagedWall={stagedWall}
          hint={hint}
          viewMode={viewMode}
          resetToken={resetToken}
          isBotTurn={isBotTurn}
          reducedMotion={settings.reducedMotion}
          colorblindPatterns={settings.colorblindPatterns}
          onCellClick={handleCellClick}
          onDirectWallClick={handleDirectWallClick}
          onStageWall={handleStageWall}
          onInvalidWall={handleInvalidWall}
        />

        {/* Top-left Opponent / P2 badge */}
        <div
          className={`peynir-hud-card peynir-hud-opp ${state.turn === 2 && state.winner === null ? 'active' : ''}`}
          aria-live="polite"
        >
          {mode === 'bot' ? (
            <OpponentAvatar id={opponentId} size={40} />
          ) : (
            <MouseBadgeIcon player={2} size={40} />
          )}
          <div className="peynir-hud-meta">
            <span className="peynir-hud-name">{p2Label}</span>
            <span className="peynir-hud-sub">{state.wallsLeft[2]} engel</span>
          </div>
        </div>

        {/* Top-center Turn Pill + Hint */}
        <div className="peynir-hud-turn-wrap">
          <div className="peynir-hud-turn" role="status" aria-live="polite">
            <CheeseIcon size={20} />
            <span>{turnText}</span>
          </div>
          {!isBotTurn && state.winner === null && (
            <button
              type="button"
              className={`peynir-hint-btn ${hint ? 'active' : ''}`}
              onClick={handleToggleHint}
              aria-pressed={Boolean(hint)}
              title="En iyi hamle ipucunu göster"
            >
              <Lightbulb size={15} />
              <span>İpucu</span>
            </button>
          )}
        </div>

        {/* Bottom-left Player 1 badge */}
        <div
          className={`peynir-hud-card peynir-hud-player ${state.turn === 1 && state.winner === null ? 'active' : ''}`}
        >
          <MouseBadgeIcon player={1} size={40} />
          <div className="peynir-hud-meta">
            <span className="peynir-hud-name">{p1Label}</span>
            <span className="peynir-hud-sub">{state.wallsLeft[1]} engel</span>
          </div>
        </div>

        {/* Staged Wall Floating Confirm Bar */}
        {stagedWall && (
          <div className="peynir-wall-confirm" role="group" aria-label="Engel yerleştirme onayı">
            <button
              type="button"
              className="peynir-confirm-btn ok"
              disabled={!stagedCheck?.ok}
              onClick={handleConfirmStaged}
            >
              <Check size={15} />
              <span>Engeli Koy</span>
            </button>
            <button
              type="button"
              className="peynir-confirm-btn rotate"
              onClick={handleRotateStaged}
              title="Engeli döndür (R)"
            >
              <RotateCw size={15} />
              <span>Döndür</span>
            </button>
            <button
              type="button"
              className="peynir-confirm-btn cancel"
              onClick={() => {
                sfx.tap()
                setStagedWall(null)
              }}
              aria-label="Engeli iptal et"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Bottom-right Controls: Wall mode helper + 2.5D / 3D toggle */}
        <div className="peynir-hud-controls">
          {!isBotTurn && state.winner === null && state.wallsLeft[state.turn] > 0 && (
            <button
              type="button"
              className={`peynir-wall-toggle ${actionMode !== 'auto' ? 'active' : ''}`}
              onClick={handleCycleWallMode}
              title="Engel yerleştirme yönünü seç (R)"
              aria-label="Engel yerleştirme yönünü seç"
            >
              <span aria-hidden="true">🧱</span>
              <span className="peynir-wall-toggle-label">
                {actionMode === 'wall-h'
                  ? 'Yatay Engel'
                  : actionMode === 'wall-v'
                    ? 'Dikey Engel'
                    : 'Engel Koy'}
              </span>
            </button>
          )}

          {viewMode === '3d' && (
            <button
              type="button"
              className="peynir-cam-reset"
              onClick={() => {
                sfx.tap()
                setResetToken((t) => t + 1)
              }}
              title="Kamera açısını sıfırla"
              aria-label="Kamera açısını sıfırla"
            >
              <RotateCcw size={15} />
            </button>
          )}

          <div className="peynir-cam-pill" role="group" aria-label="Kamera görünümü">
            <button
              type="button"
              className={`peynir-cam-btn ${viewMode === '25d' ? 'active' : ''}`}
              aria-pressed={viewMode === '25d'}
              onClick={() => {
                sfx.tap()
                setViewMode('25d')
              }}
            >
              2.5D
            </button>
            <button
              type="button"
              className={`peynir-cam-btn ${viewMode === '3d' ? 'active' : ''}`}
              aria-pressed={viewMode === '3d'}
              onClick={() => {
                sfx.tap()
                setViewMode('3d')
              }}
            >
              3D
            </button>
          </div>
        </div>

        {/* Start / Opponent Picker Modal */}
        {showPicker && (
          <div className="peynir-picker-backdrop" role="dialog" aria-modal="true" aria-label="Rakip seçimi">
            <div className="peynir-picker-card">
              <h2 className="peynir-picker-title">Peynir Peşinde</h2>
              <p className="peynir-picker-sub">
                {pickerMode === 'bot' ? 'Rakibini seç' : 'Aynı ekranda karşılıklı oyna'}
              </p>

              <div className="peynir-mode-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={pickerMode === 'bot'}
                  className={`peynir-mode-tab ${pickerMode === 'bot' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.tap()
                    setPickerMode('bot')
                  }}
                >
                  🤖 Yapay Zekâ
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pickerMode === 'pvp'}
                  className={`peynir-mode-tab ${pickerMode === 'pvp' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.tap()
                    setPickerMode('pvp')
                  }}
                >
                  <Users size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  2 Kişi
                </button>
              </div>

              {pickerMode === 'bot' ? (
                <div className="peynir-opp-grid">
                  {OPPONENTS.map((opp) => {
                    const selected = pickerOpponent === opp.id
                    return (
                      <button
                        key={opp.id}
                        type="button"
                        className={`peynir-opp-card ${opp.darkCard ? 'dark' : ''} ${selected ? 'selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => {
                          sfx.tap()
                          setPickerOpponent(opp.id)
                        }}
                      >
                        <OpponentAvatar id={opp.id} size={52} />
                        <span className="peynir-opp-name">{opp.name}</span>
                        <span className="peynir-opp-level">{opp.levelLabel}</span>
                        {opp.badge && (
                          <span className="peynir-opp-badge">💡 {opp.badge}</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="peynir-pvp-box">
                  <div className="peynir-pvp-avatars">
                    <MouseBadgeIcon player={1} size={52} />
                    <span>VS</span>
                    <MouseBadgeIcon player={2} size={52} />
                  </div>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#78502c' }}>
                    Mavi Fare ve Kırmızı Fare karşıdaki peynire yarışıyor!
                  </span>
                </div>
              )}

              <button
                type="button"
                className="peynir-play-btn"
                onClick={() => {
                  sfx.tap()
                  startNewMatch(pickerMode, pickerOpponent)
                }}
              >
                <Play size={18} fill="currentColor" />
                <span>Oyna</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </GameFrame>
  )
}
