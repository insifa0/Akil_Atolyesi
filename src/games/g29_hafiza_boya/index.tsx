import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Eye, Paintbrush, ArrowRight } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  PAINT_PALETTE,
  SWATCH_MAP,
  evaluateColoring,
  generateColoringRound,
  type PaintColorId,
  type VectorIllustration,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

type Phase = 'memorize' | 'paint' | 'review'

const MEMORIZE_SECONDS = 6
const SESSION_ROUNDS = 4

function PaintPatternDefs() {
  return (
    <defs>
      <pattern id="hb-pat-red" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="#E53935" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#8E1B18" strokeWidth="2.4" opacity="0.4" />
      </pattern>
      <pattern id="hb-pat-orange" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#FB8C00" />
        <path d="M0 8 L4 0 L8 8 Z" fill="#9C4F00" opacity="0.32" />
      </pattern>
      <pattern id="hb-pat-yellow" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#FDD835" />
        <circle cx="4" cy="4" r="1.8" fill="#9A7D00" opacity="0.42" />
      </pattern>
      <pattern id="hb-pat-green" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#43A047" />
        <line x1="0" y1="4" x2="8" y2="4" stroke="#1B5E20" strokeWidth="1.8" opacity="0.38" />
        <line x1="4" y1="0" x2="4" y2="8" stroke="#1B5E20" strokeWidth="1.8" opacity="0.38" />
      </pattern>
      <pattern id="hb-pat-blue" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#1E88E5" />
        <rect x="2" y="2" width="4" height="4" fill="#0D47A1" opacity="0.34" />
      </pattern>
      <pattern id="hb-pat-purple" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect width="8" height="8" fill="#8E24AA" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#4A148C" strokeWidth="2.2" opacity="0.4" />
      </pattern>
      <pattern id="hb-pat-pink" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#EC407A" />
        <circle cx="2.5" cy="2.5" r="1.4" fill="#880E4F" opacity="0.45" />
        <circle cx="6.5" cy="6.5" r="1.4" fill="#880E4F" opacity="0.45" />
      </pattern>
    </defs>
  )
}

function IllustrationCanvas({
  illustration,
  colors,
  colorblind,
  interactive,
  regionResults,
  sparkle,
  onClickRegion,
}: {
  illustration: VectorIllustration
  colors: Record<string, PaintColorId | undefined>
  colorblind: boolean
  interactive: boolean
  regionResults?: Record<string, boolean>
  sparkle?: { x: number; y: number; color: string; seq: number } | null
  onClickRegion?: (regionId: string) => void
}) {
  return (
    <svg
      viewBox="0 0 240 200"
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        background: '#FFFDF8',
        borderRadius: 14,
        border: '2.5px solid #EBD7BA',
        overflow: 'visible',
      }}
    >
      {illustration.regions.map((region) => {
        const colorId = colors[region.id]
        const swatch = colorId ? SWATCH_MAP[colorId] : null
        const fill = swatch
          ? colorblind
            ? `url(#${swatch.patternId})`
            : swatch.hex
          : '#FFFFFF'
        const ok = regionResults?.[region.id]
        return (
          <g
            key={region.id}
            style={{ cursor: interactive ? 'pointer' : 'default' }}
            onClick={() => {
              if (interactive && onClickRegion) onClickRegion(region.id)
            }}
          >
            <path
              d={region.d}
              fill={fill}
              stroke="#2A2038"
              strokeWidth="2.4"
              strokeLinejoin="round"
              style={{ transition: 'fill 220ms ease' }}
            />
            {regionResults && ok !== undefined && (
              <g transform={`translate(${region.cx}, ${region.cy})`}>
                <circle
                  r="9.5"
                  fill={ok ? '#22C55E' : '#EF4444'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  y="3.8"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  {ok ? '✓' : '✕'}
                </text>
              </g>
            )}
          </g>
        )
      })}
      {illustration.decorPaths?.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="#2A2038"
          strokeWidth="2.2"
          strokeLinecap="round"
          pointerEvents="none"
        />
      ))}
      {sparkle && (
        <SparkleBurst
          key={sparkle.seq}
          x={sparkle.x}
          y={sparkle.y}
          color={sparkle.color}
          radius={22}
        />
      )}
    </svg>
  )
}

export default function HafizaBoyaGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [roundIdx, setRoundIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('memorize')
  const [memorizeLeft, setMemorizeLeft] = useState(MEMORIZE_SECONDS)
  const [selectedColor, setSelectedColor] = useState<PaintColorId>('red')
  const [colorblindMode, setColorblindMode] = useState(() => settings.colorblindPatterns)
  const [attempt, setAttempt] = useState<Record<string, PaintColorId | undefined>>({})
  useEffect(() => {
    setColorblindMode(settings.colorblindPatterns)
  }, [settings.colorblindPatterns])
  const [totalScore, setTotalScore] = useState(0)
  const [totalCorrect, setTotalCorrect] = useState(0)
  const [totalRegions, setTotalRegions] = useState(0)
  const [paused, setPaused] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [paintSparkle, setPaintSparkle] = useState<{
    x: number
    y: number
    color: string
    seq: number
  } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxSeqRef = useRef(0)

  const round = useMemo(() => generateColoringRound(seed, roundIdx), [seed, roundIdx])
  const evaluation = useMemo(
    () => (phase === 'review' ? evaluateColoring(round.targetColors, attempt) : null),
    [phase, round.targetColors, attempt],
  )

  const restart = useCallback(() => {
    setSeed(
      isDaily && dailySeed !== undefined
        ? dailySeed
        : Math.floor((Date.now() + Math.random() * 99999) % 1_000_000),
    )
    setRoundIdx(0)
    setPhase('memorize')
    setMemorizeLeft(MEMORIZE_SECONDS)
    setAttempt({})
    setTotalScore(0)
    setTotalCorrect(0)
    setTotalRegions(0)
    setPaused(false)
    setToast(null)
    setCallout(null)
    setPaintSparkle(null)
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }, [isDaily, dailySeed])

  // 6-second Memorize countdown (pauses automatically when GameFrame pause curtain is active)
  const relaxedTimer = settings.teacherMode && settings.teacherRelaxedTimer
  useEffect(() => {
    if (phase !== 'memorize' || paused || result || relaxedTimer) return
    const id = window.setInterval(() => {
      setMemorizeLeft((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [phase, paused, result, relaxedTimer])

  // Sounds and the phase switch run outside the updater (StrictMode-safe).
  useEffect(() => {
    if (phase !== 'memorize' || memorizeLeft >= MEMORIZE_SECONDS) return
    if (memorizeLeft <= 0) {
      sfx.turn()
      setPhase('paint')
    } else {
      sfx.tick()
    }
  }, [memorizeLeft, phase])

  const handleRegionClick = (regionId: string) => {
    if (phase !== 'paint' || paused || result) return
    sfx.place()
    setAttempt((prev) => ({ ...prev, [regionId]: selectedColor }))
    const region = round.illustration.regions.find((r) => r.id === regionId)
    if (region) {
      fxSeqRef.current += 1
      setPaintSparkle({
        x: region.cx,
        y: region.cy,
        color: SWATCH_MAP[selectedColor].hex,
        seq: fxSeqRef.current,
      })
    }
  }

  const handleCheck = () => {
    if (phase !== 'paint' || paused) return
    const res = evaluateColoring(round.targetColors, attempt)
    setPhase('review')
    setPaintSparkle(null)
    setTotalScore((s) => s + res.points)
    setTotalCorrect((c) => c + res.correct)
    setTotalRegions((t) => t + res.total)
    if (res.accuracyPct >= 80) {
      fxSeqRef.current += 1
      setCallout({ id: fxSeqRef.current, text: 'SANAT ESERİ! 🎨' })
    }
    if (res.correct === res.total) {
      sfx.win()
      setToast({ text: `Kusursuz hafıza! %100 (+${res.points} puan)`, kind: 'success' })
    } else if (res.accuracyPct >= 65) {
      sfx.correct()
      setToast({ text: `${res.correct}/${res.total} doğru (%${res.accuracyPct}) • +${res.points} puan`, kind: 'info' })
    } else {
      sfx.invalid()
      setToast({ text: `${res.correct}/${res.total} doğru (%${res.accuracyPct})`, kind: 'error' })
    }
  }

  const handleNextDrawing = () => {
    sfx.tap()
    if (roundIdx + 1 >= SESSION_ROUNDS) {
      if (!recordedRef.current) {
        recordedRef.current = true
        const overallPct = totalRegions > 0 ? Math.round((totalCorrect / totalRegions) * 100) : 0
        const payload: GameResultPayload = {
          title: overallPct >= 80 ? 'Fotoğrafik Hafıza!' : 'Hafıza Boya Tamamlandı',
          subtitle: `${SESSION_ROUNDS} çizim • ${totalCorrect}/${totalRegions} bölge (%${overallPct})`,
          winner: overallPct >= 60 ? 'win' : 'lose',
          score: totalScore,
        }
        sfx.win()
        setResult(payload)
        recordResult(payload)
      }
      return
    }
    setRoundIdx((r) => r + 1)
    setPhase('memorize')
    setMemorizeLeft(MEMORIZE_SECONDS)
    setAttempt({})
    setPaintSparkle(null)
    setToast(null)
  }

  const paintedCount = round.illustration.regions.filter((r) => Boolean(attempt[r.id])).length
  const memorizePct = Math.max(0, Math.min(100, (memorizeLeft / MEMORIZE_SECONDS) * 100))

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${isDaily ? 'Günlük • ' : ''}Çizim ${roundIdx + 1}/${SESSION_ROUNDS}: ${round.illustration.name}`}
      onRestart={restart}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
        <PaintPatternDefs />
      </svg>

      {/* Header Scores */}
      <div className="score-row">
        <div className="score-box active">
          <span className="score-label">
            {phase === 'memorize' ? '👀 Ezberle' : phase === 'paint' ? '🎨 Boya' : '📊 Sonuç'}
          </span>
          <span className="score-val">
            {phase === 'memorize'
              ? `${memorizeLeft}s`
              : phase === 'paint'
                ? `${paintedCount}/${round.illustration.regions.length}`
                : `%${evaluation?.accuracyPct ?? 0}`}
          </span>
        </div>
        <div className="score-box">
          <span className="score-label">🏆 Toplam Skor</span>
          <span className="score-val">{totalScore}</span>
        </div>
      </div>

      {/* Vibrant Memorize Countdown Bar */}
      {phase === 'memorize' && (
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
              width: `${memorizePct}%`,
              height: '100%',
              borderRadius: 999,
              background:
                memorizeLeft <= 2
                  ? 'linear-gradient(90deg, #FF5E5B 0%, #EF4444 100%)'
                  : 'linear-gradient(90deg, #29B6F6 0%, #22C55E 100%)',
              transition: 'width 400ms ease',
            }}
          />
        </div>
      )}

      {/* Main Illustration Area */}
      {phase === 'review' ? (
        <div className="anim-pop" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="oak-frame" style={{ padding: 6 }}>
            <div style={{ textAlign: 'center', fontSize: '0.74rem', fontWeight: 800, color: '#4A2B00', marginBottom: 4 }}>
              Orijinal
            </div>
            <IllustrationCanvas
              illustration={round.illustration}
              colors={round.targetColors}
              colorblind={colorblindMode}
              interactive={false}
            />
          </div>
          <div className="oak-frame" style={{ padding: 6 }}>
            <div style={{ textAlign: 'center', fontSize: '0.74rem', fontWeight: 800, color: '#4A2B00', marginBottom: 4 }}>
              Senin Boyaman
            </div>
            <IllustrationCanvas
              illustration={round.illustration}
              colors={attempt}
              colorblind={colorblindMode}
              interactive={false}
              regionResults={evaluation?.regionResults}
            />
          </div>
        </div>
      ) : (
        <div key={`${roundIdx}-${phase}`} className="oak-frame anim-pop" style={{ padding: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, padding: '0 4px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#4A2B00' }}>
              {round.illustration.name} ({round.illustration.regions.length} bölge)
            </span>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#7A4B00' }}>
              {phase === 'memorize' ? 'Renkleri aklında tut!' : 'Bir renk seçip bölgelere dokun'}
            </span>
          </div>
          <IllustrationCanvas
            illustration={round.illustration}
            colors={phase === 'memorize' ? round.targetColors : attempt}
            colorblind={colorblindMode}
            interactive={phase === 'paint'}
            sparkle={phase === 'paint' ? paintSparkle : null}
            onClickRegion={handleRegionClick}
          />
        </div>
      )}

      {/* Colorblind Pattern Toggle (starts OFF by default) */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => {
            sfx.tap()
            setColorblindMode((prev) => !prev)
          }}
          style={{
            padding: '5px 11px',
            fontSize: '0.76rem',
            borderRadius: 10,
            border: colorblindMode ? '2px solid #2A2038' : '1.5px solid #D3B892',
            background: colorblindMode ? '#FFF3D1' : '#FFFFFF',
            color: '#2A2038',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Renk Körü Modu (Desen): {colorblindMode ? 'Açık' : 'Kapalı'}
        </button>
      </div>

      {/* Phase Controls */}
      {phase === 'memorize' && (
        <button
          type="button"
          className="btn btn-oak"
          onClick={() => {
            sfx.turn()
            setPhase('paint')
          }}
        >
          <Eye size={18} /> Hazırım, Boyamaya Geç ({memorizeLeft}s)
        </button>
      )}

      {phase === 'paint' && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {PAINT_PALETTE.map((swatch) => {
              const active = selectedColor === swatch.id
              return (
                <button
                  key={swatch.id}
                  type="button"
                  className={active ? 'piece-selected' : ''}
                  onClick={() => {
                    sfx.tap()
                    setSelectedColor(swatch.id)
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 10px',
                    borderRadius: 14,
                    border: active ? `2.5px solid ${swatch.hex}` : '2px solid #EBD7BA',
                    borderBottom: active ? `4px solid ${swatch.stroke}` : '4px solid #D3B892',
                    background: active ? '#FFF8E6' : '#FFFFFF',
                    color: '#2A2038',
                    cursor: 'pointer',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    boxShadow: active
                      ? '0 6px 14px rgba(130, 82, 24, 0.2)'
                      : '0 3px 8px rgba(130, 82, 24, 0.08)',
                  }}
                >
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 8,
                      background: swatch.hex,
                      border: `2px solid ${swatch.stroke}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: '#FFFFFF',
                      flexShrink: 0,
                    }}
                  >
                    {colorblindMode ? swatch.symbol : ''}
                  </span>
                  <span>{swatch.name}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCheck}
          >
            <Check size={18} /> Kontrol Et ({paintedCount}/{round.illustration.regions.length})
          </button>
        </>
      )}

      {phase === 'review' && evaluation && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="status-bar" style={{ justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#2A2038' }}>
              <Paintbrush size={16} /> Doğruluk: {evaluation.correct}/{evaluation.total} (%
              {evaluation.accuracyPct})
            </span>
            <span className="font-mono" style={{ color: '#D97706', fontWeight: 800 }}>
              +{evaluation.points} puan
            </span>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleNextDrawing}>
            {roundIdx + 1 >= SESSION_ROUNDS ? 'Oturumu Bitir' : 'Sonraki Çizim'} <ArrowRight size={18} />
          </button>
        </div>
      )}
    </GameFrame>
  )
}
