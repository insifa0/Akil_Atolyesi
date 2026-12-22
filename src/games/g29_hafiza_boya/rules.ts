import { mulberry32, seededShuffle } from '../../core/daily'

export type PaintColorId = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink'

export interface PaintSwatch {
  id: PaintColorId
  name: string
  hex: string
  stroke: string
  patternId: string
  symbol: string
}

export const PAINT_PALETTE: readonly PaintSwatch[] = [
  { id: 'red', name: 'Kırmızı', hex: '#E53935', stroke: '#8E1B18', patternId: 'hb-pat-red', symbol: '◆' },
  { id: 'orange', name: 'Turuncu', hex: '#FB8C00', stroke: '#9C4F00', patternId: 'hb-pat-orange', symbol: '▲' },
  { id: 'yellow', name: 'Sarı', hex: '#FDD835', stroke: '#9A7D00', patternId: 'hb-pat-yellow', symbol: '★' },
  { id: 'green', name: 'Yeşil', hex: '#43A047', stroke: '#1B5E20', patternId: 'hb-pat-green', symbol: '✚' },
  { id: 'blue', name: 'Mavi', hex: '#1E88E5', stroke: '#0D47A1', patternId: 'hb-pat-blue', symbol: '■' },
  { id: 'purple', name: 'Mor', hex: '#8E24AA', stroke: '#4A148C', patternId: 'hb-pat-purple', symbol: '●' },
  { id: 'pink', name: 'Pembe', hex: '#EC407A', stroke: '#880E4F', patternId: 'hb-pat-pink', symbol: '♥' },
]

export const SWATCH_MAP: Record<PaintColorId, PaintSwatch> = {
  red: PAINT_PALETTE[0],
  orange: PAINT_PALETTE[1],
  yellow: PAINT_PALETTE[2],
  green: PAINT_PALETTE[3],
  blue: PAINT_PALETTE[4],
  purple: PAINT_PALETTE[5],
  pink: PAINT_PALETTE[6],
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
  {
    id: 'tren',
    name: 'Neşeli Tren',
    regions: [
      { id: 'smoke', label: 'Duman', d: 'M52 46 C42 46, 42 28, 56 28 C62 18, 80 20, 82 32 C94 32, 92 48, 80 48 Z', cx: 66, cy: 36 },
      { id: 'chimney', label: 'Baca', d: 'M54 54 L76 54 L74 84 L56 84 Z', cx: 65, cy: 69 },
      { id: 'boiler', label: 'Lokomotif', d: 'M40 84 L124 84 L124 142 L34 142 Z', cx: 78, cy: 112 },
      { id: 'cab', label: 'Kabin', d: 'M124 58 L194 58 L194 142 L124 142 Z', cx: 159, cy: 120 },
      { id: 'cabWin', label: 'Pencere', d: 'M140 72 L178 72 L178 104 L140 104 Z', cx: 159, cy: 88 },
      { id: 'wheelFront', label: 'Ön Teker', d: 'M66 154 m-20 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0', cx: 66, cy: 154 },
      { id: 'wheelBack', label: 'Arka Teker', d: 'M158 154 m-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0', cx: 158, cy: 154 },
    ],
    decorPaths: ['M16 176 L224 176'],
  },
  {
    id: 'denizalti',
    name: 'Denizaltı',
    regions: [
      { id: 'periscope', label: 'Periskop', d: 'M112 24 L138 24 L138 36 L122 36 L122 60 L112 60 Z', cx: 122, cy: 38 },
      { id: 'tower', label: 'Kule', d: 'M92 60 L144 60 L150 88 L86 88 Z', cx: 118, cy: 74 },
      { id: 'hull', label: 'Gövde', d: 'M52 88 L178 88 C210 88, 210 148, 178 148 L52 148 C22 148, 22 88, 52 88 Z', cx: 118, cy: 118 },
      { id: 'win1', label: 'Ön Cam', d: 'M72 118 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', cx: 72, cy: 118 },
      { id: 'win2', label: 'Orta Cam', d: 'M116 118 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', cx: 116, cy: 118 },
      { id: 'win3', label: 'Arka Cam', d: 'M160 118 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', cx: 160, cy: 118 },
      { id: 'propeller', label: 'Pervane', d: 'M202 100 L226 92 L226 144 L202 136 Z', cx: 214, cy: 118 },
    ],
  },
  {
    id: 'dinozor',
    name: 'Sevimli Dinozor',
    regions: [
      { id: 'head', label: 'Baş', d: 'M46 42 C46 22, 92 22, 96 46 L96 68 L50 68 Z', cx: 72, cy: 48 },
      { id: 'neck', label: 'Boyun', d: 'M68 68 L96 68 L104 106 L72 106 Z', cx: 86, cy: 86 },
      { id: 'body', label: 'Gövde', d: 'M72 102 C72 86, 152 84, 160 116 L160 148 L76 148 Z', cx: 118, cy: 120 },
      { id: 'belly', label: 'Karın', d: 'M92 120 Q118 112 136 128 L136 148 L92 148 Z', cx: 114, cy: 136 },
      { id: 'tail', label: 'Kuyruk', d: 'M158 122 L214 108 L194 146 L158 148 Z', cx: 184, cy: 130 },
      { id: 'spikes', label: 'Sırt Dikenleri', d: 'M102 88 L112 70 L122 88 L134 72 L144 92 L102 92 Z', cx: 124, cy: 82 },
      { id: 'legs', label: 'Ayaklar', d: 'M82 148 L104 148 L104 178 L82 178 Z M132 148 L154 148 L154 178 L132 178 Z', cx: 143, cy: 164 },
    ],
    decorPaths: ['M64 42 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0'],
  },
  {
    id: 'ugur_bocegi',
    name: 'Uğur Böceği',
    regions: [
      { id: 'head', label: 'Baş', d: 'M90 54 Q120 26 150 54 L150 74 L90 74 Z', cx: 120, cy: 56 },
      { id: 'leftWing', label: 'Sol Kanat', d: 'M118 74 L74 74 C52 98, 58 148, 118 164 Z', cx: 88, cy: 118 },
      { id: 'rightWing', label: 'Sağ Kanat', d: 'M122 74 L166 74 C188 98, 182 148, 122 164 Z', cx: 152, cy: 118 },
      { id: 'spot1', label: 'Sol Benek', d: 'M88 106 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', cx: 88, cy: 106 },
      { id: 'spot2', label: 'Sağ Benek', d: 'M152 106 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', cx: 152, cy: 106 },
      { id: 'spot3', label: 'Alt Benek', d: 'M120 138 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0', cx: 120, cy: 138 },
      { id: 'leaf', label: 'Yaprak', d: 'M24 172 Q120 150 216 172 Q120 194 24 172 Z', cx: 120, cy: 174 },
    ],
    decorPaths: ['M104 42 L92 26', 'M136 42 L148 26'],
  },
  {
    id: 'dondurma',
    name: 'Dev Dondurma',
    regions: [
      { id: 'cherry', label: 'Kiraz', d: 'M120 26 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0', cx: 120, cy: 26 },
      { id: 'topScoop', label: 'Üst Top', d: 'M86 58 C86 34, 154 34, 154 58 Z', cx: 120, cy: 48 },
      { id: 'leftScoop', label: 'Sol Top', d: 'M62 84 C54 56, 108 50, 114 84 Z', cx: 86, cy: 70 },
      { id: 'rightScoop', label: 'Sağ Top', d: 'M126 84 C132 50, 186 56, 178 84 Z', cx: 154, cy: 70 },
      { id: 'sauce', label: 'Çikolata Sos', d: 'M66 84 L174 84 L164 106 L140 96 L120 110 L98 96 L76 106 Z', cx: 120, cy: 94 },
      { id: 'cone', label: 'Külah', d: 'M72 106 L168 106 L120 186 Z', cx: 120, cy: 138 },
      { id: 'wafer', label: 'Gofret Çubuk', d: 'M146 30 L172 18 L180 30 L154 44 Z', cx: 164, cy: 30 },
    ],
  },
  {
    id: 'kardan_adam',
    name: 'Kardan Adam',
    regions: [
      { id: 'hat', label: 'Şapka', d: 'M94 18 L146 18 L146 42 L94 42 Z', cx: 120, cy: 30 },
      { id: 'brim', label: 'Şapka Şeridi', d: 'M76 42 L164 42 L164 52 L76 52 Z', cx: 120, cy: 47 },
      { id: 'head', label: 'Baş', d: 'M120 76 m-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0', cx: 120, cy: 74 },
      { id: 'scarf', label: 'Atkı', d: 'M88 96 L152 96 L152 112 L134 112 L138 134 L120 134 L118 112 L88 112 Z', cx: 114, cy: 104 },
      { id: 'body', label: 'Gövde', d: 'M120 144 m-38 0 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0', cx: 120, cy: 146 },
      { id: 'nose', label: 'Havuç Burun', d: 'M120 74 L150 80 L120 84 Z', cx: 132, cy: 79 },
      { id: 'ground', label: 'Kar Zemini', d: 'M18 178 Q120 164 222 178 L222 194 L18 194 Z', cx: 120, cy: 184 },
    ],
    decorPaths: ['M110 68 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', 'M130 68 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0'],
  },
  {
    id: 'balik',
    name: 'Akvaryum Balığı',
    regions: [
      { id: 'topFin', label: 'Üst Yüzgeç', d: 'M96 62 L126 30 L146 62 Z', cx: 122, cy: 50 },
      { id: 'body', label: 'Gövde', d: 'M60 100 C60 62, 168 62, 168 100 C168 138, 60 138, 60 100 Z', cx: 118, cy: 100 },
      { id: 'head', label: 'Baş', d: 'M60 72 C32 82, 32 118, 60 128 L82 128 L82 72 Z', cx: 58, cy: 100 },
      { id: 'tail', label: 'Kuyruk', d: 'M166 100 L214 64 L204 100 L214 136 Z', cx: 194, cy: 100 },
      { id: 'botFin', label: 'Alt Yüzgeç', d: 'M102 134 L126 164 L142 134 Z', cx: 122, cy: 146 },
      { id: 'bubble', label: 'Baloncuk', d: 'M32 42 m-13 0 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0', cx: 32, cy: 42 },
      { id: 'seaweed', label: 'Deniz Yosunu', d: 'M24 188 C18 164, 38 156, 32 134 L48 134 C54 156, 36 164, 44 188 Z', cx: 36, cy: 164 },
    ],
    decorPaths: ['M54 92 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0'],
  },
  {
    id: 'cicek',
    name: 'Çiçek Saksısı',
    regions: [
      { id: 'sun', label: 'Güneş', d: 'M198 36 m-18 0 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0', cx: 198, cy: 36 },
      { id: 'petalsTop', label: 'Üst Yapraklar', d: 'M98 48 C98 20, 142 20, 142 48 L120 68 Z', cx: 120, cy: 42 },
      { id: 'petalsLeft', label: 'Sol Taç Yaprak', d: 'M72 52 C44 52, 44 96, 72 96 L98 74 Z', cx: 70, cy: 74 },
      { id: 'petalsRight', label: 'Sağ Taç Yaprak', d: 'M168 52 C196 52, 196 96, 168 96 L142 74 Z', cx: 170, cy: 74 },
      { id: 'center', label: 'Çiçek Merkezi', d: 'M120 72 m-20 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0', cx: 120, cy: 72 },
      { id: 'leaves', label: 'Sap ve Yaprak', d: 'M114 92 L126 92 L126 142 L114 142 Z M80 118 Q102 104 114 124 Q96 136 80 118 Z M160 118 Q138 104 126 124 Q144 136 160 118 Z', cx: 144, cy: 122 },
      { id: 'pot', label: 'Saksı', d: 'M84 142 L156 142 L146 186 L94 186 Z', cx: 120, cy: 164 },
    ],
  },
]

export interface ColoringRound {
  roundIndex: number
  illustration: VectorIllustration
  targetColors: Record<string, PaintColorId>
}

export function generateColoringRound(baseSeed: number, roundIndex: number): ColoringRound {
  const orderRng = mulberry32(baseSeed >>> 0)
  const order = seededShuffle(ILLUSTRATIONS, orderRng)
  const illustration = order[roundIndex % order.length]
  const colorRng = mulberry32((baseSeed ^ Math.imul(roundIndex + 43, 2654435761)) >>> 0)
  const paletteIds = PAINT_PALETTE.map((p) => p.id)
  const shuffledColors = seededShuffle(paletteIds, colorRng)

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
