import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Rocket, Volume2 } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx, unlockAudio } from '../../core/audio'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  AUTO_SPEED_MS,
  advanceStep,
  createInitialState,
  getCurrentNumber,
  getNextNumber,
  getNextTenGoal,
  isMultipleOfTen,
  numberToTurkish,
  stepBack,
  type AstronautType,
  type AutoSpeed,
  type CountingMode,
  type SpaceJumpState,
} from './rules'
import './styles.css'

const SVG_W = 640
const SVG_H = 540

interface StarPoint {
  num: number
  x: number
  y: number
  isTen: boolean
}

function starPolygonPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? outerR : innerR
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`)
  }
  return pts.join(' ')
}

function buildOnesLayout(): StarPoint[] {
  const cols = 10
  const rows = 10
  const left = 52
  const right = SVG_W - 52
  const bottom = SVG_H - 42
  const top = 46
  const dx = (right - left) / (cols - 1)
  const dy = (bottom - top) / (rows - 1)

  const points: StarPoint[] = []
  for (let n = 1; n <= 100; n++) {
    const idx = n - 1
    const row = Math.floor(idx / cols)
    const colInRow = idx % cols
    const col = row % 2 === 0 ? colInRow : cols - 1 - colInRow
    const x = left + col * dx
    const y = bottom - row * dy
    points.push({ num: n, x, y, isTen: isMultipleOfTen(n) })
  }
  return points
}

function buildTensLayout(): StarPoint[] {
  const coords: Array<[number, number]> = [
    [95, 452],
    [215, 412],
    [355, 438],
    [495, 385],
    [545, 275],
    [420, 232],
    [275, 255],
    [135, 200],
    [225, 96],
    [445, 86],
  ]
  return coords.map(([x, y], idx) => ({
    num: (idx + 1) * 10,
    x,
    y,
    isTen: true,
  }))
}

function AstronautAvatar({
  type,
  scale = 1,
  flying = false,
}: {
  type: AstronautType
  scale?: number
  flying?: boolean
}) {
  const isGirl = type === 'girl'
  const trim = isGirl ? '#e056fd' : '#38bdf8'
  const accent = isGirl ? '#ff85c0' : '#fb923c'

  return (
    <g transform={`scale(${scale})`}>
      {/* Jetpack flame */}
      <path
        d={flying ? 'M -7 18 Q 0 38 7 18 Z' : 'M -5 18 Q 0 29 5 18 Z'}
        fill="#ff9f1c"
        opacity={flying ? 0.96 : 0.78}
      />
      <path d="M -3 18 Q 0 25 3 18 Z" fill="#fff3b0" />
      {/* Backpack */}
      <rect x="-13" y="-4" width="26" height="20" rx="6" fill="#cbd5e1" stroke="#475569" strokeWidth="1.8" />
      {/* Body suit */}
      <rect x="-10" y="-2" width="20" height="20" rx="7" fill="#f8fafc" stroke="#334155" strokeWidth="1.8" />
      <rect x="-6" y="3" width="12" height="7" rx="2.5" fill={trim} opacity="0.88" />
      {/* Arms */}
      <path d="M -10 2 Q -17 7 -14 13" fill="none" stroke="#f8fafc" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M 10 2 Q 17 -3 15 -9" fill="none" stroke="#f8fafc" strokeWidth="4.5" strokeLinecap="round" />
      {/* Boots */}
      <rect x="-8" y="16" width="6" height="5" rx="2" fill={accent} />
      <rect x="2" y="16" width="6" height="5" rx="2" fill={accent} />
      {/* Helmet */}
      <circle cx="0" cy="-14" r="14" fill="#ffffff" stroke="#334155" strokeWidth="2" />
      <circle cx="0" cy="-14" r="10.5" fill="#1e293b" stroke={trim} strokeWidth="2" />
      {/* Face */}
      <circle cx="0" cy="-13.5" r="7.5" fill="#ffd6ba" />
      {isGirl ? (
        <path d="M -7 -16 Q -4 -22 0 -19 Q 4 -22 7 -16" fill="#7c2d12" />
      ) : (
        <path d="M -6.5 -16 Q 0 -22 6.5 -16" fill="#5c3a21" />
      )}
      {/* Eyes & smile */}
      <circle cx="-2.6" cy="-13.5" r="1.15" fill="#0f172a" />
      <circle cx="2.6" cy="-13.5" r="1.15" fill="#0f172a" />
      <path d="M -2.5 -10.5 Q 0 -8.5 2.5 -10.5" fill="none" stroke="#9a3412" strokeWidth="1.2" strokeLinecap="round" />
      {/* Visor highlight */}
      <path d="M -6 -20 Q -2 -23 3 -21" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  )
}

function speakTurkishNumber(num: number, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(numberToTurkish(num))
    utter.lang = 'tr-TR'
    utter.rate = 0.96
    utter.pitch = 1.08
    synth.speak(utter)
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}

export default function Game_g40_uzayda_sayi_ziplama({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [state, setState] = useState<SpaceJumpState>(() => createInitialState('ones'))
  const [astronaut, setAstronaut] = useState<AstronautType>('girl')
  const [autoPlaying, setAutoPlaying] = useState(false)
  const [speed, setSpeed] = useState<AutoSpeed>('normal')
  const [hoveredNum, setHoveredNum] = useState<number | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(
    null,
  )

  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll } = useSafeTimeout()
  const stateRef = useRef(state)
  const lastSpokenHoverRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(Date.now())

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const stars = useMemo(
    () => (state.mode === 'ones' ? buildOnesLayout() : buildTensLayout()),
    [state.mode],
  )

  const currentNumber = getCurrentNumber(state)
  const nextNumber = getNextNumber(state)
  const nextTenGoal = getNextTenGoal(state)
  const totalSteps = stars.length
  const completedSteps = state.currentIndex + 1
  const progressPct = Math.round((completedSteps / totalSteps) * 100)

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // Ignore
      }
    }
  }, [])

  useEffect(() => () => stopSpeech(), [stopSpeech])

  useEffect(() => {
    if (!settings.soundEnabled) {
      stopSpeech()
    }
  }, [settings.soundEnabled, stopSpeech])

  const triggerStepFeedback = useCallback(
    (landedNum: number, isFinish: boolean) => {
      unlockAudio()
      if (settings.soundEnabled) {
        if (isFinish) {
          sfx.win()
        } else if (isMultipleOfTen(landedNum)) {
          sfx.correct()
        } else {
          sfx.tap()
        }
        speakTurkishNumber(landedNum, true)
      }
    },
    [settings.soundEnabled],
  )

  const finishGame = useCallback(
    (finalState: SpaceJumpState) => {
      setAutoPlaying(false)
      const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
      const payload: GameResultPayload = {
        title: '100’e Ulaştın! 🚀',
        subtitle:
          finalState.mode === 'tens'
            ? 'Onar onar saymayı başarıyla tamamladın!'
            : '1’den 100’e kadar tüm yıldızlara zıpladın!',
        winner: 'win',
        score: 100,
        timeSec: elapsedSec,
      }
      setResult(payload)
      recordResult(payload)
    },
    [recordResult],
  )

  const handleAdvance = useCallback(() => {
    const prev = stateRef.current
    const next = advanceStep(prev)
    if (next === prev) return
    stateRef.current = next
    setToast(null)
    setState(next)
    const landed = getCurrentNumber(next)
    if (landed !== null) {
      triggerStepFeedback(landed, next.completed)
    }
    if (next.completed) {
      schedule(() => finishGame(next), 320)
    }
  }, [finishGame, triggerStepFeedback, schedule])

  useEffect(() => {
    if (!autoPlaying || state.completed) return
    const timer = window.setInterval(() => {
      handleAdvance()
    }, AUTO_SPEED_MS[speed])
    return () => window.clearInterval(timer)
  }, [autoPlaying, speed, state.completed, handleAdvance])

  const handleModeChange = (mode: CountingMode) => {
    if (mode === state.mode) return
    clearAll()
    setAutoPlaying(false)
    stopSpeech()
    resetRecord()
    startTimeRef.current = Date.now()
    setResult(null)
    setToast(null)
    const initial = createInitialState(mode)
    stateRef.current = initial
    setState(initial)
  }

  const handleRestart = () => {
    clearAll()
    setAutoPlaying(false)
    stopSpeech()
    resetRecord()
    startTimeRef.current = Date.now()
    setResult(null)
    setToast(null)
    const initial = createInitialState(state.mode)
    stateRef.current = initial
    setState(initial)
  }

  const handleUndo = () => {
    clearAll()
    setAutoPlaying(false)
    setResult(null)
    const prev = stepBack(stateRef.current)
    stateRef.current = prev
    setState(prev)
  }

  const handleStarHover = (num: number) => {
    setHoveredNum(num)
    if (lastSpokenHoverRef.current === num) return
    lastSpokenHoverRef.current = num
    speakTurkishNumber(num, settings.soundEnabled)
  }

  const handleStarLeave = (num: number) => {
    setHoveredNum((prev) => (prev === num ? null : prev))
    if (lastSpokenHoverRef.current === num) {
      lastSpokenHoverRef.current = null
    }
  }

  const handleStarClick = (num: number) => {
    unlockAudio()
    if (nextNumber === num) {
      handleAdvance()
      return
    }
    if (currentNumber !== null && num <= currentNumber) {
      speakTurkishNumber(num, settings.soundEnabled)
      return
    }
    if (nextNumber !== null) {
      speakTurkishNumber(num, settings.soundEnabled)
      setToast({
        text: `Sıradaki yıldız ${nextNumber}! Oraya veya "Zıpla!" düğmesine dokun.`,
        kind: 'info',
      })
    }
  }

  const astronautPos = useMemo(() => {
    if (state.currentIndex < 0) {
      const first = stars[0]
      return { x: Math.max(28, first.x - 30), y: Math.min(SVG_H - 22, first.y + 8) }
    }
    const cur = stars[state.currentIndex] ?? stars[0]
    return { x: cur.x, y: cur.y - (cur.isTen ? 20 : 14) }
  }, [state.currentIndex, stars])

  const pathD = useMemo(() => {
    if (stars.length === 0) return ''
    return stars.map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join(' ')
  }, [stars])

  const displayNum = hoveredNum ?? currentNumber

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${state.mode === 'ones' ? '1’den 100’e Sayma' : 'Onar Onar Sayma'} • ${completedSteps}/${totalSteps}`}
      canUndo={state.currentIndex >= 0 && !result}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >

      {/* Left Controls Pane */}
      <div className="space-controls">
        <div>
          <p className="space-section-label">Sayma Modu</p>
          <div className="space-mode-tabs" role="group" aria-label="Sayma Modu">
            <button
              type="button"
              className="space-mode-btn"
              data-active={state.mode === 'ones'}
              onClick={() => handleModeChange('ones')}
            >
              1’den 100’e
            </button>
            <button
              type="button"
              className="space-mode-btn"
              data-active={state.mode === 'tens'}
              onClick={() => handleModeChange('tens')}
            >
              Onar Onar
            </button>
          </div>
        </div>

        <div>
          <p className="space-section-label">Astronot Seç</p>
          <div className="space-astro-grid" role="group" aria-label="Astronot Seçimi">
            <button
              type="button"
              className="space-astro-card"
              data-active={astronaut === 'girl'}
              onClick={() => setAstronaut('girl')}
            >
              <svg width="42" height="44" viewBox="-20 -32 40 56" aria-hidden="true">
                <AstronautAvatar type="girl" scale={0.95} />
              </svg>
              <span>Kız Astronot</span>
            </button>
            <button
              type="button"
              className="space-astro-card"
              data-active={astronaut === 'boy'}
              onClick={() => setAstronaut('boy')}
            >
              <svg width="42" height="44" viewBox="-20 -32 40 56" aria-hidden="true">
                <AstronautAvatar type="boy" scale={0.95} />
              </svg>
              <span>Erkek Astronot</span>
            </button>
          </div>
        </div>

        <div className="space-progress-card">
          <div className="space-progress-top">
            <div>
              <div style={{ fontSize: '0.74rem', color: '#b7c7ff', fontWeight: 700 }}>
                {hoveredNum !== null ? 'Üzerindeki Sayı' : 'Bulunduğun Yıldız'}
              </div>
              <div className="space-big-num">{displayNum ?? 'Başla!'}</div>
            </div>
            {displayNum !== null && (
              <span className="space-word-pill">{numberToTurkish(displayNum)}</span>
            )}
          </div>
          <div className="space-bar-track" aria-hidden="true">
            <div className="space-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="space-progress-meta">
            <span>
              Sıradaki: <strong>{nextNumber ?? '100 ✓'}</strong>
            </span>
            <span>
              Hedef: <strong>{nextTenGoal}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          className="space-jump-btn"
          disabled={state.completed}
          onClick={handleAdvance}
        >
          <Rocket size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
          {state.completed
            ? '100’e Ulaştın!'
            : `Zıpla! (${nextNumber ?? 100})`}
        </button>

        <div className="space-auto-row">
          <button
            type="button"
            className="space-auto-btn"
            data-playing={autoPlaying}
            disabled={state.completed}
            onClick={() => setAutoPlaying((p) => !p)}
          >
            {autoPlaying ? <Pause size={16} /> : <Play size={16} />}
            {autoPlaying ? 'Duraklat' : 'Otomatik İlerlet'}
          </button>
          <button
            type="button"
            className="space-repeat-btn"
            disabled={currentNumber === null}
            onClick={() => {
              if (currentNumber !== null) {
                speakTurkishNumber(currentNumber, settings.soundEnabled)
              }
            }}
            title="Mevcut sayıyı tekrar dinle"
          >
            <Volume2 size={16} />
            Dinle
          </button>
        </div>

        <div>
          <p className="space-section-label">Otomatik Hız</p>
          <div className="space-speed-row" role="group" aria-label="Otomatik İlerleme Hızı">
            {(
              [
                ['slow', 'Yavaş'],
                ['normal', 'Normal'],
                ['fast', 'Hızlı'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="space-speed-btn"
                data-active={speed === key}
                onClick={() => setSpeed(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <p className="space-hint-text">
          İpucu: Herhangi bir sayının üzerine gelerek sesli telaffuzunu dinleyebilir, sıradaki yıldıza
          veya <strong>Zıpla!</strong> düğmesine basarak ilerleyebilirsin.
        </p>
      </div>

      {/* Right Space Board */}
      <div className="board-stage">
        <div className="space-board-wrap">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="space-svg"
            role="img"
            aria-label="Uzayda Sayı Zıplama Haritası"
          >
            <defs>
              <linearGradient id="space-bg-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#090c24" />
                <stop offset="50%" stopColor="#171b4b" />
                <stop offset="100%" stopColor="#261854" />
              </linearGradient>
              <radialGradient id="nebula-glow-1" cx="78%" cy="22%" r="42%">
                <stop offset="0%" stopColor="rgba(114, 9, 183, 0.36)" />
                <stop offset="100%" stopColor="rgba(114, 9, 183, 0)" />
              </radialGradient>
              <radialGradient id="nebula-glow-2" cx="22%" cy="76%" r="44%">
                <stop offset="0%" stopColor="rgba(76, 201, 240, 0.24)" />
                <stop offset="100%" stopColor="rgba(76, 201, 240, 0)" />
              </radialGradient>
              <radialGradient id="star-gold-grad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fff7cc" />
                <stop offset="50%" stopColor="#ffd166" />
                <stop offset="100%" stopColor="#f59e0b" />
              </radialGradient>
              <radialGradient id="star-ten-grad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#ffe066" />
                <stop offset="100%" stopColor="#ff8800" />
              </radialGradient>
              <radialGradient id="star-dim-grad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#4c568f" />
                <stop offset="100%" stopColor="#252c5c" />
              </radialGradient>
            </defs>

            {/* Space Sky & Nebulas */}
            <rect width={SVG_W} height={SVG_H} fill="url(#space-bg-grad)" />
            <rect width={SVG_W} height={SVG_H} fill="url(#nebula-glow-1)" />
            <rect width={SVG_W} height={SVG_H} fill="url(#nebula-glow-2)" />

            {/* Background decorative stars & planets */}
            {[
              [42, 40, 1.5],
              [120, 72, 1.2],
              [210, 32, 1.8],
              [340, 26, 1.3],
              [490, 44, 1.6],
              [592, 85, 2],
              [32, 220, 1.4],
              [608, 250, 1.6],
              [48, 390, 1.3],
              [602, 430, 1.7],
              [280, 518, 1.4],
              [510, 512, 1.5],
            ].map(([bx, by, br], i) => (
              <circle key={i} cx={bx} cy={by} r={br} fill="#e2e8f0" opacity={0.55} />
            ))}

            {/* Distant ringed planet */}
            <g transform="translate(565, 130)" opacity="0.55">
              <circle cx="0" cy="0" r="18" fill="#5b6ee1" />
              <ellipse cx="0" cy="2" rx="30" ry="7" fill="none" stroke="#93c5fd" strokeWidth="2.5" transform="rotate(-18)" />
            </g>
            <g transform="translate(65, 135)" opacity="0.45">
              <circle cx="0" cy="0" r="14" fill="#c084fc" />
            </g>

            {/* Connecting dotted trajectory */}
            <path
              d={pathD}
              fill="none"
              stroke="rgba(147, 197, 253, 0.28)"
              strokeWidth={state.mode === 'tens' ? 4 : 2.2}
              strokeDasharray="6 6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Star Nodes */}
            {stars.map((s, idx) => {
              const isVisited = idx <= state.currentIndex
              const isCurrent = idx === state.currentIndex
              const isNext = idx === state.currentIndex + 1
              const isHovered = hoveredNum === s.num

              const baseOuter =
                state.mode === 'tens'
                  ? s.num === 100
                    ? 36
                    : 30
                  : s.isTen
                    ? 23
                    : 15.5
              const outerR = isHovered ? baseOuter * 1.12 : baseOuter
              const innerR = outerR * 0.56

              const fillUrl = isVisited || isNext
                ? s.isTen
                  ? 'url(#star-ten-grad)'
                  : 'url(#star-gold-grad)'
                : 'url(#star-dim-grad)'

              const strokeColor = isCurrent
                ? '#4cc9f0'
                : isNext
                  ? '#ffd166'
                  : s.isTen
                    ? '#fbbf24'
                    : isVisited
                      ? '#f59e0b'
                      : '#475569'

              const fontSize =
                state.mode === 'tens'
                  ? s.num === 100
                    ? 19
                    : 17
                  : s.isTen
                    ? s.num === 100
                      ? 13.5
                      : 14.5
                    : 10.5

              return (
                <g
                  key={s.num}
                  className="space-star-node"
                  onMouseEnter={() => handleStarHover(s.num)}
                  onMouseLeave={() => handleStarLeave(s.num)}
                  onClick={() => handleStarClick(s.num)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Sayı ${s.num}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleStarClick(s.num)
                    }
                  }}
                >
                  {/* Extra halo for multiples of 10 */}
                  {s.isTen && (
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={outerR + 4}
                      fill="none"
                      stroke={isVisited || isNext ? 'rgba(76, 201, 240, 0.55)' : 'rgba(255, 209, 102, 0.25)'}
                      strokeWidth={2}
                    />
                  )}

                  {/* Pulsing ring for the next target */}
                  {isNext && !state.completed && (
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={outerR + 6}
                      fill="none"
                      stroke="#4cc9f0"
                      strokeWidth={2.5}
                      className={!settings.reducedMotion ? 'space-next-ring' : undefined}
                    />
                  )}

                  {/* Star polygon */}
                  <polygon
                    className="space-star-shape"
                    points={starPolygonPoints(s.x, s.y, outerR, innerR)}
                    fill={fillUrl}
                    stroke={strokeColor}
                    strokeWidth={s.isTen ? 2.2 : 1.5}
                    strokeLinejoin="round"
                  />

                  {/* Number label */}
                  <text
                    x={s.x}
                    y={s.y + fontSize * 0.36}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight="800"
                    fontFamily="var(--font-display)"
                    fill={isVisited || isNext ? '#1e1b4b' : '#cbd5e1'}
                    style={{ pointerEvents: 'none' }}
                  >
                    {s.num}
                  </text>
                </g>
              )
            })}

            {/* Astronaut */}
            <g
              className="space-astronaut-mover"
              data-reduced={settings.reducedMotion}
              style={{
                transform: `translate(${astronautPos.x.toFixed(1)}px, ${astronautPos.y.toFixed(1)}px)`,
                pointerEvents: 'none',
              }}
            >
              <AstronautAvatar
                type={astronaut}
                scale={state.mode === 'tens' ? 1.15 : 0.88}
                flying={autoPlaying}
              />
            </g>
          </svg>
        </div>
      </div>
    </GameFrame>
  )
}
