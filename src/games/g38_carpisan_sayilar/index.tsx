import { useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { ConfettiOverlay, SparkleBurst } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import arkaplanImg from '../../assets/games/carpisan-sayilar/arkaplan.webp'
import basketbolTopuImg from '../../assets/games/carpisan-sayilar/basketbol-topu.webp'
import futbolTopuImg from '../../assets/games/carpisan-sayilar/futbol-topu.webp'
import erkekBasketbolImg from '../../assets/games/carpisan-sayilar/erkek-basketbol.webp'
import kizBasketbolImg from '../../assets/games/carpisan-sayilar/kiz-basketbol.webp'
import erkekFutbolImg from '../../assets/games/carpisan-sayilar/erkek-futbol.webp'
import kizFutbolImg from '../../assets/games/carpisan-sayilar/kiz-futbol.webp'
import {
  BOARD_SIZE,
  createInitialState,
  getCellProduct,
  getValidFactorsForPlayer,
  placeBall,
  selectFactor,
  type BallPlayer,
  type CarpisanState,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const SVG_SIZE = 460
const PAD = 12
const CELL = (SVG_SIZE - PAD * 2) / BOARD_SIZE

function BasketballPiece({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const size = r * 2.15
  return (
    <g>
      <ellipse cx={cx} cy={cy + r * 0.72} rx={r * 0.85} ry={r * 0.34} fill="rgba(40,18,6,0.28)" />
      <image
        href={basketbolTopuImg}
        x={cx - size / 2}
        y={cy - size / 2}
        width={size}
        height={size}
        preserveAspectRatio="xMidYMid meet"
        style={{ pointerEvents: 'none' }}
      />
    </g>
  )
}

function SoccerPiece({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const size = r * 2.15
  return (
    <g>
      <ellipse cx={cx} cy={cy + r * 0.72} rx={r * 0.85} ry={r * 0.34} fill="rgba(14,32,54,0.28)" />
      <image
        href={futbolTopuImg}
        x={cx - size / 2}
        y={cy - size / 2}
        width={size}
        height={size}
        preserveAspectRatio="xMidYMid meet"
        style={{ pointerEvents: 'none' }}
      />
    </g>
  )
}

export default function Game_g38_carpisan_sayilar({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [state, setState] = useState<CarpisanState>(() => createInitialState())
  const [history, setHistory] = useState<CarpisanState[]>([])
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [sparkle, setSparkle] = useState<{ x: number; y: number; color: string } | null>(null)
  const [p1Girl, setP1Girl] = useState(false)
  const [p2Girl, setP2Girl] = useState(false)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)

  const p1Label = settings.teacherMode
    ? settings.teacherP1Name.trim() || 'Basketbol'
    : 'Basketbol'
  const p2Label = settings.teacherMode
    ? settings.teacherP2Name.trim() || 'Futbol'
    : 'Futbol'

  const validFactors = useMemo(() => new Set(getValidFactorsForPlayer(state)), [state])
  const targetProduct = state.f1 !== null && state.f2 !== null ? state.f1 * state.f2 : null

  const basketCount = useMemo(
    () => state.board.flat().filter((c) => c === 'basket').length,
    [state.board],
  )
  const futbolCount = useMemo(
    () => state.board.flat().filter((c) => c === 'futbol').length,
    [state.board],
  )

  const finishGame = (finalState: CarpisanState) => {
    if (recordedRef.current || !finalState.winner) return
    recordedRef.current = true
    const winnerMap =
      finalState.winner === 'draw' ? 'draw' : finalState.winner === 'basket' ? 'p1' : 'p2'
    const payload: GameResultPayload = {
      title:
        finalState.winner === 'draw'
          ? 'Berabere!'
          : finalState.winner === 'basket'
            ? `🏀 ${p1Label} Kazandı!`
            : `⚽ ${p2Label} Kazandı!`,
      subtitle: `${finalState.moveCount} hamlede 4'lü sıra tamamlandı.`,
      winner: winnerMap,
      score: finalState.moveCount,
    }
    if (finalState.winner === 'draw') {
      sfx.tap()
    } else {
      sfx.win()
    }
    setResult(payload)
    recordResult(payload)
  }

  const handleRestart = () => {
    sfx.tap()
    setState(createInitialState())
    setHistory([])
    setToast(null)
    setResult(null)
    setSparkle(null)
    recordedRef.current = false
    resetRecord()
  }

  const handleUndo = () => {
    if (history.length === 0 || result) return
    sfx.tap()
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setState(prev)
    setToast(null)
  }

  const handleFactorPick = (owner: BallPlayer, factor: number) => {
    if (state.winner || result) return

    const expectedOwner: BallPlayer =
      state.phase === 'pick_f1'
        ? 'basket'
        : state.phase === 'pick_f2'
          ? 'futbol'
          : state.turn

    if (owner !== expectedOwner) {
      sfx.invalid()
      setToast({
        text: `Şimdi ${expectedOwner === 'basket' ? `🏀 ${p1Label}` : `⚽ ${p2Label}`} kendi satırından sayı seçmeli!`,
        kind: 'error',
      })
      return
    }

    const next = selectFactor(state, factor)
    if (!next) {
      sfx.invalid()
      setToast({
        text: 'Bu çarpımın tablodaki tüm kareleri dolu! Başka bir sayı seç.',
        kind: 'error',
      })
      return
    }

    sfx.tap()
    setHistory((h) => [...h, state])
    setState(next)
    setToast(null)
  }

  const handleCellClick = (row: number, col: number) => {
    if (state.winner || result) return
    if (state.phase !== 'place_ball') {
      sfx.invalid()
      setToast({
        text:
          state.phase === 'pick_f1'
            ? `Önce 🏀 ${p1Label} 1–10 arasından bir sayı seçsin.`
            : state.phase === 'pick_f2'
              ? `Şimdi ⚽ ${p2Label} 1–10 arasından bir sayı seçsin.`
              : `Önce kendi satırından bir çarpan seç.`,
        kind: 'error',
      })
      return
    }

    const next = placeBall(state, row, col)
    if (!next) {
      sfx.invalid()
      setToast({
        text: `Sadece ${state.f1} × ${state.f2} = ${targetProduct} yazan boş karelere koyabilirsin!`,
        kind: 'error',
      })
      return
    }

    sfx.place()
    setHistory((h) => [...h, state])
    setState(next)
    setToast(null)
    setSparkle({
      x: ((PAD + (col + 0.5) * CELL) / SVG_SIZE) * 100,
      y: ((PAD + (row + 0.5) * CELL) / SVG_SIZE) * 100,
      color: state.turn === 'basket' ? '#FF7A1A' : '#29B6F6',
    })
    window.setTimeout(() => setSparkle(null), 460)

    if (next.winner) {
      finishGame(next)
    }
  }

  const statusText = (() => {
    if (state.winner === 'basket') return `🏀 ${p1Label} 4'lü sırayı tamamladı!`
    if (state.winner === 'futbol') return `⚽ ${p2Label} 4'lü sırayı tamamladı!`
    if (state.winner === 'draw') return 'Berabere! Geçerli hamle kalmadı.'
    if (state.phase === 'pick_f1') {
      return `1. Adım — 🏀 ${p1Label}: 1–10 arasından ilk sayıyı seç.`
    }
    if (state.phase === 'pick_f2') {
      return `2. Adım — ⚽ ${p2Label}: 1–10 arasından ikinci sayıyı seç.`
    }
    if (state.phase === 'pick_factor') {
      const name = state.turn === 'basket' ? `🏀 ${p1Label}` : `⚽ ${p2Label}`
      return `${name}: Kendi satırından çarpan seç (aynısını da tutabilirsin).`
    }
    const name = state.turn === 'basket' ? `🏀 ${p1Label}` : `⚽ ${p2Label}`
    return `${name}: Tablodaki parlayan ${targetProduct} karesine topunu koy!`
  })()

  const activeFactorOwner: BallPlayer | null = state.winner
    ? null
    : state.phase === 'pick_f1'
      ? 'basket'
      : state.phase === 'pick_f2'
        ? 'futbol'
        : state.turn

  const winSet = useMemo(() => {
    const s = new Set<string>()
    for (const [r, c] of state.winLine ?? []) s.add(`${r},${c}`)
    return s
  }, [state.winLine])

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`10×10 Çarpım • 4'lü Sıra • Hamle ${state.moveCount}`}
      canUndo={history.length > 0 && !result}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      backdropUrl={arkaplanImg}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      <ConfettiOverlay active={Boolean(result && result.winner !== 'draw' && !settings.reducedMotion)} />

      {/* Score Cards with Character Portraits */}
      <div className="score-row" style={{ gap: 8 }}>
        <button
          type="button"
          className={`score-box ${state.turn === 'basket' && !state.winner ? 'active' : ''}`}
          title="Karakteri değiştirmek için tıkla"
          onClick={() => {
            sfx.tap()
            setP1Girl((v) => !v)
          }}
          style={{
            background: 'linear-gradient(180deg, #FFA24C 0%, #E76B14 100%)',
            borderColor: state.turn === 'basket' && !state.winner ? '#FFE57F' : '#B85009',
            color: '#FFFFFF',
            cursor: 'pointer',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            padding: '7px 8px',
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 800, background: 'rgba(92,34,4,0.35)', padding: '1px 8px', borderRadius: 999 }}>
            {p1Label}
          </span>
          <img
            src={p1Girl ? kizBasketbolImg : erkekBasketbolImg}
            alt={p1Label}
            style={{ width: 52, height: 52, objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.28))' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: '0.88rem' }}>
            <span>{basketCount} top</span>
            <img src={basketbolTopuImg} alt="" style={{ width: 17, height: 17, objectFit: 'contain' }} />
          </div>
        </button>

        <button
          type="button"
          className={`score-box ${state.turn === 'futbol' && !state.winner ? 'active' : ''}`}
          title="Karakteri değiştirmek için tıkla"
          onClick={() => {
            sfx.tap()
            setP2Girl((v) => !v)
          }}
          style={{
            background: 'linear-gradient(180deg, #4AB8FF 0%, #1678C9 100%)',
            borderColor: state.turn === 'futbol' && !state.winner ? '#FFE57F' : '#0F528C',
            color: '#FFFFFF',
            cursor: 'pointer',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            padding: '7px 8px',
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 800, background: 'rgba(8,42,84,0.35)', padding: '1px 8px', borderRadius: 999 }}>
            {p2Label}
          </span>
          <img
            src={p2Girl ? kizFutbolImg : erkekFutbolImg}
            alt={p2Label}
            style={{ width: 52, height: 52, objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.28))' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: '0.88rem' }}>
            <span>{futbolCount} top</span>
            <img src={futbolTopuImg} alt="" style={{ width: 17, height: 17, objectFit: 'contain' }} />
          </div>
        </button>
      </div>

      {/* Active Multiplication Equation (Dark Wood Board) */}
      <div
        className="control-bar"
        style={{
          justifyContent: 'center',
          textAlign: 'center',
          background: 'linear-gradient(180deg, #543218 0%, #341D0C 100%)',
          border: '2px solid #C98B4B',
          boxShadow: 'inset 0 1px 0 rgba(255,222,168,0.25), 0 4px 10px rgba(36,18,6,0.28)',
          padding: '8px 12px',
        }}
      >
        <div
          className="font-display"
          style={{
            fontSize: '1.42rem',
            fontWeight: 800,
            color: '#FFFDF7',
            letterSpacing: '0.03em',
          }}
        >
          <span style={{ color: '#FFB86B' }}>{state.f1 ?? '?'}</span>
          {' × '}
          <span style={{ color: '#7DD3FC' }}>{state.f2 ?? '?'}</span>
          {' = '}
          <span
            style={{
              display: 'inline-block',
              minWidth: 44,
              padding: '1px 10px',
              borderRadius: 10,
              background: targetProduct !== null ? '#FFD44D' : 'rgba(255,255,255,0.12)',
              color: targetProduct !== null ? '#3A2006' : '#FFFDF7',
              border: '2px solid #E5A93B',
            }}
          >
            {targetProduct ?? '?'}
          </span>
        </div>
      </div>

      {/* Dual 1-10 Factor Selector Rows */}
      <div className="control-bar" style={{ gap: 8 }}>
        {(
          [
            {
              owner: 'basket' as const,
              title: `🏀 ${p1Label} Çarpanı`,
              selected: state.f1,
              accent: '#FF7A1A',
              bg: '#FFF1E2',
            },
            {
              owner: 'futbol' as const,
              title: `⚽ ${p2Label} Çarpanı`,
              selected: state.f2,
              accent: '#0288D1',
              bg: '#E8F6FF',
            },
          ] as const
        ).map((row) => {
          const isOwnerTurn = activeFactorOwner === row.owner
          return (
            <div
              key={row.owner}
              style={{
                padding: '6px 8px',
                borderRadius: 12,
                background: row.bg,
                border: `2px solid ${isOwnerTurn ? row.accent : 'rgba(180,140,90,0.28)'}`,
                opacity: isOwnerTurn ? 1 : 0.78,
              }}
            >
              <div
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: '#2A2038',
                  marginBottom: 5,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>{row.title}</span>
                {isOwnerTurn && state.phase !== 'place_ball' && (
                  <span style={{ color: row.accent }}>Seç!</span>
                )}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                  gap: 4,
                }}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                  const isSelected = row.selected === n
                  const isAllowed = !isOwnerTurn || validFactors.has(n)
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={!isOwnerTurn || !isAllowed}
                      onClick={() => handleFactorPick(row.owner, n)}
                      style={{
                        minHeight: 32,
                        borderRadius: 8,
                        border: isSelected ? `2px solid ${row.accent}` : '1.5px solid #D9C39E',
                        background: isSelected ? row.accent : '#FFFFFF',
                        color: isSelected ? '#FFFFFF' : '#2A2038',
                        fontFamily: 'var(--font-display)',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        cursor: isOwnerTurn && isAllowed ? 'pointer' : 'default',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                        opacity: isOwnerTurn && !isAllowed ? 0.35 : 1,
                      }}
                    >
                      {isSelected && (
                        <img
                          src={row.owner === 'basket' ? basketbolTopuImg : futbolTopuImg}
                          alt=""
                          style={{ width: 15, height: 15, objectFit: 'contain' }}
                        />
                      )}
                      {n}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Status Pill */}
      <div className="status-pill">{statusText}</div>

      {/* 10x10 Multiplication Board */}
      <div className="oak-frame">
        <div
          className="board-stage"
          style={{
            padding: 6,
            position: 'relative',
            borderRadius: 16,
            background: 'linear-gradient(180deg, #E8C996 0%, #C79658 100%)',
          }}
        >
          {sparkle && (
            <SparkleBurst x={sparkle.x} y={sparkle.y} color={sparkle.color} />
          )}
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            role="img"
            aria-label="Çarpışan Sayılar 10×10 çarpım tablosu"
          >
            <rect
              x={0}
              y={0}
              width={SVG_SIZE}
              height={SVG_SIZE}
              rx={14}
              fill="#B37D42"
            />

            {Array.from({ length: BOARD_SIZE }).map((_, r) =>
              Array.from({ length: BOARD_SIZE }).map((__, c) => {
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const prod = getCellProduct(r, c)
                const owner = state.board[r][c]
                const isFactorAxis =
                  (state.f1 !== null && r + 1 === state.f1) ||
                  (state.f2 !== null && c + 1 === state.f2)
                const isTarget =
                  state.phase === 'place_ball' &&
                  !state.winner &&
                  owner === null &&
                  targetProduct === prod
                const isWinCell = winSet.has(`${r},${c}`)
                const isLast =
                  state.lastPlaced?.[0] === r && state.lastPlaced?.[1] === c

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    style={{ cursor: isTarget ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x + 1.6}
                      y={y + 1.6}
                      width={CELL - 3.2}
                      height={CELL - 3.2}
                      rx={7}
                      fill={
                        isWinCell
                          ? '#FFE47A'
                          : isTarget
                            ? '#FFF0A8'
                            : isFactorAxis
                              ? '#FFF5DC'
                              : '#FFFDF8'
                      }
                      stroke={
                        isWinCell
                          ? '#D97706'
                          : isTarget
                            ? '#FF8C00'
                            : isLast
                              ? '#2E7D32'
                              : isFactorAxis
                                ? '#E0A952'
                                : '#CFA878'
                      }
                      strokeWidth={isWinCell || isTarget ? 2.4 : 1.1}
                    />
                    {owner === null ? (
                      <text
                        x={x + CELL / 2}
                        y={y + CELL / 2 + 5}
                        textAnchor="middle"
                        fontSize={prod === 100 ? 13 : 14.5}
                        fontWeight={isTarget ? 900 : 800}
                        fontFamily="var(--font-display)"
                        fill={isTarget ? '#B45309' : '#2A2038'}
                      >
                        {prod}
                      </text>
                    ) : owner === 'basket' ? (
                      <BasketballPiece
                        cx={x + CELL / 2}
                        cy={y + CELL / 2}
                        r={CELL * 0.38}
                      />
                    ) : (
                      <SoccerPiece
                        cx={x + CELL / 2}
                        cy={y + CELL / 2}
                        r={CELL * 0.38}
                      />
                    )}
                  </g>
                )
              }),
            )}

            {state.winLine && state.winLine.length === 4 && (
              <line
                x1={PAD + (state.winLine[0][1] + 0.5) * CELL}
                y1={PAD + (state.winLine[0][0] + 0.5) * CELL}
                x2={PAD + (state.winLine[3][1] + 0.5) * CELL}
                y2={PAD + (state.winLine[3][0] + 0.5) * CELL}
                stroke="#FFB300"
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.85}
              />
            )}
          </svg>
        </div>
      </div>
    </GameFrame>
  )
}
