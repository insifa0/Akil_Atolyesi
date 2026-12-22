import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { TEAM_COLORS } from '../../core/types'
import { sfx } from '../../core/audio'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  BIT_COLOR,
  BIT_HOLLOW,
  BIT_SHAPE,
  BIT_SIZE,
  BOARD_SIZE,
  canGivePiece,
  canPlacePiece,
  chooseBotGivePiece,
  chooseBotPlacement,
  createInitialState,
  describePiece,
  describeSharedAttributes,
  givePiece,
  placePiece,
} from './rules'
import type { PieceId, QuartoState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

interface SavedQuarto {
  state: QuartoState
  history: QuartoState[]
  mode: PlayMode
}

const CELL = 82
const PAD = 16
const SVG_SIZE = PAD * 2 + CELL * BOARD_SIZE

interface PieceGlyphProps {
  piece: PieceId
  cx: number
  cy: number
  scale?: number
  colorblind: boolean
  highlighted?: boolean
}

/** 100% top-down legible Quarto piece glyph encoding all 4 bits unmistakably */
function QuartoPieceGlyph({
  piece,
  cx,
  cy,
  scale = 1,
  colorblind,
  highlighted = false,
}: PieceGlyphProps) {
  const isCoral = (piece & BIT_COLOR) !== 0
  const isSquare = (piece & BIT_SHAPE) !== 0
  const isSmall = (piece & BIT_SIZE) !== 0
  const isHollow = (piece & BIT_HOLLOW) !== 0

  const outerR = (isSmall ? 18 : 29) * scale
  const holeR = (isSmall ? 7.5 : 12.5) * scale
  const fill = colorblind
    ? isCoral
      ? 'url(#pat-coral)'
      : 'url(#pat-ivory)'
    : isCoral
      ? 'url(#grad-coral)'
      : 'url(#grad-ivory)'
  const stroke = highlighted ? '#FFD166' : isCoral ? '#5E1E15' : '#6E5A3E'
  const strokeW = highlighted ? 3.5 * scale : 2.2 * scale

  return (
    <g filter="url(#piece-shadow)">
      {isSquare ? (
        <rect
          x={cx - outerR}
          y={cy - outerR}
          width={outerR * 2}
          height={outerR * 2}
          rx={5 * scale}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeW}
        />
      ) : (
        <circle
          cx={cx}
          cy={cy}
          r={outerR}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeW}
        />
      )}

      {/* Center attribute: Hollow ring vs Solid dot/gloss */}
      {isHollow ? (
        <circle
          cx={cx}
          cy={cy}
          r={holeR}
          fill="#0E252C"
          stroke={isCoral ? '#FFD9D2' : '#5A462C'}
          strokeWidth={1.8 * scale}
        />
      ) : (
        <circle
          cx={cx}
          cy={cy}
          r={holeR * 0.48}
          fill={isCoral ? '#F8C5BC' : '#FFFDF7'}
          opacity={0.75}
        />
      )}

      {/* Subtle corner badge in colorblind mode to reinforce Coral vs Ivory */}
      {colorblind && !isHollow && (
        <text
          x={cx}
          y={cy + 4 * scale}
          textAnchor="middle"
          fontSize={10 * scale}
          fontWeight="800"
          fill={isCoral ? '#FFF4EE' : '#5A4A32'}
          pointerEvents="none"
        >
          {isCoral ? TEAM_COLORS[1].symbol : TEAM_COLORS[0].symbol}
        </text>
      )}
    </g>
  )
}

export default function DortOzellikGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedQuarto>(meta.id), [meta.id])

  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [state, setState] = useState<QuartoState>(
    () => initialSaved?.state ?? createInitialState(),
  )
  const [history, setHistory] = useState<QuartoState[]>(() => initialSaved?.history ?? [])
  const [hoverCell, setHoverCell] = useState<number | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [resultModal, setResultModal] = useState<GameResultPayload | null>(null)

  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Save/Resume
  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.moveCount > 0 || state.activePiece !== null) {
      saveGameState<SavedQuarto>(meta.id, { state, history: history.slice(-24), mode })
    }
  }, [state, history, mode, meta.id])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Oyuncu 1',
    p2: 'Oyuncu 2',
    bot: 'Bot',
  })

  // Record finish
  useEffect(() => {
    if (state.winner === null) {
      recordedRef.current = false
      return
    }
    if (recordedRef.current) return
    recordedRef.current = true

    const shared = describeSharedAttributes(state.board, state.winningLine, state.winningAttrMask)
    const attrText = shared.length > 0 ? `Ortak özellik: ${shared.join(' + ')}` : ''

    let payload: GameResultPayload
    if (state.winner === 'draw') {
      sfx.turn()
      payload = {
        title: 'Berabere!',
        subtitle: '16 taşın tamamı yerleşti, ortak 4’lü oluşmadı.',
        winner: 'draw',
      }
    } else if (state.winner === 1) {
      sfx.win()
      payload = {
        title: mode === 'bot' ? 'Quarto! Kazandın!' : `${names.p1} Kazandı!`,
        subtitle: attrText,
        winner: 'p1',
      }
    } else {
      if (mode === 'bot') sfx.lose()
      else sfx.win()
      payload = {
        title: mode === 'bot' ? 'Bot Quarto Yaptı' : `${names.p2} Kazandı!`,
        subtitle: attrText,
        winner: mode === 'bot' ? 'lose' : 'p2',
      }
    }

    setResultModal(payload)
    recordResult(payload)
  }, [state.winner, state.board, state.winningLine, state.winningAttrMask, mode, names.p1, names.p2, recordResult])

  const isBotTurn = mode === 'bot' && state.winner === null && state.currentPlayer === 2

  useEffect(() => {
    if (!isBotTurn) return
    const delay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850

    if (state.phase === 'place') {
      const timer = window.setTimeout(() => {
        const cell = chooseBotPlacement(state)
        if (cell === null) return
        const next = placePiece(state, cell)
        if (next === state) return
        setState(next)
        sfx.place()
      }, delay)
      return () => window.clearTimeout(timer)
    }

    if (state.phase === 'give') {
      const timer = window.setTimeout(() => {
        const piece = chooseBotGivePiece(state)
        if (piece === null) return
        const next = givePiece(state, piece)
        if (next === state) return
        setState(next)
        sfx.tap()
      }, delay)
      return () => window.clearTimeout(timer)
    }
  }, [isBotTurn, state, settings.reducedMotion])

  const handleBoardClick = (cellIdx: number) => {
    if (isBotTurn || state.winner !== null) return
    if (state.phase !== 'place') {
      sfx.invalid()
      showToast('Önce aşağıdaki tepsiden rakibine vereceğin taşı seç.', 'error')
      return
    }
    if (!canPlacePiece(state, cellIdx)) {
      sfx.invalid()
      showToast('Bu kare dolu, boş bir kare seç.', 'error')
      return
    }
    setHistory((h) => [...h, state])
    const next = placePiece(state, cellIdx)
    sfx.place()
    setState(next)
  }

  const handlePickPiece = (piece: PieceId) => {
    if (isBotTurn || state.winner !== null) return
    if (state.phase !== 'give') {
      sfx.invalid()
      showToast('Önce elindeki taşı tahtaya yerleştir.', 'error')
      return
    }
    if (!canGivePiece(state, piece)) return
    setHistory((h) => [...h, state])
    const next = givePiece(state, piece)
    sfx.tap()
    setState(next)
  }

  const handleUndo = () => {
    if (history.length === 0 || isBotTurn) return
    let targetIdx = history.length - 1
    if (mode === 'bot') {
      while (targetIdx > 0 && history[targetIdx].currentPlayer !== 1) {
        targetIdx--
      }
    }
    setState(history[targetIdx])
    setHistory(history.slice(0, targetIdx))
    setResultModal(null)
    recordedRef.current = false
  }

  const handleRestart = (nextMode: PlayMode = mode) => {
    clearGameState(meta.id)
    setMode(nextMode)
    setState(createInitialState())
    setHistory([])
    setHoverCell(null)
    setResultModal(null)
    recordedRef.current = false
    resetRecord()
  }

  const winSet = useMemo(() => new Set(state.winningLine), [state.winningLine])
  const p1Name = mode === 'bot' && !(settings.teacherMode && settings.teacherP1Name.trim()) ? 'Sen' : names.p1
  const p2Name = mode === 'bot' ? 'Bot' : names.p2
  const curName = state.currentPlayer === 1 ? p1Name : p2Name

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle="4×4 • 16 Özgün 4-Özellikli Taş"
      canUndo={history.length > 0 && !isBotTurn}
      onUndo={handleUndo}
      onRestart={() => handleRestart(mode)}
      onBack={onBack}
      toast={toast}
      result={resultModal}
      onDismissResult={() => setResultModal(null)}
    >
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'bot') {
                sfx.tap()
                handleRestart('bot')
              }
            }}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => {
              if (mode !== 'pvp') {
                sfx.tap()
                handleRestart('pvp')
              }
            }}
          >
            2 Kişi
          </button>
        </div>

        <span
          className="font-mono"
          style={{
            fontSize: '0.8rem',
            color: state.phase === 'give' ? '#B45309' : 'var(--oak-deep)',
            fontWeight: 800,
          }}
        >
          {state.winner
            ? 'Oyun Bitti'
            : state.phase === 'place'
              ? 'Adım 1/2: Yerleştir'
              : 'Adım 2/2: Rakibe Taş Seç'}
        </span>
      </div>

      {/* Status + Active Handed Piece Preview */}
      <div className="status-bar" style={{ gap: 10 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>
            {state.winner === 'draw'
              ? 'Berabere'
              : state.winner === 1
                ? `${p1Name} Quarto Yaptı!`
                : state.winner === 2
                  ? `${p2Name} Quarto Yaptı!`
                  : isBotTurn
                    ? state.phase === 'place'
                      ? 'Bot taşı yerleştiriyor…'
                      : 'Bot sana taş seçiyor…'
                    : state.phase === 'place'
                      ? `${curName}: Sana verilen taşı yerleştir`
                      : `${curName}: Rakibine vereceğin taşı seç`}
          </span>
          {state.activePiece !== null && (
            <span style={{ fontSize: '0.74rem', color: 'var(--text-soft)', fontWeight: 700 }}>
              Elindeki taş: {describePiece(state.activePiece)}
            </span>
          )}
        </div>

        {state.activePiece !== null && (
          <svg width={48} height={48} viewBox="0 0 72 72" style={{ flexShrink: 0, overflow: 'visible' }}>
            <SvgTabletopDefs />
            <rect
              x={2}
              y={2}
              width={68}
              height={68}
              rx={15}
              fill="#FFF3D1"
              stroke="#FFB300"
              strokeWidth={3}
            />
            <g className="piece-selected">
              <QuartoPieceGlyph
                piece={state.activePiece}
                cx={36}
                cy={36}
                scale={0.84}
                colorblind={settings.colorblindPatterns}
              />
            </g>
          </svg>
        )}
      </div>

      {/* 4x4 Board */}
      <div className="oak-frame">
        <div className="felt-surface board-stage">
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block' }}
            role="grid"
            aria-label="Dört Özellik 4x4 Quarto Tahtası"
            onPointerLeave={() => setHoverCell(null)}
          >
            <SvgTabletopDefs />

            {Array.from({ length: BOARD_SIZE }, (_, r) =>
              Array.from({ length: BOARD_SIZE }, (__, c) => {
                const idx = r * BOARD_SIZE + c
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const cx = x + CELL / 2
                const cy = y + CELL / 2
                const piece = state.board[idx]
                const isWin = winSet.has(idx)
                const isLast = state.lastPlaced === idx
                const canPlaceHere =
                  !isBotTurn && state.winner === null && state.phase === 'place' && piece === null

                return (
                  <g
                    key={`qcell-${idx}`}
                    onPointerEnter={() => setHoverCell(idx)}
                    onClick={() => handleBoardClick(idx)}
                    style={{ cursor: canPlaceHere ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x + 4}
                      y={y + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      rx={13}
                      fill={
                        isWin
                          ? 'rgba(255, 209, 102, 0.36)'
                          : canPlaceHere && hoverCell === idx
                            ? 'rgba(255, 243, 209, 0.34)'
                            : 'rgba(13, 74, 65, 0.5)'
                      }
                      stroke={
                        isWin
                          ? '#FFD166'
                          : isLast
                            ? '#FFE082'
                            : canPlaceHere
                              ? 'rgba(255, 232, 179, 0.72)'
                              : 'rgba(255, 236, 194, 0.32)'
                      }
                      strokeWidth={isWin ? 3 : isLast ? 2.4 : 1.6}
                    />

                    {/* Subtle slot circle / pulsing legal target */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={26}
                      fill="none"
                      stroke={canPlaceHere ? '#FFE082' : 'rgba(255, 236, 194, 0.25)'}
                      strokeWidth={canPlaceHere ? 2.2 : 1.3}
                      strokeDasharray={canPlaceHere ? '6 4' : undefined}
                      className={canPlaceHere ? 'anim-pulse-target' : undefined}
                      pointerEvents="none"
                    />

                    {/* Hover ghost */}
                    {canPlaceHere && hoverCell === idx && state.activePiece !== null && (
                      <g opacity={0.5} pointerEvents="none">
                        <QuartoPieceGlyph
                          piece={state.activePiece}
                          cx={cx}
                          cy={cy}
                          scale={0.95}
                          colorblind={settings.colorblindPatterns}
                        />
                      </g>
                    )}

                    {/* Placed piece */}
                    {piece !== null && (
                      <g className={isLast ? 'piece-normal anim-pop' : 'piece-normal'}>
                        <QuartoPieceGlyph
                          piece={piece}
                          cx={cx}
                          cy={cy}
                          scale={0.96}
                          colorblind={settings.colorblindPatterns}
                          highlighted={isWin}
                        />
                      </g>
                    )}
                  </g>
                )
              }),
            )}

            {/* Sparkle burst on newly placed piece */}
            {state.lastPlaced !== null && state.moveCount > 0 && (() => {
              const r = Math.floor(state.lastPlaced / BOARD_SIZE)
              const c = state.lastPlaced % BOARD_SIZE
              return (
                <SparkleBurst
                  key={`sparkle-${state.moveCount}-${state.lastPlaced}`}
                  x={PAD + c * CELL + CELL / 2}
                  y={PAD + r * CELL + CELL / 2}
                  color="#FFB300"
                  radius={26}
                />
              )
            })()}
          </svg>
        </div>
      </div>

      {/* Reserve Tray (16 Unique Pieces) */}
      <div
        style={{
          padding: '12px 11px 10px',
          borderRadius: 18,
          background: '#FFFFFF',
          border:
            state.phase === 'give' && !isBotTurn && state.winner === null
              ? '2.5px solid #FFB300'
              : '2px solid #EFE0C9',
          boxShadow: '0 6px 14px rgba(130, 82, 24, 0.1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
            fontSize: '0.8rem',
            fontWeight: 700,
            color: 'var(--text-main)',
          }}
        >
          <span>
            {state.phase === 'give' && !isBotTurn && state.winner === null
              ? 'Rakibine vereceğin taşı seç:'
              : 'Kalan Taş Tepsisi'}
          </span>
          <span className="font-mono" style={{ color: 'var(--oak-deep)', fontWeight: 800 }}>
            {state.available.length}/16
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
            gap: 5,
          }}
        >
          {Array.from({ length: 16 }, (_, piece) => {
            const isAvailable = state.available.includes(piece)
            const isSelectable =
              isAvailable && state.phase === 'give' && !isBotTurn && state.winner === null
            const isActive = state.activePiece === piece

            return (
              <button
                key={`tray-${piece}`}
                type="button"
                disabled={!isSelectable}
                aria-label={describePiece(piece)}
                title={describePiece(piece)}
                onClick={() => handlePickPiece(piece)}
                style={{
                  padding: 2,
                  borderRadius: 10,
                  border: isActive
                    ? '2.5px solid #FFB300'
                    : isSelectable
                      ? '2px solid #EBD7BA'
                      : '1.5px dashed #DEC9A8',
                  background: isActive
                    ? '#FFF3D1'
                    : isAvailable
                      ? '#FFFDF8'
                      : '#F6EDE0',
                  boxShadow: isActive
                    ? '0 3px 0 #D98A00'
                    : isSelectable
                      ? '0 2px 0 #DFC7A4'
                      : 'none',
                  cursor: isSelectable ? 'pointer' : 'default',
                  opacity: isAvailable || isActive ? 1 : 0.32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  aspectRatio: '1',
                }}
              >
                <svg viewBox="0 0 72 72" width="100%" height="100%" style={{ overflow: 'visible' }}>
                  <SvgTabletopDefs />
                  {(isAvailable || isActive) && (
                    <g className={isActive ? 'piece-selected' : undefined}>
                      <QuartoPieceGlyph
                        piece={piece}
                        cx={36}
                        cy={36}
                        scale={0.94}
                        colorblind={settings.colorblindPatterns}
                      />
                    </g>
                  )}
                </svg>
              </button>
            )
          })}
        </div>
      </div>
    </GameFrame>
  )
}
