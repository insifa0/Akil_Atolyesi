import { useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { ConfettiOverlay, SparkleBurst } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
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

const SVG_SIZE = 460
const PAD = 12
const CELL = (SVG_SIZE - PAD * 2) / BOARD_SIZE

function BasketballPiece({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy + 1.5} r={r} fill="rgba(40,18,6,0.32)" />
      <circle cx={cx} cy={cy} r={r} fill="#FF7A1A" stroke="#7A2E05" strokeWidth={1.8} />
      <path
        d={`M ${cx - r} ${cy} H ${cx + r} M ${cx} ${cy - r} V ${cy + r}`}
        stroke="#7A2E05"
        strokeWidth={1.3}
        fill="none"
      />
      <path
        d={`M ${cx - r * 0.62} ${cy - r * 0.78} Q ${cx - r * 0.15} ${cy} ${cx - r * 0.62} ${cy + r * 0.78}`}
        stroke="#7A2E05"
        strokeWidth={1.2}
        fill="none"
      />
      <path
        d={`M ${cx + r * 0.62} ${cy - r * 0.78} Q ${cx + r * 0.15} ${cy} ${cx + r * 0.62} ${cy + r * 0.78}`}
        stroke="#7A2E05"
        strokeWidth={1.2}
        fill="none"
      />
      <circle cx={cx - r * 0.32} cy={cy - r * 0.32} r={r * 0.22} fill="rgba(255,245,220,0.45)" />
    </g>
  )
}

function SoccerPiece({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const p = r * 0.36
  const pts = [
    `${cx},${cy - p}`,
    `${cx + p * 0.95},${cy - p * 0.31}`,
    `${cx + p * 0.59},${cy + p * 0.81}`,
    `${cx - p * 0.59},${cy + p * 0.81}`,
    `${cx - p * 0.95},${cy - p * 0.31}`,
  ].join(' ')
  return (
    <g>
      <circle cx={cx} cy={cy + 1.5} r={r} fill="rgba(14,32,54,0.32)" />
      <circle cx={cx} cy={cy} r={r} fill="#F8FBFF" stroke="#1E3A5F" strokeWidth={1.8} />
      <polygon points={pts} fill="#1E3A5F" />
      <line x1={cx} y1={cy - p} x2={cx} y2={cy - r} stroke="#1E3A5F" strokeWidth={1.2} />
      <line
        x1={cx + p * 0.95}
        y1={cy - p * 0.31}
        x2={cx + r * 0.92}
        y2={cy - r * 0.38}
        stroke="#1E3A5F"
        strokeWidth={1.2}
      />
      <line
        x1={cx - p * 0.95}
        y1={cy - p * 0.31}
        x2={cx - r * 0.92}
        y2={cy - r * 0.38}
        stroke="#1E3A5F"
        strokeWidth={1.2}
      />
      <line
        x1={cx + p * 0.59}
        y1={cy + p * 0.81}
        x2={cx + r * 0.64}
        y2={cy + r * 0.76}
        stroke="#1E3A5F"
        strokeWidth={1.2}
      />
      <line
        x1={cx - p * 0.59}
        y1={cy + p * 0.81}
        x2={cx - r * 0.64}
        y2={cy + r * 0.76}
        stroke="#1E3A5F"
        strokeWidth={1.2}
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
  const recordedRef = useRef(false)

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
    onRecordResult(payload)
  }

  const handleRestart = () => {
    sfx.tap()
    setState(createInitialState())
    setHistory([])
    setToast(null)
    setResult(null)
    setSparkle(null)
    recordedRef.current = false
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
      return `${name}: Kendi satırından yeni bir çarpan seç.`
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
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      <ConfettiOverlay active={Boolean(result && result.winner !== 'draw' && !settings.reducedMotion)} />

      {/* Score Cards */}
      <div className="score-row">
        <div className={`score-box ${state.turn === 'basket' && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#FF7A1A' }} />
            <span>🏀 {p1Label}</span>
          </div>
          <div className="score-val">{basketCount} top</div>
        </div>
        <div className={`score-box ${state.turn === 'futbol' && !state.winner ? 'active' : ''}`}>
          <div className="score-label">
            <span className="turn-dot" style={{ background: '#29B6F6' }} />
            <span>⚽ {p2Label}</span>
          </div>
          <div className="score-val">{futbolCount} top</div>
        </div>
      </div>

      {/* Active Multiplication Equation */}
      <div
        className="control-bar"
        style={{
          justifyContent: 'center',
          textAlign: 'center',
          background: 'linear-gradient(180deg, #FFFDF6 0%, #FFEFC8 100%)',
        }}
      >
        <div
          className="font-display"
          style={{
            fontSize: '1.35rem',
            fontWeight: 700,
            color: '#173E35',
            letterSpacing: '0.02em',
          }}
        >
          <span style={{ color: '#D95B00' }}>{state.f1 ?? '?'}</span>
          {' × '}
          <span style={{ color: '#0277BD' }}>{state.f2 ?? '?'}</span>
          {' = '}
          <span
            style={{
              display: 'inline-block',
              minWidth: 42,
              padding: '2px 10px',
              borderRadius: 10,
              background: targetProduct !== null ? '#FFD44D' : '#EFE2CC',
              border: '2px solid #B87B1B',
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
                        opacity: isOwnerTurn && !isAllowed ? 0.35 : 1,
                      }}
                    >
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
        <div className="felt-surface board-stage" style={{ padding: 5, position: 'relative' }}>
          {sparkle && (
            <SparkleBurst x={sparkle.x} y={sparkle.y} color={sparkle.color} />
          )}
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            width="100%"
            role="img"
            aria-label="Çarpışan Sayılar 10×10 çarpım tablosu"
          >
            <SvgTabletopDefs />
            <rect
              x={0}
              y={0}
              width={SVG_SIZE}
              height={SVG_SIZE}
              rx={16}
              fill="url(#felt-base)"
              opacity={0.2}
            />

            {Array.from({ length: BOARD_SIZE }).map((_, r) =>
              Array.from({ length: BOARD_SIZE }).map((__, c) => {
                const x = PAD + c * CELL
                const y = PAD + r * CELL
                const prod = getCellProduct(r, c)
                const owner = state.board[r][c]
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
                            ? '#FFF5BF'
                            : owner
                              ? '#E8F3EE'
                              : '#FFF7E4'
                      }
                      stroke={
                        isWinCell
                          ? '#D97706'
                          : isTarget
                            ? '#FF9800'
                            : isLast
                              ? '#2E7D32'
                              : '#B98C56'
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
