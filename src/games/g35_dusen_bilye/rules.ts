import type { Difficulty } from '../../core/types'
import { mulberry32 } from '../../core/daily'

export const BOARD_SIZE = 4

export type Dir = 0 | 1 | 2 | 3 // 0: N (y-1), 1: E (x+1), 2: S (y+1), 3: W (x-1)
export type EntrySide = Dir | 'TOP'
export type ExitSide = Dir | 'GOAL'

export const DX: readonly number[] = [0, 1, 0, -1]
export const DY: readonly number[] = [-1, 0, 1, 0]
export const DIR_LABELS: readonly string[] = ['K', 'D', 'G', 'B'] // Kuzey, Doğu, Güney, Batı
export const DIR_NAMES: readonly string[] = ['Kuzey', 'Doğu', 'Güney', 'Batı']

export function rotateDir(d: Dir, rot: number): Dir {
  return (((d + rot) % 4) + 4) % 4 as Dir
}

export function unrotateDir(d: Dir, rot: number): Dir {
  return (((d - rot) % 4) + 4) % 4 as Dir
}

export function oppositeDir(d: Dir): Dir {
  return ((d + 2) % 4) as Dir
}

export type TowerKind =
  | 'start2'
  | 'start3'
  | 'start4'
  | 'goal'
  | 'funnel1'
  | 'straight2'
  | 'turn2'
  | 'drop3'
  | 'spiral3'
  | 'tower4'

export interface TowerPassage {
  enterZ: number
  enterSide: EntrySide
  exitZ: number
  exitSide: ExitSide
}

export interface TowerDef {
  kind: TowerKind
  name: string
  shortName: string
  height: 1 | 2 | 3 | 4
  color: string
  topColor: string
  leftColor: string
  rightColor: string
  accent: string
  symbol: string
  passages: readonly TowerPassage[]
}

export const TOWER_DEFS: Record<TowerKind, TowerDef> = {
  start2: {
    kind: 'start2',
    name: 'Başlangıç (2 Kat)',
    shortName: 'Başla-2',
    height: 2,
    color: '#F3E8D0',
    topColor: '#FFFDF7',
    leftColor: '#DFD2B6',
    rightColor: '#B8A684',
    accent: '#7D6A4E',
    symbol: '▶',
    passages: [{ enterZ: 1, enterSide: 'TOP', exitZ: 1, exitSide: 1 }],
  },
  start3: {
    kind: 'start3',
    name: 'Başlangıç (3 Kat)',
    shortName: 'Başla-3',
    height: 3,
    color: '#F3E8D0',
    topColor: '#FFFDF7',
    leftColor: '#DFD2B6',
    rightColor: '#B8A684',
    accent: '#7D6A4E',
    symbol: '▶',
    passages: [{ enterZ: 2, enterSide: 'TOP', exitZ: 2, exitSide: 1 }],
  },
  start4: {
    kind: 'start4',
    name: 'Başlangıç (4 Kat)',
    shortName: 'Başla-4',
    height: 4,
    color: '#F3E8D0',
    topColor: '#FFFDF7',
    leftColor: '#DFD2B6',
    rightColor: '#B8A684',
    accent: '#7D6A4E',
    symbol: '▶',
    passages: [{ enterZ: 3, enterSide: 'TOP', exitZ: 3, exitSide: 1 }],
  },
  goal: {
    kind: 'goal',
    name: 'Hedef Kule (1 Kat)',
    shortName: 'Hedef',
    height: 1,
    color: '#DB6858',
    topColor: '#F29487',
    leftColor: '#DB6858',
    rightColor: '#A63F31',
    accent: '#6E251B',
    symbol: '★',
    passages: [
      { enterZ: 0, enterSide: 'TOP', exitZ: 0, exitSide: 'GOAL' },
      { enterZ: 0, enterSide: 3, exitZ: 0, exitSide: 'GOAL' },
    ],
  },
  funnel1: {
    kind: 'funnel1',
    name: 'Taban Huni (1 Kat)',
    shortName: 'Huni-1',
    height: 1,
    color: '#CBA675',
    topColor: '#E5C89E',
    leftColor: '#CBA675',
    rightColor: '#947144',
    accent: '#5B4021',
    symbol: '▼',
    passages: [
      { enterZ: 0, enterSide: 'TOP', exitZ: 0, exitSide: 1 },
      { enterZ: 0, enterSide: 3, exitZ: 0, exitSide: 2 },
      { enterZ: 0, enterSide: 2, exitZ: 0, exitSide: 3 },
    ],
  },
  straight2: {
    kind: 'straight2',
    name: 'Düz Geçit (2 Kat)',
    shortName: 'Düz-2',
    height: 2,
    color: '#56B4E9',
    topColor: '#93D2F6',
    leftColor: '#56B4E9',
    rightColor: '#2979A8',
    accent: '#19547A',
    symbol: '═',
    passages: [
      { enterZ: 1, enterSide: 3, exitZ: 1, exitSide: 1 },
      { enterZ: 1, enterSide: 1, exitZ: 1, exitSide: 3 },
      { enterZ: 0, enterSide: 3, exitZ: 0, exitSide: 1 },
      { enterZ: 0, enterSide: 1, exitZ: 0, exitSide: 3 },
    ],
  },
  turn2: {
    kind: 'turn2',
    name: '90° Dönüş (2 Kat)',
    shortName: 'Dönüş-2',
    height: 2,
    color: '#009E73',
    topColor: '#48D7AD',
    leftColor: '#009E73',
    rightColor: '#006B4D',
    accent: '#004D38',
    symbol: '╗',
    passages: [
      { enterZ: 1, enterSide: 3, exitZ: 1, exitSide: 2 },
      { enterZ: 1, enterSide: 2, exitZ: 1, exitSide: 3 },
      { enterZ: 0, enterSide: 3, exitZ: 0, exitSide: 2 },
      { enterZ: 0, enterSide: 2, exitZ: 0, exitSide: 3 },
    ],
  },
  drop3: {
    kind: 'drop3',
    name: 'Düşey İniş (3 Kat)',
    shortName: 'İniş-3',
    height: 3,
    color: '#E69F00',
    topColor: '#FFCA52',
    leftColor: '#E69F00',
    rightColor: '#A87100',
    accent: '#754F00',
    symbol: '⤓',
    passages: [
      { enterZ: 2, enterSide: 'TOP', exitZ: 1, exitSide: 1 },
      { enterZ: 2, enterSide: 3, exitZ: 1, exitSide: 1 },
      { enterZ: 1, enterSide: 3, exitZ: 0, exitSide: 1 },
    ],
  },
  spiral3: {
    kind: 'spiral3',
    name: 'Sarmal İniş (3 Kat)',
    shortName: 'Sarmal-3',
    height: 3,
    color: '#CC79A7',
    topColor: '#E6A8CA',
    leftColor: '#CC79A7',
    rightColor: '#8F4670',
    accent: '#6B2C50',
    symbol: '↱',
    passages: [
      { enterZ: 2, enterSide: 'TOP', exitZ: 1, exitSide: 2 },
      { enterZ: 2, enterSide: 3, exitZ: 1, exitSide: 2 },
      { enterZ: 1, enterSide: 3, exitZ: 0, exitSide: 2 },
    ],
  },
  tower4: {
    kind: 'tower4',
    name: 'Yüksek Kule (4 Kat)',
    shortName: 'Kule-4',
    height: 4,
    color: '#8E9CE6',
    topColor: '#BCC5F7',
    leftColor: '#8E9CE6',
    rightColor: '#5664B0',
    accent: '#323C78',
    symbol: '⇟',
    passages: [
      { enterZ: 3, enterSide: 'TOP', exitZ: 1, exitSide: 1 },
      { enterZ: 3, enterSide: 3, exitZ: 1, exitSide: 1 },
      { enterZ: 2, enterSide: 0, exitZ: 2, exitSide: 2 },
      { enterZ: 2, enterSide: 2, exitZ: 2, exitSide: 0 },
      { enterZ: 1, enterSide: 3, exitZ: 0, exitSide: 1 },
    ],
  },
}

export interface PlacedTower {
  id: string
  kind: TowerKind
  x: number
  y: number
  rot: Dir
  fixed: boolean
}

export interface GravityLevel {
  id: number
  name: string
  difficulty: Difficulty
  fixedTowers: readonly Omit<PlacedTower, 'fixed'>[]
  inventory: readonly TowerKind[]
}

export interface PathPoint {
  x: number
  y: number
  z: number
  dir?: Dir
}

export type SimStatus = 'goal' | 'empty' | 'wall' | 'oob' | 'loop' | 'no_start'

export interface SimResult {
  status: SimStatus
  path: PathPoint[]
  stopPoint: PathPoint
  nextCell?: { x: number; y: number }
  reason: string
  visitedTowerIds: string[]
}

export interface GravityPlacement {
  kind: TowerKind
  x: number
  y: number
  rot: Dir
}

export function isStartKind(kind: TowerKind): boolean {
  return kind === 'start2' || kind === 'start3' || kind === 'start4'
}

export function getWorldPassages(
  kind: TowerKind,
  rot: Dir,
): Array<{ enterZ: number; enterSide: EntrySide; exitZ: number; exitSide: ExitSide }> {
  const def = TOWER_DEFS[kind]
  return def.passages.map((p) => ({
    enterZ: p.enterZ,
    enterSide: p.enterSide === 'TOP' ? 'TOP' : rotateDir(p.enterSide, rot),
    exitZ: p.exitZ,
    exitSide: p.exitSide === 'GOAL' ? 'GOAL' : rotateDir(p.exitSide, rot),
  }))
}

export function simulateMarble(towers: readonly PlacedTower[]): SimResult {
  const board: (PlacedTower | null)[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array<PlacedTower | null>(BOARD_SIZE).fill(null),
  )
  let start: PlacedTower | null = null
  for (const t of towers) {
    if (t.x >= 0 && t.x < BOARD_SIZE && t.y >= 0 && t.y < BOARD_SIZE) {
      board[t.y][t.x] = t
      if (isStartKind(t.kind)) start = t
    }
  }

  if (!start) {
    return {
      status: 'no_start',
      path: [],
      stopPoint: { x: 0, y: 0, z: 0 },
      reason: 'Başlangıç kulesi bulunamadı.',
      visitedTowerIds: [],
    }
  }

  const startDef = TOWER_DEFS[start.kind]
  let cx = start.x
  let cy = start.y
  let cz = startDef.height - 1
  let enterSide: EntrySide = 'TOP'

  const visitedStates = new Set<string>()
  const visitedTowerIds: string[] = []
  const path: PathPoint[] = [{ x: cx, y: cy, z: cz + 0.55 }]

  for (let step = 0; step < 64; step++) {
    const stateKey = `${cx},${cy},${cz},${enterSide}`
    if (visitedStates.has(stateKey)) {
      const sp = { x: cx, y: cy, z: cz }
      return {
        status: 'loop',
        path,
        stopPoint: sp,
        reason: `(${cx + 1}, ${cy + 1}) kulesinde sonsuz döngü oluştu!`,
        visitedTowerIds,
      }
    }
    visitedStates.add(stateKey)

    const tower = board[cy][cx]
    if (!tower) {
      const sp = { x: cx, y: cy, z: cz }
      return {
        status: 'empty',
        path,
        stopPoint: sp,
        nextCell: { x: cx, y: cy },
        reason: `(${cx + 1}, ${cy + 1}) karesinde kule yok — bilye boşluğa düştü.`,
        visitedTowerIds,
      }
    }

    const def = TOWER_DEFS[tower.kind]
    const localEnter: EntrySide =
      enterSide === 'TOP' ? 'TOP' : unrotateDir(enterSide, tower.rot)

    const passage = def.passages.find(
      (p) => p.enterZ === cz && p.enterSide === localEnter,
    )

    if (!passage) {
      const sp = { x: cx, y: cy, z: cz }
      path.push(sp)
      const sideLabel = enterSide === 'TOP' ? 'üst tavan' : `${DIR_NAMES[enterSide]} yüzü`
      return {
        status: 'wall',
        path,
        stopPoint: sp,
        reason: `${def.shortName} (${cx + 1}, ${cy + 1}) Kat ${cz + 1} ${sideLabel} kapalı!`,
        visitedTowerIds,
      }
    }

    visitedTowerIds.push(tower.id)
    path.push({ x: cx, y: cy, z: cz })
    if (passage.exitZ !== cz) {
      path.push({ x: cx, y: cy, z: passage.exitZ })
    }

    if (passage.exitSide === 'GOAL') {
      return {
        status: 'goal',
        path,
        stopPoint: { x: cx, y: cy, z: passage.exitZ },
        reason: 'Harika! Bilye hedef kuleye ulaştı!',
        visitedTowerIds,
      }
    }

    const travelDir = rotateDir(passage.exitSide, tower.rot)
    const nx = cx + DX[travelDir]
    const ny = cy + DY[travelDir]
    const exitZ = passage.exitZ

    // Midpoint at tower exit edge
    path.push({
      x: cx + DX[travelDir] * 0.45,
      y: cy + DY[travelDir] * 0.45,
      z: exitZ,
      dir: travelDir,
    })

    if (nx < 0 || nx >= BOARD_SIZE || ny < 0 || ny >= BOARD_SIZE) {
      const sp = { x: cx + DX[travelDir] * 0.65, y: cy + DY[travelDir] * 0.65, z: exitZ, dir: travelDir }
      path.push(sp)
      return {
        status: 'oob',
        path,
        stopPoint: sp,
        reason: `Bilye ${DIR_NAMES[travelDir]} kenarından tahta dışına düştü!`,
        visitedTowerIds,
      }
    }

    const nextTower = board[ny][nx]
    if (!nextTower) {
      const sp = { x: nx, y: ny, z: exitZ, dir: travelDir }
      path.push(sp)
      return {
        status: 'empty',
        path,
        stopPoint: sp,
        nextCell: { x: nx, y: ny },
        reason: `(${nx + 1}, ${ny + 1}) karesi boş — bilye Kat ${exitZ + 1}'den düştü.`,
        visitedTowerIds,
      }
    }

    const nextDef = TOWER_DEFS[nextTower.kind]
    if (exitZ >= nextDef.height) {
      // Falls from above onto nextTower's top opening
      cx = nx
      cy = ny
      cz = nextDef.height - 1
      enterSide = 'TOP'
    } else {
      // Enters side of nextTower at same elevation exitZ
      cx = nx
      cy = ny
      cz = exitZ
      enterSide = oppositeDir(travelDir)
    }
  }

  return {
    status: 'loop',
    path,
    stopPoint: { x: cx, y: cy, z: cz },
    reason: 'Bilye rotası çok uzun sürdü.',
    visitedTowerIds,
  }
}

export function createInitialTowers(level: GravityLevel): PlacedTower[] {
  return level.fixedTowers.map((t) => ({ ...t, fixed: true }))
}

export function solveGravityMaze(
  level: GravityLevel,
  currentTowers: readonly PlacedTower[] = createInitialTowers(level),
  remainingInventory: readonly TowerKind[] = level.inventory,
): GravityPlacement[] | null {
  const towers: PlacedTower[] = [...currentTowers]
  const inv: TowerKind[] = [...remainingInventory]
  const placements: GravityPlacement[] = []

  function dfs(): boolean {
    const sim = simulateMarble(towers)
    if (sim.status === 'goal') {
      return inv.length === 0
    }
    if (inv.length === 0) return false
    if (sim.status !== 'empty' || !sim.nextCell) return false

    const { x, y } = sim.nextCell
    if (towers.some((t) => t.x === x && t.y === y)) return false

    const triedKinds = new Set<TowerKind>()
    for (let i = 0; i < inv.length; i++) {
      const kind = inv[i]
      if (triedKinds.has(kind)) continue
      triedKinds.add(kind)

      inv.splice(i, 1)
      const id = `sol-${placements.length}`

      for (let r = 0; r < 4; r++) {
        const rot = r as Dir
        const placed: PlacedTower = { id, kind, x, y, rot, fixed: false }
        towers.push(placed)
        placements.push({ kind, x, y, rot })

        const nextSim = simulateMarble(towers)
        // Only recurse if the marble actually flowed THROUGH the newly placed tower
        if (nextSim.visitedTowerIds.includes(id)) {
          if (dfs()) return true
        }

        placements.pop()
        towers.pop()
      }

      inv.splice(i, 0, kind)
    }
    return false
  }

  return dfs() ? placements : null
}

export function getHint(
  level: GravityLevel,
  currentTowers: readonly PlacedTower[],
  remainingInventory: readonly TowerKind[],
): GravityPlacement | null {
  // First try completing from current board
  const fromCur = solveGravityMaze(level, currentTowers, remainingInventory)
  if (fromCur && fromCur.length > 0) return fromCur[0]
  // Fallback: solve from clean level and find a placement not yet matching
  const fromClean = solveGravityMaze(level)
  if (!fromClean) return null
  const missing = fromClean.find(
    (p) => !currentTowers.some((t) => !t.fixed && t.kind === p.kind && t.x === p.x && t.y === p.y && t.rot === p.rot),
  )
  return missing ?? fromClean[0] ?? null
}

export type SmartGravityHint =
  | { action: 'place'; placement: GravityPlacement }
  | { action: 'remove'; tower: PlacedTower }

export function getSmartHint(
  level: GravityLevel,
  currentTowers: readonly PlacedTower[],
  remainingInventory: readonly TowerKind[],
): SmartGravityHint | null {
  const fromCur = solveGravityMaze(level, currentTowers, remainingInventory)
  if (fromCur && fromCur.length > 0) {
    return { action: 'place', placement: fromCur[0] }
  }
  const fromClean = solveGravityMaze(level)
  if (!fromClean) return null

  const wrongTower = currentTowers.find(
    (t) =>
      !t.fixed &&
      !fromClean.some(
        (p) => p.kind === t.kind && p.x === t.x && p.y === t.y && p.rot === t.rot,
      ),
  )
  if (wrongTower) {
    return { action: 'remove', tower: wrongTower }
  }

  const missing = fromClean.find(
    (p) => !currentTowers.some((t) => !t.fixed && t.kind === p.kind && t.x === p.x && t.y === p.y && t.rot === p.rot),
  )
  const fallback = missing ?? fromClean[0]
  return fallback ? { action: 'place', placement: fallback } : null
}

export function getDailyLevelIndex(seed: number): number {
  const rng = mulberry32(seed)
  return Math.floor(rng() * GRAVITY_LEVELS.length)
}

export const GRAVITY_LEVELS: readonly GravityLevel[] = [
  // 1 — Kolay: İlk Köprü (Start2 -> Straight2 -> Goal drop!)
  {
    id: 1,
    name: 'İlk Köprü',
    difficulty: 'kolay',
    fixedTowers: [
      { id: 'S', kind: 'start2', x: 0, y: 1, rot: 0 }, // exits E at z=1
      { id: 'G', kind: 'goal', x: 2, y: 1, rot: 0 }, // catches TOP from z=1!
    ],
    inventory: ['straight2'],
  },
  // 2 — Kolay: Köşe Dönüşü
  {
    id: 2,
    name: 'Köşe Dönüşü',
    difficulty: 'kolay',
    fixedTowers: [
      { id: 'S', kind: 'start2', x: 0, y: 0, rot: 0 }, // exits E at z=1 -> (1,0)
      { id: 'G', kind: 'goal', x: 1, y: 2, rot: 0 }, // catches TOP at (1,2)
    ],
    inventory: ['turn2', 'straight2'],
  },
  // 3 — Kolay: İlk İniş
  {
    id: 3,
    name: 'İlk İniş',
    difficulty: 'kolay',
    fixedTowers: [
      { id: 'S', kind: 'start3', x: 0, y: 1, rot: 0 }, // exits E at z=2 -> (1,1)
      { id: 'G', kind: 'goal', x: 3, y: 1, rot: 0 }, // catches TOP from z=1 at (3,1)
    ],
    inventory: ['drop3', 'straight2'],
  },
  // 4 — Kolay: Sarmal Merdiven
  {
    id: 4,
    name: 'Sarmal Merdiven',
    difficulty: 'kolay',
    fixedTowers: [
      { id: 'S', kind: 'start3', x: 0, y: 0, rot: 0 }, // exits E z=2 -> (1,0)
      { id: 'G', kind: 'goal', x: 1, y: 3, rot: 1 }, // accepts N z=0 or TOP
    ],
    inventory: ['spiral3', 'straight2', 'funnel1'],
  },
  // 5 — Orta: Taban Hunisi
  {
    id: 5,
    name: 'Taban Hunisi',
    difficulty: 'orta',
    fixedTowers: [
      { id: 'S', kind: 'start2', x: 0, y: 0, rot: 0 }, // E z=1 -> (1,0)
      { id: 'G', kind: 'goal', x: 2, y: 2, rot: 0 }, // side W z=0 or TOP
    ],
    inventory: ['turn2', 'funnel1', 'turn2'],
  },
  // 6 — Orta: Zikzak Kuleler
  {
    id: 6,
    name: 'Zikzak Kuleler',
    difficulty: 'orta',
    fixedTowers: [
      { id: 'S', kind: 'start3', x: 0, y: 0, rot: 0 }, // E z=2 -> (1,0)
      { id: 'G', kind: 'goal', x: 3, y: 2, rot: 0 },
    ],
    inventory: ['spiral3', 'turn2', 'straight2', 'turn2'],
  },
  // 7 — Orta: İki Katlı Şelale
  {
    id: 7,
    name: 'İki Katlı Şelale',
    difficulty: 'orta',
    fixedTowers: [
      { id: 'S', kind: 'start3', x: 3, y: 0, rot: 1 }, // exits S z=2 -> (3,1)
      { id: 'G', kind: 'goal', x: 0, y: 2, rot: 1 }, // accepts N z=0 or TOP
    ],
    inventory: ['spiral3', 'straight2', 'drop3', 'turn2'],
  },
  // 8 — Orta: Yüksek Kule Geçidi
  {
    id: 8,
    name: 'Yüksek Kule Geçidi',
    difficulty: 'orta',
    fixedTowers: [
      { id: 'S', kind: 'start4', x: 0, y: 1, rot: 0 }, // exits E z=3 -> (1,1)
      { id: 'G', kind: 'goal', x: 3, y: 3, rot: 1 }, // accepts TOP or N at z=0
    ],
    inventory: ['tower4', 'turn2', 'straight2', 'funnel1'],
  },
  // 9 — Zor: Dört Köşe Turu
  {
    id: 9,
    name: 'Dört Köşe Turu',
    difficulty: 'zor',
    fixedTowers: [
      { id: 'S', kind: 'start3', x: 0, y: 0, rot: 0 }, // E z=2 -> (1,0)
      { id: 'F1', kind: 'straight2', x: 1, y: 2, rot: 0 }, // fixed bridge at (1,2)
      { id: 'G', kind: 'goal', x: 0, y: 3, rot: 1 }, // accepts TOP or N at z=0
    ],
    inventory: ['drop3', 'turn2', 'straight2', 'turn2', 'funnel1'],
  },
  // 10 — Zor: Çift Sarmal
  {
    id: 10,
    name: 'Çift Sarmal',
    difficulty: 'zor',
    fixedTowers: [
      { id: 'S', kind: 'start4', x: 0, y: 0, rot: 0 }, // E z=3 -> (1,0)
      { id: 'G', kind: 'goal', x: 1, y: 3, rot: 1 }, // accepts TOP or N at z=0
    ],
    inventory: ['tower4', 'spiral3', 'straight2', 'turn2', 'funnel1'],
  },
  // 11 — Zor: Katman Köprüsü
  {
    id: 11,
    name: 'Katman Köprüsü',
    difficulty: 'zor',
    fixedTowers: [
      { id: 'S', kind: 'start4', x: 0, y: 0, rot: 0 }, // E z=3 -> (1,0)
      { id: 'F1', kind: 'spiral3', x: 3, y: 0, rot: 0 }, // fixed spiral at (3,0): W z=1 -> S z=0
      { id: 'G', kind: 'goal', x: 1, y: 2, rot: 1 }, // accepts N z=0 or TOP
    ],
    inventory: ['tower4', 'straight2', 'turn2', 'straight2', 'turn2'],
  },
  // 12 — Zor: Büyük Labirent
  {
    id: 12,
    name: 'Büyük Labirent',
    difficulty: 'zor',
    fixedTowers: [
      { id: 'S', kind: 'start4', x: 0, y: 0, rot: 1 }, // S z=3 -> (0,1)
      { id: 'G', kind: 'goal', x: 3, y: 0, rot: 3 }, // accepts TOP or S at z=0
    ],
    inventory: ['tower4', 'turn2', 'drop3', 'turn2', 'straight2', 'funnel1'],
  },
]
