import { useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import type { GameComponentProps, GameResultPayload } from '../../core/types'
import { createPond, isSolved, jump, legalJumps, LEVELS, padLabel, PADS, PATHS, solutionHint } from './rules'
import type { Jump, Pond } from './rules'
import './pond.css'

const position = (coordinate: number) => 12 + coordinate * 19

export default function KurbagaGame({ meta, settings, isDaily, dailySeed = 0, onBack, onRecordResult }: GameComponentProps) {
  const [levelIndex, setLevelIndex] = useState(() => isDaily ? (dailySeed >>> 0) % LEVELS.length : 0)
  const level = LEVELS[levelIndex]
  const [pond, setPond] = useState(() => createPond(level.gold, level.greens))
  const [history, setHistory] = useState<Pond[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [hint, setHint] = useState<Jump | null>(null)
  const [message, setMessage] = useState('')
  const [showResult, setShowResult] = useState(false)
  const won = isSolved(pond)
  const moves = legalJumps(pond)
  const blocked = !won && moves.length === 0

  function loadLevel(index: number) {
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
    setPond(previous)
    setHistory(history.slice(0, -1))
    setSelected(null)
    setHint(null)
    setMessage('')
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

    const next = jump(pond, move)
    setHistory([...history, pond])
    setPond(next)
    setSelected(null)
    if (isSolved(next)) {
      sfx.win()
      setShowResult(true)
      onRecordResult(makeResult(history.length + 1))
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

  const status = won ? 'Bölüm tamamlandı.'
    : blocked ? 'Hamle kalmadı. Geri al veya yeniden başlat.'
      : message || (selected === null ? 'Sıçratmak istediğin kurbağayı seç.' : 'İşaretli boş nilüferlerden birini seç.')

  return (
    <GameFrame meta={meta} settings={settings} onBack={onBack}
      subtitle={isDaily ? 'Günlük bulmaca' : level.name}
      canUndo={history.length > 0 && !won} onUndo={undo}
      onRestart={() => loadLevel(levelIndex)}
      result={showResult ? makeResult(history.length) : null}
      onDismissResult={() => setShowResult(false)}
    >
      <section className="frog-game" aria-label="Kurbağa bulmacası">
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
            return (
              <button key={index} type="button"
                className="frog-pad" data-target={target} data-hint={hint?.to === index}
                style={{ left: `${position(x)}%`, top: `${position(y)}%` }}
                aria-label={`${padLabel(index)} · ${frog === 'gold' ? 'Altın kurbağa' : frog ? 'Yeşil kurbağa' : 'Boş nilüfer'}${target ? ' · Sıçrama hedefi' : ''}`}
                aria-pressed={frog ? selected === index : undefined}
                onClick={() => selectPad(index)} disabled={won || blocked}
              >
                <span className="frog-flower" aria-hidden="true" />
                {frog && <span className="frog-piece" data-gold={frog === 'gold'} aria-hidden="true">
                  <i /><i />{frog === 'gold' && <b>★</b>}
                </span>}
                <span className="frog-label" aria-hidden="true">{padLabel(index)}</span>
              </button>
            )
          })}
        </div>
        <aside className="frog-sidebar">
          <div className="frog-toolbar">
            {!isDaily && (
              <label className="frog-level">
                Bölüm
                <select value={levelIndex} onChange={event => loadLevel(Number(event.target.value))}>
                  {LEVELS.map((item, index) => <option key={item.name} value={index}>{index + 1}. {item.name}</option>)}
                </select>
              </label>
            )}
            <span>{history.length} hamle · {pond.filter(Boolean).length} kurbağa</span>
            <button type="button" className="btn btn-sm" onClick={showHint} disabled={won || blocked}>
              <Lightbulb size={16} aria-hidden="true" /> İpucu
            </button>
          </div>
          <p className="frog-status" role="status">{status}</p>
          {won && !isDaily && levelIndex + 1 < LEVELS.length && (
            <button type="button" className="btn btn-primary" onClick={() => loadLevel(levelIndex + 1)}>Sonraki bölüm</button>
          )}
        </aside>
      </section>
    </GameFrame>
  )
}
