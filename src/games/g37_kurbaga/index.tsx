import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Box, Grid2x2, Lightbulb } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { isWebGLAvailable } from '../../core/webgl'
import { KurbagaStage25D } from './Stage25D'
import { sfx } from '../../core/audio'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import niluferImg from './assets/nilufer.webp'
import frogGreenIdleImg from './assets/kurbaga-yesil-idle.webp'
import frogGreenJumpImg from './assets/kurbaga-yesil-jump.webp'
import frogGoldImg from './assets/kurbaga-altin.webp'
import { createPond, isSolved, jump, legalJumps, LEVELS, padLabel, PADS, PATHS, solutionHint } from './rules'
import type { Frog, Jump, Pond } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import './styles.css'

const position = (coordinate: number) => 12 + coordinate * 19
const JUMP_MS = 420

interface JumpAnim {
  id: number
  from: number
  to: number
  over: number
  frog: Frog
  dxPct: number
  dyPct: number
  angleDeg: number
}

export default function KurbagaGame({ meta, settings, isDaily, dailySeed = 0, onBack, onRecordResult }: GameComponentProps) {
  const [levelIndex, setLevelIndex] = useState(() => isDaily ? (dailySeed >>> 0) % LEVELS.length : 0)
  const level = LEVELS[levelIndex]
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => (isWebGLAvailable() ? '3d' : '2d'))
  const [pond, setPond] = useState(() => createPond(level.gold, level.greens))
  const [history, setHistory] = useState<Pond[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [hint, setHint] = useState<Jump | null>(null)
  const [message, setMessage] = useState('')
  const [showResult, setShowResult] = useState(false)
  const [jumpAnim, setJumpAnim] = useState<JumpAnim | null>(null)
  const [landedPad, setLandedPad] = useState<number | null>(null)
  const animSeqRef = useRef(0)
  const jumpTimerRef = useRef<number | null>(null)
  const landTimerRef = useRef<number | null>(null)
  const winTimerRef = useRef<number | null>(null)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)

  const won = isSolved(pond)
  const moves = legalJumps(pond)
  const blocked = !won && moves.length === 0

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current)
      if (landTimerRef.current) window.clearTimeout(landTimerRef.current)
      if (winTimerRef.current) window.clearTimeout(winTimerRef.current)
    }
  }, [])

  function clearAnimTimers() {
    if (jumpTimerRef.current) {
      window.clearTimeout(jumpTimerRef.current)
      jumpTimerRef.current = null
    }
    if (landTimerRef.current) {
      window.clearTimeout(landTimerRef.current)
      landTimerRef.current = null
    }
    // A pending win timer must not open the result on the next level.
    if (winTimerRef.current) {
      window.clearTimeout(winTimerRef.current)
      winTimerRef.current = null
    }
    setJumpAnim(null)
    setLandedPad(null)
  }

  function loadLevel(index: number) {
    clearAnimTimers()
    resetRecord()
    const next = LEVELS[index]
    setLevelIndex(index)
    setPond(createPond(next.gold, next.greens))
    setHistory([])
    setSelected(null)
    setHint(null)
    setMessage('')
    setShowResult(false)
  }

  function undo() {
    const previous = history.at(-1)
    if (!previous || won) return
    clearAnimTimers()
    setPond(previous)
    setHistory(history.slice(0, -1))
    setSelected(null)
    setHint(null)
    setMessage('')
  }

  function triggerJumpAnimation(move: Jump, movingFrog: Frog) {
    if (settings.reducedMotion) return
    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current)
    if (landTimerRef.current) window.clearTimeout(landTimerRef.current)

    const [fx, fy] = PADS[move.from]
    const [tx, ty] = PADS[move.to]
    const dxPct = position(tx) - position(fx)
    const dyPct = position(ty) - position(fy)
    const angleDeg = (Math.atan2(dyPct, dxPct) * 180) / Math.PI
    const id = ++animSeqRef.current

    setLandedPad(null)
    setJumpAnim({
      id,
      from: move.from,
      to: move.to,
      over: move.over,
      frog: movingFrog,
      dxPct,
      dyPct,
      angleDeg,
    })

    jumpTimerRef.current = window.setTimeout(() => {
      setJumpAnim((curr) => (curr?.id === id ? null : curr))
      setLandedPad(move.to)
      landTimerRef.current = window.setTimeout(() => {
        setLandedPad((curr) => (curr === move.to ? null : curr))
      }, 360)
    }, JUMP_MS)
  }

  function selectPad(index: number) {
    if (won || blocked) return
    setHint(null)
    setMessage('')
    if (pond[index]) {
      sfx.tap()
      setSelected(selected === index ? null : index)
      return
    }

    const move = moves.find(candidate => candidate.from === selected && candidate.to === index)
    if (!move) {
      setMessage(selected === null ? 'Önce bir kurbağa seç.' : 'Bu nilüfere sıçranamaz. İşaretli bir nilüfer seç.')
      return
    }

    const movingFrog = pond[move.from]
    const next = jump(pond, move)
    setHistory([...history, pond])
    setPond(next)
    setSelected(null)
    if (movingFrog) {
      triggerJumpAnimation(move, movingFrog)
    }

    if (isSolved(next)) {
      sfx.win()
      const delay = settings.reducedMotion ? 80 : JUMP_MS + 140
      const result = makeResult(history.length + 1)
      winTimerRef.current = window.setTimeout(() => {
        winTimerRef.current = null
        setShowResult(true)
        recordResult(result)
      }, delay)
    } else {
      sfx.capture()
    }
  }

  function makeResult(moveCount: number): GameResultPayload {
    return {
      title: 'Altın kurbağa gölette kaldı!',
      subtitle: `${level.name} · ${moveCount} hamle`,
      winner: 'win',
      levelCompleted: levelIndex + 1,
      score: 100 * moveCount,
    }
  }

  function showHint() {
    const next = solutionHint(pond)
    setHint(next)
    setSelected(next?.from ?? null)
    setMessage(next
      ? `${padLabel(next.from)} nilüferinden ${padLabel(next.to)} nilüferine sıçra.`
      : 'Bu dizilim çözülemiyor. Bir hamleyi geri al veya bölümü yeniden başlat.')
  }

  const frogCount = pond.filter(Boolean).length
  const status = won ? 'Bölüm tamamlandı!'
    : blocked ? 'Hamle kalmadı. Geri al veya yeniden başlat.'
      : message || (selected === null ? 'Sıçratmak istediğin kurbağayı seç.' : 'İşaretli boş nilüferlerden birini seç.')

    // Sağ Oyun Tahtası (3D Gölet veya 2D Yedek)
  const boardElement = (() => {
        const pond2D = (
          <div className="board-stage frog-board-stage" aria-label="Kurbağa bulmacası">
        <div className="frog-pond" role="group" aria-label="Gölet">
          {PATHS.map(({ from, to }) => {
            const [x, y] = PADS[from]
            const [tx, ty] = PADS[to]
            return <span key={`${from}-${to}`} className="frog-path" aria-hidden="true" style={{
              left: `${position(x)}%`,
              top: `${position(y)}%`,
              width: `${Math.hypot(tx - x, ty - y) * 19}%`,
              transform: `rotate(${Math.atan2(ty - y, tx - x)}rad)`,
            }} />
          })}

          {PADS.map(([x, y], index) => {
            const frog = pond[index]
            const target = moves.some(move => move.from === selected && move.to === index)
            const isSelected = frog ? selected === index : false
            const isLanding = landedPad === index
            const isHiddenDuringJump = jumpAnim?.to === index
            const isSplash = jumpAnim?.over === index

            return (
              <button key={index} type="button"
                className={`frog-pad${isLanding ? ' is-landing' : ''}`}
                data-target={target}
                data-hint={hint?.to === index}
                style={{ left: `${position(x)}%`, top: `${position(y)}%` }}
                aria-label={`${padLabel(index)} · ${frog === 'gold' ? 'Altın kurbağa' : frog ? 'Yeşil kurbağa' : 'Boş nilüfer'}${target ? ' · Sıçrama hedefi' : ''}`}
                aria-pressed={frog ? isSelected : undefined}
                onClick={() => selectPad(index)}
                disabled={won || blocked}
              >
                <img
                  src={niluferImg}
                  alt=""
                  className="frog-pad-img"
                  aria-hidden="true"
                  draggable={false}
                />

                {isSplash && (
                  <span className="frog-splash-ripple" aria-hidden="true" />
                )}

                {frog && !isHiddenDuringJump && (
                  <span
                    className={`frog-sprite${isSelected ? ' is-selected' : ''}${frog === 'gold' ? ' is-gold' : ''}`}
                    aria-hidden="true"
                  >
                    <img
                      src={frog === 'gold' ? frogGoldImg : frogGreenIdleImg}
                      alt=""
                      className="frog-sprite-img"
                      draggable={false}
                    />
                  </span>
                )}

                <span className="frog-label" aria-hidden="true">{padLabel(index)}</span>
              </button>
            )
          })}

          {/* Havada Sıçrayan Kurbağa Katmanı */}
          {jumpAnim && (() => {
            const [fx, fy] = PADS[jumpAnim.from]
            const [tx, ty] = PADS[jumpAnim.to]
            const style = {
              '--jump-from-x': `${position(fx)}%`,
              '--jump-from-y': `${position(fy)}%`,
              '--jump-to-x': `${position(tx)}%`,
              '--jump-to-y': `${position(ty)}%`,
            } as CSSProperties
            const spriteSrc = jumpAnim.frog === 'gold' ? frogGoldImg : frogGreenJumpImg
            const flipX = jumpAnim.dxPct > 1 ? -1 : 1
            return (
              <div key={jumpAnim.id} className="frog-jumper" style={style} aria-hidden="true">
                <div className="frog-jumper-shadow" />
                <div className="frog-jumper-arc">
                  <img
                    src={spriteSrc}
                    alt=""
                    className="frog-jumper-img"
                    style={{ transform: `scaleX(${flipX})` }}
                    draggable={false}
                  />
                </div>
              </div>
            )
          })()}
        </div>
      </div>
        )

        if (viewMode === '3d') {
          const legalTargets = moves
            .filter((move) => move.from === selected)
            .map((move) => move.to)
          return (
            <KurbagaStage25D
              pond={pond}
              selected={selected}
              legalTargets={legalTargets}
              hint={hint}
              landedPad={landedPad}
              jumpAnim={jumpAnim}
              disabled={won || blocked}
              reducedMotion={settings.reducedMotion}
              onSelectPad={selectPad}
              fallback={pond2D}
            />
          )
        }

        return pond2D
      })()

  return (
    <GameFrame meta={meta} settings={settings} onBack={onBack}
      subtitle={isDaily ? 'Günlük bulmaca' : level.name}
      canUndo={history.length > 0 && !won} onUndo={undo}
      onRestart={() => loadLevel(levelIndex)}
      result={showResult ? makeResult(history.length) : null}
      onDismissResult={() => setShowResult(false)}
      board={boardElement}
    >
      {/* Sol Kontrol Paneli */}
      <div className="frog-controls">
        {!isDaily && (
          <label className="frog-level">
            <span>Bölüm</span>
            <select value={levelIndex} onChange={event => loadLevel(Number(event.target.value))}>
              {LEVELS.map((item, index) => <option key={item.name} value={index}>{index + 1}. {item.name}</option>)}
            </select>
          </label>
        )}

        <div className="seg-group" role="group" aria-label="Görünüm Modu" style={{ alignSelf: 'center' }}>
          <button
            type="button"
            className={`seg-btn ${viewMode === '3d' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('3d')
            }}
          >
            <Box size={14} /> 3D
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === '2d' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              setViewMode('2d')
            }}
          >
            <Grid2x2 size={14} /> 2D
          </button>
        </div>

        <div className="frog-stats">
          <div className="frog-stat-chip">
            <span>Hamle</span>
            <strong>{history.length}</strong>
          </div>
          <div className="frog-stat-chip">
            <span>Kurbağa</span>
            <strong>{frogCount}</strong>
          </div>
        </div>

        <button type="button" className="btn btn-oak frog-hint-btn" onClick={showHint} disabled={won || blocked}>
          <Lightbulb size={17} aria-hidden="true" /> İpucu Göster
        </button>

        <p className="frog-status" role="status">{status}</p>

        {won && !isDaily && levelIndex + 1 < LEVELS.length && (
          <button type="button" className="btn btn-primary frog-next-btn" onClick={() => loadLevel(levelIndex + 1)}>
            Sonraki Bölüm
          </button>
        )}

        <div className="frog-guide">
          <strong>Nasıl Oynanır?</strong>
          <ul>
            <li>Bir kurbağayı seç ve diğer kurbağanın üzerinden boş nilüfere atlat.</li>
            <li>Üzerinden atlanan yeşil kurbağa suya dalar.</li>
            <li>Gölette yalnızca <strong>taçlı altın kurbağa</strong> kalınca kazanırsın!</li>
          </ul>
        </div>
      </div>


    </GameFrame>
  )
}
