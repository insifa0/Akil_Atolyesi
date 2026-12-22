import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import type { Difficulty, GameComponentProps, GameResultPayload } from '../../core/types'
import {
  COLOR_META,
  calculateRoundScore,
  generateLookRound,
  type LookCell,
  type SymbolShape,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'

type Mode = 'solo' | 'split'

const SPRINT_DURATION = 60
const SPLIT_TARGET_SCORE = 7

function renderShapePath(shape: SymbolShape, cx: number, cy: number, r: number) {
  switch (shape) {
    case 'circle':
      return <circle cx={cx} cy={cy} r={r} />
    case 'square':
      return (
        <rect
          x={cx - r * 0.88}
          y={cy - r * 0.88}
          width={r * 1.76}
          height={r * 1.76}
          rx={r * 0.2}
        />
      )
    case 'triangle': {
      const p1 = `${cx},${cy - r}`
      const p2 = `${cx + r * 0.94},${cy + r * 0.82}`
      const p3 = `${cx - r * 0.94},${cy + r * 0.82}`
      return <polygon points={`${p1} ${p2} ${p3}`} />
    }
    case 'diamond': {
      const pts = `${cx},${cy - r * 1.05} ${cx + r * 0.86},${cy} ${cx},${cy + r * 1.05} ${cx - r * 0.86},${cy}`
      return <polygon points={pts} />
    }
    case 'star': {
      const pts: string[] = []
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5
        const rad = i % 2 === 0 ? r * 1.05 : r * 0.46
        pts.push(`${(cx + Math.cos(angle) * rad).toFixed(1)},${(cy + Math.sin(angle) * rad).toFixed(1)}`)
      }
      return <polygon points={pts.join(' ')} />
    }
    case 'hex': {
      const pts: string[] = []
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 6 + (i * Math.PI) / 3
        pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`)
      }
      return <polygon points={pts.join(' ')} />
    }
  }
}

function LookCellTile({
  cell,
  colorblind,
  feedback,
  disabled,
  compact,
  onSelect,
}: {
  cell: LookCell
  colorblind: boolean
  feedback: 'none' | 'correct' | 'wrong'
  disabled: boolean
  compact?: boolean
  onSelect: () => void
}) {
  const cm = COLOR_META[cell.color]
  const fill = colorblind ? `url(#${cm.patternId})` : cm.hex
  const positions: Array<[number, number]> =
    cell.count === 1
      ? [[50, 50]]
      : cell.count === 2
        ? [
            [32, 50],
            [68, 50],
          ]
        : [
            [50, 29],
            [30, 67],
            [70, 67],
          ]
  const r = cell.count === 1 ? 26 : cell.count === 2 ? 17.5 : 15

  const borderColor =
    feedback === 'correct'
      ? '#22C55E'
      : feedback === 'wrong'
        ? '#EF4444'
        : '#E8D5B7'

  const animClass =
    feedback === 'correct' ? 'anim-pop' : feedback === 'wrong' ? 'anim-shake' : ''

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={animClass}
      aria-label={`${cell.count} ${cm.name} ${cell.shape}`}
      style={{
        background:
          feedback === 'correct'
            ? '#DCFCE7'
            : feedback === 'wrong'
              ? '#FFE4E4'
              : '#FFFFFF',
        border: `2.5px solid ${borderColor}`,
        borderBottom: `4px solid ${
          feedback === 'correct' ? '#16A34A' : feedback === 'wrong' ? '#DC2626' : '#D5BC96'
        }`,
        borderRadius: compact ? 11 : 14,
        padding: compact ? 3 : 5,
        cursor: disabled ? 'default' : 'pointer',
        aspectRatio: '1 / 0.88',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow:
          feedback === 'correct'
            ? '0 0 14px rgba(34, 197, 94, 0.45)'
            : '0 3px 8px rgba(10, 56, 48, 0.22)',
        transition: 'transform 120ms ease, background-color 140ms ease',
      }}
    >
      <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}>
        <g fill={fill} stroke={cm.stroke} strokeWidth={cell.count === 1 ? 3.5 : 3} strokeLinejoin="round">
          {positions.map(([cx, cy], idx) => (
            <g key={idx}>{renderShapePath(cell.shape, cx, cy, r)}</g>
          ))}
        </g>
        {feedback === 'correct' && <SparkleBurst x={50} y={50} color="#FFB300" radius={34} />}
      </svg>
    </button>
  )
}

export default function HizliGozGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<Mode>('solo')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [roundIndex, setRoundIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(SPRINT_DURATION)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [wrongCount, setWrongCount] = useState(0)
  const [p1Score, setP1Score] = useState(0)
  const [p2Score, setP2Score] = useState(0)
  const [p1LockUntil, setP1LockUntil] = useState(0)
  const [p2LockUntil, setP2LockUntil] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)
  const [feedbackCell, setFeedbackCell] = useState<{
    idx: number
    kind: 'correct' | 'wrong'
    player?: 'p1' | 'p2'
  } | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'win' | 'bonus' | 'error' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const roundStartedAt = useRef<number>(0)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll: clearPendingTimers } = useSafeTimeout()
  const calloutSeqRef = useRef(0)

  const triggerCallout = useCallback((text: string, tone: 'win' | 'bonus' | 'error' = 'win') => {
    calloutSeqRef.current += 1
    setCallout({ id: calloutSeqRef.current, text, tone })
  }, [])

  useEffect(() => {
    roundStartedAt.current = Date.now()
  }, [])

  const round = useMemo(
    () => generateLookRound(seed, roundIndex, difficulty),
    [seed, roundIndex, difficulty],
  )

  const restart = useCallback(
    (nextMode?: Mode, nextDiff?: Difficulty) => {
      const m = nextMode ?? mode
      const d = nextDiff ?? difficulty
      if (nextMode) setMode(m)
      if (nextDiff) setDifficulty(d)
      setSeed(isDaily && dailySeed !== undefined ? dailySeed : Math.floor((Date.now() + Math.random() * 99999) % 1_000_000))
      setRoundIndex(0)
      setTimeLeft(SPRINT_DURATION)
      setScore(0)
      setStreak(0)
      setCorrectCount(0)
      setWrongCount(0)
      setP1Score(0)
      setP2Score(0)
      setP1LockUntil(0)
      setP2LockUntil(0)
      setFeedbackCell(null)
      setToast(null)
      setCallout(null)
      setResult(null)
      setPaused(false)
      recordedRef.current = false
      resetRecord()
      clearPendingTimers()
      roundStartedAt.current = Date.now()
    },
    [mode, difficulty, isDaily, dailySeed],
  )

  const names = getPlayerNames(settings, false, {
    p1: 'Alt Oyuncu (P1)',
    p2: 'Üst Oyuncu (P2)',
  })
  // Solo countdown timer
  const relaxedTimer = settings.teacherMode && settings.teacherRelaxedTimer
  useEffect(() => {
    if (mode !== 'solo' || paused || result || relaxedTimer) return
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [mode, paused, result, relaxedTimer])

  // Last-seconds tick sound lives outside the state updater (StrictMode-safe).
  useEffect(() => {
    if (mode === 'solo' && !result && !relaxedTimer && timeLeft > 0 && timeLeft <= 5) sfx.tick()
  }, [timeLeft, mode, result, relaxedTimer])

  // Split-screen lockout refresh timer
  useEffect(() => {
    if (mode !== 'split' || result) return
    const id = window.setInterval(() => setNowMs(Date.now()), 120)
    return () => window.clearInterval(id)
  }, [mode, result])

  const finishSoloSession = useCallback(
    (manual = false) => {
      if (mode !== 'solo' || result || recordedRef.current) return
      recordedRef.current = true
      const total = correctCount + wrongCount
      const acc = total > 0 ? Math.round((correctCount / total) * 100) : 0
      const payload: GameResultPayload = {
        title: score >= 120 ? 'Kartal Gözü!' : manual ? 'Tur Tamamlandı!' : 'Süre Doldu!',
        subtitle: `${correctCount} doğru, ${wrongCount} hata • Doğruluk %${acc}`,
        winner: correctCount >= 5 || (manual && correctCount > 0) ? 'win' : 'lose',
        score,
      }
      sfx.win()
      setResult(payload)
      recordResult(payload)
    },
    [mode, result, correctCount, wrongCount, score, recordResult],
  )

  // Finish solo when time hits 0
  useEffect(() => {
    if (mode !== 'solo' || relaxedTimer || timeLeft > 0 || result || recordedRef.current) return
    finishSoloSession(false)
  }, [mode, relaxedTimer, timeLeft, result, finishSoloSession])

  const handleSoloTap = (cellIdx: number) => {
    if (paused || result || feedbackCell?.kind === 'correct') return
    if (cellIdx === round.answerIndex) {
      const elapsed = Date.now() - roundStartedAt.current
      const pts = calculateRoundScore(streak, elapsed)
      const nextStreak = streak + 1
      sfx.correct()
      setScore((s) => s + pts)
      setStreak(nextStreak)
      setCorrectCount((c) => c + 1)
      setFeedbackCell({ idx: cellIdx, kind: 'correct' })
      triggerCallout(nextStreak >= 3 ? 'HARİKA SERİ! 🔥' : 'SÜPER! +1 ⚡', 'win')
      setToast({ text: `+${pts} puan! Seri: ${nextStreak}`, kind: 'success' })
      schedule(() => {
        setFeedbackCell(null)
        setRoundIndex((r) => r + 1)
        roundStartedAt.current = Date.now()
      }, 280)
    } else {
      sfx.invalid()
      setStreak(0)
      setWrongCount((w) => w + 1)
      setScore((s) => Math.max(0, s - 4))
      setFeedbackCell({ idx: cellIdx, kind: 'wrong' })
      setToast({ text: 'Yanlış sembol (-4 puan)', kind: 'error' })
      schedule(() => setFeedbackCell(null), 320)
    }
  }

  const handleSplitTap = (player: 'p1' | 'p2', cellIdx: number) => {
    if (paused || result || feedbackCell?.kind === 'correct') return
    const lockUntil = player === 'p1' ? p1LockUntil : p2LockUntil
    if (Date.now() < lockUntil) return

    if (cellIdx === round.answerIndex) {
      sfx.correct()
      setFeedbackCell({ idx: cellIdx, kind: 'correct', player })
      const nextP1 = player === 'p1' ? p1Score + 1 : p1Score
      const nextP2 = player === 'p2' ? p2Score + 1 : p2Score
      setP1Score(nextP1)
      setP2Score(nextP2)
      triggerCallout('SÜPER! +1 ⚡', 'win')
      setToast({
        text: `${player === 'p1' ? names.p1 : names.p2} puanı kaptı!`,
        kind: 'success',
      })

      if (nextP1 >= SPLIT_TARGET_SCORE || nextP2 >= SPLIT_TARGET_SCORE) {
        const winner = nextP1 > nextP2 ? 'p1' : 'p2'
        const payload: GameResultPayload = {
          title: winner === 'p1' ? `${names.p1} Kazandı!` : `${names.p2} Kazandı!`,
          subtitle: `Skor: ${names.p1} ${nextP1} — ${names.p2} ${nextP2}`,
          winner,
          score: Math.max(nextP1, nextP2),
        }
        sfx.win()
        recordedRef.current = true
        setResult(payload)
        recordResult(payload)
        return
      }

      schedule(() => {
        setFeedbackCell(null)
        setRoundIndex((r) => r + 1)
      }, 360)
    } else {
      sfx.invalid()
      setFeedbackCell({ idx: cellIdx, kind: 'wrong', player })
      const until = Date.now() + 1200
      if (player === 'p1') setP1LockUntil(until)
      else setP2LockUntil(until)
      schedule(() => setFeedbackCell(null), 320)
    }
  }

  const cols = difficulty === 'kolay' ? 3 : 4
  const p1Locked = nowMs < p1LockUntil
  const p2Locked = nowMs < p2LockUntil
  const timePct = Math.max(0, Math.min(100, (timeLeft / SPRINT_DURATION) * 100))

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={isDaily ? 'Günlük Görev • Deterministik Seri' : mode === 'solo' ? '60 sn Sprint' : '2 Kişilik Karşılıklı'}
      onRestart={() => restart()}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone={callout.tone} />}

      {/* Hidden shared SVG defs for colorblind patterns */}
      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
        <SvgTabletopDefs />
      </svg>

      {/* Mode & Difficulty selector */}
      <div className="control-bar">
        <div className="seg-group" role="tablist" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'solo' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              restart('solo')
            }}
          >
            Solo 60s
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'split' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              restart('split')
            }}
          >
            2P Split
          </button>
        </div>

        <div className="seg-group" role="tablist" aria-label="Zorluk">
          {(['kolay', 'orta', 'zor'] as const).map((d) => (
            <button
              key={d}
              type="button"
              className={`seg-btn ${difficulty === d ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                restart(undefined, d)
              }}
            >
              {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'solo' ? (
        <>
          <div className="score-row">
            <div className="score-box active">
              <span className="score-label">⏱️ Süre</span>
              <span className="score-val" style={{ color: !relaxedTimer && timeLeft <= 10 ? '#EF4444' : undefined }}>
                {relaxedTimer ? '∞ Süresiz' : `${timeLeft}s`}
              </span>
            </div>
            <div className="score-box">
              <span className="score-label">🎯 Puan (Seri ×{streak})</span>
              <span className="score-val">{score}</span>
            </div>
          </div>

          {relaxedTimer && !result && (
            <button
              type="button"
              className="btn btn-sm btn-oak"
              onClick={() => finishSoloSession(true)}
            >
              Turu Bitir
            </button>
          )}

          {/* Vibrant Sunny Toybox Countdown Bar */}
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: '#F4E7D2',
              border: '2px solid #E8D5B7',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${timePct}%`,
                height: '100%',
                borderRadius: 999,
                background:
                  timeLeft <= 10
                    ? 'linear-gradient(90deg, #FF5E5B 0%, #EF4444 100%)'
                    : 'linear-gradient(90deg, #FFB300 0%, #22C55E 100%)',
                transition: 'width 400ms ease',
              }}
            />
          </div>

          <div
            key={roundIndex}
            className="status-bar anim-pop"
            style={{
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              background: 'linear-gradient(135deg, #FFF8E1 0%, #FFE4A3 100%)',
              borderColor: '#F59E0B',
              borderBottomColor: '#D97706',
              textAlign: 'center',
            }}
          >
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#B45309',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              Görev #{roundIndex + 1} • {round.task.hintBadge}
            </span>
            <span style={{ fontSize: '1.04rem', fontWeight: 800, color: '#2A2038' }}>{round.task.prompt}</span>
          </div>

          <div className="oak-frame">
            <div
              className="felt-surface"
              style={{
                padding: 10,
                display: 'grid',
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: 8,
              }}
            >
              {round.grid.map((cell, idx) => (
                <LookCellTile
                  key={cell.id}
                  cell={cell}
                  colorblind={settings.colorblindPatterns}
                  feedback={feedbackCell?.idx === idx ? feedbackCell.kind : 'none'}
                  disabled={Boolean(result)}
                  onSelect={() => handleSoloTap(idx)}
                />
              ))}
            </div>
          </div>
        </>
      ) : (
        /* 2-Player 180° Tabletop Split-Screen */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
          {/* Player 2 (Top, rotated 180°) */}
          <div
            style={{
              transform: 'rotate(180deg)',
              opacity: p2Locked ? 0.55 : 1,
              transition: 'opacity 140ms ease',
            }}
          >
            <div
              key={`p2-task-${roundIndex}`}
              className="status-bar anim-pop"
              style={{
                padding: '6px 12px',
                marginBottom: 6,
                background: '#EFF6FF',
                borderColor: '#38BDF8',
                borderBottomColor: '#0284C7',
              }}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0369A1' }}>
                {p2Locked ? '❄️ Kilitli...' : round.task.prompt}
              </span>
              <span className="font-mono" style={{ color: '#0284C7', fontWeight: 800 }}>
                {names.p2}: {p2Score}/{SPLIT_TARGET_SCORE}
              </span>
            </div>
            <div className="oak-frame" style={{ padding: 5 }}>
              <div
                className="felt-surface"
                style={{
                  padding: 6,
                  display: 'grid',
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                  gap: 5,
                }}
              >
                {round.grid.map((cell, idx) => (
                  <LookCellTile
                    key={`p2-${cell.id}`}
                    cell={cell}
                    colorblind={settings.colorblindPatterns}
                    compact
                    feedback={
                      feedbackCell?.idx === idx && feedbackCell.player === 'p2'
                        ? feedbackCell.kind
                        : 'none'
                    }
                    disabled={p2Locked || Boolean(result)}
                    onSelect={() => handleSplitTap('p2', idx)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              height: 3,
              borderRadius: 999,
              background: 'linear-gradient(90deg, transparent, #F2B866, transparent)',
              margin: '2px 0',
            }}
          />

          {/* Player 1 (Bottom, 0°) */}
          <div style={{ opacity: p1Locked ? 0.55 : 1, transition: 'opacity 140ms ease' }}>
            <div
              key={`p1-task-${roundIndex}`}
              className="status-bar anim-pop"
              style={{
                padding: '6px 12px',
                marginBottom: 6,
                background: '#FFF1F2',
                borderColor: '#FB7185',
                borderBottomColor: '#E11D48',
              }}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#9F1239' }}>
                {p1Locked ? '❄️ Kilitli...' : round.task.prompt}
              </span>
              <span className="font-mono" style={{ color: '#E11D48', fontWeight: 800 }}>
                {names.p1}: {p1Score}/{SPLIT_TARGET_SCORE}
              </span>
            </div>
            <div className="oak-frame" style={{ padding: 5 }}>
              <div
                className="felt-surface"
                style={{
                  padding: 6,
                  display: 'grid',
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                  gap: 5,
                }}
              >
                {round.grid.map((cell, idx) => (
                  <LookCellTile
                    key={`p1-${cell.id}`}
                    cell={cell}
                    colorblind={settings.colorblindPatterns}
                    compact
                    feedback={
                      feedbackCell?.idx === idx && feedbackCell.player === 'p1'
                        ? feedbackCell.kind
                        : 'none'
                    }
                    disabled={p1Locked || Boolean(result)}
                    onSelect={() => handleSplitTap('p1', idx)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </GameFrame>
  )
}
