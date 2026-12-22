import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bell, RotateCw, RotateCcw } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import {
  CREATURE_COLOR_HEX,
  RING_COORDS,
  generateLabRound,
  type CreatureSpec,
  type LabCard,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'

type Mode = 'solo' | 'split'

const SOLO_ROUNDS = 8
const SPLIT_TARGET = 5

function CreatureSvg({ creature, size = 44 }: { creature: CreatureSpec; size?: number }) {
  const palette = CREATURE_COLOR_HEX[creature.color]
  const bodyPath =
    creature.shape === 'round'
      ? 'M32 8 C46 8, 56 18, 56 32 C56 46, 46 56, 32 56 C18 56, 8 46, 8 32 C8 18, 18 8, 32 8 Z'
      : 'M32 5 L39 17 L53 12 L48 26 L60 33 L48 40 L52 54 L38 49 L32 60 L26 49 L12 54 L16 40 L4 33 L16 26 L11 12 L25 17 Z'

  return (
    <svg viewBox="0 0 64 64" width={size} height={size} style={{ display: 'block' }}>
      <path d={bodyPath} fill={palette.fill} stroke={palette.stroke} strokeWidth="2.8" strokeLinejoin="round" />

      {/* Distinct pattern (dots vs stripes) */}
      {creature.pattern === 'dots' ? (
        <g fill="#FFFDF7" fillOpacity="0.9" stroke={palette.stroke} strokeWidth="1">
          <circle cx="22" cy="40" r="3.8" />
          <circle cx="33" cy="46" r="3.8" />
          <circle cx="43" cy="39" r="3.8" />
        </g>
      ) : (
        <g stroke="#FFFDF7" strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.88">
          <line x1="18" y1="38" x2="46" y2="38" />
          <line x1="21" y1="46" x2="43" y2="46" />
        </g>
      )}

      {/* Friendly Lab Amoeba Eyes */}
      <circle cx="25" cy="24" r="4.5" fill="#FFFDF7" stroke={palette.stroke} strokeWidth="1.4" />
      <circle cx="39" cy="24" r="4.5" fill="#FFFDF7" stroke={palette.stroke} strokeWidth="1.4" />
      <circle cx="26" cy="24" r="2" fill="#142B32" />
      <circle cx="40" cy="24" r="2" fill="#142B32" />
    </svg>
  )
}

function LabCardCell({
  card,
  index,
  isStart,
  isActiveStep,
  activeStepSeq,
  isVisited,
  isPicked,
  isWrongPick,
  isAnswer,
  disabled,
  onClick,
}: {
  card: LabCard
  index: number
  isStart: boolean
  isActiveStep: boolean
  activeStepSeq: number
  isVisited: boolean
  isPicked: boolean
  isWrongPick: boolean
  isAnswer: boolean
  disabled: boolean
  onClick: () => void
}) {
  let bg = '#FFFFFF'
  let border = '2.5px solid #E8D5B7'
  if (card.kind === 'portal') {
    bg = 'linear-gradient(155deg, #38BDF8 0%, #0284C7 100%)'
    border = '2.5px solid #BAE6FD'
  }
  if (card.kind === 'mutation') {
    bg = 'linear-gradient(155deg, #A78BFA 0%, #7C3AED 100%)'
    border = '2.5px solid #DDD6FE'
  }

  if (isAnswer) border = '3px solid #22C55E'
  else if (isActiveStep) border = '3px solid #FFB300'
  else if (isPicked) border = '3px solid #EF4444'
  else if (isVisited) border = '2.5px solid #F59E0B'

  const animClass = isActiveStep ? 'anim-pop' : isWrongPick ? 'anim-shake' : ''

  return (
    <button
      key={isActiveStep ? `step-${index}-${activeStepSeq}` : `card-${index}`}
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={animClass}
      aria-label={
        card.kind === 'creature'
          ? `Kart ${index + 1}: ${card.creature.color} ${card.creature.shape} ${card.creature.pattern}`
          : card.kind === 'portal'
            ? `Portal ${card.portalLabel}`
            : `Mutasyon: ${card.mutator === 'shape' ? 'Şekil' : 'Desen'}`
      }
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '1',
        padding: 2,
        borderRadius: 12,
        background: bg,
        border,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'default' : 'pointer',
        boxShadow: isActiveStep
          ? '0 0 16px rgba(255, 179, 0, 0.85)'
          : isAnswer
            ? '0 0 16px rgba(34, 197, 94, 0.8)'
            : '0 3px 6px rgba(10, 56, 48, 0.25)',
        transition: 'transform 140ms ease, box-shadow 140ms ease',
        transform: isActiveStep ? 'scale(1.06)' : 'scale(1)',
      }}
    >
      {isStart && (
        <span
          style={{
            position: 'absolute',
            top: -6,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'linear-gradient(180deg, #FF7470 0%, #EF4444 100%)',
            color: '#FFFFFF',
            border: '1.5px solid #FFFFFF',
            fontSize: '0.54rem',
            fontWeight: 800,
            padding: '1px 6px',
            borderRadius: 999,
            zIndex: 3,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
          }}
        >
          BAŞLA
        </span>
      )}

      {card.kind === 'creature' && <CreatureSvg creature={card.creature} size={42} />}

      {card.kind === 'portal' && (
        <div style={{ textAlign: 'center', color: '#FFFFFF', lineHeight: 1.1 }}>
          <div style={{ fontSize: '1.15rem' }}>🌀</div>
          <div style={{ fontSize: '0.56rem', fontWeight: 800, letterSpacing: '0.03em' }}>
            PORTAL
          </div>
        </div>
      )}

      {card.kind === 'mutation' && (
        <div style={{ textAlign: 'center', color: '#FFF7DB', lineHeight: 1.1 }}>
          <div style={{ fontSize: '0.92rem', fontWeight: 800 }}>
            {card.mutator === 'shape' ? '●⇄✦' : '∷⇄≡'}
          </div>
          <div style={{ fontSize: '0.54rem', fontWeight: 800 }}>
            {card.mutator === 'shape' ? 'ŞEKİL' : 'DESEN'}
          </div>
        </div>
      )}

      {isActiveStep && (
        <svg
          viewBox="0 0 100 100"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            overflow: 'visible',
            zIndex: 4,
          }}
        >
          <SparkleBurst x={50} y={50} color={isAnswer ? '#22C55E' : '#FFB300'} radius={36} />
        </svg>
      )}
    </button>
  )
}

export default function LaboratuvarIziGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<Mode>('solo')
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [roundIdx, setRoundIdx] = useState(0)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [p1Score, setP1Score] = useState(0)
  const [p2Score, setP2Score] = useState(0)
  const [claimedBy, setClaimedBy] = useState<'p1' | 'p2' | null>(null)
  const [pickedIndex, setPickedIndex] = useState<number | null>(null)
  const [animStepIdx, setAnimStepIdx] = useState<number>(-1)
  const [paused, setPaused] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const roundStartRef = useRef<number>(0)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll: clearPendingTimers } = useSafeTimeout()
  const calloutSeqRef = useRef(0)

  useEffect(() => {
    roundStartRef.current = Date.now()
  }, [])

  const round = useMemo(() => generateLabRound(seed, roundIdx), [seed, roundIdx])
  const steps = round.solution.steps
  const isReviewing = pickedIndex !== null

  const restart = useCallback(
    (nextMode?: Mode) => {
      if (nextMode) setMode(nextMode)
      setSeed(
        isDaily && dailySeed !== undefined
          ? dailySeed
          : Math.floor((Date.now() + Math.random() * 99999) % 1_000_000),
      )
      setRoundIdx(0)
      setScore(0)
      setCorrectCount(0)
      setP1Score(0)
      setP2Score(0)
      setClaimedBy(null)
      setPickedIndex(null)
      setAnimStepIdx(-1)
      setPaused(false)
      setToast(null)
      setCallout(null)
      setResult(null)
      recordedRef.current = false
      resetRecord()
      clearPendingTimers()
      roundStartRef.current = Date.now()
    },
    [isDaily, dailySeed],
  )

  const names = getPlayerNames(settings, false, {
    p1: 'Alt Oyuncu (P1)',
    p2: 'Üst Oyuncu (P2)',
  })

  // Step-by-step trace animation after player answers
  useEffect(() => {
    if (!isReviewing || paused) return
    if (animStepIdx >= steps.length - 1) return

    const delay = settings.reducedMotion ? 160 : 380
    const id = window.setTimeout(() => {
      const next = animStepIdx + 1
      setAnimStepIdx(next)
      const st = steps[next]
      if (st?.action === 'portal_enter' || st?.action === 'portal_exit') sfx.slide()
      else if (st?.action === 'mutate') sfx.capture()
      else if (st?.action === 'found') sfx.correct()
      else sfx.tap()
    }, delay)
    return () => window.clearTimeout(id)
  }, [isReviewing, paused, animStepIdx, steps, settings.reducedMotion])

  const handleTilePick = (tileIdx: number) => {
    if (paused || result || isReviewing) return
    if (mode === 'split' && claimedBy === null) {
      setToast({ text: 'Önce kendi "BULDUM!" düğmene basarak sırayı kap!', kind: 'info' })
      sfx.tap()
      return
    }

    setPickedIndex(tileIdx)
    setAnimStepIdx(0)
    const isCorrect = tileIdx === round.solution.foundIndex

    if (isCorrect) {
      calloutSeqRef.current += 1
      setCallout({ id: calloutSeqRef.current, text: 'YAKALADIN! 🧪' })
    }

    if (mode === 'solo') {
      if (isCorrect) {
        const elapsed = Date.now() - roundStartRef.current
        const speedBonus = Math.max(0, Math.round((12000 - Math.min(12000, elapsed)) / 600))
        const pts = 25 + speedBonus
        sfx.correct()
        setScore((s) => s + pts)
        setCorrectCount((c) => c + 1)
        setToast({ text: `Doğru canlı yakalandı! +${pts} puan — iz animasyonu oynuyor...`, kind: 'success' })
      } else {
        sfx.invalid()
        setToast({ text: 'Yanlış canlı! Gerçek kaçış rotası adım adım gösteriliyor...', kind: 'error' })
      }
      return
    }

    // 2P Split scoring
    const claimer = claimedBy!
    const opponent: 'p1' | 'p2' = claimer === 'p1' ? 'p2' : 'p1'
    const scorer = isCorrect ? claimer : opponent
    const nextP1 = scorer === 'p1' ? p1Score + 1 : p1Score
    const nextP2 = scorer === 'p2' ? p2Score + 1 : p2Score
    setP1Score(nextP1)
    setP2Score(nextP2)

    if (isCorrect) {
      sfx.correct()
      setToast({
        text: `${claimer === 'p1' ? names.p1 : names.p2} doğru yakaladı! (+1)`,
        kind: 'success',
      })
    } else {
      sfx.invalid()
      setToast({
        text: `${claimer === 'p1' ? names.p1 : names.p2} yanıldı — puan rakibe gitti! İz oynatılıyor...`,
        kind: 'error',
      })
    }

    if (nextP1 >= SPLIT_TARGET || nextP2 >= SPLIT_TARGET) {
      schedule(() => {
        if (recordedRef.current) return
        recordedRef.current = true
        const winner = nextP1 > nextP2 ? 'p1' : 'p2'
        const payload: GameResultPayload = {
          title: winner === 'p1' ? `${names.p1} Kazandı!` : `${names.p2} Kazandı!`,
          subtitle: `Skor: ${names.p1} ${nextP1} — ${names.p2} ${nextP2}`,
          winner,
          score: Math.max(nextP1, nextP2),
        }
        sfx.win()
        setResult(payload)
        recordResult(payload)
      }, Math.min(2600, steps.length * 380 + 400))
    }
  }

  const handleNextRound = () => {
    sfx.tap()
    if (mode === 'solo' && roundIdx + 1 >= SOLO_ROUNDS) {
      if (!recordedRef.current) {
        recordedRef.current = true
        const payload: GameResultPayload = {
          title: correctCount >= 6 ? 'Baş Laboratuvar Dedektifi!' : 'Görev Tamamlandı',
          subtitle: `${SOLO_ROUNDS} turda ${correctCount} doğru yakalama`,
          winner: correctCount >= 4 ? 'win' : 'lose',
          score,
        }
        sfx.win()
        setResult(payload)
        recordResult(payload)
      }
      return
    }
    setRoundIdx((r) => r + 1)
    setPickedIndex(null)
    setAnimStepIdx(-1)
    setClaimedBy(null)
    setToast(null)
    roundStartRef.current = Date.now()
  }

  const activeStep = animStepIdx >= 0 ? steps[Math.min(animStepIdx, steps.length - 1)] : null
  const visitedIndices = useMemo(() => {
    if (animStepIdx < 0) return new Set<number>()
    return new Set(steps.slice(0, animStepIdx + 1).map((s) => s.index))
  }, [animStepIdx, steps])

  const displayedCreature = activeStep ? activeStep.creature : round.initialTarget
  const traceDone = isReviewing && animStepIdx >= steps.length - 1

  // Map (col, row) -> ring index for 5x5 CSS grid rendering
  const coordToRingIdx = useMemo(() => {
    const map = new Map<string, number>()
    RING_COORDS.forEach(([c, r], idx) => map.set(`${c},${r}`, idx))
    return map
  }, [])

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        mode === 'solo'
          ? `${isDaily ? 'Günlük • ' : ''}Tur ${roundIdx + 1}/${SOLO_ROUNDS}`
          : `2P Split • İlk ${SPLIT_TARGET} puan kazanır`
      }
      onRestart={() => restart()}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      {/* Mode Switcher */}
      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'solo' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              restart('solo')
            }}
          >
            Solo ({SOLO_ROUNDS} Tur)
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

        {mode === 'solo' ? (
          <div
            className="status-pill font-mono"
            style={{
              fontSize: '0.86rem',
              fontWeight: 800,
              color: '#B45309',
              background: '#FFF8EA',
              border: '2px solid #F5C97B',
              padding: '4px 10px',
              borderRadius: 999,
            }}
          >
            Skor: {score} ({correctCount}/{roundIdx + (isReviewing ? 1 : 0)})
          </div>
        ) : (
          <div
            className="status-pill font-mono"
            style={{
              fontSize: '0.84rem',
              fontWeight: 800,
              color: '#B45309',
              background: '#FFF8EA',
              border: '2px solid #F5C97B',
              padding: '4px 10px',
              borderRadius: 999,
            }}
          >
            {names.p1}: {p1Score} • {names.p2}: {p2Score}
          </div>
        )}
      </div>

      {/* Player 2 Top Claim Bar (180° rotated) in Split Mode */}
      {mode === 'split' && (
        <div style={{ transform: 'rotate(180deg)' }}>
          <button
            type="button"
            className={`btn ${claimedBy === 'p2' ? 'btn-primary' : 'btn-oak'}`}
            style={{ width: '100%' }}
            disabled={isReviewing || claimedBy === 'p1' || Boolean(result)}
            onClick={() => {
              sfx.turn()
              setClaimedBy('p2')
              setToast({ text: `${names.p2} sırayı kaptı — doğru canlıya dokun!`, kind: 'info' })
            }}
          >
            <Bell size={17} />
            {claimedBy === 'p2' ? `${names.p2.toUpperCase()} SEÇİM YAPIYOR...` : `${names.p2.toUpperCase()} (${p2Score}) — BULDUM!`}
          </button>
        </div>
      )}

      {/* 16-Card Rectangular Perimeter Board (5×5 grid with 3×3 Center Dice Hub) */}
      <div className="oak-frame" style={{ padding: 7 }}>
        <div
          className="felt-surface"
          style={{
            padding: 8,
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(5, minmax(0, 1fr))',
            gap: 5,
            alignItems: 'center',
          }}
        >
          {/* Render outer 16 cards */}
          {Array.from({ length: 25 }).map((_, cellIdx) => {
            const col = cellIdx % 5
            const row = Math.floor(cellIdx / 5)

            // Center 3×3 hub rendered once at (1, 1)
            if (col === 1 && row === 1) {
              return (
                <div
                  key="center-hub"
                  style={{
                    gridColumn: '2 / span 3',
                    gridRow: '2 / span 3',
                    background: 'linear-gradient(160deg, #FFFDF8 0%, #FFF1D0 100%)',
                    border: '2.5px solid #F2B866',
                    borderRadius: 16,
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    textAlign: 'center',
                    height: '100%',
                    boxShadow: 'inset 0 2px 8px rgba(200, 131, 50, 0.14)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: '#B45309',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {isReviewing
                      ? activeStep?.action === 'mutate'
                        ? '🧬 MUTASYON!'
                        : activeStep?.action === 'portal_enter' || activeStep?.action === 'portal_exit'
                          ? '🌀 PORTAL ATLAMA!'
                          : activeStep?.action === 'found'
                            ? '✅ YAKALANDI!'
                            : `İZ ADIMI ${animStepIdx + 1}/${steps.length}`
                      : 'ARANAN CANLI'}
                  </span>

                  <div
                    key={`target-${roundIdx}-${animStepIdx}`}
                    className="anim-pop"
                    style={{
                      background: '#FFFFFF',
                      borderRadius: 14,
                      padding: 6,
                      border: '2.5px solid #F2B866',
                      boxShadow: '0 4px 10px rgba(130, 82, 24, 0.14)',
                    }}
                  >
                    <CreatureSvg creature={displayedCreature} size={52} />
                  </div>

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: '#0369A1',
                      background: '#E0F2FE',
                      border: '1.5px solid #7DD3FC',
                      padding: '3px 9px',
                      borderRadius: 999,
                    }}
                  >
                    {round.direction === 1 ? (
                      <>
                        <RotateCw size={13} /> Saat Yönü
                      </>
                    ) : (
                      <>
                        <RotateCcw size={13} /> Saat Yönü Tersi
                      </>
                    )}
                  </div>

                  <span style={{ fontSize: '0.64rem', fontWeight: 700, color: '#655875' }}>
                    BAŞLA kartından takip et
                  </span>
                </div>
              )
            }

            // Skip remaining interior cells of the 3×3 hub
            if (col >= 1 && col <= 3 && row >= 1 && row <= 3) {
              return null
            }

            const ringIdx = coordToRingIdx.get(`${col},${row}`)
            if (ringIdx === undefined) return null
            const card = round.board[ringIdx]

            return (
              <div
                key={card.id}
                style={{
                  gridColumn: col + 1,
                  gridRow: row + 1,
                }}
              >
                <LabCardCell
                  card={card}
                  index={ringIdx}
                  isStart={ringIdx === round.startIndex}
                  isActiveStep={activeStep?.index === ringIdx}
                  activeStepSeq={animStepIdx}
                  isVisited={visitedIndices.has(ringIdx)}
                  isPicked={pickedIndex === ringIdx}
                  isWrongPick={pickedIndex === ringIdx && pickedIndex !== round.solution.foundIndex}
                  isAnswer={traceDone && ringIdx === round.solution.foundIndex}
                  disabled={isReviewing || Boolean(result)}
                  onClick={() => handleTilePick(ringIdx)}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Player 1 Bottom Claim Bar in Split Mode */}
      {mode === 'split' && (
        <button
          type="button"
          className={`btn ${claimedBy === 'p1' ? 'btn-primary' : 'btn-oak'}`}
          style={{ width: '100%' }}
          disabled={isReviewing || claimedBy === 'p2' || Boolean(result)}
          onClick={() => {
            sfx.turn()
            setClaimedBy('p1')
            setToast({ text: `${names.p1} sırayı kaptı — doğru canlıya dokun!`, kind: 'info' })
          }}
        >
          <Bell size={17} />
          {claimedBy === 'p1' ? `${names.p1.toUpperCase()} SEÇİM YAPIYOR...` : `${names.p1.toUpperCase()} (${p1Score}) — BULDUM!`}
        </button>
      )}

      {/* Next Round button after trace completes */}
      {isReviewing && !result && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleNextRound}
        >
          {mode === 'solo' && roundIdx + 1 >= SOLO_ROUNDS ? 'Sonucu Gör' : 'Sonraki Tur'}{' '}
          <ArrowRight size={17} />
        </button>
      )}
    </GameFrame>
  )
}
