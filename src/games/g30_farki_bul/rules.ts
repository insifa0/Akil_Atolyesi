import { mulberry32, seededShuffle } from '../../core/daily'

export const SCENE_W = 360
export const SCENE_H = 210
export const DIFFERENCES_PER_SCENE = 5

export type PropKind =
  | 'sun'
  | 'moon'
  | 'cloud'
  | 'mountain'
  | 'pine'
  | 'house'
  | 'boat'
  | 'lighthouse'
  | 'bird'
  | 'star'
  | 'tent'
  | 'campfire'
  | 'lamp'
  | 'book'
  | 'cup'
  | 'clock'
  | 'cactus'
  | 'flower'
  | 'balloon'
  | 'windmill'
  | 'fish'
  | 'submarine'
  | 'starfish'
  | 'chest'
  | 'cat'
  | 'globe'
  | 'trainCar'
  | 'flag'
  | 'lantern'
  | 'butterfly'
  | 'pot'
  | 'bubble'

export interface SceneProp {
  id: string
  kind: PropKind
  x: number
  y: number
  scale?: number
  color: string
  accent?: string
  flipX?: boolean
}

export type DifferenceKind = 'color' | 'missing' | 'extra' | 'scale' | 'shift' | 'flip'

export interface DifferenceTemplate {
  id: string
  targetPropId: string
  kind: DifferenceKind
  label: string
  newColor?: string
  newScale?: number
  dx?: number
  dy?: number
  extraProp?: SceneProp
}

export interface SceneTemplate {
  id: string
  name: string
  skyTop: string
  skyBottom: string
  groundColor: string
  horizonY: number
  props: readonly SceneProp[]
  candidateDiffs: readonly DifferenceTemplate[]
}

export interface ActiveDifference {
  id: string
  kind: DifferenceKind
  label: string
  x: number
  y: number
  radius: number
  template: DifferenceTemplate
}

export interface SpotPuzzle {
  sceneIndex: number
  scene: SceneTemplate
  topProps: SceneProp[]
  bottomProps: SceneProp[]
  differences: ActiveDifference[]
}

export const SCENES: readonly SceneTemplate[] = [
  {
    id: 'liman_kasabasi',
    name: 'Liman Kasabası',
    skyTop: '#CBE6F5',
    skyBottom: '#F5E8CE',
    groundColor: '#3A7CA5',
    horizonY: 132,
    props: [
      { id: 'sun', kind: 'sun', x: 52, y: 42, scale: 1, color: '#E69F00', accent: '#FFF2B2' },
      { id: 'cloud1', kind: 'cloud', x: 148, y: 42, scale: 1.05, color: '#FFFFFF', accent: '#D9E5EC' },
      { id: 'cloud2', kind: 'cloud', x: 268, y: 36, scale: 0.85, color: '#FFFFFF', accent: '#D9E5EC' },
      { id: 'bird1', kind: 'bird', x: 196, y: 72, scale: 0.9, color: '#193D46' },
      { id: 'lighthouse', kind: 'lighthouse', x: 312, y: 112, scale: 1.15, color: '#DB6858', accent: '#FAF3E4' },
      { id: 'house1', kind: 'house', x: 64, y: 122, scale: 0.95, color: '#F3E8D0', accent: '#DB6858' },
      { id: 'house2', kind: 'house', x: 124, y: 124, scale: 0.82, color: '#E6D6B8', accent: '#009E73' },
      { id: 'pine1', kind: 'pine', x: 24, y: 126, scale: 0.9, color: '#009E73', accent: '#005A40' },
      { id: 'boat1', kind: 'boat', x: 140, y: 174, scale: 1.05, color: '#DB6858', accent: '#FAF3E4' },
      { id: 'boat2', kind: 'boat', x: 256, y: 168, scale: 0.85, color: '#E69F00', accent: '#56B4E9', flipX: true },
      { id: 'flag1', kind: 'flag', x: 212, y: 118, scale: 0.9, color: '#CC79A7', accent: '#5B4021' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'house1', kind: 'color', label: 'Ev duvar rengi', newColor: '#56B4E9' },
      { id: 'd2', targetPropId: 'boat2', kind: 'flip', label: 'Yelkenli yönü' },
      { id: 'd3', targetPropId: 'bird1', kind: 'missing', label: 'Eksik martı' },
      { id: 'd4', targetPropId: 'sun', kind: 'scale', label: 'Güneş boyutu', newScale: 0.62 },
      { id: 'd5', targetPropId: 'cloud2', kind: 'shift', label: 'Bulut konumu', dx: -26, dy: 10 },
      { id: 'd6', targetPropId: 'extra_fish', kind: 'extra', label: 'Ekstra balık', extraProp: { id: 'extra_fish', kind: 'fish', x: 62, y: 184, scale: 0.9, color: '#E69F00', accent: '#754F00' } },
    ],
  },
  {
    id: 'yildizli_kamp',
    name: 'Yıldızlı Kamp',
    skyTop: '#14293B',
    skyBottom: '#2B5468',
    groundColor: '#2E6A4E',
    horizonY: 138,
    props: [
      { id: 'moon', kind: 'moon', x: 304, y: 40, scale: 1.05, color: '#F7D774', accent: '#B89432' },
      { id: 'star1', kind: 'star', x: 52, y: 34, scale: 0.85, color: '#F7D774' },
      { id: 'star2', kind: 'star', x: 146, y: 28, scale: 0.72, color: '#F7D774' },
      { id: 'star3', kind: 'star', x: 224, y: 46, scale: 0.9, color: '#F7D774' },
      { id: 'mtn1', kind: 'mountain', x: 96, y: 120, scale: 1.25, color: '#395A6B', accent: '#D8E7EF' },
      { id: 'mtn2', kind: 'mountain', x: 248, y: 122, scale: 1.15, color: '#2F4D5D', accent: '#D8E7EF' },
      { id: 'pine1', kind: 'pine', x: 40, y: 148, scale: 1.05, color: '#009E73', accent: '#004D38' },
      { id: 'pine2', kind: 'pine', x: 318, y: 150, scale: 1.0, color: '#009E73', accent: '#004D38' },
      { id: 'tent', kind: 'tent', x: 130, y: 162, scale: 1.15, color: '#DB6858', accent: '#7A271B' },
      { id: 'fire', kind: 'campfire', x: 218, y: 174, scale: 1.0, color: '#E69F00', accent: '#DB6858' },
      { id: 'lantern', kind: 'lantern', x: 274, y: 166, scale: 0.9, color: '#56B4E9', accent: '#19547A' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'tent', kind: 'color', label: 'Çadır rengi', newColor: '#E69F00' },
      { id: 'd2', targetPropId: 'star2', kind: 'missing', label: 'Eksik yıldız' },
      { id: 'd3', targetPropId: 'lantern', kind: 'shift', label: 'Fener konumu', dx: 24, dy: -8 },
      { id: 'd4', targetPropId: 'moon', kind: 'flip', label: 'Ay yönü' },
      { id: 'd5', targetPropId: 'pine1', kind: 'scale', label: 'Çam boyutu', newScale: 0.65 },
      { id: 'd6', targetPropId: 'extra_cat', kind: 'extra', label: 'Ekstra kedi', extraProp: { id: 'extra_cat', kind: 'cat', x: 76, y: 178, scale: 0.85, color: '#F3E8D0', accent: '#5B4021' } },
    ],
  },
  {
    id: 'atolye_masasi',
    name: 'Atölye Masası',
    skyTop: '#EDE0C8',
    skyBottom: '#DFCAA8',
    groundColor: '#8F6B3E',
    horizonY: 146,
    props: [
      { id: 'clock', kind: 'clock', x: 180, y: 54, scale: 1.1, color: '#FAF3E4', accent: '#193D46' },
      { id: 'flag', kind: 'flag', x: 64, y: 56, scale: 1.0, color: '#56B4E9', accent: '#19547A' },
      { id: 'star', kind: 'star', x: 298, y: 52, scale: 0.9, color: '#E69F00' },
      { id: 'lamp', kind: 'lamp', x: 58, y: 144, scale: 1.15, color: '#009E73', accent: '#004D38' },
      { id: 'book1', kind: 'book', x: 132, y: 158, scale: 1.0, color: '#DB6858', accent: '#7A271B' },
      { id: 'book2', kind: 'book', x: 178, y: 162, scale: 0.9, color: '#56B4E9', accent: '#19547A' },
      { id: 'cup', kind: 'cup', x: 238, y: 162, scale: 1.0, color: '#CC79A7', accent: '#6B2C50' },
      { id: 'cactus', kind: 'cactus', x: 306, y: 148, scale: 1.05, color: '#009E73', accent: '#DB6858' },
      { id: 'globe', kind: 'globe', x: 112, y: 102, scale: 0.85, color: '#56B4E9', accent: '#5B4021' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'cup', kind: 'color', label: 'Fincan rengi', newColor: '#E69F00' },
      { id: 'd2', targetPropId: 'lamp', kind: 'flip', label: 'Lamba yönü' },
      { id: 'd3', targetPropId: 'star', kind: 'missing', label: 'Eksik duvar yıldızı' },
      { id: 'd4', targetPropId: 'cactus', kind: 'scale', label: 'Kaktüs boyutu', newScale: 0.65 },
      { id: 'd5', targetPropId: 'book2', kind: 'shift', label: 'Kitap konumu', dx: 18, dy: -16 },
      { id: 'd6', targetPropId: 'extra_flower', kind: 'extra', label: 'Ekstra çiçek', extraProp: { id: 'extra_flower', kind: 'flower', x: 256, y: 106, scale: 0.95, color: '#DB6858', accent: '#E69F00' } },
    ],
  },
  {
    id: 'botanik_sera',
    name: 'Botanik Sera',
    skyTop: '#D9F0EA',
    skyBottom: '#F2F6E4',
    groundColor: '#C5A274',
    horizonY: 144,
    props: [
      { id: 'sun', kind: 'sun', x: 306, y: 42, scale: 0.95, color: '#E69F00', accent: '#FFF2B2' },
      { id: 'lantern1', kind: 'lantern', x: 108, y: 48, scale: 0.9, color: '#CC79A7', accent: '#6B2C50' },
      { id: 'lantern2', kind: 'lantern', x: 214, y: 48, scale: 0.9, color: '#56B4E9', accent: '#19547A' },
      { id: 'bf1', kind: 'butterfly', x: 162, y: 92, scale: 1.0, color: '#E69F00', accent: '#754F00' },
      { id: 'pot1', kind: 'pot', x: 56, y: 158, scale: 1.05, color: '#DB6858', accent: '#009E73' },
      { id: 'flower1', kind: 'flower', x: 128, y: 150, scale: 1.1, color: '#CC79A7', accent: '#E69F00' },
      { id: 'cactus1', kind: 'cactus', x: 204, y: 154, scale: 1.0, color: '#009E73', accent: '#DB6858' },
      { id: 'flower2', kind: 'flower', x: 274, y: 154, scale: 0.95, color: '#56B4E9', accent: '#FFF2B2' },
      { id: 'cat', kind: 'cat', x: 324, y: 174, scale: 0.85, color: '#E69F00', accent: '#754F00' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'pot1', kind: 'color', label: 'Saksı rengi', newColor: '#56B4E9' },
      { id: 'd2', targetPropId: 'bf1', kind: 'shift', label: 'Kelebek konumu', dx: 28, dy: -14 },
      { id: 'd3', targetPropId: 'lantern1', kind: 'missing', label: 'Eksik sera feneri' },
      { id: 'd4', targetPropId: 'flower1', kind: 'scale', label: 'Çiçek boyutu', newScale: 0.64 },
      { id: 'd5', targetPropId: 'cat', kind: 'flip', label: 'Kedi yönü' },
      { id: 'd6', targetPropId: 'extra_cup', kind: 'extra', label: 'Ekstra sulama kabı', extraProp: { id: 'extra_cup', kind: 'cup', x: 166, y: 180, scale: 0.85, color: '#009E73', accent: '#004D38' } },
    ],
  },
  {
    id: 'dag_treni',
    name: 'Dağ Treni',
    skyTop: '#BFDFF0',
    skyBottom: '#EFE5D1',
    groundColor: '#6C9A63',
    horizonY: 136,
    props: [
      { id: 'sun', kind: 'sun', x: 306, y: 40, scale: 0.95, color: '#E69F00', accent: '#FFF2B2' },
      { id: 'cloud1', kind: 'cloud', x: 86, y: 40, scale: 1.0, color: '#FFFFFF', accent: '#D9E5EC' },
      { id: 'mtn1', kind: 'mountain', x: 136, y: 112, scale: 1.3, color: '#6E8291', accent: '#FFFFFF' },
      { id: 'mtn2', kind: 'mountain', x: 256, y: 116, scale: 1.15, color: '#586E7D', accent: '#FFFFFF' },
      { id: 'pine1', kind: 'pine', x: 32, y: 134, scale: 0.95, color: '#009E73', accent: '#004D38' },
      { id: 'pine2', kind: 'pine', x: 324, y: 138, scale: 0.9, color: '#009E73', accent: '#004D38' },
      { id: 'car1', kind: 'trainCar', x: 102, y: 164, scale: 1.0, color: '#DB6858', accent: '#193D46' },
      { id: 'car2', kind: 'trainCar', x: 184, y: 164, scale: 1.0, color: '#56B4E9', accent: '#193D46' },
      { id: 'car3', kind: 'trainCar', x: 266, y: 164, scale: 1.0, color: '#E69F00', accent: '#193D46' },
      { id: 'bird1', kind: 'bird', x: 204, y: 54, scale: 0.9, color: '#193D46' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'car2', kind: 'color', label: 'Orta vagon rengi', newColor: '#CC79A7' },
      { id: 'd2', targetPropId: 'bird1', kind: 'missing', label: 'Eksik kuş' },
      { id: 'd3', targetPropId: 'cloud1', kind: 'shift', label: 'Bulut konumu', dx: 30, dy: 10 },
      { id: 'd4', targetPropId: 'pine1', kind: 'scale', label: 'Ağaç boyutu', newScale: 1.38 },
      { id: 'd5', targetPropId: 'car3', kind: 'color', label: 'Arka vagon rengi', newColor: '#009E73' },
      { id: 'd6', targetPropId: 'extra_flag', kind: 'extra', label: 'Ekstra işaret bayrağı', extraProp: { id: 'extra_flag', kind: 'flag', x: 54, y: 158, scale: 0.9, color: '#DB6858', accent: '#5B4021' } },
    ],
  },
  {
    id: 'mercan_resifi',
    name: 'Mercan Resifi',
    skyTop: '#246B84',
    skyBottom: '#17485C',
    groundColor: '#C9A875',
    horizonY: 162,
    props: [
      { id: 'sub', kind: 'submarine', x: 120, y: 74, scale: 1.15, color: '#E69F00', accent: '#754F00' },
      { id: 'bub1', kind: 'bubble', x: 64, y: 44, scale: 0.9, color: '#9ED7F7' },
      { id: 'bub2', kind: 'bubble', x: 214, y: 42, scale: 1.0, color: '#9ED7F7' },
      { id: 'fish1', kind: 'fish', x: 274, y: 66, scale: 1.0, color: '#DB6858', accent: '#7A271B' },
      { id: 'fish2', kind: 'fish', x: 236, y: 118, scale: 0.85, color: '#CC79A7', accent: '#6B2C50', flipX: true },
      { id: 'fish3', kind: 'fish', x: 64, y: 126, scale: 0.9, color: '#56B4E9', accent: '#19547A' },
      { id: 'chest', kind: 'chest', x: 156, y: 170, scale: 1.05, color: '#8F5B2B', accent: '#E69F00' },
      { id: 'star1', kind: 'starfish', x: 68, y: 180, scale: 0.95, color: '#DB6858', accent: '#7A271B' },
      { id: 'star2', kind: 'starfish', x: 294, y: 176, scale: 0.88, color: '#009E73', accent: '#004D38' },
      { id: 'plant', kind: 'cactus', x: 326, y: 150, scale: 0.9, color: '#009E73', accent: '#004D38' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'fish1', kind: 'flip', label: 'Mercan balığı yönü' },
      { id: 'd2', targetPropId: 'sub', kind: 'color', label: 'Denizaltı rengi', newColor: '#DB6858' },
      { id: 'd3', targetPropId: 'bub2', kind: 'missing', label: 'Eksik baloncuk' },
      { id: 'd4', targetPropId: 'star1', kind: 'scale', label: 'Denizyıldızı boyutu', newScale: 0.6 },
      { id: 'd5', targetPropId: 'fish3', kind: 'shift', label: 'Mavi balık konumu', dx: 24, dy: -16 },
      { id: 'd6', targetPropId: 'extra_star', kind: 'extra', label: 'Ekstra denizyıldızı', extraProp: { id: 'extra_star', kind: 'starfish', x: 230, y: 182, scale: 0.8, color: '#E69F00', accent: '#754F00' } },
    ],
  },
  {
    id: 'kutuphane_kosesi',
    name: 'Kütüphane Köşesi',
    skyTop: '#244A54',
    skyBottom: '#19363E',
    groundColor: '#7A5432',
    horizonY: 154,
    props: [
      { id: 'clock', kind: 'clock', x: 68, y: 54, scale: 1.0, color: '#FAF3E4', accent: '#5B4021' },
      { id: 'moon', kind: 'moon', x: 180, y: 52, scale: 0.95, color: '#F7D774', accent: '#B89432' },
      { id: 'lantern', kind: 'lantern', x: 294, y: 52, scale: 0.95, color: '#E69F00', accent: '#754F00' },
      { id: 'book1', kind: 'book', x: 64, y: 122, scale: 0.95, color: '#DB6858', accent: '#7A271B' },
      { id: 'book2', kind: 'book', x: 112, y: 122, scale: 0.95, color: '#009E73', accent: '#004D38' },
      { id: 'globe', kind: 'globe', x: 242, y: 122, scale: 1.0, color: '#56B4E9', accent: '#CBA675' },
      { id: 'lamp', kind: 'lamp', x: 312, y: 148, scale: 1.15, color: '#CC79A7', accent: '#6B2C50' },
      { id: 'cat', kind: 'cat', x: 176, y: 168, scale: 1.05, color: '#F3E8D0', accent: '#5B4021' },
      { id: 'cup', kind: 'cup', x: 86, y: 174, scale: 0.9, color: '#56B4E9', accent: '#19547A' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'book2', kind: 'color', label: 'Kitap rengi', newColor: '#E69F00' },
      { id: 'd2', targetPropId: 'cat', kind: 'flip', label: 'Kedi yönü' },
      { id: 'd3', targetPropId: 'lantern', kind: 'missing', label: 'Eksik tavan lambası' },
      { id: 'd4', targetPropId: 'globe', kind: 'scale', label: 'Küre boyutu', newScale: 0.65 },
      { id: 'd5', targetPropId: 'cup', kind: 'shift', label: 'Fincan konumu', dx: 28, dy: 0 },
      { id: 'd6', targetPropId: 'extra_pot', kind: 'extra', label: 'Ekstra saksı', extraProp: { id: 'extra_pot', kind: 'pot', x: 256, y: 176, scale: 0.85, color: '#DB6858', accent: '#009E73' } },
    ],
  },
  {
    id: 'gokyuzu_festivali',
    name: 'Gökyüzü Festivali',
    skyTop: '#A4D8F0',
    skyBottom: '#F7E7C6',
    groundColor: '#5EA36D',
    horizonY: 148,
    props: [
      { id: 'bal1', kind: 'balloon', x: 66, y: 60, scale: 1.05, color: '#DB6858', accent: '#E69F00' },
      { id: 'bal2', kind: 'balloon', x: 184, y: 48, scale: 1.15, color: '#56B4E9', accent: '#FAF3E4' },
      { id: 'bal3', kind: 'balloon', x: 296, y: 66, scale: 0.92, color: '#CC79A7', accent: '#E69F00' },
      { id: 'cloud', kind: 'cloud', x: 124, y: 92, scale: 0.85, color: '#FFFFFF', accent: '#D9E5EC' },
      { id: 'bird', kind: 'bird', x: 244, y: 92, scale: 0.9, color: '#193D46' },
      { id: 'mill', kind: 'windmill', x: 76, y: 152, scale: 1.05, color: '#FAF3E4', accent: '#DB6858' },
      { id: 'tent', kind: 'tent', x: 204, y: 162, scale: 1.0, color: '#E69F00', accent: '#754F00' },
      { id: 'flag', kind: 'flag', x: 284, y: 154, scale: 0.95, color: '#009E73', accent: '#5B4021' },
      { id: 'flower', kind: 'flower', x: 138, y: 178, scale: 0.9, color: '#DB6858', accent: '#FFF2B2' },
    ],
    candidateDiffs: [
      { id: 'd1', targetPropId: 'bal1', kind: 'color', label: 'Sol balon rengi', newColor: '#009E73' },
      { id: 'd2', targetPropId: 'bal3', kind: 'shift', label: 'Sağ balon yüksekliği', dx: 0, dy: -22 },
      { id: 'd3', targetPropId: 'bird', kind: 'missing', label: 'Eksik kuş' },
      { id: 'd4', targetPropId: 'tent', kind: 'scale', label: 'Festival çadırı boyutu', newScale: 0.65 },
      { id: 'd5', targetPropId: 'flag', kind: 'flip', label: 'Bayrak yönü' },
      { id: 'd6', targetPropId: 'extra_flower', kind: 'extra', label: 'Ekstra çiçek', extraProp: { id: 'extra_flower', kind: 'flower', x: 318, y: 180, scale: 0.88, color: '#CC79A7', accent: '#E69F00' } },
    ],
  },
]

export function generateSpotPuzzle(baseSeed: number, sceneIndex: number): SpotPuzzle {
  const orderRng = mulberry32(baseSeed >>> 0)
  const sceneOrder = seededShuffle(SCENES, orderRng)
  const scene = sceneOrder[sceneIndex % sceneOrder.length]
  const diffRng = mulberry32((baseSeed ^ Math.imul(sceneIndex + 71, 2246822519)) >>> 0)
  const chosenDiffs = seededShuffle(scene.candidateDiffs, diffRng).slice(0, DIFFERENCES_PER_SCENE)

  const topProps: SceneProp[] = scene.props.map((p) => ({ ...p }))
  const bottomProps: SceneProp[] = scene.props.map((p) => ({ ...p }))
  const differences: ActiveDifference[] = []

  for (const diff of chosenDiffs) {
    if (diff.kind === 'extra' && diff.extraProp) {
      bottomProps.push({ ...diff.extraProp })
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: diff.extraProp.x,
        y: diff.extraProp.y,
        radius: 24,
        template: diff,
      })
      continue
    }

    const idx = bottomProps.findIndex((p) => p.id === diff.targetPropId)
    if (idx === -1) continue
    const orig = bottomProps[idx]

    if (diff.kind === 'missing') {
      bottomProps.splice(idx, 1)
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: orig.x,
        y: orig.y,
        radius: 24,
        template: diff,
      })
    } else if (diff.kind === 'color' && diff.newColor) {
      bottomProps[idx] = { ...orig, color: diff.newColor }
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: orig.x,
        y: orig.y,
        radius: 25,
        template: diff,
      })
    } else if (diff.kind === 'scale' && diff.newScale !== undefined) {
      bottomProps[idx] = { ...orig, scale: diff.newScale }
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: orig.x,
        y: orig.y,
        radius: 25,
        template: diff,
      })
    } else if (diff.kind === 'flip') {
      bottomProps[idx] = { ...orig, flipX: !orig.flipX }
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: orig.x,
        y: orig.y,
        radius: 25,
        template: diff,
      })
    } else if (diff.kind === 'shift') {
      const dx = diff.dx ?? 20
      const dy = diff.dy ?? 0
      bottomProps[idx] = { ...orig, x: orig.x + dx, y: orig.y + dy }
      differences.push({
        id: diff.id,
        kind: diff.kind,
        label: diff.label,
        x: orig.x + dx * 0.5,
        y: orig.y + dy * 0.5,
        radius: Math.max(26, Math.hypot(dx, dy) * 0.65 + 12),
        template: diff,
      })
    }
  }

  return {
    sceneIndex,
    scene,
    topProps,
    bottomProps,
    differences,
  }
}

export type SpotTapOutcome =
  | { status: 'found'; diff: ActiveDifference }
  | { status: 'already_found'; diff: ActiveDifference }
  | { status: 'miss' }

export function checkSpotTap(
  x: number,
  y: number,
  differences: readonly ActiveDifference[],
  foundIds: ReadonlySet<string>,
): SpotTapOutcome {
  // Overlapping hit areas: prefer the nearest *unfound* difference, so a found
  // difference never shadows a neighbouring one (e.g. pine1 / extra_flag).
  let nearestUnfound: { diff: ActiveDifference; dist: number } | null = null
  let nearestFound: { diff: ActiveDifference; dist: number } | null = null
  for (const diff of differences) {
    const dist = Math.hypot(x - diff.x, y - diff.y)
    if (dist > diff.radius) continue
    if (foundIds.has(diff.id)) {
      if (!nearestFound || dist < nearestFound.dist) nearestFound = { diff, dist }
    } else if (!nearestUnfound || dist < nearestUnfound.dist) {
      nearestUnfound = { diff, dist }
    }
  }
  if (nearestUnfound) return { status: 'found', diff: nearestUnfound.diff }
  if (nearestFound) return { status: 'already_found', diff: nearestFound.diff }
  return { status: 'miss' }
}

export function clampPan(
  panX: number,
  panY: number,
  zoom: number,
): { panX: number; panY: number } {
  if (zoom <= 1) return { panX: 0, panY: 0 }
  const maxX = ((zoom - 1) / (2 * zoom)) * SCENE_W
  const maxY = ((zoom - 1) / (2 * zoom)) * SCENE_H
  return {
    panX: Math.max(-maxX, Math.min(maxX, panX)),
    panY: Math.max(-maxY, Math.min(maxY, panY)),
  }
}
