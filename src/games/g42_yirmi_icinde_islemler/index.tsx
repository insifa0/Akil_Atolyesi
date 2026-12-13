import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Lightbulb, Volume2 } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx, unlockAudio } from '../../core/audio'
import { ConfettiOverlay } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  MATH20_ROUND_COUNT,
  generateMath20Deck,
  getKankaBridgeHint,
  type Math20Mode,
} from './rules'
import './yirmi.css'

function speakTurkish(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'tr-TR'
    utter.rate = 0.96
    utter.pitch = 1.06
    synth.speak(utter)
  } catch {
    // Ignore unsupported browsers
  }
}

export default function Game_g42_yirmi_icinde_islemler({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<Math20Mode>('mixed')
  const [seed, setSeed] = useState(() => Math.floor(Date.now() % 1_000_000))
  const [idx, setIdx] = useState(0)
  const [solved, setSolved] = useState(false)
  const [wrongChoice, setWrongChoice] = useState<number | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [streak, setStreak] = useState(0)
  const [firstTryCount, setFirstTryCount] = useState(0)
  const [hadMistake, setHadMistake] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const startTimeRef = useRef(Date.now())

  const deck = useMemo(() => generateMath20Deck(mode, seed), [mode, seed])
  const question = deck[idx] ?? deck[0]

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const speakQuestion = useCallback(() => {
    const opWord = question.op === '+' ? 'artı' : 'eksi'
    speakTurkish(`${question.a} ${opWord} ${question.b} kaç eder?`, settings.soundEnabled)
  }, [question, settings.soundEnabled])

  const restart = useCallback(
    (nextMode: Math20Mode = mode) => {
      setMode(nextMode)
      setSeed(Math.floor((Date.now() + Math.random() * 9999) % 1_000_000))
      setIdx(0)
      setSolved(false)
      setWrongChoice(null)
      setShowHint(false)
      setStreak(0)
      setFirstTryCount(0)
      setHadMistake(false)
      setToast(null)
      setResult(null)
      recordedRef.current = false
      startTimeRef.current = Date.now()
    },
    [mode],
  )

  const handleAnswer = (choice: number) => {
    if (solved || result) return
    unlockAudio()
    if (choice === question.answer) {
      setSolved(true)
      setWrongChoice(null)
      const opWord = question.op === '+' ? 'artı' : 'eksi'
      setToast({
        text: `Doğru! ${question.a} ${question.op} ${question.b} = ${question.answer}`,
        kind: 'success',
      })
      if (!hadMistake) {
        setFirstTryCount((c) => c + 1)
        setStreak((s) => s + 1)
      }
      if (settings.soundEnabled) {
        sfx.correct()
        speakTurkish(
          `Harika! ${question.a} ${opWord} ${question.b}, ${question.answer} eder!`,
          true,
        )
      }

      window.setTimeout(() => {
        if (idx + 1 >= deck.length) {
          if (!recordedRef.current) {
            recordedRef.current = true
            const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
            const score = firstTryCount * 10 + (hadMistake ? 0 : 10)
            const payload: GameResultPayload = {
              title: '20 İçinde İşlemler Tamamlandı! 🎉',
              subtitle: `${MATH20_ROUND_COUNT} soruyu başarıyla çözdün!`,
              winner: 'win',
              score,
              timeSec: elapsed,
            }
            if (settings.soundEnabled) sfx.win()
            setResult(payload)
            onRecordResult(payload)
          }
        } else {
          setIdx((i) => i + 1)
          setSolved(false)
          setWrongChoice(null)
          setShowHint(false)
          setHadMistake(false)
          setToast(null)
        }
      }, 1150)
    } else {
      setWrongChoice(choice)
      setStreak(0)
      setHadMistake(true)
      if (settings.soundEnabled) sfx.invalid()
      setToast({
        text:
          choice < question.answer
            ? `${choice} biraz küçük, daha büyük bir sayı dene!`
            : `${choice} biraz büyük, daha küçük bir sayı dene!`,
        kind: 'error',
      })
    }
  }

  const getDotKind = (dotIndex: number): 'a' | 'b' | 'removed' | 'empty' => {
    if (question.op === '+') {
      if (dotIndex < question.a) return 'a'
      if (dotIndex < question.a + question.b) return 'b'
      return 'empty'
    }
    if (dotIndex < question.answer) return 'a'
    if (dotIndex < question.a) return 'removed'
    return 'empty'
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
      <ConfettiOverlay active={Boolean(result && !settings.reducedMotion)} />

      {/* Left Controls */}
      <div className="yirmi-controls">
        <div>
          <p className="yirmi-label">İşlem Türü</p>
          <div className="yirmi-mode-grid">
            {(
              [
                ['add', 'Toplama'],
                ['sub', 'Çıkarma'],
                ['mixed', 'Karışık'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="yirmi-mode-btn"
                data-active={mode === key}
                onClick={() => restart(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="yirmi-stat-card">
          <div className="yirmi-stat-row">
            <span>İlerleme</span>
            <span>
              {idx + (solved ? 1 : 0)} / {deck.length}
            </span>
          </div>
          <div className="yirmi-bar-track">
            <div className="yirmi-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="yirmi-stat-row" style={{ fontSize: '0.82rem' }}>
            <span>Seri: {streak} 🔥</span>
            <span>İlk Deneme: {firstTryCount}</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-oak"
          onClick={() => setShowHint((h) => !h)}
        >
          <Lightbulb size={17} /> {showHint ? 'İpucunu Gizle' : 'Kanka İpucu Göster'}
        </button>

        {showHint && <div className="yirmi-hint-box">{getKankaBridgeHint(question)}</div>}

        <button type="button" className="btn btn-oak" onClick={speakQuestion}>
          <Volume2 size={17} /> Soruyu Sesli Dinle
        </button>
      </div>

      {/* Right Board */}
      <div className="board-stage">
        <div className="yirmi-board">
          <div className="yirmi-equation">
            <div className="yirmi-card">{question.a}</div>
            <span className="yirmi-op">{question.op}</span>
            <div className="yirmi-card">{question.b}</div>
            <span className="yirmi-op">=</span>
            <div className="yirmi-card" data-solved={solved}>
              {solved ? question.answer : '?'}
            </div>
          </div>

          <div className="yirmi-double-tenframe" aria-label="20’lik Nokta Çerçevesi">
            {[0, 10].map((offset) => (
              <div key={offset} className="yirmi-frame-row">
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className="yirmi-dot" data-kind={getDotKind(offset + i)} />
                ))}
              </div>
            ))}
          </div>

          <div className="yirmi-pad" role="group" aria-label="0 ile 20 Arası Cevaplar">
            {Array.from({ length: 21 }, (_, n) => {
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
                  className="yirmi-num-btn"
                  data-state={btnState}
                  disabled={solved}
                  onClick={() => handleAnswer(n)}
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
