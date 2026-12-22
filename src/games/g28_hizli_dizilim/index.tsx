import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Brain, RotateCcw } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { FloatingCallout } from '../../core/fx'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  CUPS,
  CUP_MAP,
  calculateCupScore,
  generateCupTaskCard,
  validateCupArrangement,
  type CupId,
  type CupTaskCard,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'

const SPRINT_DURATION = 60
const MEMORY_HIDE_DELAY_MS = 3000

function CupSvg({
  cupId,
  colorblind,
  size = 48,
}: {
  cupId: CupId
  colorblind: boolean
  size?: number
}) {
  const meta = CUP_MAP[cupId]
  const fill = colorblind ? `url(#${meta.patternId})` : meta.hex
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} style={{ display: 'block' }}>
      {/* Cup body (tapered inverted/upright tumbler) */}
      <polygon
        points="14,10 50,10 56,56 8,56"
        fill={fill}
        stroke={meta.stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="11" y="7" width="42" height="6" rx="3" fill={meta.hex} stroke={meta.stroke} strokeWidth="2.2" />
      {/* High-contrast emblem pill for grayscale safety */}
      <circle cx="32" cy="34" r="11" fill="rgba(255, 252, 244, 0.94)" stroke={meta.stroke} strokeWidth="1.8" />
      <text
        x="32"
        y="38.5"
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill={meta.stroke}
      >
        {meta.symbol}
      </text>
    </svg>
  )
}

function TaskCardIllustration({
  card,
  colorblind,
  hideMasked,
}: {
  card: CupTaskCard
  colorblind: boolean
  hideMasked: boolean
}) {
  const hiddenSet = new Set(hideMasked ? card.memoryHiddenIndices : [])

  if (card.orientation === 'horizontal') {
    return (
      <svg viewBox="0 0 320 118" style={{ width: '100%', maxWidth: 340, height: 'auto', display: 'block', margin: '0 auto' }}>
        <rect x="4" y="4" width="312" height="110" rx="16" fill="#FFFDF8" stroke="#F2B866" strokeWidth="3" />
        {/* Guide line / shelf / wire */}
        <line x1="22" y1="88" x2="298" y2="88" stroke="#C88332" strokeWidth="3" strokeLinecap="round" />
        <text x="160" y="21" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#7A4B00">
          YATAY DİZİLİM • SOLDAN → SAĞA
        </text>
        {card.order.map((cupId, i) => {
          const cx = 44 + i * 58
          const hidden = hiddenSet.has(i)
          const cm = CUP_MAP[cupId]
          const fill = colorblind ? `url(#${cm.patternId})` : cm.hex
          return (
            <g key={i} transform={`translate(${cx}, 60)`}>
              {hidden ? (
                <>
                  <rect x="-20" y="-26" width="40" height="50" rx="9" fill="#6366F1" stroke="#312E81" strokeWidth="2.2" strokeDasharray="3 3" />
                  <text x="0" y="7" textAnchor="middle" fontSize="22" fontWeight="800" fill="#FFFFFF">?</text>
                </>
              ) : (
                <>
                  {card.theme === 'lanterns' && (
                    <>
                      <line x1="0" y1="-34" x2="0" y2="-20" stroke="#8F6B3E" strokeWidth="2" />
                      <rect x="-18" y="-20" width="36" height="40" rx="14" fill={fill} stroke={cm.stroke} strokeWidth="2.5" />
                    </>
                  )}
                  {card.theme === 'books' && (
                    <rect x="-16" y="-24" width="32" height="50" rx="4" fill={fill} stroke={cm.stroke} strokeWidth="2.5" />
                  )}
                  {card.theme === 'birds' && (
                    <>
                      <circle cx="0" cy="-2" r="19" fill={fill} stroke={cm.stroke} strokeWidth="2.5" />
                      <polygon points="16,-6 25,-2 16,2" fill="#FFB300" stroke="#754F00" strokeWidth="1.2" />
                    </>
                  )}
                  <circle cx="0" cy="0" r="10" fill="rgba(255,252,244,0.94)" />
                  <text x="0" y="4.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={cm.stroke}>
                    {cm.symbol}
                  </text>
                </>
              )}
              <text x="0" y="42" textAnchor="middle" fontSize="10" fontWeight="800" fill="#655875">
                {i + 1}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }

  // Vertical: index 0 = bottom, index 4 = top
  return (
    <svg viewBox="0 0 320 156" style={{ width: '100%', maxWidth: 340, height: 'auto', display: 'block', margin: '0 auto' }}>
      <rect x="4" y="4" width="312" height="148" rx="16" fill="#FFFDF8" stroke="#F2B866" strokeWidth="3" />
      <text x="160" y="21" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#7A4B00">
        DİKEY KULE • ALTTAN ↑ ÜSTE
      </text>
      <line x1="88" y1="142" x2="232" y2="142" stroke="#C88332" strokeWidth="3.5" strokeLinecap="round" />
      {/* Direction arrow on left */}
      <path d="M56 132 L56 44" stroke="#C88332" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="56,36 49,47 63,47" fill="#C88332" />
      <text x="40" y="132" textAnchor="end" fontSize="9.5" fontWeight="800" fill="#655875">ALT</text>
      <text x="40" y="48" textAnchor="end" fontSize="9.5" fontWeight="800" fill="#655875">ÜST</text>

      {card.order.map((cupId, i) => {
        // i = 0 at bottom (y = 128), i = 4 at top (y = 40)
        const cy = 128 - i * 22
        const hidden = hiddenSet.has(i)
        const cm = CUP_MAP[cupId]
        const fill = colorblind ? `url(#${cm.patternId})` : cm.hex
        const halfW = card.theme === 'tower' ? 54 - i * 4 : 46
        return (
          <g key={i} transform={`translate(160, ${cy})`}>
            {hidden ? (
              <>
                <rect x={-halfW} y="-10" width={halfW * 2} height="20" rx="6" fill="#6366F1" stroke="#312E81" strokeWidth="1.8" strokeDasharray="3 3" />
                <text x="0" y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FFFFFF">?</text>
              </>
            ) : (
              <>
                <rect x={-halfW} y="-10" width={halfW * 2} height="20" rx="6" fill={fill} stroke={cm.stroke} strokeWidth="2.2" />
                <circle cx="0" cy="0" r="8" fill="rgba(255,252,244,0.94)" />
                <text x="0" y="4" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={cm.stroke}>
                  {cm.symbol}
                </text>
              </>
            )}
            <text x={halfW + 14} y="4" fontSize="9.5" fontWeight="800" fill="#655875">
              #{i + 1}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function HizliDizilimGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [memoryMode, setMemoryMode] = useState(false)
  const [roundIndex, setRoundIndex] = useState(0)
  const [slots, setSlots] = useState<Array<CupId | null>>([null, null, null, null, null])
  const [timeLeft, setTimeLeft] = useState(SPRINT_DURATION)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [completedCards, setCompletedCards] = useState(0)
  const [cardHidden, setCardHidden] = useState(false)
  const [paused, setPaused] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [shakeBoard, setShakeBoard] = useState(false)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll: clearPendingTimers } = useSafeTimeout()
  const calloutSeqRef = useRef(0)

  const card = useMemo(() => generateCupTaskCard(seed, roundIndex), [seed, roundIndex])

  const restart = useCallback(
    (nextMem?: boolean) => {
      if (nextMem !== undefined) setMemoryMode(nextMem)
      setSeed(
        isDaily && dailySeed !== undefined
          ? dailySeed
          : Math.floor((Date.now() + Math.random() * 99999) % 1_000_000),
      )
      setRoundIndex(0)
      setSlots([null, null, null, null, null])
      setTimeLeft(SPRINT_DURATION)
      setScore(0)
      setStreak(0)
      setCompletedCards(0)
      setCardHidden(false)
      setPaused(false)
      setToast(null)
      setCallout(null)
      setShakeBoard(false)
      setResult(null)
      recordedRef.current = false
      resetRecord()
      clearPendingTimers()
    },
    [isDaily, dailySeed],
  )

  // Countdown timer
  const relaxedTimer = settings.teacherMode && settings.teacherRelaxedTimer
  useEffect(() => {
    if (paused || result || relaxedTimer) return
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
  }, [paused, result, relaxedTimer])

  // Last-seconds tick sound lives outside the state updater (StrictMode-safe).
  useEffect(() => {
    if (!result && !relaxedTimer && timeLeft > 0 && timeLeft <= 5) sfx.tick()
  }, [timeLeft, result, relaxedTimer])

  // Memory mode hide curtain after 3s on each card
  useEffect(() => {
    if (!memoryMode || paused || result || cardHidden) return
    const id = window.setTimeout(() => {
      setCardHidden(true)
      sfx.turn()
    }, MEMORY_HIDE_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [memoryMode, roundIndex, paused, result, cardHidden])

  const finishSoloSession = useCallback(
    (manual = false) => {
      if (result || recordedRef.current) return
      recordedRef.current = true
      const payload: GameResultPayload = {
        title: completedCards >= 8 ? 'Usta Dizilimci!' : manual ? 'Tur Tamamlandı!' : 'Süre Doldu!',
        subtitle: `${completedCards} görev kartı tamamlandı${memoryMode ? ' (Hafıza Modu)' : ''}`,
        winner: completedCards >= 3 || (manual && completedCards > 0) ? 'win' : 'lose',
        score,
      }
      sfx.win()
      setResult(payload)
      recordResult(payload)
    },
    [result, completedCards, memoryMode, score, recordResult],
  )

  // End sprint when timer hits 0
  useEffect(() => {
    if (relaxedTimer || timeLeft > 0 || result || recordedRef.current) return
    finishSoloSession(false)
  }, [relaxedTimer, timeLeft, result, finishSoloSession])

  const placedSet = new Set(slots.filter((s): s is CupId => s !== null))
  const allFilled = slots.every((s) => s !== null)

  const handleCupTap = (cupId: CupId) => {
    if (paused || result) return
    const existingIdx = slots.indexOf(cupId)
    if (existingIdx >= 0) {
      sfx.tap()
      setSlots((prev) => prev.map((s, i) => (i === existingIdx ? null : s)))
      return
    }
    const firstEmpty = slots.indexOf(null)
    if (firstEmpty === -1) return
    sfx.place()
    setSlots((prev) => prev.map((s, i) => (i === firstEmpty ? cupId : s)))
  }

  const handleSlotTap = (slotIdx: number) => {
    if (paused || result || slots[slotIdx] === null) return
    sfx.tap()
    setSlots((prev) => prev.map((s, i) => (i === slotIdx ? null : s)))
  }

  const handleClearSlots = () => {
    sfx.tap()
    setSlots([null, null, null, null, null])
  }

  const handleConfirm = () => {
    if (paused || result || !allFilled) return
    const check = validateCupArrangement(slots, card.order)
    if (check.valid) {
      const gained = calculateCupScore(streak, memoryMode)
      sfx.correct()
      setScore((s) => s + gained)
      setStreak((st) => st + 1)
      setCompletedCards((c) => c + 1)
      calloutSeqRef.current += 1
      setCallout({ id: calloutSeqRef.current, text: 'HARİKA DİZİLİM! 🥤' })
      setToast({ text: `Zil çaldı! +${gained} puan (Seri ×${streak + 1})`, kind: 'success' })
      setSlots([null, null, null, null, null])
      setCardHidden(false)
      setRoundIndex((r) => r + 1)
    } else {
      sfx.invalid()
      setStreak(0)
      setScore((s) => Math.max(0, s - 5))
      setCardHidden(false)
      setShakeBoard(true)
      schedule(() => setShakeBoard(false), 380)
      setToast({
        text: `Sıralama hatalı (${check.matchedCount}/5 doğru) — tekrar kontrol et!`,
        kind: 'error',
      })
    }
  }

  // Visual slot order: vertical displays index 4 at top -> index 0 at bottom
  const displaySlotIndices =
    card.orientation === 'vertical' ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4]
  const timePct = Math.max(0, Math.min(100, (timeLeft / SPRINT_DURATION) * 100))

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={isDaily ? 'Günlük Görev • 60 sn Seri' : memoryMode ? 'Hafıza Modu Aktif' : '60 sn Seri Skor'}
      onRestart={() => restart()}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
        <SvgTabletopDefs />
      </svg>

      {/* Score & Timer */}
      <div className="score-row">
        <div className="score-box active">
          <span className="score-label">⏱️ Süre</span>
          <span className="score-val" style={{ color: !relaxedTimer && timeLeft <= 10 ? '#EF4444' : undefined }}>
            {relaxedTimer ? '∞ Süresiz' : `${timeLeft}s`}
          </span>
        </div>
        <div className="score-box">
          <span className="score-label">🥤 Skor (Seri ×{streak})</span>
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

      {/* Memory Mode Toggle */}
      <div className="control-bar">
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-soft)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Brain size={15} /> Hafıza Modu (3 sn sonra gizlenir)
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={memoryMode}
          aria-label="Hafıza Modu"
          className={`switch-btn ${memoryMode ? 'on' : ''}`}
          onClick={() => {
            sfx.tap()
            restart(!memoryMode)
          }}
        />
      </div>

      {/* Task Card */}
      <div key={`task-${roundIndex}`} className="oak-frame anim-pop" style={{ padding: 6 }}>
        <TaskCardIllustration
          card={card}
          colorblind={settings.colorblindPatterns}
          hideMasked={cardHidden}
        />
      </div>

      {/* Arrangement Slots */}
      <div className={`oak-frame ${shakeBoard ? 'anim-shake' : ''}`} style={{ padding: 8 }}>
        <div
          className="felt-surface"
          style={{
            padding: 10,
            display: 'flex',
            flexDirection: card.orientation === 'vertical' ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: card.orientation === 'vertical' ? 5 : 6,
          }}
        >
          {displaySlotIndices.map((slotIdx) => {
            const cupId = slots[slotIdx]
            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => handleSlotTap(slotIdx)}
                aria-label={`Yuva ${slotIdx + 1}`}
                style={{
                  width: card.orientation === 'vertical' ? 158 : 58,
                  height: card.orientation === 'vertical' ? 38 : 64,
                  borderRadius: 12,
                  border: cupId
                    ? '2.5px solid #FFB300'
                    : '2px dashed rgba(255, 253, 248, 0.58)',
                  borderBottom: cupId ? '4px solid #D97706' : '2px dashed rgba(255, 253, 248, 0.58)',
                  background: cupId ? '#FFFDF8' : 'rgba(255, 253, 248, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: cupId ? 'pointer' : 'default',
                  color: cupId ? '#2A2038' : '#FFFDF8',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  padding: 2,
                  boxShadow: cupId ? '0 3px 8px rgba(10, 56, 48, 0.25)' : 'none',
                }}
              >
                {cupId ? (
                  <div
                    key={`${slotIdx}-${cupId}`}
                    className="anim-pop"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <CupSvg
                      cupId={cupId}
                      colorblind={settings.colorblindPatterns}
                      size={card.orientation === 'vertical' ? 30 : 46}
                    />
                    {card.orientation === 'vertical' && (
                      <span style={{ color: '#2A2038', fontSize: '0.78rem', fontWeight: 800 }}>
                        #{slotIdx + 1} {CUP_MAP[cupId].name}
                      </span>
                    )}
                  </div>
                ) : (
                  <span>
                    {card.orientation === 'vertical'
                      ? slotIdx === 0
                        ? '#1 En Alt'
                        : slotIdx === 4
                          ? '#5 En Üst'
                          : `#${slotIdx + 1}`
                      : `#${slotIdx + 1}`}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Cup Tray */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          gap: 6,
        }}
      >
        {CUPS.map((cup) => {
          const placed = placedSet.has(cup.id)
          return (
            <button
              key={cup.id}
              type="button"
              onClick={() => handleCupTap(cup.id)}
              aria-label={`${cup.name} kabı`}
              style={{
                background: placed ? '#F4E7D2' : '#FFFFFF',
                border: placed ? '2px solid #E2CEB0' : '2px solid #EBD7BA',
                borderBottom: placed ? '2px solid #D5BC96' : '4px solid #D3B892',
                borderRadius: 14,
                padding: '6px 2px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                opacity: placed ? 0.44 : 1,
                cursor: 'pointer',
                boxShadow: placed ? 'none' : '0 4px 10px rgba(128, 86, 36, 0.1)',
                transition: 'transform 120ms ease, opacity 140ms ease',
              }}
            >
              <CupSvg cupId={cup.id} colorblind={settings.colorblindPatterns} size={42} />
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#2A2038' }}>
                {cup.name}
              </span>
            </button>
          )
        })}
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn" onClick={handleClearSlots}>
          <RotateCcw size={16} /> Temizle
        </button>
        <button
          type="button"
          className="btn btn-primary"
          style={{ flex: 1 }}
          disabled={!allFilled || Boolean(result)}
          onClick={handleConfirm}
        >
          <Bell size={18} /> Onayla (Zil Çal!)
        </button>
      </div>
    </GameFrame>
  )
}
