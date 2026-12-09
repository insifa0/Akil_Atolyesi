import { mulberry32, seededShuffle } from '../../core/daily'

export type PaintColorId = 'coral' | 'amber' | 'sky' | 'jade' | 'rose' | 'indigo'

export interface PaintSwatch {
  id: PaintColorId
  name: string
  hex: string
  stroke: string
  patternId: string
  symbol: string
}

export const PAINT_PALETTE: readonly PaintSwatch[] = [
  { id: 'coral', name: 'Mercan', hex: '#DB6858', stroke: '#7A271B', patternId: 'hb-pat-coral', symbol: '◆' },
  { id: 'amber', name: 'Kehribar', hex: '#E69F00', stroke: '#754F00', patternId: 'hb-pat-amber', symbol: '▲' },
  { id: 'sky', name: 'Gök', hex: '#56B4E9', stroke: '#19547A', patternId: 'hb-pat-sky', symbol: '■' },
  { id: 'jade', name: 'Yeşim', hex: '#009E73', stroke: '#004D38', patternId: 'hb-pat-jade', symbol: '★' },
  { id: 'rose', name: 'Gül', hex: '#CC79A7', stroke: '#6B2C50', patternId: 'hb-pat-rose', symbol: '✚' },
  { id: 'indigo', name: 'Çivit', hex: '#48639C', stroke: '#1F2F52', patternId: 'hb-pat-indigo', symbol: '●' },
]

export const SWATCH_MAP: Record<PaintColorId, PaintSwatch> = {
  coral: PAINT_PALETTE[0],
  amber: PAINT_PALETTE[1],
  sky: PAINT_PALETTE[2],
  jade: PAINT_PALETTE[3],
  rose: PAINT_PALETTE[4],
  indigo: PAINT_PALETTE[5],
}

export interface IllustrationRegion {
  id: string
  label: string
  /** SVG path `d` attribute in 240x200 viewBox */
  d: string
  /** Label / check indicator center point */
  cx: number
  cy: number
}

export interface VectorIllustration {
  id: string
  name: string
  regions: readonly IllustrationRegion[]
  /** Optional non-clickable decorative outline strokes */
  decorPaths?: readonly string[]
}

export const ILLUSTRATIONS: readonly VectorIllustration[] = [
  {
    id: 'yelkenli',
    name: 'Yelkenli',
    regions: [
      { id: 'sun', label: 'Güneş', d: 'M198 34 m-18 0 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0', cx: 198, cy: 34 },
      { id: 'flag', label: 'Flama', d: 'M116 18 L150 26 L116 34 Z', cx: 128, cy: 26 },
      { id: 'mainSail', label: 'Ana Yelken', d: 'M114 36 L114 128 L42 128 Z', cx: 88, cy: 100 },
      { id: 'jibSail', label: 'Ön Yelken', d: 'M122 44 L182 128 L122 128 Z', cx: 144, cy: 102 },
      { id: 'cabin', label: 'Kamara', d: 'M82 128 L152 128 L146 144 L88 144 Z', cx: 117, cy: 136 },
      { id: 'hull', label: 'Gövde', d: 'M36 144 L204 144 L182 174 L58 174 Z', cx: 120, cy: 159 },
      { id: 'wave', label: 'Dalga', d: 'M14 176 Q46 164 78 176 T142 176 T206 176 L226 176 L226 194 L14 194 Z', cx: 120, cy: 185 },
    ],
    decorPaths: ['M118 18 L118 144'],
  },
  {
    id: 'baykus',
    name: 'Baykuş',
    regions: [
      { id: 'leftEar', label: 'Sol Kulak', d: 'M72 56 L58 24 L94 42 Z', cx: 74, cy: 40 },
      { id: 'rightEar', label: 'Sağ Kulak', d: 'M168 56 L182 24 L146 42 Z', cx: 166, cy: 40 },
      { id: 'head', label: 'Baş', d: 'M70 52 Q120 30 170 52 L176 94 L64 94 Z', cx: 120, cy: 66 },
      { id: 'leftWing', label: 'Sol Kanat', d: 'M64 94 C34 108, 36 150, 68 164 L78 112 Z', cx: 56, cy: 130 },
      { id: 'rightWing', label: 'Sağ Kanat', d: 'M176 94 C206 108, 204 150, 172 164 L162 112 Z', cx: 184, cy: 130 },
      { id: 'belly', label: 'Karın', d: 'M78 94 L162 94 L170 166 Q120 180 70 166 Z', cx: 120, cy: 136 },
      { id: 'beak', label: 'Gaga', d: 'M110 80 L130 80 L120 100 Z', cx: 120, cy: 87 },
      { id: 'branch', label: 'Dal', d: 'M24 172 L216 164 L216 180 L24 188 Z', cx: 120, cy: 176 },
    ],
    decorPaths: [
      'M98 70 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0',
      'M142 70 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0',
    ],
  },
  {
    id: 'fener',
    name: 'Deniz Feneri',
    regions: [
      { id: 'dome', label: 'Kubbe', d: 'M94 46 Q120 16 146 46 Z', cx: 120, cy: 36 },
      { id: 'lantern', label: 'Fener Odası', d: 'M98 46 L142 46 L142 74 L98 74 Z', cx: 120, cy: 60 },
      { id: 'beam', label: 'Işık Hüzmesi', d: 'M144 50 L226 30 L226 84 L144 70 Z', cx: 186, cy: 58 },
      { id: 'topBand', label: 'Üst Kuşak', d: 'M96 74 L144 74 L148 104 L92 104 Z', cx: 120, cy: 89 },
      { id: 'midBand', label: 'Orta Kuşak', d: 'M92 104 L148 104 L154 134 L86 134 Z', cx: 120, cy: 119 },
      { id: 'botBand', label: 'Alt Kuşak', d: 'M86 134 L154 134 L160 166 L80 166 Z', cx: 102, cy: 150 },
      { id: 'door', label: 'Kapı', d: 'M110 166 L110 144 A10 10 0 0 1 130 144 L130 166 Z', cx: 120, cy: 154 },
      { id: 'rock', label: 'Kaya Tabanı', d: 'M26 190 L52 166 L188 166 L216 190 Z', cx: 120, cy: 180 },
    ],
  },
  {
    id: 'roket',
    name: 'Roket',
    regions: [
      { id: 'nose', label: 'Burun', d: 'M120 16 Q146 40 150 66 L90 66 Q94 40 120 16 Z', cx: 120, cy: 46 },
      { id: 'upperHull', label: 'Üst Gövde', d: 'M90 66 L150 66 L152 114 L88 114 Z', cx: 100, cy: 88 },
      { id: 'window', label: 'Pencere', d: 'M120 90 m-16 0 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0', cx: 120, cy: 90 },
      { id: 'lowerHull', label: 'Alt Gövde', d: 'M88 114 L152 114 L146 150 L94 150 Z', cx: 120, cy: 132 },
      { id: 'leftFin', label: 'Sol Kanatçık', d: 'M88 116 L50 154 L86 150 Z', cx: 74, cy: 140 },
      { id: 'rightFin', label: 'Sağ Kanatçık', d: 'M152 116 L190 154 L154 150 Z', cx: 166, cy: 140 },
      { id: 'flame', label: 'Alev', d: 'M98 150 L142 150 L120 190 Z', cx: 120, cy: 166 },
    ],
  },
  {
    id: 'bahce_evi',
    name: 'Bahçe Evi',
    regions: [
      { id: 'sun', label: 'Güneş', d: 'M42 38 m-17 0 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0', cx: 42, cy: 38 },
      { id: 'chimney', label: 'Baca', d: 'M154 28 L174 28 L174 74 L154 74 Z', cx: 164, cy: 48 },
      { id: 'roof', label: 'Çatı', d: 'M46 92 L120 34 L194 92 Z', cx: 120, cy: 68 },
      { id: 'wall', label: 'Duvar', d: 'M60 92 L180 92 L180 174 L60 174 Z', cx: 120, cy: 108 },
      { id: 'leftWin', label: 'Sol Pencere', d: 'M72 108 L100 108 L100 136 L72 136 Z', cx: 86, cy: 122 },
      { id: 'rightWin', label: 'Sağ Pencere', d: 'M140 108 L168 108 L168 136 L140 136 Z', cx: 154, cy: 122 },
      { id: 'door', label: 'Kapı', d: 'M106 130 L134 130 L134 174 L106 174 Z', cx: 120, cy: 152 },
      { id: 'bush', label: 'Bahçe Çalısı', d: 'M18 174 C18 152, 46 148, 56 164 C66 156, 82 174, 82 174 L18 174 Z M158 174 C166 154, 198 148, 220 174 Z', cx: 192, cy: 164 },
    ],
  },
  {
    id: 'kelebek',
    name: 'Geometrik Kelebek',
    regions: [
      { id: 'ulWing', label: 'Sol Üst Kanat', d: 'M112 88 L30 30 L26 98 L108 106 Z', cx: 64, cy: 76 },
      { id: 'urWing', label: 'Sağ Üst Kanat', d: 'M128 88 L210 30 L214 98 L132 106 Z', cx: 176, cy: 76 },
      { id: 'llWing', label: 'Sol Alt Kanat', d: 'M108 108 L40 118 L58 174 L112 138 Z', cx: 74, cy: 140 },
      { id: 'lrWing', label: 'Sağ Alt Kanat', d: 'M132 108 L200 118 L182 174 L128 138 Z', cx: 166, cy: 140 },
      { id: 'leftSpot', label: 'Sol Benek', d: 'M66 72 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', cx: 66, cy: 72 },
      { id: 'rightSpot', label: 'Sağ Benek', d: 'M174 72 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', cx: 174, cy: 72 },
      { id: 'body', label: 'Gövde', d: 'M112 52 Q120 42 128 52 L128 158 Q120 168 112 158 Z', cx: 120, cy: 106 },
    ],
    decorPaths: ['M116 48 Q104 24 92 26', 'M124 48 Q136 24 148 26'],
  },
  {
    id: 'kale',
    name: 'Kale',
    regions: [
      { id: 'leftRoof', label: 'Sol Kule Çatısı', d: 'M32 68 L58 26 L84 68 Z', cx: 58, cy: 52 },
      { id: 'rightRoof', label: 'Sağ Kule Çatısı', d: 'M156 68 L182 26 L208 68 Z', cx: 182, cy: 52 },
      { id: 'leftTower', label: 'Sol Kule', d: 'M38 68 L78 68 L78 180 L38 180 Z', cx: 58, cy: 124 },
      { id: 'rightTower', label: 'Sağ Kule', d: 'M162 68 L202 68 L202 180 L162 180 Z', cx: 182, cy: 124 },
      { id: 'mainWall', label: 'Orta Sur', d: 'M78 88 L94 88 L94 100 L112 100 L112 88 L128 88 L128 100 L146 100 L146 88 L162 88 L162 180 L78 180 Z', cx: 120, cy: 118 },
      { id: 'gate', label: 'Kale Kapısı', d: 'M100 180 L100 140 A20 20 0 0 1 140 140 L140 180 Z', cx: 120, cy: 158 },
      { id: 'banner', label: 'Bayrak', d: 'M120 26 L152 36 L120 46 Z', cx: 132, cy: 36 },
      { id: 'crest', label: 'Arma', d: 'M108 106 L132 106 L120 124 Z', cx: 120, cy: 112 },
    ],
    decorPaths: ['M120 26 L120 88'],
  },
  {
    id: 'balon',
    name: 'Sıcak Hava Balonu',
    regions: [
      { id: 'crown', label: 'Tepe', d: 'M72 48 Q120 10 168 48 Z', cx: 120, cy: 34 },
      { id: 'leftPanel', label: 'Sol Dilim', d: 'M72 48 C48 80, 62 114, 94 126 L104 48 Z', cx: 78, cy: 84 },
      { id: 'centerPanel', label: 'Orta Dilim', d: 'M104 48 L136 48 L132 126 L108 126 Z', cx: 120, cy: 84 },
      { id: 'rightPanel', label: 'Sağ Dilim', d: 'M136 48 L168 48 C192 80, 178 114, 146 126 Z', cx: 162, cy: 84 },
      { id: 'lowerBand', label: 'Alt Şerit', d: 'M94 126 L146 126 L138 144 L102 144 Z', cx: 120, cy: 135 },
      { id: 'basket', label: 'Sepet', d: 'M102 158 L138 158 L134 186 L106 186 Z', cx: 120, cy: 172 },
      { id: 'cloud', label: 'Bulut', d: 'M18 142 C10 142, 10 126, 22 126 C26 112, 46 112, 52 124 C66 124, 68 142, 56 142 Z', cx: 38, cy: 132 },
    ],
    decorPaths: ['M106 144 L106 158', 'M134 144 L134 158'],
  },
]

export interface ColoringRound {
  roundIndex: number
  illustration: VectorIllustration
  targetColors: Record<string, PaintColorId>
}

export function generateColoringRound(baseSeed: number, roundIndex: number): ColoringRound {
  const rng = mulberry32((baseSeed ^ Math.imul(roundIndex + 43, 2654435761)) >>> 0)
  const order = seededShuffle(ILLUSTRATIONS, rng)
  const illustration = order[roundIndex % order.length]
  const paletteIds = PAINT_PALETTE.map((p) => p.id)
  const shuffledColors = seededShuffle(paletteIds, rng)

  const targetColors: Record<string, PaintColorId> = {}
  let prevColor: PaintColorId | null = null

  illustration.regions.forEach((region, idx) => {
    let pick = shuffledColors[idx % shuffledColors.length]
    if (pick === prevColor) {
      pick = shuffledColors[(idx + 1) % shuffledColors.length]
    }
    targetColors[region.id] = pick
    prevColor = pick
  })

  return {
    roundIndex,
    illustration,
    targetColors,
  }
}

export interface ColoringEvaluation {
  correct: number
  total: number
  accuracyPct: number
  points: number
  regionResults: Record<string, boolean>
}

export function evaluateColoring(
  target: Record<string, PaintColorId>,
  attempt: Record<string, PaintColorId | undefined>,
): ColoringEvaluation {
  const keys = Object.keys(target)
  let correct = 0
  const regionResults: Record<string, boolean> = {}
  for (const k of keys) {
    const ok = attempt[k] === target[k]
    regionResults[k] = ok
    if (ok) correct++
  }
  const total = keys.length
  const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0
  const perfectBonus = correct === total ? 35 : 0
  const points = correct * 15 + perfectBonus
  return { correct, total, accuracyPct, points, regionResults }
}
