import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, Crosshair, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react'
import { GameFrame } from '../../components/GameFrame'
import { SvgTabletopDefs } from '../../components/SvgPatterns'
import { sfx } from '../../core/audio'
import { SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import {
  axialToPixelPointy,
  hexKey,
  hexPolygonPoints,
  parseHexKey,
  scheduleBotMove,
} from '../../core/geometry'
import { clearGameState, loadGameState, saveGameState } from '../../core/storage'
import { TEAM_COLORS } from '../../core/types'
import type { Difficulty, GameComponentProps, GameResultPayload, PlayMode } from '../../core/types'
import {
  BUG_META,
  BUG_ORDER,
  applyHiveAction,
  countOccupiedNeighbors,
  createInitialHiveState,
  findQueenHex,
  getAllLegalHiveActions,
  getLegalPieceDestinations,
  getLegalPlacementCells,
  getTopPiece,
  isQueenMustBePlaced,
  pickHiveBotAction,
} from './rules'
import type { BugType, HiveAction, HiveState } from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'

const HEX_SIZE = 27
const BASE_W = 400
const BASE_H = 330

interface Camera {
  cx: number
  cy: number
  zoom: number
}

interface SavedHive {
  state: HiveState
  mode: PlayMode
  difficulty: Difficulty
}

/**
 * Clean geometric SVG glyph for each bug type so pieces are unmistakable even in grayscale.
 */
function BugGlyph({ bug, color, x, y }: { bug: BugType; color: string; x: number; y: number }) {
  switch (bug) {
    case 'queen':
      return (
        <g transform={`translate(${x},${y - 3})`} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round">
          <path d="M-9,5 L-10,-4 L-4,0 L0,-7 L4,0 L10,-4 L9,5 Z" fill={color} fillOpacity="0.22" />
          <circle cx="0" cy="-9" r="1.6" fill={color} stroke="none" />
        </g>
      )
    case 'beetle':
      return (
        <g transform={`translate(${x},${y - 3})`} fill="none" stroke={color} strokeWidth="1.9">
          <ellipse cx="0" cy="1" rx="7.5" ry="9" fill={color} fillOpacity="0.22" />
          <line x1="0" y1="-8" x2="0" y2="10" />
          <path d="M-4,-7 L-7,-11 M4,-7 L7,-11" strokeLinecap="round" />
        </g>
      )
    case 'grasshopper':
      return (
        <g transform={`translate(${x},${y - 3})`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
          <ellipse cx="0" cy="1" rx="4.5" ry="8" fill={color} fillOpacity="0.22" />
          <path d="M-4,2 L-10,-4 L-7,8 M4,2 L10,-4 L7,8" strokeLinejoin="round" />
        </g>
      )
    case 'spider':
      return (
        <g transform={`translate(${x},${y - 3})`} fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round">
          <circle cx="0" cy="1" r="4.5" fill={color} fillOpacity="0.28" />
          <path d="M-4,-1 L-10,-6 M-4,1 L-11,1 M-4,3 L-10,8 M4,-1 L10,-6 M4,1 L11,1 M4,3 L10,8" />
        </g>
      )
    case 'ant':
      return (
        <g transform={`translate(${x},${y - 3})`} fill="none" stroke={color} strokeWidth="1.8">
          <circle cx="0" cy="-6" r="3.2" fill={color} fillOpacity="0.28" />
          <circle cx="0" cy="0.5" r="3" fill={color} fillOpacity="0.28" />
          <circle cx="0" cy="7" r="3.8" fill={color} fillOpacity="0.28" />
          <path d="M-3,0 L-9,-2 M3,0 L9,-2 M-3,4 L-9,7 M3,4 L9,7" strokeLinecap="round" />
        </g>
      )
  }
}

export default function KoloniCemberiGame({
  meta,
  settings,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const initialSaved = useMemo(() => loadGameState<SavedHive>(meta.id), [meta.id])
  const [state, setState] = useState<HiveState>(() => initialSaved?.state ?? createInitialHiveState())
  const [history, setHistory] = useState<HiveState[]>([])
  const [selectedBug, setSelectedBug] = useState<BugType | null>(null)
  const [selectedHex, setSelectedHex] = useState<string | null>(null)
  const [inspectHex, setInspectHex] = useState<string | null>(null)
  const [cam, setCam] = useState<Camera>({ cx: 0, cy: 0, zoom: 1 })
  const [mode, setMode] = useState<PlayMode>(initialSaved?.mode ?? 'pvp')
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved?.difficulty ?? 'orta')
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const [fxTick, setFxTick] = useState(0)
  const [lastMovedHex, setLastMovedHex] = useState<string | null>(null)
  const [sparkle, setSparkle] = useState<{ id: number; x: number; y: number; color: string } | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const fxIdRef = useRef(0)
  const botThinking = mode === 'bot' && state.currentPlayer === 2 && state.winner === null

  useEffect(() => {
    if (state.winner === null && state.moveCount > 0) {
      saveGameState<SavedHive>(meta.id, { state, mode, difficulty })
    } else if (state.winner !== null) {
      clearGameState(meta.id)
    }
  }, [state, mode, difficulty, meta.id])

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!sparkle) return
    const t = window.setTimeout(() => setSparkle(null), 500)
    return () => window.clearTimeout(t)
  }, [sparkle])

  const triggerBugFx = useCallback((action: HiveAction, mover: 1 | 2) => {
    if (action.type === 'pass') return
    const { q, r } = parseHexKey(action.to)
    const pt = axialToPixelPointy(q, r, HEX_SIZE)
    fxIdRef.current += 1
    const id = fxIdRef.current
    setFxTick(id)
    setLastMovedHex(action.to)
    setSparkle({
      id,
      x: pt.x,
      y: pt.y,
      color: mover === 1 ? '#FFB300' : '#FF5E5B',
    })
  }, [])

  const focusColony = useCallback((board: HiveState['board']) => {
    const keys = Object.keys(board)
    if (keys.length === 0) {
      setCam({ cx: 0, cy: 0, zoom: 1 })
      return
    }
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const k of keys) {
      const { q, r } = parseHexKey(k)
      const pt = axialToPixelPointy(q, r, HEX_SIZE)
      if (pt.x < minX) minX = pt.x
      if (pt.x > maxX) maxX = pt.x
      if (pt.y < minY) minY = pt.y
      if (pt.y > maxY) maxY = pt.y
    }
    const pad = HEX_SIZE * 2.8
    const spanW = maxX - minX + pad * 2
    const spanH = maxY - minY + pad * 2
    const fitZoom = Math.min(1.25, Math.max(0.45, Math.min(BASE_W / spanW, BASE_H / spanH)))
    setCam({
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      zoom: fitZoom,
    })
  }, [])

  const names = getPlayerNames(settings, mode === 'bot', {
    p1: TEAM_COLORS[0].name,
    p2: TEAM_COLORS[1].name,
    bot: 'Bot',
  })

  const finishGame = useCallback(
    (next: HiveState) => {
      if (next.winner === null || recordedRef.current) return
      recordedRef.current = true
      const isDraw = next.winner === 'draw'
      const p1Won = next.winner === 1
      const title = isDraw
        ? 'Berabere! İki Kraliçe de Kuşatıldı'
        : mode === 'bot'
          ? p1Won
            ? 'Zafer! Rakip Kraliçe Kuşatıldı'
            : 'Bot Kraliçeni Kuşattı'
          : p1Won
            ? `${names.p1} Kazandı!`
            : `${names.p2} Kazandı!`
      const payload: GameResultPayload = {
        title,
        subtitle: `Koloni mücadelesi ${next.moveCount} hamlede sonuçlandı.`,
        winner: isDraw ? 'draw' : p1Won ? 'p1' : mode === 'bot' ? 'lose' : 'p2',
        score: isDraw ? 300 : p1Won ? Math.max(200, 1000 - next.moveCount * 12) : 100,
      }
      if (p1Won || mode === 'pvp') sfx.win()
      else sfx.lose()
      setResult(payload)
      recordResult(payload)
    },
    [mode, names.p1, names.p2, recordResult],
  )

  const mustPlaceQueen = isQueenMustBePlaced(state, state.currentPlayer)
  const legalActions = useMemo(() => getAllLegalHiveActions(state), [state])
  const onlyPassAvailable = legalActions.length === 1 && legalActions[0].type === 'pass'

  const legalDestinations = useMemo<Set<string>>(() => {
    if (state.winner !== null) return new Set()
    if (selectedBug) {
      if (mustPlaceQueen && selectedBug !== 'queen') return new Set()
      if (state.reserves[state.currentPlayer][selectedBug] <= 0) return new Set()
      return new Set(getLegalPlacementCells(state, state.currentPlayer))
    }
    if (selectedHex) {
      return new Set(getLegalPieceDestinations(state, selectedHex))
    }
    return new Set()
  }, [selectedBug, selectedHex, state, mustPlaceQueen])

  const commitAction = useCallback(
    (action: HiveAction) => {
      const mover = state.currentPlayer
      const next = applyHiveAction(state, action)
      if (next === state) return
      setHistory((h) => [...h, state])
      setState(next)
      setSelectedBug(null)
      setSelectedHex(null)
      setInspectHex(null)
      triggerBugFx(action, mover)
      if (action.type === 'place') sfx.place()
      else if (action.type === 'move') sfx.slide()
      else {
        sfx.tap()
        showToast('Geçerli hamle olmadığı için pas geçildi.', 'info')
      }
      if (next.moveCount <= 3 || next.moveCount % 4 === 0) {
        focusColony(next.board)
      }
      if (next.winner !== null) finishGame(next)
    },
    [state, finishGame, focusColony, showToast, triggerBugFx],
  )

  // Bot turn
  useEffect(() => {
    if (!botThinking) return
    const cancel = scheduleBotMove(() => {
      const act = pickHiveBotAction(state, difficulty)
      if (act) {
        const next = applyHiveAction(state, act)
        setHistory((h) => [...h, state])
        setState(next)
        setSelectedBug(null)
        setSelectedHex(null)
        triggerBugFx(act, 2)
        if (act.type === 'place') sfx.place()
        else if (act.type === 'move') sfx.slide()
        else showToast('Bot hamle bulamadı ve pas geçti.', 'info')
        if (next.winner !== null) finishGame(next)
      }
    }, settings.reducedMotion ? 160 : settings.teacherMode ? 1100 : 850)
    return cancel
  }, [botThinking, state, difficulty, finishGame, showToast, triggerBugFx])

  const handleSelectReserve = (bug: BugType) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return
    if (state.reserves[state.currentPlayer][bug] <= 0) return

    if (mustPlaceQueen && bug !== 'queen') {
      sfx.invalid()
      showToast('4. turda Kraliçe yerleştirmen zorunludur!', 'error')
      return
    }

    sfx.tap()
    setSelectedHex(null)
    setInspectHex(null)
    setSelectedBug((cur) => (cur === bug ? null : bug))
  }

  const handleHexClick = (key: string) => {
    if (state.winner !== null || botThinking) return
    if (mode === 'bot' && state.currentPlayer === 2) return

    // 1. Placing from reserve onto a highlighted legal placement hex
    if (selectedBug && legalDestinations.has(key)) {
      commitAction({ type: 'place', bug: selectedBug, to: key })
      return
    }

    // 2. Moving a selected board piece onto a highlighted legal destination hex (including Beetle climb!)
    if (selectedHex && legalDestinations.has(key)) {
      commitAction({ type: 'move', from: selectedHex, to: key })
      return
    }

    // 3. Selecting an occupied hex on the board
    const stack = state.board[key]
    if (stack && stack.length > 0) {
      setInspectHex(key)
      const top = stack[stack.length - 1]
      if (top.owner !== state.currentPlayer) {
        sfx.tap()
        setSelectedBug(null)
        setSelectedHex(null)
        return
      }
      if (mustPlaceQueen) {
        sfx.invalid()
        showToast('4. turda önce Kraliçeyi yerleştirmelisin!', 'error')
        return
      }
      if (findQueenHex(state.board, state.currentPlayer) === null) {
        sfx.invalid()
        showToast('Taş oynatmak için önce Kraliçeni tahtaya koymalısın.', 'error')
        return
      }

      if (selectedHex === key) {
        sfx.tap()
        setSelectedHex(null)
        return
      }

      const dests = getLegalPieceDestinations(state, key)
      if (dests.length === 0) {
        sfx.invalid()
        showToast('Bu taş kilitli (Tek Küme veya dar kapı kuralı).', 'error')
        setSelectedHex(null)
        return
      }
      sfx.tap()
      setSelectedBug(null)
      setSelectedHex(key)
      return
    }

    setSelectedBug(null)
    setSelectedHex(null)
    setInspectHex(null)
  }

  const handleUndo = () => {
    if (history.length === 0 || botThinking) return
    const stepsBack = mode === 'bot' && state.currentPlayer === 1 && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - stepsBack)
    const prev = history[idx]
    setState(prev)
    setHistory((h) => h.slice(0, idx))
    setSelectedBug(null)
    setSelectedHex(null)
    setInspectHex(null)
    setLastMovedHex(null)
    setSparkle(null)
    setResult(null)
    recordedRef.current = false
  }

  const handleRestart = () => {
    clearGameState(meta.id)
    setState(createInitialHiveState())
    setHistory([])
    setSelectedBug(null)
    setSelectedHex(null)
    setInspectHex(null)
    setLastMovedHex(null)
    setSparkle(null)
    setCam({ cx: 0, cy: 0, zoom: 1 })
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  const handleModeChange = (nextMode: PlayMode) => {
    if (nextMode === mode) return
    sfx.tap()
    setMode(nextMode)
    clearGameState(meta.id)
    setState(createInitialHiveState())
    setHistory([])
    setSelectedBug(null)
    setSelectedHex(null)
    setInspectHex(null)
    setLastMovedHex(null)
    setSparkle(null)
    setCam({ cx: 0, cy: 0, zoom: 1 })
    setResult(null)
    recordedRef.current = false
    resetRecord()
  }

  // Visible hex keys: all occupied hexes + all legal destination hexes (or (0,0) if empty)
  const renderKeys = useMemo(() => {
    const keys = new Set<string>(Object.keys(state.board))
    for (const dk of legalDestinations) keys.add(dk)
    if (keys.size === 0) keys.add(hexKey(0, 0))
    return Array.from(keys)
  }, [state.board, legalDestinations])

  const q1Hex = findQueenHex(state.board, 1)
  const q2Hex = findQueenHex(state.board, 2)
  const q1Surr = q1Hex ? countOccupiedNeighbors(state.board, q1Hex) : 0
  const q2Surr = q2Hex ? countOccupiedNeighbors(state.board, q2Hex) : 0

  const vw = BASE_W / cam.zoom
  const vh = BASE_H / cam.zoom
  const viewBox = `${(cam.cx - vw / 2).toFixed(1)} ${(cam.cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`

  const panStep = 55 / cam.zoom
  const team1 = { ...TEAM_COLORS[0], name: names.p1 }
  const team2 = { ...TEAM_COLORS[1], name: names.p2 }
  const activeReserve = state.reserves[state.currentPlayer]
  const inspectedStack = inspectHex ? state.board[inspectHex] : undefined

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={`${mode === 'bot' ? `Bot (${difficulty})` : '2 Kişi'} • Hamle ${state.moveCount}`}
      canUndo={history.length > 0 && !botThinking}
      onUndo={handleUndo}
      onRestart={handleRestart}
      onBack={onBack}
      toast={toast}
      result={result}
      onDismissResult={() => setResult(null)}
    >
      {/* Mode & Difficulty */}
      <div className="control-bar">
        <div className="seg-group" role="group" aria-label="Oyun Modu">
          <button
            type="button"
            className={`seg-btn ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => handleModeChange('bot')}
          >
            Bot
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pvp' ? 'active' : ''}`}
            onClick={() => handleModeChange('pvp')}
          >
            2 Kişi
          </button>
        </div>
        {mode === 'bot' && (
          <div className="seg-group" role="group" aria-label="Bot Zorluğu">
            {(['kolay', 'orta', 'zor'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  sfx.tap()
                  setDifficulty(d)
                }}
              >
                {d === 'kolay' ? 'Kolay' : d === 'orta' ? 'Orta' : 'Zor'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Queen Surround Counters */}
      <div className="score-row">
        <div className={`score-box ${state.currentPlayer === 1 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team1.hex }} />
              {team1.name}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-soft)', marginTop: 2 }}>
              {q1Hex ? 'Kraliçe Kuşatma' : `Kraliçe bekliyor (${4 - state.turnsTaken[1]} tur)`}
            </div>
          </div>
          <span className="score-val" style={{ color: q1Surr >= 4 ? '#D63A38' : '#C86D14' }}>
            {q1Surr}/6
          </span>
        </div>

        <div className={`score-box ${state.currentPlayer === 2 && !state.winner ? 'active' : ''}`}>
          <div>
            <div className="score-label">
              <span className="turn-dot" style={{ background: team2.hex }} />
              {mode === 'bot' ? 'Bot' : team2.name}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-soft)', marginTop: 2 }}>
              {q2Hex ? 'Kraliçe Kuşatma' : `Kraliçe bekliyor (${4 - state.turnsTaken[2]} tur)`}
            </div>
          </div>
          <span className="score-val" style={{ color: q2Surr >= 4 ? '#15803D' : '#C86D14' }}>
            {q2Surr}/6
          </span>
        </div>
      </div>

      {/* Turn Status + Pass Button when trapped */}
      <div className="status-bar">
        <span className="status-pill">
          <span
            className="turn-dot"
            style={{ background: state.currentPlayer === 1 ? team1.hex : team2.hex }}
          />
          {state.winner
            ? state.winner === 'draw'
              ? 'Berabere!'
              : `${state.winner === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name} Kazandı!`
            : botThinking
              ? 'Bot koloni hamlesi düşünüyor...'
              : mustPlaceQueen
                ? '4. Tur: Kraliçeyi yerleştirmen zorunlu!'
                : selectedBug
                  ? `${BUG_META[selectedBug].name} yerleştir — yeşil altıgene dokun`
                  : selectedHex
                    ? `${BUG_META[getTopPiece(state.board, selectedHex)!.bug].name} seçili — hedef altıgene dokun`
                    : `Sıra: ${state.currentPlayer === 1 ? team1.name : mode === 'bot' ? 'Bot' : team2.name}`}
        </span>
        {onlyPassAvailable && !botThinking && !state.winner && (
          <button
            type="button"
            className="btn btn-sm btn-oak"
            onClick={() => commitAction({ type: 'pass' })}
          >
            Pas Geç
          </button>
        )}
      </div>

      {/* Unbounded Sparse Hex Viewport */}
      <div className="oak-frame">
        <div className="felt-surface board-stage" style={{ padding: 6 }}>
          <svg
            viewBox={viewBox}
            style={{ width: '100%', height: 'auto', display: 'block', minHeight: 260 }}
            role="img"
            aria-label="Koloni Çemberi Altıgen Alanı"
          >
            <SvgTabletopDefs />

            {/* Subtle spatial reference crosshair at origin */}
            <circle cx={0} cy={0} r={3} fill="rgba(255, 243, 209, 0.35)" pointerEvents="none" />

            {renderKeys.map((key) => {
              const { q, r } = parseHexKey(key)
              const { x, y } = axialToPixelPointy(q, r, HEX_SIZE)
              const stack = state.board[key]
              const top = stack && stack.length > 0 ? stack[stack.length - 1] : undefined
              const isDest = legalDestinations.has(key)
              const isSel = selectedHex === key
              const isLastMoved = lastMovedHex === key
              const isQueenDanger =
                top?.bug === 'queen' && countOccupiedNeighbors(state.board, key) >= 5

              const fillStyle = top
                ? top.owner === 1
                  ? settings.colorblindPatterns
                    ? 'url(#pat-ivory)'
                    : 'url(#grad-ivory)'
                  : settings.colorblindPatterns
                    ? 'url(#pat-coral)'
                    : 'url(#grad-coral)'
                : undefined

              const glyphColor = top?.owner === 1 ? '#3B230E' : '#FFFFFF'

              return (
                <g
                  key={key}
                  onClick={() => handleHexClick(key)}
                  style={{ cursor: isDest || Boolean(top) ? 'pointer' : 'default' }}
                >
                  {/* Empty legal target slot */}
                  {!top && (
                    <g className={isDest ? 'anim-pulse-target' : undefined}>
                      <polygon
                        points={hexPolygonPoints(x, y, HEX_SIZE - 1.8, true)}
                        fill={isDest ? 'rgba(95, 224, 176, 0.32)' : 'rgba(255, 243, 209, 0.14)'}
                        stroke={isDest ? '#7EE4BD' : 'rgba(255, 243, 209, 0.5)'}
                        strokeWidth={isDest ? 2.4 : 1.4}
                        strokeDasharray={isDest ? '5 3' : '3 3'}
                      />
                      <circle cx={x} cy={y} r={isDest ? 5.2 : 4} fill={isDest ? '#A7F3D0' : 'rgba(255, 243, 209, 0.5)'} />
                    </g>
                  )}

                  {/* Occupied Hex Tile (with stack shadow offset if height > 1) */}
                  {top && (
                    <g
                      key={isLastMoved ? `${key}-pop-${fxTick}` : key}
                      className={isSel ? 'piece-selected' : isLastMoved ? 'anim-pop' : undefined}
                      filter={isSel ? undefined : 'url(#piece-shadow)'}
                      style={isSel ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                    >
                      {stack.length > 1 && (
                        <polygon
                          points={hexPolygonPoints(x + 2.5, y + 3.5, HEX_SIZE - 1.5, true)}
                          fill={stack[stack.length - 2].owner === 1 ? '#E6C78A' : '#B82D2A'}
                          stroke="#3B230E"
                          strokeWidth="1.4"
                        />
                      )}
                      <polygon
                        points={hexPolygonPoints(x, y, HEX_SIZE - 1.5, true)}
                        fill={fillStyle}
                        stroke={
                          isSel
                            ? '#FFE066'
                            : isDest
                              ? '#7EE4BD'
                              : isQueenDanger
                                ? '#FF5E5B'
                                : top.owner === 1
                                  ? '#B8893D'
                                  : '#9E2320'
                        }
                        strokeWidth={isSel || isDest ? 3.4 : isQueenDanger ? 3 : 2.1}
                      />
                      {/* Glossy toybox inner rim highlight */}
                      <polygon
                        points={hexPolygonPoints(x, y, HEX_SIZE - 4.4, true)}
                        fill="none"
                        stroke={top.owner === 1 ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 232, 228, 0.42)'}
                        strokeWidth="1.3"
                        pointerEvents="none"
                      />

                      <BugGlyph bug={top.bug} color={glyphColor} x={x} y={y} />

                      {/* Short Turkish label */}
                      <text
                        x={x}
                        y={y + 15.5}
                        textAnchor="middle"
                        fontSize="7.8"
                        fontWeight="900"
                        fontFamily="var(--font-mono)"
                        fill={glyphColor}
                        pointerEvents="none"
                      >
                        {BUG_META[top.bug].short}
                      </text>

                      {/* Stack Height Badge when Beetle climbs onto another piece */}
                      {stack.length > 1 && (
                        <g transform={`translate(${x + 12}, ${y - 12})`} pointerEvents="none">
                          <circle r="8" fill="#FFF4D1" stroke="#C86D14" strokeWidth="1.8" />
                          <text
                            y="3"
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="900"
                            fill="#4A2B00"
                          >
                            ×{stack.length}
                          </text>
                        </g>
                      )}

                      {/* Climbable target ring when Beetle can climb onto this stack */}
                      {isDest && (
                        <polygon
                          points={hexPolygonPoints(x, y, HEX_SIZE - 4.5, true)}
                          fill="rgba(95, 224, 176, 0.28)"
                          stroke="#7EE4BD"
                          strokeWidth="2.4"
                          strokeDasharray="4 2"
                          className="anim-pulse-target"
                          pointerEvents="none"
                        />
                      )}
                    </g>
                  )}
                </g>
              )
            })}

            {/* Sparkle Burst on Placed / Moved Bug */}
            {sparkle && <SparkleBurst key={sparkle.id} x={sparkle.x} y={sparkle.y} color={sparkle.color} radius={24} />}
          </svg>
        </div>
      </div>

      {/* Dedicated Non-Conflicting Camera Controls (Focus / Zoom / Pan) */}
      <div
        className="control-bar control-bar--row"
        style={{
          justifyContent: 'center',
          gap: 6,
          padding: '6px 8px',
          borderRadius: 16,
          background: '#FFF8EB',
          border: '2px solid #EBD7BA',
          borderBottom: '4px solid #D7BC95',
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Sola Kaydır"
          onClick={() => setCam((c) => ({ ...c, cx: c.cx - panStep }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Yukarı Kaydır"
          onClick={() => setCam((c) => ({ ...c, cy: c.cy - panStep }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ArrowUp size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Aşağı Kaydır"
          onClick={() => setCam((c) => ({ ...c, cy: c.cy + panStep }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ArrowDown size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Sağa Kaydır"
          onClick={() => setCam((c) => ({ ...c, cx: c.cx + panStep }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Uzaklaştır"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.4, +(c.zoom - 0.18).toFixed(2)) }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-oak"
          aria-label="Koloniye Odakla"
          onClick={() => {
            sfx.tap()
            focusColony(state.board)
          }}
        >
          <Crosshair size={15} /> Odakla
        </button>
        <button
          type="button"
          className="btn btn-sm"
          aria-label="Yakınlaştır"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.min(1.6, +(c.zoom + 0.18).toFixed(2)) }))}
          style={{ minWidth: 36, padding: '0 8px' }}
        >
          <ZoomIn size={15} />
        </button>
      </div>

      {/* Stack Inspector when inspecting a multi-piece stack */}
      {inspectedStack && inspectedStack.length > 1 && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 14,
            background: '#FFF7E0',
            border: '2px solid #F2C97D',
            borderBottom: '4px solid #D9A54C',
            fontSize: '0.8rem',
            fontWeight: 700,
            color: '#3B2814',
            textAlign: 'center',
            boxShadow: '0 4px 10px rgba(140, 83, 20, 0.1)',
          }}
        >
          <strong>Yığın (×{inspectedStack.length}):</strong>{' '}
          {inspectedStack
            .map((p) => `${p.owner === 1 ? 'Fildişi' : 'Mercan'} ${BUG_META[p.bug].name}`)
            .join(' → ')}
        </div>
      )}

      {/* Reserve Bug Tray for Active Player */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {BUG_ORDER.map((bug) => {
          const left = activeReserve[bug]
          const lockedByQueenRule = mustPlaceQueen && bug !== 'queen'
          const disabled =
            left <= 0 ||
            lockedByQueenRule ||
            state.winner !== null ||
            botThinking ||
            (mode === 'bot' && state.currentPlayer === 2)
          const active = selectedBug === bug

          return (
            <button
              key={bug}
              type="button"
              className={`btn btn-sm ${active ? 'btn-oak' : mustPlaceQueen && bug === 'queen' ? 'btn-primary' : ''}`}
              disabled={disabled}
              title={BUG_META[bug].hint}
              onClick={() => handleSelectReserve(bug)}
              style={{
                padding: '4px 2px',
                flexDirection: 'column',
                gap: 1,
                minHeight: 50,
              }}
            >
              <span style={{ fontSize: '0.74rem', fontWeight: 800 }}>{BUG_META[bug].name}</span>
              <span className="font-mono" style={{ fontSize: '0.72rem', opacity: 0.9 }}>
                ×{left}
              </span>
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
