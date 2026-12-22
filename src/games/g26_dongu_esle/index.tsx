import { useCallback, useMemo, useRef, useState } from 'react'
import { RotateCcw, RotateCw, FlipHorizontal2, Sparkles } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  applyBoardAction,
  calculateLevelScore,
  countMatchedTiles,
  generateLoopLevel,
  isBoardSolved,
  isTileMatched,
  solveBoardActions,
  type TileAction,
  type TileState,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

function LoopTileSvg({
  tile,
  colorblind,
  showSparkle,
}: {
  tile: TileState
  colorblind: boolean
  showSparkle?: boolean
}) {
  const isFront = tile.side === 0
  const bg = isFront ? '#FFFDF7' : '#1E4D6B'
  const primary = isFront ? '#FF5E5B' : '#38BDF8'
  const secondary = isFront ? '#FFB300' : '#34D399'
  const ink = isFront ? '#2A2038' : '#F0F9FF'

  return (
    <svg
      viewBox="0 0 100 100"
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        borderRadius: 9,
        overflow: 'visible',
      }}
    >
      <rect x="2" y="2" width="96" height="96" rx="14" fill={bg} stroke={ink} strokeWidth="2.5" strokeOpacity="0.28" />
      {/* Subtle face texture for colorblind/grayscale distinction */}
      {isFront ? (
        <circle cx="84" cy="16" r="5" fill={secondary} stroke={ink} strokeWidth="1.4" />
      ) : (
        <rect x="78" y="10" width="11" height="11" rx="2" fill="none" stroke="#34D399" strokeWidth="2.4" />
      )}
      {colorblind && !isFront && (
        <path
          d="M10 10 L90 90 M30 10 L90 70 M10 30 L70 90"
          stroke="#38BDF8"
          strokeOpacity="0.16"
          strokeWidth="3"
        />
      )}

      {/* Rotatable asymmetric geometric motif */}
      <g transform={`rotate(${tile.rotation * 90} 50 50)`}>
        {tile.motif === 'cornerArc' && (
          <>
            <path
              d="M16 50 A34 34 0 0 1 50 16"
              fill="none"
              stroke={primary}
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              d="M50 84 L50 42 L76 42"
              fill="none"
              stroke={secondary}
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="24" r="8" fill={ink} />
          </>
        )}

        {tile.motif === 'loopPointer' && (
          <>
            <path
              d="M24 72 C24 30, 50 20, 74 26"
              fill="none"
              stroke={primary}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <polygon points="78,27 60,16 63,37" fill={primary} />
            <circle cx="34" cy="68" r="11" fill={secondary} stroke={ink} strokeWidth="2.5" />
          </>
        )}

        {tile.motif === 'chevronBar' && (
          <>
            <polygon points="18,22 76,22 54,50 18,50" fill={primary} />
            <path
              d="M24 74 L74 74 L74 48"
              fill="none"
              stroke={secondary}
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="74" cy="74" r="6" fill={ink} />
          </>
        )}

        {tile.motif === 'splitWave' && (
          <>
            <path
              d="M20 28 Q50 14 80 42"
              fill="none"
              stroke={primary}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <rect x="20" y="54" width="28" height="24" rx="6" fill={secondary} stroke={ink} strokeWidth="2" />
            <polygon points="62,56 82,78 62,78" fill={ink} />
          </>
        )}
      </g>

      {showSparkle && <SparkleBurst x={50} y={50} color="#22C55E" radius={34} />}
    </svg>
  )
}

export default function DonguEsleGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [levelNum, setLevelNum] = useState(1)
  const level = useMemo(() => generateLoopLevel(seed, levelNum), [seed, levelNum])

  const [board, setBoard] = useState<TileState[]>(() => level.initial)
  const [history, setHistory] = useState<TileState[][]>([])
  const [selectedIdx, setSelectedIdx] = useState<number>(4)
  const [tapTool, setTapTool] = useState<'rotate_cw' | 'flip'>('rotate_cw')
  const [movesUsed, setMovesUsed] = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [lastTileFx, setLastTileFx] = useState<{
    idx: number
    kind: 'flip' | 'rotate'
    matched: boolean
    seq: number
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [paused, setPaused] = useState(false)
  const startTimeRef = useRef<number>(Date.now())
  const fxSeqRef = useRef(0)

  const getElapsedSec = () =>
    startTimeRef.current > 0 ? (Date.now() - startTimeRef.current) / 1000 : 1

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const loadLevel = useCallback((nextSeed: number, nextLevelNum: number, resetScore = false) => {
    resetRecord()
    const lv = generateLoopLevel(nextSeed, nextLevelNum)
    setSeed(nextSeed)
    setLevelNum(nextLevelNum)
    setBoard(lv.initial)
    setHistory([])
    setSelectedIdx(4)
    setMovesUsed(0)
    if (resetScore) setTotalScore(0)
    setToast(null)
    setCallout(null)
    setLastTileFx(null)
    setResult(null)
    setPaused(false)
    startTimeRef.current = Date.now()
  }, [])

  const matchedCount = useMemo(() => countMatchedTiles(board, level.target), [board, level.target])

  const performAction = useCallback(
    (idx: number, action: TileAction) => {
      if (paused || result) return
      setSelectedIdx(idx)
      const nextBoard = applyBoardAction(board, idx, action)
      const nextMoves = movesUsed + 1
      setHistory((h) => [...h, board])
      setBoard(nextBoard)
      setMovesUsed(nextMoves)

      const nowMatched = isTileMatched(nextBoard[idx], level.target[idx])
      fxSeqRef.current += 1
      setLastTileFx({
        idx,
        kind: action === 'flip' ? 'flip' : 'rotate',
        matched: nowMatched,
        seq: fxSeqRef.current,
      })

      if (nowMatched) {
        sfx.correct()
      } else {
        sfx.place()
      }

      if (isBoardSolved(nextBoard, level.target)) {
        const earned = calculateLevelScore(level.level, nextMoves, level.optimalMoves, level.moveBudget)
        const nextTotal = totalScore + earned
        setTotalScore(nextTotal)
        setCallout({ id: fxSeqRef.current, text: 'TAM EŞLEŞME! 🎉' })
        const elapsedSec = getElapsedSec()
        const withinBudget = nextMoves <= level.moveBudget
        const payload: GameResultPayload = {
          title: withinBudget ? `Seviye ${level.level} Tamamlandı!` : `Seviye ${level.level} Çözüldü`,
          subtitle: `${nextMoves} hamle (Optimal: ${level.optimalMoves} • Bütçe: ${level.moveBudget})`,
          winner: 'win',
          score: nextTotal,
          timeSec: elapsedSec,
          levelCompleted: level.level,
        }
        sfx.win()
        setResult(payload)
        recordResult(payload)
      } else if (nextMoves === level.moveBudget) {
        setToast({
          text: 'Hamle bütçesine ulaştın — bitirmeye devam edebilir veya bölümü sıfırlayabilirsin.',
          kind: 'error',
        })
      } else {
        setToast(null)
      }
    },
    [paused, result, board, movesUsed, level, totalScore, recordResult],
  )

  const handleUndo = () => {
    if (history.length === 0 || result) return
    const prev = history[history.length - 1]
    setBoard(prev)
    setHistory((h) => h.slice(0, -1))
    setMovesUsed((m) => Math.max(0, m - 1))
    setLastTileFx(null)
    setToast(null)
  }

  const handleHint = () => {
    if (result || paused) return
    const actions = solveBoardActions(board, level.target)
    if (actions.length === 0) return
    const first = actions[0]
    setSelectedIdx(first.index)
    const actionText =
      first.action === 'flip'
        ? 'Ters Çevir'
        : first.action === 'rotate_cw'
          ? 'Saat Yönünde Döndür (+90°)'
          : 'Ters Yönde Döndür (-90°)'
    sfx.turn()
    setToast({ text: `İpucu: #${first.index + 1} numaralı karoyu ${actionText}`, kind: 'info' })
  }

  const nextLevel = () => {
    sfx.tap()
    loadLevel(seed, levelNum + 1, false)
  }

  const restartCurrent = () => {
    resetRecord()
    loadLevel(isDaily && dailySeed !== undefined ? dailySeed : seed, levelNum, false)
  }

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={isDaily ? `Günlük Bulmaca • Seviye ${level.level}` : `Seviye ${level.level} • Bütçe ${level.moveBudget} hamle`}
      canUndo={history.length > 0 && !result}
      onUndo={handleUndo}
      onRestart={restartCurrent}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      {/* Top stats + Target miniature side-by-side */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 10,
          alignItems: 'stretch',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'space-between' }}>
          <div className="score-box active">
            <span className="score-label">🎯 Eşleşen</span>
            <span className="score-val">{matchedCount}/9</span>
          </div>
          <div className="score-box">
            <span className="score-label">🔄 Hamle / Bütçe</span>
            <span
              className="score-val"
              style={{ color: movesUsed > level.moveBudget ? '#EF4444' : undefined }}
            >
              {movesUsed}/{level.moveBudget}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={handleHint}>
              <Sparkles size={15} /> İpucu
            </button>
            <button
              type="button"
              className="btn btn-sm btn-oak"
              style={{ flex: 1 }}
              onClick={nextLevel}
            >
              Seviye {levelNum + 1} →
            </button>
          </div>
        </div>

        {/* Target Pattern Card */}
        <div
          style={{
            width: 132,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            background: 'linear-gradient(180deg, #E5C18A 0%, #C69354 100%)',
            borderRadius: 14,
            border: '2px solid #A47138',
            boxShadow: '0 4px 10px rgba(84, 52, 18, 0.2)',
          }}
        >
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              textAlign: 'center',
              color: '#4A2B00',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            Hedef Desen
          </span>
          <div
            className="felt-surface"
            style={{
              padding: 4,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 3,
            }}
          >
            {level.target.map((tile, idx) => (
              <div key={idx} style={{ aspectRatio: '1', position: 'relative' }}>
                <LoopTileSvg tile={tile} colorblind={settings.colorblindPatterns} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tap mode toggle */}
      <div className="control-bar">
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 8,
            background: 'rgba(255, 250, 240, 0.9)',
            color: 'var(--text-main)',
          }}
        >
          Karoya Dokunuş:
        </span>
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${tapTool === 'rotate_cw' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setTapTool('rotate_cw')
            }}
          >
            ↻ 90° Döndür
          </button>
          <button
            type="button"
            className={`seg-btn ${tapTool === 'flip' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setTapTool('flip')
            }}
          >
            ⇄ Arka Yüz
          </button>
        </div>
      </div>

      {/* Interactive 3×3 Play Board */}
      <div className="oak-frame">
        <div
          className="felt-surface"
          style={{
            padding: 10,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          {board.map((tile, idx) => {
            const matched = isTileMatched(tile, level.target[idx])
            const selected = selectedIdx === idx
            const isRecent = lastTileFx?.idx === idx
            const animClass = isRecent
              ? lastTileFx.kind === 'flip'
                ? 'anim-flip'
                : 'anim-pop'
              : ''
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Karo ${idx + 1}, ${tile.side === 0 ? 'Ön yüz' : 'Arka yüz'}, ${tile.rotation * 90} derece`}
                onClick={() => performAction(idx, tapTool)}
                style={{
                  position: 'relative',
                  padding: 0,
                  border: matched
                    ? '3px solid #22C55E'
                    : selected
                      ? '3px solid #FFB300'
                      : '2.5px solid rgba(255, 243, 209, 0.45)',
                  borderRadius: 13,
                  background: 'transparent',
                  cursor: 'pointer',
                  aspectRatio: '1',
                  boxShadow: matched
                    ? '0 0 16px rgba(34, 197, 94, 0.55)'
                    : selected
                      ? '0 0 14px rgba(255, 179, 0, 0.6)'
                      : '0 4px 10px rgba(10, 56, 48, 0.35)',
                  transition: 'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease',
                }}
              >
                <div
                  key={isRecent ? `${idx}-${lastTileFx.seq}` : `${idx}-idle`}
                  className={animClass}
                  style={{ width: '100%', height: '100%' }}
                >
                  <LoopTileSvg
                    tile={tile}
                    colorblind={settings.colorblindPatterns}
                    showSparkle={Boolean(isRecent && lastTileFx.matched)}
                  />
                </div>
                {matched && (
                  <span
                    className="anim-pop"
                    style={{
                      position: 'absolute',
                      top: 4,
                      left: 4,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: '#22C55E',
                      color: '#FFFFFF',
                      border: '2px solid #FFFFFF',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                    }}
                  >
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Precision Controls for Selected Tile */}
      <div
        className="status-bar"
        style={{ justifyContent: 'space-between', padding: '8px 10px', gap: 6 }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
          Seçili: <strong style={{ color: 'var(--text-main)' }}>#{selectedIdx + 1}</strong>
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => performAction(selectedIdx, 'rotate_ccw')}
          >
            <RotateCcw size={15} /> -90°
          </button>
          <button
            type="button"
            className="btn btn-sm btn-oak"
            onClick={() => performAction(selectedIdx, 'flip')}
          >
            <FlipHorizontal2 size={15} /> Çevir
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => performAction(selectedIdx, 'rotate_cw')}
          >
            <RotateCw size={15} /> +90°
          </button>
        </div>
      </div>
    </GameFrame>
  )
}
