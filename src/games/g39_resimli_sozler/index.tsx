import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, BookOpen, CheckCircle2, Eye, Flag, Image as ImageIcon, Lightbulb, Send, SkipForward, X } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import sozlerBgImg from './assets/arkaplan.webp'
import { sfx } from '../../core/audio'
import { useResultRecorder } from '../../core/useResultRecorder'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { RESIMLI_SOZLER_DATA } from './data'
import {
  HINT_PENALTY,
  MAX_BULBS,
  TURKISH_KEYBOARD_ROWS,
  advanceQuestion,
  createInitialState,
  finishSession,
  getCurrentItem,
  pickLetter,
  revealAnswer,
  skipQuestion,
  submitPhraseGuess,
  toTrUpper,
  useLetterHint,
  type ResimliSozlerState,
  type SozFilter,
  type SozMode,
} from './rules'
import './styles.css'

const ARCHIVE_STORAGE_KEY = 'akil_resimli_sozler_archive_v1'

function loadArchiveIds(): number[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : []
  } catch {
    return []
  }
}

function saveArchiveIds(ids: number[]): void {
  try {
    localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // ignore storage errors
  }
}

export default function Game_g39_resimli_sozler({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [state, setState] = useState<ResimliSozlerState>(() =>
    createInitialState('gorsel', 'karisik', isDaily ? dailySeed : undefined),
  )
  const [archiveIds, setArchiveIds] = useState<number[]>(() => loadArchiveIds())
  const [showGuessBox, setShowGuessBox] = useState(false)
  const [showMeaningHint, setShowMeaningHint] = useState(false)
  const [showImageZoom, setShowImageZoom] = useState(false)
  const [guessText, setGuessText] = useState('')
  const [showArchive, setShowArchive] = useState(false)
  const [archiveFilter, setArchiveFilter] = useState<SozFilter>('karisik')
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const guessInputRef = useRef<HTMLInputElement | null>(null)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)

  const currentItem = getCurrentItem(state)
  const isQuestionDone = state.questionStatus !== 'playing'

  useEffect(() => {
    if (showGuessBox) {
      guessInputRef.current?.focus()
    }
  }, [showGuessBox])

  const unlockInArchive = (id: number) => {
    setArchiveIds((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      saveArchiveIds(next)
      return next
    })
  }

  const handleRestart = (nextMode: SozMode = state.mode, nextFilter: SozFilter = state.filter) => {
    resetRecord()
    setResult(null)
    setShowGuessBox(false)
    setShowMeaningHint(false)
    setShowImageZoom(false)
    setGuessText('')
    setState(createInitialState(nextMode, nextFilter, isDaily ? dailySeed : undefined))
  }

  const applyPostWinCheck = (next: ResimliSozlerState, prevStatus: ResimliSozlerState['questionStatus']) => {
    if (prevStatus === 'playing' && next.questionStatus === 'won') {
      sfx.win()
      unlockInArchive(currentItem.id)
      setShowGuessBox(false)
      setGuessText('')
    } else if (prevStatus === 'playing' && next.questionStatus === 'lost') {
      sfx.invalid()
      setShowGuessBox(false)
    }
  }

  const handlePickLetter = (letter: string) => {
    if (isQuestionDone) return
    const next = pickLetter(state, letter)
    if (next === state) return
    if (next.wrongLetters.length > state.wrongLetters.length) {
      sfx.invalid()
    } else {
      sfx.place()
    }
    applyPostWinCheck(next, state.questionStatus)
    setState(next)
  }

  const handleHint = () => {
    if (isQuestionDone) return
    const next = useLetterHint(state)
    if (next === state) return
    sfx.tap()
    applyPostWinCheck(next, state.questionStatus)
    setState(next)
  }

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isQuestionDone || !guessText.trim()) return
    const next = submitPhraseGuess(state, guessText)
    if (next.questionStatus === 'won') {
      sfx.win()
      unlockInArchive(currentItem.id)
      setShowGuessBox(false)
      setGuessText('')
    } else {
      sfx.invalid()
      if (next.questionStatus === 'lost') {
        setShowGuessBox(false)
      }
    }
    setState(next)
  }

  const handleSkip = () => {
    if (isQuestionDone) return
    sfx.tap()
    setShowGuessBox(false)
    setGuessText('')
    setState(skipQuestion(state))
  }

  const handleRevealAnswer = () => {
    if (isQuestionDone) return
    const awardPoints = settings.teacherMode
    const next = revealAnswer(state, awardPoints)
    if (next === state) return
    if (awardPoints) {
      sfx.win()
      unlockInArchive(currentItem.id)
    } else {
      sfx.tap()
    }
    setShowGuessBox(false)
    setGuessText('')
    setState(next)
  }

  const handleFinishGame = () => {
    if (state.finished) return
    sfx.tap()
    setShowGuessBox(false)
    setShowImageZoom(false)
    const next = finishSession(state)
    setState(next)
    const answeredCount = Math.max(1, next.questionIndex + (isQuestionDone ? 1 : 0))
    const payload: GameResultPayload = {
      title: next.solvedCount > 0 ? 'Harika Çözdün!' : 'Oyun Tamamlandı!',
      subtitle: `${answeredCount} sorudan ${next.solvedCount} tanesini bildin • Toplam ${next.totalScore} puan`,
      winner: next.solvedCount > 0 ? 'win' : 'draw',
      score: next.totalScore,
    }
    setResult(payload)
    recordResult(payload)
  }

  const handleNextQuestion = () => {
    sfx.tap()
    setShowGuessBox(false)
    setShowMeaningHint(false)
    setShowImageZoom(false)
    setGuessText('')
    const next = advanceQuestion(state)
    setState(next)
    if (next.finished) {
      const totalQuestions = next.deck.length
      const payload: GameResultPayload = {
        title: next.solvedCount > 0 ? 'Harika Çözdün!' : 'Tur Tamamlandı!',
        subtitle: `${totalQuestions} sorudan ${next.solvedCount} tanesini bildin • Toplam ${next.totalScore} puan`,
        winner: next.solvedCount > 0 ? 'win' : 'draw',
        score: next.totalScore,
      }
      setResult(payload)
      recordResult(payload)
    }
  }

  // Physical keyboard support for desktop/web
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showImageZoom) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setShowImageZoom(false)
        }
        return
      }
      if (showArchive || result || showGuessBox) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === 'Enter' && isQuestionDone) {
        e.preventDefault()
        handleNextQuestion()
        return
      }

      const upper = toTrUpper(e.key)
      if (/^[A-ZÇĞİÖŞÜ]$/.test(upper) && !isQuestionDone) {
        e.preventDefault()
        handlePickLetter(upper)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const words = useMemo(() => toTrUpper(currentItem.text).split(' '), [currentItem.text])
  const revealedSet = useMemo(() => new Set(state.revealedLetters), [state.revealedLetters])
  const wrongSet = useMemo(() => new Set(state.wrongLetters), [state.wrongLetters])

  const typeLabel = currentItem.type === 'atasozu' ? 'Atasözü' : 'Deyim'
  const subtitle = `Soru ${state.questionIndex + 1}/${state.deck.length} • ${typeLabel} • Arşiv ${archiveIds.length}/${RESIMLI_SOZLER_DATA.length}`

  const filteredArchive = useMemo(
    () =>
      archiveFilter === 'karisik'
        ? RESIMLI_SOZLER_DATA
        : RESIMLI_SOZLER_DATA.filter((item) => item.type === archiveFilter),
    [archiveFilter],
  )

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={subtitle}
      onRestart={() => handleRestart()}
      onBack={onBack}
      backdropUrl={sozlerBgImg}
      disableFullscreenShortcut
      result={result}
      onDismissResult={() => setResult(null)}
      extraHeaderActions={
        <button
          type="button"
          className="btn btn-icon"
          title="Sözler Arşivi"
          aria-label="Sözler Arşivi"
          onClick={() => setShowArchive(true)}
        >
          <BookOpen size={17} />
        </button>
      }
    >
      {/* Sol Sütun: Modlar, Skor & Eylem Düğmeleri */}
      <div className="rs-controls-stack">
        <div className="rs-seg-row" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`rs-seg-btn ${state.mode === 'gorsel' ? 'is-active' : ''}`}
            onClick={() => handleRestart('gorsel', state.filter)}
          >
            <ImageIcon size={15} />
            Görselden
          </button>
          <button
            type="button"
            className={`rs-seg-btn ${state.mode === 'anlam' ? 'is-active' : ''}`}
            onClick={() => handleRestart('anlam', state.filter)}
          >
            <Eye size={15} />
            Anlamdan
          </button>
        </div>

        <div className="rs-seg-row rs-seg-row--three" role="group" aria-label="Söz Türü">
          {(
            [
              ['karisik', 'Karışık'],
              ['atasozu', 'Atasözü'],
              ['deyim', 'Deyim'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`rs-seg-btn ${state.filter === key ? 'is-active' : ''}`}
              onClick={() => handleRestart(state.mode, key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="rs-status-card">
          <div className="rs-status-top">
            <div className="rs-bulbs" aria-label={`Kalan hak: ${state.bulbsLeft}`}>
              {Array.from({ length: MAX_BULBS }, (_, idx) => (
                <span
                  key={idx}
                  className={`rs-bulb ${idx >= state.bulbsLeft ? 'is-dim' : ''}`}
                  aria-hidden="true"
                >
                  💡
                </span>
              ))}
            </div>
            <div className="rs-score-pill">
              ✨ {state.totalScore} • {typeLabel} #{currentItem.id}
            </div>
          </div>
          <div className="rs-potential-row">
            <span>Bu sorudan kazanılacak puan:</span>
            <strong>+{state.potentialScore} puan</strong>
          </div>
        </div>

        <div className="rs-actions-grid">
            {!isQuestionDone ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', gap: 6 }}
                onClick={() => setShowGuessBox((prev) => !prev)}
              >
                <Send size={16} />
                Tahmin Et (Kutucuğa Yaz)
              </button>
              {showGuessBox && (
                <form className="rs-guess-form" onSubmit={handleGuessSubmit}>
                  <input
                    ref={guessInputRef}
                    type="text"
                    className="rs-guess-input"
                    placeholder="Atasözü veya deyimi yaz..."
                    value={guessText}
                    onChange={(e) => setGuessText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setShowGuessBox(false)
                      }
                    }}
                  />
                  <div className="rs-guess-actions">
                    <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!guessText.trim()}>
                      Gönder
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      aria-label="Tahmin kutusunu kapat"
                      onClick={() => setShowGuessBox(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </form>
              )}
              <div className="rs-action-row-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ justifyContent: 'center', gap: 6 }}
                  onClick={handleHint}
                  disabled={state.bulbsLeft === 0}
                >
                  <Lightbulb size={16} />
                  İpucu: Harf Aç (-{HINT_PENALTY}p)
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ gap: 5 }}
                  onClick={handleSkip}
                >
                  <SkipForward size={16} />
                  Geç
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', gap: 6 }}
              onClick={handleNextQuestion}
            >
              <ArrowRight size={17} />
              {state.questionIndex + 1 >= state.deck.length ? 'Sonucu Gör' : 'Sonraki Soru'}
            </button>
          )}

          {state.mode === 'gorsel' && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ width: '100%', justifyContent: 'center', gap: 6 }}
                onClick={() => {
                  sfx.tap()
                  setShowMeaningHint((prev) => !prev)
                }}
              >
                <Eye size={16} />
                {showMeaningHint ? 'Anlam İpucunu Gizle' : 'Anlam İpucunu Göster'}
              </button>
              {showMeaningHint && (
                <div className="rs-meaning-reveal">
                  “{currentItem.meaning}”
                </div>
              )}
            </>
          )}

          {!isQuestionDone && (
            <button
              type="button"
              className="btn btn-oak"
              style={{ width: '100%', justifyContent: 'center', gap: 6 }}
              onClick={handleRevealAnswer}
            >
              <CheckCircle2 size={16} />
              Buldum! (Cevabı Göster)
            </button>
          )}

          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'center', gap: 6 }}
            disabled={state.finished}
            onClick={handleFinishGame}
          >
            <Flag size={15} />
            Oyunu Bitir
          </button>
        </div>
      </div>

      {/* Sağ Sütun: Sahne Kartı, Harf Kutuları ve Klavye */}
      <div className="board-stage rs-board-stage">
        <div className="rs-wood-card">
          <div className="rs-wood-inner">
            <span className="rs-card-badge">
              {state.mode === 'gorsel' ? `${typeLabel} • Görsel İpucu` : `${typeLabel} Anlamı`}
            </span>

            {state.mode === 'gorsel' && currentItem.imagePath && (
              <img
                src={currentItem.imagePath}
                alt={currentItem.sceneTr}
                title="Tam ekran görmek için tıkla"
                className="rs-scene-img is-clickable"
                onClick={() => {
                  sfx.tap()
                  setShowImageZoom(true)
                }}
              />
            )}

            {state.mode === 'gorsel' && !currentItem.imagePath && (
              <div className="rs-scene-box">
                🎨 <strong>Sahne:</strong> {currentItem.sceneTr}
              </div>
            )}

            {state.mode === 'anlam' && (
              <p className="rs-meaning">“{currentItem.meaning}”</p>
            )}
          </div>
        </div>

        <div className="rs-words-wrap" aria-label="Söz harf kutuları">
          {words.map((word, wIdx) => (
            <div key={wIdx} className="rs-word">
              {word.split('').map((ch, cIdx) => {
                if (!/^[A-ZÇĞİÖŞÜ]$/.test(ch)) {
                  return (
                    <span key={cIdx} className="rs-punct">
                      {ch}
                    </span>
                  )
                }
                const isShown = revealedSet.has(ch)
                const tileState =
                  state.questionStatus === 'won'
                    ? 'is-won'
                    : state.questionStatus === 'lost' || state.questionStatus === 'skipped'
                      ? 'is-missed'
                      : isShown
                        ? 'is-revealed'
                        : ''
                return (
                  <span key={cIdx} className={`rs-tile ${tileState}`}>
                    {isShown ? ch : ''}
                  </span>
                )
              })}
            </div>
          ))}
        </div>

        {state.feedback && (
          <div
            className={`rs-feedback ${
              state.questionStatus === 'won'
                ? 'is-win'
                : state.questionStatus === 'lost' || state.feedback.includes('Yanlış')
                  ? 'is-error'
                  : ''
            }`}
          >
            {state.feedback}
          </div>
        )}

        <div className="rs-keyboard" role="group" aria-label="Türkçe harf klavyesi">
          {TURKISH_KEYBOARD_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="rs-kb-row">
              {row.map((letter) => {
                const isHit = revealedSet.has(letter)
                const isMiss = wrongSet.has(letter)
                return (
                  <button
                    key={letter}
                    type="button"
                    className={`rs-key ${isHit ? 'is-hit' : ''} ${isMiss ? 'is-miss' : ''}`}
                    disabled={isHit || isMiss || isQuestionDone}
                    onClick={() => handlePickLetter(letter)}
                  >
                    {letter}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Tam Ekran Görsel Önizleme */}
      {showImageZoom &&
        currentItem.imagePath &&
        createPortal(
          <div
            className="rs-zoom-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Görsel tam ekran"
            onClick={() => setShowImageZoom(false)}
          >
            <button
              type="button"
              className="rs-zoom-close"
              aria-label="Tam ekran görseli kapat"
              onClick={() => setShowImageZoom(false)}
            >
              <X size={22} />
            </button>
            <img
              src={currentItem.imagePath}
              alt={currentItem.sceneTr}
              className="rs-zoom-img"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body,
        )}

      {/* Arşiv Penceresi */}
      {showArchive &&
        createPortal(
          <div
            className="rs-archive-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Atasözleri ve Deyimler Arşivi"
            onClick={() => setShowArchive(false)}
          >
            <div className="rs-archive-modal" onClick={(e) => e.stopPropagation()}>
              <div className="rs-archive-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                    Sözler Arşivi ({archiveIds.length}/{RESIMLI_SOZLER_DATA.length})
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#6b533b' }}>
                    Çözdüğün atasözleri ve deyimler burada açılır.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div className="rs-seg-row rs-seg-row--three" style={{ padding: 3 }}>
                    {(
                      [
                        ['karisik', 'Tümü'],
                        ['atasozu', 'Atasözü'],
                        ['deyim', 'Deyim'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`rs-seg-btn ${archiveFilter === key ? 'is-active' : ''}`}
                        style={{ padding: '4px 8px', fontSize: '0.76rem' }}
                        onClick={() => setArchiveFilter(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    aria-label="Arşivi kapat"
                    onClick={() => setShowArchive(false)}
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              <div className="rs-archive-list">
                {filteredArchive.map((item) => {
                  const isSolved = archiveIds.includes(item.id)
                  return (
                    <div
                      key={item.id}
                      className={`rs-archive-item ${isSolved ? 'is-solved' : ''}`}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: isSolved ? '#167c6a' : '#8a7357',
                        }}
                      >
                        <span>
                          {item.type === 'atasozu' ? 'Atasözü' : 'Deyim'} #{item.id}
                        </span>
                        <span>{isSolved ? '✓ Çözüldü' : '🔒 Kilitli'}</span>
                      </div>
                      <strong style={{ fontSize: '0.9rem', color: '#2f2419' }}>
                        {isSolved ? item.text : '• • • • •'}
                      </strong>
                      <span style={{ fontSize: '0.78rem', color: '#5b4631' }}>{item.meaning}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </GameFrame>
  )
}
