import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { findUndoIndex } from '../../core/undo'
import { useResultRecorder } from '../../core/useResultRecorder'
import { ChessPieceGroup, ChessPieceIcon } from './ChessPiecesSvg'
import type { BotWorkerRequest, BotWorkerResponse } from './bot.worker'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  findKingSq,
  getLegalMoves,
  rcToSq,
} from './rules'
import type { ChessMove, ChessState, PromoType } from './rules'

interface SavedData {
  state: ChessState
  history: ChessState[]
  mode: PlayMode
  difficulty: Difficulty
}

const CELL = 44
const PAD = 18
const SVG_SIZE = PAD * 2 + 8 * CELL

const PROMO_OPTIONS: readonly { type: PromoType; label: string }[] = [
  { type: 'q', label: 'Vezir' },
  { type: 'r', label: 'Kale' },
  { type: 'b', label: 'Fil' },
  { type: 'n', label: 'At' },
]

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const

export default function SatrancGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedData>(meta.id), [meta.id])

  const [state, setState] = useState<ChessState>(() => initialSaved?.state ?? createInitialState())
  const [history, setHistory] = useState<ChessState[]>(() => initialSaved?.history ?? [])
  const [mode, setMode] = useState<PlayMode>(() => initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialSaved?.difficulty ?? 'orta')
  const [selectedSq, setSelectedSq] = useState<number | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string; key: number } | null>(null)
  const [callout, setCallout] = useState<{ text: string; tone: 'bonus' | 'win' | 'error'; key: number } | null>(null)
  const [resultDismissed, setResultDismissed] = useState(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const prevStateRef = useRef(state)
  const workerRef = useRef<Worker | null>(null)
  const workerReqIdRef = useRef(0)
  const names = getPlayerNames(settings, mode === 'bot', {
    p1: 'Beyaz',
    p2: 'Siyah',
    bot: 'Bot',
  })

  useEffect(() => {
    if (!sparkle) return
    const id = window.setTimeout(() => setSparkle(null), 460)
    return () => window.clearTimeout(id)
  }, [sparkle])

  useEffect(() => {
    if (!callout) return
    const id = window.setTimeout(() => setCallout(null), 1000)
    return () => window.clearTimeout(id)
  }, [callout])

  useEffect(() => {
    const prev = prevStateRef.current
    const isForwardMove =
      state.lastMove !== null &&
      state.lastMove !== prev.lastMove &&
      (state.fullMoveNumber > prev.fullMoveNumber ||
        (state.fullMoveNumber === prev.fullMoveNumber && prev.turn === 'w' && state.turn === 'b'))

    if (isForwardMove && state.lastMove) {
      const move = state.lastMove
      const r = Math.floor(move.to / 8)
      const c = move.to % 8
      setSparkle({
        x: PAD + c * CELL + CELL / 2,
        y: PAD + r * CELL + CELL / 2,
        color: move.captured || move.isEnPassant ? '#FF5E5B' : '#FFB300',
        key: ++fxIdRef.current,
      })

      if (state.status === 'check' || state.status === 'checkmate') {
        setCallout({ text: 'ŞAH!', tone: 'error', key: ++fxIdRef.current })
      } else if (move.promotion) {
        setCallout({ text: 'TERFİ! 👑', tone: 'bonus', key: ++fxIdRef.current })
      } else if (move.castle) {
        setCallout({ text: 'ROK!', tone: 'bonus', key: ++fxIdRef.current })
      }
    }
    prevStateRef.current = state
  }, [state])

  useEffect(() => {
    if (state.winner !== null) {
      clearGameState(meta.id)
    } else if (state.fullMoveNumber > 1 || state.turn === 'b') {
      saveGameState<SavedData>(meta.id, { state, history, mode, difficulty })
    }
  }, [state, history, mode, difficulty, meta.id])

  useEffect(() => {
    return () => {
      workerRef.current?.terminate()
      workerRef.current = null
    }
  }, [])

  const resultPayload = useMemo<GameResultPayload | null>(() => {
    if (state.winner === null) return null
    const drawSubtitle =
      state.status === 'stalemate'
        ? 'Pat! Yasal hamle kalmadı.'
        : state.status === 'draw_insufficient'
          ? 'Yetersiz materyal nedeniyle beraberlik.'
          : state.status === 'draw_repetition'
            ? 'Üç kez konum tekrarı nedeniyle beraberlik.'
            : '50 hamle kuralı nedeniyle beraberlik.'
    return {
      title:
        state.winner === 'draw'
          ? 'Berabere!'
          : mode === 'bot'
            ? state.winner === 'w'
              ? 'Şah Mat! Oyunu Kazandın'
              : 'Şah Mat! Bot Kazandı'
            : state.winner === 'w'
              ? `Şah Mat! ${names.p1} Kazandı`
              : `Şah Mat! ${names.p2} Kazandı`,
      subtitle:
        state.winner === 'draw'
          ? drawSubtitle
          : `${state.fullMoveNumber} hamlede şah-mat ile sonuçlandı.`,
      winner: state.winner === 'draw' ? 'draw' : state.winner === 'w' ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
    }
  }, [state.winner, state.status, state.fullMoveNumber, mode, names.p1, names.p2])

  const prevWinnerRef = useRef<ChessState['winner']>(null)
  useEffect(() => {
    const prevWinner = prevWinnerRef.current
    prevWinnerRef.current = state.winner
    if (!resultPayload || prevWinner !== null) return
    if (resultPayload.winner === 'draw') {
      sfx.turn()
    } else if (mode === 'bot') {
      if (resultPayload.winner === 'p1') sfx.win()
      else sfx.lose()
    } else {
      sfx.win()
    }
    recordResult(resultPayload)
  }, [resultPayload, state.winner, mode, recordResult])

  const isBotTurn = mode === 'bot' && state.turn === 'b' && state.winner === null

  const legalMoves = useMemo(
    () => (isBotTurn || state.winner !== null ? [] : getLegalMoves(state, state.turn)),
    [state, isBotTurn],
  )

  const movesFromSelected = useMemo(() => {
    if (selectedSq === null) return []
    return legalMoves.filter((m) => m.from === selectedSq)
  }, [legalMoves, selectedSq])

  const targetSqMap = useMemo(() => {
    const map = new Map<number, ChessMove[]>()
    for (const m of movesFromSelected) {
      const list = map.get(m.to) ?? []
      list.push(m)
      map.set(m.to, list)
    }
    return map
  }, [movesFromSelected])

  const commitMove = useCallback((move: ChessMove) => {
    const next = applyMove(state, move)
    if (next === state) return
    setHistory((h) => [...h.slice(-80), state])
    setState(next)
    if (move.captured || move.isEnPassant) sfx.capture()
    else sfx.slide()
    setSelectedSq(null)
    setPendingPromo(null)
  }, [state])

  useEffect(() => {
    if (!isBotTurn) return
    const reqId = ++workerReqIdRef.current
    const minDelay = settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850
    const startedAt = Date.now()
    let cancelled = false
    let applyTimer: number | null = null

    const deliver = (botMove: ChessMove | null) => {
      if (cancelled || reqId !== workerReqIdRef.current || !botMove) return
      const wait = Math.max(0, minDelay - (Date.now() - startedAt))
      applyTimer = window.setTimeout(() => {
        if (!cancelled && reqId === workerReqIdRef.current) {
          commitMove(botMove)
        }
      }, wait)
    }

    const runSyncFallback = () => {
      applyTimer = window.setTimeout(() => {
        if (cancelled || reqId !== workerReqIdRef.current) return
        const botMove = chooseBotMove(state, difficulty)
        if (botMove) commitMove(botMove)
      }, minDelay)
    }

    try {
      if (typeof Worker === 'undefined') {
        runSyncFallback()
      } else {
        if (!workerRef.current) {
          workerRef.current = new Worker(new URL('./bot.worker.ts', import.meta.url), {
            type: 'module',
          })
        }
        const worker = workerRef.current
        const onMessage = (event: MessageEvent<BotWorkerResponse>) => {
          if (event.data.id !== reqId) return
          deliver(event.data.move)
        }
        const onError = () => {
          worker.removeEventListener('message', onMessage)
          worker.removeEventListener('error', onError)
          worker.terminate()
          workerRef.current = null
          runSyncFallback()
        }
        worker.addEventListener('message', onMessage)
        worker.addEventListener('error', onError)
        const payload: BotWorkerRequest = { id: reqId, state, difficulty }
        worker.postMessage(payload)

        return () => {
          cancelled = true
          workerReqIdRef.current++
          if (applyTimer !== null) window.clearTimeout(applyTimer)
          worker.removeEventListener('message', onMessage)
          worker.removeEventListener('error', onError)
        }
      }
    } catch {
      runSyncFallback()
    }

    return () => {
      cancelled = true
      workerReqIdRef.current++
      if (applyTimer !== null) window.clearTimeout(applyTimer)
    }
  }, [isBotTurn, state, difficulty, settings.reducedMotion, settings.teacherMode, commitMove])

  const handleSquareClick = (sq: number) => {
    if (isBotTurn || state.winner !== null || pendingPromo !== null) return

    if (selectedSq !== null) {
      const candidates = targetSqMap.get(sq)
      if (candidates && candidates.length > 0) {
        if (candidates.length > 1 && candidates[0].promotion) {
          sfx.tap()
          setPendingPromo({ from: selectedSq, to: sq })
        } else {
          commitMove(candidates[0])
        }
        return
      }
    }

    const piece = state.board[sq]
    if (piece && piece.color === state.turn) {
      sfx.tap()
      setSelectedSq((prev) => (prev === sq ? null : sq))
    } else {
      setSelectedSq(null)
    }
  }

  const handleChoosePromotion = (promo: PromoType) => {
    if (!pendingPromo) return
    commitMove({ from: pendingPromo.from, to: pendingPromo.to, promotion: promo })
  }

  const handleUndo = () => {
    if (history.length === 0 || state.winner !== null || isBotTurn) return
    const idx = findUndoIndex(history, mode === 'bot', (s) => s.turn === 'w')
    if (idx < 0) return
    workerReqIdRef.current++
    setState(history[idx])
    setHistory((h) => h.slice(0, idx))
    setSelectedSq(null)
    setPendingPromo(null)
    setResultDismissed(false)
  }

  const handleRestart = () => {
    workerReqIdRef.current++
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setSelectedSq(null)
    setPendingPromo(null)
    setResultDismissed(false)
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    workerReqIdRef.current++
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialState())
    setHistory([])
    setSelectedSq(null)
    setPendingPromo(null)
    setResultDismissed(false)
    resetRecord()
  }

  const checkedKingSq =
    state.status === 'check' || state.status === 'checkmate'
      ? findKingSq(state.board, state.turn)
      : -1

    // 8x8 Chessboard
  const boardElement = (
    <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 3 }}>
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            style={{ display: 'block', maxHeight: '58dvh' }}
            role="img"
            aria-label="8x8 Satranç tahtası"
          >
            <SvgTabletopDefs />

            {/* Rank & File Labels */}
            {Array.from({ length: 8 }, (_, i) => (
              <g key={`lbl-${i}`} fill="#FFF4DC" fontSize="10" fontWeight="700" opacity={0.9}>
                <text x={7} y={PAD + i * CELL + CELL / 2 + 3.5} textAnchor="middle">
                  {8 - i}
                </text>
                <text x={PAD + i * CELL + CELL / 2} y={SVG_SIZE - 5} textAnchor="middle">
                  {FILES[i]}
                </text>
              </g>
            ))}

            {/* 64 Squares */}
            {Array.from({ length: 8 }, (_, r) =>
              Array.from({ length: 8 }, (_, c) => {
                const sq = rcToSq(r, c)
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const isLight = (r + c) % 2 === 0
                const isSelected = selectedSq === sq
                const isTarget = targetSqMap.has(sq)
                const isLast =
                  state.lastMove !== null &&
                  (state.lastMove.from === sq || state.lastMove.to === sq)
                const isLastDest = state.lastMove !== null && state.lastMove.to === sq
                const isCheckedKing = checkedKingSq === sq
                const piece = state.board[sq]
                const halfMoveKey = state.fullMoveNumber * 2 + (state.turn === 'b' ? 1 : 0)

                return (
                  <g
                    key={`sq-${sq}`}
                    onClick={() => handleSquareClick(sq)}
                    style={{
                      cursor:
                        isTarget || (piece && piece.color === state.turn && !isBotTurn)
                          ? 'pointer'
                          : 'default',
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={CELL}
                      height={CELL}
                      fill={isLight ? '#FFF4DC' : '#C99156'}
                    />
                    {isLast && (
                      <rect
                        x={x}
                        y={y}
                        width={CELL}
                        height={CELL}
                        fill="#FFB300"
                        opacity={0.34}
                      />
                    )}
                    {isCheckedKing && (
                      <rect
                        x={x}
                        y={y}
                        width={CELL}
                        height={CELL}
                        fill="#EF4444"
                        opacity={0.62}
                      />
                    )}
                    {isSelected && (
                      <rect
                        x={x + 1.5}
                        y={y + 1.5}
                        width={CELL - 3}
                        height={CELL - 3}
                        fill="rgba(255, 208, 102, 0.36)"
                        stroke="#FF9E1B"
                        strokeWidth={2.5}
                      />
                    )}

                    {/* Vector Staunton Piece */}
                    {piece && (
                      <ChessPieceGroup
                        piece={piece}
                        cx={x + CELL / 2}
                        cy={y + CELL / 2}
                        colorblind={settings.colorblindPatterns}
                        animClass={isSelected ? 'piece-selected' : isLastDest ? 'anim-pop' : undefined}
                        animKey={isLastDest ? `pc-${sq}-${halfMoveKey}` : `pc-${sq}`}
                      />
                    )}

                    {/* Legal Move Dot or Capture Ring */}
                    {isTarget &&
                      (piece || targetSqMap.get(sq)?.[0].isEnPassant ? (
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={18.5}
                          fill="none"
                          stroke="#16A34A"
                          strokeWidth={3.6}
                          opacity={0.94}
                          className="anim-pulse-target"
                        />
                      ) : (
                        <circle
                          cx={x + CELL / 2}
                          cy={y + CELL / 2}
                          r={6.8}
                          fill="#16A34A"
                          opacity={0.9}
                          className="anim-pulse-target"
                        />
                      ))}
                  </g>
                )
              }),
            )}

            {sparkle && (
              <SparkleBurst
                key={sparkle.key}
                x={sparkle.x}
                y={sparkle.y}
                color={sparkle.color}
                radius={22}
              />
            )}
          </svg>
        </div>
      </div>
  )

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`FIDE Satranç • ${mode === 'bot' ? 'Bot' : '2 Kişi'}`}
      canUndo={history.length > 0 && !isBotTurn && state.winner === null}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      result={resultDismissed ? null : resultPayload}
      onDismissResult={() => setResultDismissed(true)}
      board={boardElement}
    >
      {/* Mode & Difficulty */}
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => handleModeChange('bot')}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => handleModeChange('pvp')}
          >
            2 Kişi
          </button>
        </div>

        {mode === 'bot' && (
          <div className="seg-group" role="group" aria-label="Zorluk">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  setDifficulty(d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Captured Trays & Active Turn */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'w' && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#F3E8D0' }} />
            <span>{mode === 'bot' ? `${names.p1} (Sen)` : names.p1}</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              minHeight: 18,
              overflow: 'hidden',
            }}
          >
            {state.captured.w.length > 0
              ? state.captured.w.map((t, i) => (
                  <ChessPieceIcon key={`cw-${i}`} type={t} color="b" size={16} />
                ))
              : '—'}
          </div>
        </div>

        <div className={`score-box ${state.turn === 'b' && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#231D1A' }} />
            <span>{mode === 'bot' ? `Siyah (${names.p2})` : names.p2}</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              minHeight: 18,
              overflow: 'hidden',
            }}
          >
            {state.captured.b.length > 0
              ? state.captured.b.map((t, i) => (
                  <ChessPieceIcon key={`cb-${i}`} type={t} color="w" size={16} />
                ))
              : '—'}
          </div>
        </div>
      </div>



      {callout && <FloatingCallout key={callout.key} text={callout.text} tone={callout.tone} />}

      {/* Promotion Picker Modal */}
      {pendingPromo && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ textAlign: 'center' }}>
            <h3>Piyon Terfisi</h3>
            <p>Terfi etmek istediğin taşı seç:</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 14 }}>
              {PROMO_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  className="btn btn-oak"
                  style={{ flexDirection: 'column', height: 74, gap: 4, padding: 8 }}
                  onClick={() => handleChoosePromotion(opt.type)}
                >
                  <ChessPieceIcon type={opt.type} color={state.turn} size={32} />
                  <span style={{ fontSize: '0.76rem' }}>{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  sfx.tap()
                  setPendingPromo(null)
                }}
              >
                İptal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Bar */}
      <div
        className="status-bar"
        style={state.status === 'check' ? { borderColor: 'var(--danger)' } : undefined}
      >
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.turn === 'w' ? '#F3E8D0' : '#231D1A' }}
          />
          {state.winner
            ? state.winner === 'draw'
              ? 'Oyun berabere sonuçlandı.'
              : `Şah Mat! ${state.winner === 'w' ? names.p1 : names.p2} kazandı.`
            : isBotTurn
              ? 'Bot hamle hesaplıyor...'
              : state.status === 'check'
                ? 'ŞAH! Şahını koruyan bir hamle yapmalısın.'
                : `${state.turn === 'w' ? names.p1 : names.p2} hamle sırası • Hamle #${state.fullMoveNumber}`}
        </span>
      </div>
    </GameFrame>
  )
}
