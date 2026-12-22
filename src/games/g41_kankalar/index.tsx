import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Hand, Sparkles, Volume2 } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx, unlockAudio } from '../../core/audio'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  ANIMAL_FRIENDS,
  KANKA_ROUND_COUNT,
  evaluateKankaChoice,
  generateKankaDeck,
  type KankaMode,
} from './rules'
import './styles.css'

function speakTurkish(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'tr-TR'
    utter.rate = 0.96
    utter.pitch = 1.08
    synth.speak(utter)
  } catch {
    // Ignore unsupported browsers
  }
}

function cancelTurkishSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // Ignore unsupported browsers
  }
}

function AnimalBadge({ animalIndex, size = 44 }: { animalIndex: number; size?: number }) {
  const animal = ANIMAL_FRIENDS[animalIndex % ANIMAL_FRIENDS.length]
  const id = animal.id
  return (
    <svg className="kanka-animal-svg" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill={animal.bg} stroke={animal.accent} strokeWidth="3" />
      {id === 'rabbit' && (
        <>
          <ellipse cx="23" cy="15" rx="5.5" ry="12" fill="#fff" stroke={animal.accent} strokeWidth="2.2" />
          <ellipse cx="41" cy="15" rx="5.5" ry="12" fill="#fff" stroke={animal.accent} strokeWidth="2.2" />
          <circle cx="32" cy="36" r="15" fill="#fff" stroke={animal.accent} strokeWidth="2.2" />
        </>
      )}
      {id === 'bear' && (
        <>
          <circle cx="18" cy="20" r="7" fill="#d97706" />
          <circle cx="46" cy="20" r="7" fill="#d97706" />
          <circle cx="32" cy="35" r="16" fill="#f59e0b" />
          <ellipse cx="32" cy="39" rx="7" ry="5" fill="#fef3c7" />
        </>
      )}
      {id === 'cat' && (
        <>
          <polygon points="16,30 20,13 30,24" fill="#38bdf8" />
          <polygon points="48,30 44,13 34,24" fill="#38bdf8" />
          <circle cx="32" cy="36" r="15" fill="#7dd3fc" stroke="#0284c7" strokeWidth="2" />
        </>
      )}
      {id === 'fox' && (
        <>
          <polygon points="15,28 19,12 30,23" fill="#ea580c" />
          <polygon points="49,28 45,12 34,23" fill="#ea580c" />
          <circle cx="32" cy="36" r="15" fill="#fb923c" />
          <path d="M18 38 Q32 48 46 38 Q32 52 18 38 Z" fill="#fff7ed" />
        </>
      )}
      {id === 'panda' && (
        <>
          <circle cx="18" cy="20" r="7" fill="#1e293b" />
          <circle cx="46" cy="20" r="7" fill="#1e293b" />
          <circle cx="32" cy="35" r="16" fill="#ffffff" stroke="#334155" strokeWidth="2.2" />
          <ellipse cx="25" cy="33" rx="4.5" ry="5.5" fill="#1e293b" />
          <ellipse cx="39" cy="33" rx="4.5" ry="5.5" fill="#1e293b" />
        </>
      )}
      {id === 'frog' && (
        <>
          <circle cx="22" cy="21" r="7" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
          <circle cx="42" cy="21" r="7" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
          <ellipse cx="32" cy="37" rx="17" ry="14" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
        </>
      )}
      {/* Eyes & Smile */}
      <circle cx="25" cy="33" r="2.3" fill="#0f172a" />
      <circle cx="39" cy="33" r="2.3" fill="#0f172a" />
      <circle cx="32" cy="38" r="2.2" fill="#f43f5e" />
      <path d="M 27 42 Q 32 46 37 42" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Renders 2 hands (10 fingers total).
 * `given` fingers are raised in coral left-to-right across both hands;
 * if `solved`, the remaining `10 - given` pop up in green.
 */
function TwoHandsVisual({ given, solved }: { given: number; solved: boolean }) {
  const renderHand = (startIdx: number, isRight: boolean) => {
    const fingerPositions = isRight
      ? [
          { x: 18, y: 20, h: 26, rot: -14 },
          { x: 32, y: 12, h: 32, rot: -6 },
          { x: 46, y: 8, h: 35, rot: 0 },
          { x: 60, y: 12, h: 32, rot: 5 },
          { x: 74, y: 24, h: 24, rot: 16 },
        ]
      : [
          { x: 18, y: 24, h: 24, rot: -16 },
          { x: 32, y: 12, h: 32, rot: -5 },
          { x: 46, y: 8, h: 35, rot: 0 },
          { x: 60, y: 12, h: 32, rot: 6 },
          { x: 74, y: 20, h: 26, rot: 14 },
        ]

    return (
      <svg className="kanka-hand-svg" width="118" height="92" viewBox="0 0 92 86" aria-hidden="true">
        {fingerPositions.map((f, i) => {
          const globalIdx = startIdx + i
          const isGiven = globalIdx < given
          const isBuddy = solved && globalIdx >= given
          const fill = isGiven ? '#FF7A59' : isBuddy ? '#22C55E' : '#F3E5D0'
          const stroke = isGiven ? '#D94E28' : isBuddy ? '#15803D' : '#D4B483'
          const opacity = isGiven || isBuddy ? 1 : 0.45
          return (
            <rect
              key={i}
              x={f.x - 5}
              y={f.y}
              width="10"
              height={f.h}
              rx="5"
              fill={fill}
              stroke={stroke}
              strokeWidth="2"
              opacity={opacity}
              transform={`rotate(${f.rot} ${f.x} ${f.y + f.h})`}
            />
          )
        })}
        {/* Palm */}
        <rect x="20" y="42" width="52" height="36" rx="16" fill="#FFE4C4" stroke="#D4A373" strokeWidth="2.5" />
      </svg>
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      {renderHand(0, false)}
      {renderHand(5, true)}
    </div>
  )
}

export default function Game_g41_kankalar({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<KankaMode>('ordered')
  const [seed, setSeed] = useState(() => Math.floor(Date.now() % 1_000_000))
  const [idx, setIdx] = useState(0)
  const [showFingers, setShowFingers] = useState(true)
  const [solved, setSolved] = useState(false)
  const [wrongChoice, setWrongChoice] = useState<number | null>(null)
  const [streak, setStreak] = useState(0)
  const [firstTryCount, setFirstTryCount] = useState(0)
  const [hadMistakeThisQ, setHadMistakeThisQ] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const startTimeRef = useRef(Date.now())
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll } = useSafeTimeout()

  const deck = useMemo(() => generateKankaDeck(mode, seed), [mode, seed])
  const question = deck[idx] ?? deck[0]
  const animal = ANIMAL_FRIENDS[question.animalIndex]

  useEffect(() => () => cancelTurkishSpeech(), [])

  useEffect(() => {
    if (!settings.soundEnabled) {
      cancelTurkishSpeech()
    }
  }, [settings.soundEnabled])

  const speakPrompt = useCallback(() => {
    speakTurkish(
      `${question.given} ile kaçı toplarsak 10 eder? ${question.given} sayısının kankasını bul!`,
      settings.soundEnabled,
    )
  }, [question.given, settings.soundEnabled])

  const restart = useCallback(
    (nextMode: KankaMode = mode) => {
      clearAll()
      cancelTurkishSpeech()
      resetRecord()
      setMode(nextMode)
      setSeed(Math.floor((Date.now() + Math.random() * 9999) % 1_000_000))
      setIdx(0)
      setSolved(false)
      setWrongChoice(null)
      setStreak(0)
      setFirstTryCount(0)
      setHadMistakeThisQ(false)
      setToast(null)
      setResult(null)
      startTimeRef.current = Date.now()
    },
    [mode, clearAll, resetRecord],
  )

  const handleSelectNumber = (choice: number) => {
    if (solved || result) return
    unlockAudio()
    const evalRes = evaluateKankaChoice(question, choice)
    if (evalRes.correct) {
      setSolved(true)
      setWrongChoice(null)
      setToast({
        text: `Harika! ${question.given} + ${question.answer} = 10!`,
        kind: 'success',
      })
      const nextFirstTry = firstTryCount + (hadMistakeThisQ ? 0 : 1)
      if (!hadMistakeThisQ) {
        setFirstTryCount(nextFirstTry)
        setStreak((s) => s + 1)
      }
      if (settings.soundEnabled) {
        sfx.correct()
        speakTurkish(
          `Süper! ${question.given} ve ${question.answer} kanka! Toplamları 10!`,
          true,
        )
      }

      schedule(() => {
        if (idx + 1 >= deck.length) {
          const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
          const score = nextFirstTry * 10
          const payload: GameResultPayload = {
            title: '10’un Kankaları Tamamlandı! 🐾',
            subtitle: `${KANKA_ROUND_COUNT} kanka çiftinin tamamını buldun!`,
            winner: 'win',
            score,
            timeSec: elapsed,
          }
          if (settings.soundEnabled) sfx.win()
          setResult(payload)
          recordResult(payload)
        } else {
          setIdx((i) => i + 1)
          setSolved(false)
          setWrongChoice(null)
          setHadMistakeThisQ(false)
          setToast(null)
        }
      }, 1200)
    } else {
      setWrongChoice(choice)
      setStreak(0)
      setHadMistakeThisQ(true)
      if (settings.soundEnabled) sfx.invalid()
      setToast({
        text:
          evalRes.hint === 'too_small'
            ? `${choice} biraz küçük kaldı, daha büyük bir kanka dene!`
            : `${choice} biraz büyük oldu, daha küçük bir kanka dene!`,
        kind: 'error',
      })
    }
  }

  const progressPct = Math.round(((idx + (solved ? 1 : 0)) / deck.length) * 100)

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`Soru ${idx + 1}/${deck.length} • Seri: ${streak}`}
      onRestart={() => restart(mode)}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Left Controls */}
      <div className="kanka-controls">
        <div>
          <p className="kanka-label">Oyun Modu</p>
          <div className="kanka-tabs">
            <button
              type="button"
              className="kanka-tab-btn"
              data-active={mode === 'ordered'}
              onClick={() => restart('ordered')}
            >
              Sırayla (0–10)
            </button>
            <button
              type="button"
              className="kanka-tab-btn"
              data-active={mode === 'mixed'}
              onClick={() => restart('mixed')}
            >
              Karışık
            </button>
          </div>
        </div>

        <div className="kanka-stat-card">
          <div className="kanka-stat-row">
            <span>İlerleme</span>
            <span>
              {idx + (solved ? 1 : 0)} / {deck.length}
            </span>
          </div>
          <div className="kanka-bar-track">
            <div className="kanka-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="kanka-stat-row" style={{ fontSize: '0.82rem' }}>
            <span>Seri: {streak} 🔥</span>
            <span>İlk Deneme: {firstTryCount}</span>
          </div>
        </div>

        <button
          type="button"
          className="kanka-toggle-btn"
          data-active={showFingers}
          onClick={() => setShowFingers((v) => !v)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Hand size={16} /> Parmak Desteği
          </span>
          <span>{showFingers ? 'Açık' : 'Kapalı'}</span>
        </button>

        <button type="button" className="btn btn-oak" onClick={speakPrompt}>
          <Volume2 size={17} /> Soruyu Sesli Dinle
        </button>
      </div>

      {/* Right Board */}
      <div className="board-stage">
        <div className="kanka-board">
          <div className="kanka-equation-row">
            <div className="kanka-box">
              <AnimalBadge animalIndex={question.animalIndex} size={46} />
              <span className="kanka-box-num">{question.given}</span>
              <span className="kanka-box-sub">{animal.name}</span>
            </div>

            <span className="kanka-op">+</span>

            <div className="kanka-box" data-solved={solved}>
              <AnimalBadge animalIndex={(question.animalIndex + 1) % ANIMAL_FRIENDS.length} size={46} />
              <span className="kanka-box-num">{solved ? question.answer : '?'}</span>
              <span className="kanka-box-sub">{solved ? 'Kankası!' : 'Kankası Kim?'}</span>
            </div>

            <span className="kanka-op">=</span>

            <div className="kanka-box" data-target="true">
              <Sparkles className="kanka-target-icon" size={20} color="#D97706" />
              <span className="kanka-box-num">10</span>
              <span className="kanka-box-sub">Tam On!</span>
            </div>
          </div>

          <div className="kanka-visual-card">
            {showFingers && <TwoHandsVisual given={question.given} solved={solved} />}
            <div className="kanka-tenframe" aria-label="Onluk Çerçeve">
              {Array.from({ length: 10 }, (_, i) => {
                const state = i < question.given ? 'given' : solved ? 'buddy' : 'empty'
                return <div key={i} className="kanka-dot" data-state={state} />
              })}
            </div>
          </div>

          <div className="kanka-answers-grid" role="group" aria-label="Kanka Sayı Seçimi">
            {Array.from({ length: 11 }, (_, n) => {
              const btnState =
                solved && n === question.answer
                  ? 'correct'
                  : wrongChoice === n
                    ? 'wrong'
                    : 'idle'
              return (
                <button
                  key={n}
                  type="button"
                  className="kanka-num-btn"
                  data-state={btnState}
                  disabled={solved}
                  onClick={() => handleSelectNumber(n)}
                >
                  {n}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </GameFrame>
  )
}
