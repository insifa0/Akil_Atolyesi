import { useId } from 'react'
import type { ReactNode } from 'react'
import woodTex from '../assets/textures/wood_texture.jpg'
import feltTex from '../assets/textures/felt_texture.jpg'
import g01Img from '../assets/covers/g01_kopru_yarisi.webp'
import g02Img from '../assets/covers/g02_agirlik_itisi.jpg'
import g03Img from '../assets/covers/g03_arena_itisi.webp'
import g04Img from '../assets/covers/g04_yorunge_yigini.jpg'
import g05Img from '../assets/covers/g05_mangala.webp'
import g06Img from '../assets/covers/g06_besli_kesisim.webp'
import dortluImg from '../assets/covers/g07_dortlu_sira.webp'
import isinImg from '../assets/covers/g36_isin_aynasi.webp'
import carpisanImg from '../assets/covers/g38_carpisan_sayilar.webp'
import resimliSozlerImg from '../assets/covers/g39_resimli_sozler.webp'
import peynirImg from '../assets/covers/g43_peynir_pesinde.webp'

const PHOTO_COVERS: Readonly<Record<string, string>> = {
  g01_kopru_yarisi: g01Img,
  g02_agirlik_itisi: g02Img,
  g03_arena_itisi: g03Img,
  g04_yorunge_yigini: g04Img,
  g05_mangala: g05Img,
  g06_besli_kesisim: g06Img,
  g07_dortlu_sira: dortluImg,
  g36_isin_aynasi: isinImg,
  g38_carpisan_sayilar: carpisanImg,
  g39_resimli_sozler: resimliSozlerImg,
  g43_peynir_pesinde: peynirImg,
}

export const COVER_GAME_IDS: readonly string[] = [
  'g01_kopru_yarisi',
  'g02_agirlik_itisi',
  'g03_arena_itisi',
  'g04_yorunge_yigini',
  'g05_mangala',
  'g06_besli_kesisim',
  'g07_dortlu_sira',
  'g08_cift_yuz',
  'g09_dokuz_tas',
  'g10_dama',
  'g11_go',
  'g12_altigen_kopru',
  'g13_doner_bolme',
  'g14_kose_bloklari',
  'g15_dort_ozellik',
  'g16_dort_sekil',
  'g17_piramit_kule',
  'g18_kenar_kaydir',
  'g19_yigin_dagit',
  'g20_capraz_yaris',
  'g21_ic_ice_kule',
  'g22_koloni_cemberi',
  'g23_bes_kart',
  'g24_satranc',
  'g25_hizli_goz',
  'g26_dongu_esle',
  'g27_tek_ortak',
  'g28_hizli_dizilim',
  'g29_hafiza_boya',
  'g30_farki_bul',
  'g31_laboratuvar_izi',
  'g32_kavsak_ac',
  'g33_cikis_yolu',
  'g34_besli_alan',
  'g35_dusen_bilye',
  'g36_isin_aynasi',
  'g37_kurbaga',
  'g38_carpisan_sayilar',
  'g39_resimli_sozler',
  'g40_uzayda_sayi_ziplama',
  'g41_kankalar',
  'g42_yirmi_icinde_islemler',
  'g43_peynir_pesinde',
] as const

function CoverDefs({ uid }: { uid: string }) {
  return (
    <defs>
      <pattern id={`${uid}-wood`} patternUnits="userSpaceOnUse" width="240" height="160">
        <image href={woodTex} x="0" y="0" width="240" height="160" preserveAspectRatio="xMidYMid slice" />
      </pattern>
      <pattern id={`${uid}-felt`} patternUnits="userSpaceOnUse" width="240" height="160">
        <image href={feltTex} x="0" y="0" width="240" height="160" preserveAspectRatio="xMidYMid slice" />
      </pattern>
      <filter id={`${uid}-shadow`} x="-20%" y="-20%" width="140%" height="145%">
        <feDropShadow dx="0" dy="3.5" stdDeviation="3" floodColor="#1A0E07" floodOpacity="0.4" />
      </filter>
      <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="3.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <radialGradient id={`${uid}-red`} cx="34%" cy="28%" r="68%">
        <stop offset="0%" stopColor="#FF9B8E" />
        <stop offset="40%" stopColor="#E65245" />
        <stop offset="100%" stopColor="#941F17" />
      </radialGradient>
      <radialGradient id={`${uid}-gold`} cx="34%" cy="28%" r="68%">
        <stop offset="0%" stopColor="#FFF2A8" />
        <stop offset="42%" stopColor="#F5B82E" />
        <stop offset="100%" stopColor="#A66A00" />
      </radialGradient>
      <radialGradient id={`${uid}-blue`} cx="34%" cy="28%" r="68%">
        <stop offset="0%" stopColor="#9EE2FF" />
        <stop offset="42%" stopColor="#2F95E0" />
        <stop offset="100%" stopColor="#124A8A" />
      </radialGradient>
      <radialGradient id={`${uid}-teal`} cx="34%" cy="28%" r="68%">
        <stop offset="0%" stopColor="#8CF5CE" />
        <stop offset="45%" stopColor="#12A87B" />
        <stop offset="100%" stopColor="#065A42" />
      </radialGradient>
      <radialGradient id={`${uid}-purple`} cx="34%" cy="28%" r="68%">
        <stop offset="0%" stopColor="#F5B3E0" />
        <stop offset="45%" stopColor="#C4579E" />
        <stop offset="100%" stopColor="#6B1E53" />
      </radialGradient>
      <radialGradient id={`${uid}-ivory`} cx="34%" cy="26%" r="70%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="55%" stopColor="#F4E7CF" />
        <stop offset="100%" stopColor="#B89F7A" />
      </radialGradient>
      <radialGradient id={`${uid}-dark`} cx="32%" cy="26%" r="70%">
        <stop offset="0%" stopColor="#6A7385" />
        <stop offset="45%" stopColor="#2B313D" />
        <stop offset="100%" stopColor="#101318" />
      </radialGradient>
      <linearGradient id={`${uid}-wood-frame`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#E7C28F" />
        <stop offset="50%" stopColor="#BD894E" />
        <stop offset="100%" stopColor="#7C4E22" />
      </linearGradient>
      <radialGradient id={`${uid}-studio`} cx="27%" cy="15%" r="94%">
        <stop offset="0%" stopColor="#fff1c7" stopOpacity="0.24" />
        <stop offset="56%" stopColor="#fff1c7" stopOpacity="0" />
        <stop offset="100%" stopColor="#123f37" stopOpacity="0.23" />
      </radialGradient>
    </defs>
  )
}

function GlossSphere({
  cx,
  cy,
  r,
  fill,
}: {
  cx: number
  cy: number
  r: number
  fill: string
}) {
  return (
    <g>
      <ellipse cx={cx + r * 0.08} cy={cy + r * 0.85} rx={r * 0.78} ry={r * 0.28} fill="#140A04" opacity="0.28" />
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <ellipse
        cx={cx - r * 0.3}
        cy={cy - r * 0.32}
        rx={r * 0.32}
        ry={r * 0.18}
        transform={`rotate(-28 ${cx - r * 0.3} ${cy - r * 0.32})`}
        fill="#FFFFFF"
        opacity="0.72"
      />
    </g>
  )
}

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30)
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return pts.join(' ')
}

function renderScene(gameId: string, uid: string): ReactNode {
  switch (gameId) {
    // g07: Parlak mavi 3D çerçevede düşen kırmızı ve sarı diskler
    case 'g07_dortlu_sira': {
      const cols = 5
      const rows = 4
      const discs: Array<[number, number, 'red' | 'gold']> = [
        [0, 3, 'red'],
        [1, 3, 'gold'],
        [1, 2, 'red'],
        [2, 3, 'gold'],
        [2, 2, 'gold'],
        [2, 1, 'red'],
        [3, 3, 'red'],
        [3, 2, 'gold'],
        [3, 1, 'gold'],
        [4, 3, 'gold'],
      ]
      return (
        <g>
          <rect width="240" height="160" fill="#FCEFD8" />
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} opacity="0.28" />
          {/* Dropping red disc with motion lines */}
          <line x1="176" y1="8" x2="176" y2="26" stroke="#FF6B5E" strokeWidth="2.5" strokeDasharray="3 3" opacity="0.8" />
          <GlossSphere cx={176} cy={29} r={11.5} fill={`url(#${uid}-red)`} />
          {/* 3D Blue Connect-4 Stand */}
          <g filter={`url(#${uid}-shadow)`}>
            <rect x="34" y="138" width="16" height="14" rx="4" fill="#134C8A" />
            <rect x="190" y="138" width="16" height="14" rx="4" fill="#134C8A" />
            <rect x="42" y="38" width="156" height="106" rx="12" fill="#185AA3" />
            <rect x="44" y="36" width="152" height="102" rx="11" fill={`url(#${uid}-blue)`} stroke="#8FD8FF" strokeWidth="1.5" />
          </g>
          {/* Slots */}
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const cx = 64 + c * 28
              const cy = 54 + r * 24
              return <circle key={`${r}-${c}`} cx={cx} cy={cy} r={9.5} fill="#0D3461" stroke="#6AC4FF" strokeWidth="1" />
            }),
          )}
          {/* Placed glossy discs */}
          {discs.map(([c, r, color]) => (
            <GlossSphere key={`d-${c}-${r}`} cx={64 + c * 28} cy={54 + r * 24} r={9.2} fill={`url(#${uid}-${color})`} />
          ))}
          {/* Winning diagonal highlight */}
          <line
            x1="64"
            y1="126"
            x2="120"
            y2="78"
            stroke="#FFF4B8"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.85"
            filter={`url(#${uid}-glow)`}
          />
        </g>
      )
    }

    // g08: Yeşil keçe üstünde 3D dönen inci/mercan diskler ve parıltı
    case 'g08_cift_yuz': {
      const cells: Array<[number, number, 'ivory' | 'red']> = [
        [1, 1, 'ivory'],
        [2, 1, 'red'],
        [3, 1, 'red'],
        [1, 2, 'red'],
        [2, 2, 'ivory'],
        [3, 2, 'ivory'],
        [2, 3, 'red'],
      ]
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-felt)`} />
          <rect x="34" y="14" width="172" height="132" rx="12" fill="#0B4F3B" opacity="0.45" stroke="#53C79D" strokeWidth="1.5" />
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={`v-${i}`} x1={52 + i * 34} y1="18" x2={52 + i * 34} y2="142" stroke="#7AE0B8" strokeOpacity="0.3" strokeWidth="1.2" />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <line key={`h-${i}`} x1="40" y1={28 + i * 34} x2="200" y2={28 + i * 34} stroke="#7AE0B8" strokeOpacity="0.3" strokeWidth="1.2" />
          ))}
          {cells.map(([c, r, col]) => (
            <GlossSphere key={`${c}-${r}`} cx={35 + c * 34} cy={11 + r * 34} r={12.5} fill={`url(#${uid}-${col})`} />
          ))}
          {/* Mid-flip 3D spinning disc */}
          <g transform="translate(154, 114)" filter={`url(#${uid}-shadow)`}>
            <ellipse cx="0" cy="14" rx="12" ry="4" fill="#042218" opacity="0.45" />
            <ellipse cx="-2" cy="0" rx="13" ry="15" fill={`url(#${uid}-red)`} />
            <ellipse cx="3" cy="0" rx="11" ry="15" fill={`url(#${uid}-ivory)`} />
            <path d="M -22,-8 A 24,24 0 0,1 18,-16" fill="none" stroke="#FFF2A8" strokeWidth="2.5" strokeLinecap="round" filter={`url(#${uid}-glow)`} />
            <polygon points="18,-21 24,-14 15,-12" fill="#FFF2A8" />
          </g>
          {/* Sparkle */}
          <path d="M 184,38 L 187,45 L 194,48 L 187,51 L 184,58 L 181,51 L 174,48 L 181,45 Z" fill="#FFF5BA" filter={`url(#${uid}-glow)`} />
        </g>
      )
    }

    // g09: Ahşap iç içe 3 kare, piyonlar ve parlayan üçlü değirmen çizgisi
    case 'g09_dokuz_tas': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="44" y="12" width="152" height="136" rx="10" fill="#5A3416" opacity="0.38" />
          <rect x="48" y="16" width="144" height="128" rx="8" fill="#E8C794" fillOpacity="0.22" stroke="#532E12" strokeWidth="2.5" />
          {/* 3 nested squares */}
          <rect x="60" y="24" width="120" height="112" fill="none" stroke="#4D290E" strokeWidth="3" rx="2" />
          <rect x="82" y="44" width="76" height="72" fill="none" stroke="#4D290E" strokeWidth="2.8" rx="2" />
          <rect x="104" y="64" width="32" height="32" fill="none" stroke="#4D290E" strokeWidth="2.5" rx="2" />
          {/* Connecting midlines */}
          <line x1="120" y1="24" x2="120" y2="64" stroke="#4D290E" strokeWidth="2.8" />
          <line x1="120" y1="96" x2="120" y2="136" stroke="#4D290E" strokeWidth="2.8" />
          <line x1="60" y1="80" x2="104" y2="80" stroke="#4D290E" strokeWidth="2.8" />
          <line x1="136" y1="80" x2="180" y2="80" stroke="#4D290E" strokeWidth="2.8" />
          {/* Glowing Mill line */}
          <line x1="60" y1="24" x2="180" y2="24" stroke="#FFE37A" strokeWidth="6" strokeLinecap="round" opacity="0.85" filter={`url(#${uid}-glow)`} />
          {/* Pawns */}
          <GlossSphere cx={60} cy={24} r={9.5} fill={`url(#${uid}-ivory)`} />
          <GlossSphere cx={120} cy={24} r={9.5} fill={`url(#${uid}-ivory)`} />
          <GlossSphere cx={180} cy={24} r={9.5} fill={`url(#${uid}-ivory)`} />
          <GlossSphere cx={82} cy={80} r={9} fill={`url(#${uid}-red)`} />
          <GlossSphere cx={158} cy={116} r={9} fill={`url(#${uid}-red)`} />
          <GlossSphere cx={104} cy={96} r={8.5} fill={`url(#${uid}-red)`} />
          <GlossSphere cx={60} cy={136} r={9} fill={`url(#${uid}-ivory)`} />
        </g>
      )
    }

    // g10: Ahşap dama tahtası + altın taçlı 3D dama taşı
    case 'g10_dama': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <g transform="translate(26, 14)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="188" height="132" rx="10" fill="#5A3214" />
            {Array.from({ length: 4 }).map((_, r) =>
              Array.from({ length: 6 }).map((__, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={6 + c * 29.3}
                  y={6 + r * 30}
                  width="29.3"
                  height="30"
                  fill={(r + c) % 2 === 0 ? '#F2D7A8' : '#78441D'}
                />
              )),
            )}
          </g>
          {/* Regular pieces */}
          <g filter={`url(#${uid}-shadow)`}>
            <ellipse cx="76" cy="112" rx="15" ry="11" fill="#8C2318" />
            <ellipse cx="76" cy="107" rx="15" ry="11" fill={`url(#${uid}-red)`} stroke="#FFB0A6" strokeWidth="1" />
            <ellipse cx="164" cy="54" rx="14" ry="10" fill="#9E8762" />
            <ellipse cx="164" cy="49" rx="14" ry="10" fill={`url(#${uid}-ivory)`} stroke="#FFFFFF" strokeWidth="1" />
          </g>
          {/* Hero Crowned King Checker */}
          <g transform="translate(122, 82)" filter={`url(#${uid}-shadow)`}>
            <ellipse cx="0" cy="14" rx="22" ry="14" fill="#6D1810" />
            <ellipse cx="0" cy="7" rx="22" ry="14" fill={`url(#${uid}-red)`} stroke="#FFD384" strokeWidth="1.2" />
            <ellipse cx="0" cy="-2" rx="21" ry="13.5" fill={`url(#${uid}-red)`} stroke="#FFE79E" strokeWidth="1.5" />
            {/* Gold Crown */}
            <path
              d="M -11,-1 L -13,-13 L -5,-7 L 0,-16 L 5,-7 L 13,-13 L 11,-1 Z"
              fill={`url(#${uid}-gold)`}
              stroke="#FFF6C4"
              strokeWidth="1.2"
              filter={`url(#${uid}-glow)`}
            />
          </g>
        </g>
      )
    }

    // g11: Bal-ahşap kesişim tahtası + parlak beyaz/koyu mercan taşlar
    case 'g11_go': {
      const stones: Array<[number, number, 'ivory' | 'dark' | 'red']> = [
        [2, 1, 'dark'],
        [3, 1, 'dark'],
        [4, 2, 'dark'],
        [2, 2, 'ivory'],
        [3, 2, 'ivory'],
        [3, 3, 'ivory'],
        [4, 3, 'dark'],
        [5, 2, 'ivory'],
        [1, 3, 'dark'],
        [2, 3, 'red'],
      ]
      return (
        <g>
          <rect width="240" height="160" fill="#E8B86D" />
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} opacity="0.58" />
          <rect x="24" y="14" width="192" height="132" rx="8" fill="#DDA44E" fillOpacity="0.45" stroke="#8C5819" strokeWidth="2.5" />
          {[0, 1, 2, 3, 4, 5, 6].map((c) => (
            <line key={`gc-${c}`} x1={42 + c * 26} y1="26" x2={42 + c * 26} y2="134" stroke="#5E380B" strokeWidth="1.4" />
          ))}
          {[0, 1, 2, 3, 4].map((r) => (
            <line key={`gr-${r}`} x1="42" y1={26 + r * 27} x2="198" y2={26 + r * 27} stroke="#5E380B" strokeWidth="1.4" />
          ))}
          {/* Star points */}
          <circle cx="94" cy="53" r="3" fill="#4D2D08" />
          <circle cx="146" cy="107" r="3" fill="#4D2D08" />
          {stones.map(([c, r, col]) => (
            <GlossSphere key={`s-${c}-${r}`} cx={42 + c * 26} cy={26 + r * 27} r={11.5} fill={`url(#${uid}-${col})`} />
          ))}
        </g>
      )
    }

    // g12: Renkli petek altıgenler + parlayan köprü zinciri
    case 'g12_altigen_kopru': {
      const hexes: Array<[number, number, string]> = []
      const bridge = new Set(['0-2', '1-2', '2-1', '3-1', '4-1'])
      const rival = new Set(['1-0', '2-2', '3-2', '1-3'])
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          const cx = 50 + c * 30 + r * 14
          const cy = 36 + r * 26
          const key = `${c}-${r}`
          const fill = bridge.has(key)
            ? `url(#${uid}-blue)`
            : rival.has(key)
              ? `url(#${uid}-red)`
              : '#F2E5CE'
          hexes.push([cx, cy, fill])
        }
      }
      return (
        <g>
          <rect width="240" height="160" fill="#1F2E47" />
          {/* Side goal strips */}
          <polygon points="18,22 36,22 78,138 60,138" fill={`url(#${uid}-blue)`} opacity="0.85" />
          <polygon points="162,22 180,22 222,138 204,138" fill={`url(#${uid}-blue)`} opacity="0.85" />
          {hexes.map(([cx, cy, fill], i) => (
            <polygon
              key={i}
              points={hexPoints(cx, cy, 15.5)}
              fill={fill}
              stroke="#243552"
              strokeWidth="2"
            />
          ))}
          {/* Glowing bridge energy line */}
          <polyline
            points="78,88 108,88 124,62 154,62 184,62"
            fill="none"
            stroke="#FFF4A8"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#${uid}-glow)`}
          />
        </g>
      )
    }

    // g13: 4 ahşap 3×3 bölme + dönen kıvrımlı ok + parlak taşlar
    case 'g13_doner_bolme': {
      const quads: Array<[number, number, number]> = [
        [52, 16, 0],
        [124, 16, 8],
        [52, 84, 0],
        [124, 84, 0],
      ]
      return (
        <g>
          <rect width="240" height="160" fill="#3B2314" />
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} opacity="0.35" />
          {quads.map(([qx, qy, rot], qi) => (
            <g key={qi} transform={`rotate(${rot} ${qx + 30} ${qy + 30})`} filter={`url(#${uid}-shadow)`}>
              <rect x={qx} y={qy} width="60" height="60" rx="8" fill={`url(#${uid}-wood-frame)`} stroke="#F3D6A4" strokeWidth="1.2" />
              {[0, 1, 2].map((r) =>
                [0, 1, 2].map((c) => (
                  <circle key={`${r}-${c}`} cx={qx + 12 + c * 18} cy={qy + 12 + r * 18} r="5.5" fill="#4C2B14" opacity="0.55" />
                )),
              )}
              {qi === 0 && (
                <>
                  <GlossSphere cx={qx + 12} cy={qy + 12} r={6} fill={`url(#${uid}-red)`} />
                  <GlossSphere cx={qx + 30} cy={qy + 30} r={6} fill={`url(#${uid}-red)`} />
                  <GlossSphere cx={qx + 48} cy={qy + 48} r={6} fill={`url(#${uid}-ivory)`} />
                </>
              )}
              {qi === 1 && (
                <>
                  <GlossSphere cx={qx + 12} cy={qy + 30} r={6} fill={`url(#${uid}-red)`} />
                  <GlossSphere cx={qx + 30} cy={qy + 12} r={6} fill={`url(#${uid}-ivory)`} />
                  <GlossSphere cx={qx + 48} cy={qy + 30} r={6} fill={`url(#${uid}-red)`} />
                </>
              )}
              {qi === 2 && (
                <>
                  <GlossSphere cx={qx + 30} cy={qy + 12} r={6} fill={`url(#${uid}-ivory)`} />
                  <GlossSphere cx={qx + 48} cy={qy + 30} r={6} fill={`url(#${uid}-ivory)`} />
                </>
              )}
              {qi === 3 && (
                <>
                  <GlossSphere cx={qx + 12} cy={qy + 12} r={6} fill={`url(#${uid}-red)`} />
                  <GlossSphere cx={qx + 30} cy={qy + 48} r={6} fill={`url(#${uid}-ivory)`} />
                </>
              )}
            </g>
          ))}
          {/* Curved rotation arrow around top-right quadrant */}
          <path
            d="M 188,24 A 36,36 0 0,1 196,64"
            fill="none"
            stroke="#FFE37A"
            strokeWidth="4"
            strokeLinecap="round"
            filter={`url(#${uid}-glow)`}
          />
          <polygon points="190,62 203,64 196,75" fill="#FFE37A" />
        </g>
      )
    }

    // g14: Rengârenk 3D köşeden değen oyuncak blok parçaları
    case 'g14_kose_bloklari': {
      const cell = 20
      const ox = 40
      const oy = 16
      const drawPoly = (coords: Array<[number, number]>, grad: string, stroke: string) =>
        coords.map(([c, r], i) => (
          <g key={i} filter={`url(#${uid}-shadow)`}>
            <rect
              x={ox + c * cell}
              y={oy + r * cell}
              width={cell - 2}
              height={cell - 2}
              rx="4"
              fill={grad}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <rect x={ox + c * cell + 3} y={oy + r * cell + 3} width="7" height="3.5" rx="1.5" fill="#FFFFFF" opacity="0.5" />
          </g>
        ))
      return (
        <g>
          <rect width="240" height="160" fill="#F4EFE6" />
          <rect x="34" y="10" width="172" height="140" rx="10" fill="#E3DACB" stroke="#C5B8A2" strokeWidth="2" />
          {drawPoly([[0, 0], [1, 0], [1, 1], [2, 1]], `url(#${uid}-red)`, '#FFC2BA')}
          {drawPoly([[3, 2], [4, 2], [4, 3], [4, 4]], `url(#${uid}-teal)`, '#A6F7D9')}
          {drawPoly([[0, 4], [1, 4], [1, 3], [2, 4]], `url(#${uid}-blue)`, '#B8E9FF')}
          {drawPoly([[5, 0], [6, 0], [6, 1], [7, 1]], `url(#${uid}-gold)`, '#FFF3B8')}
          {/* Corner-touch sparkle */}
          <circle cx={ox + 3 * cell - 1} cy={oy + 2 * cell - 1} r="7" fill="#FFE570" opacity="0.85" filter={`url(#${uid}-glow)`} />
          <circle cx={ox + 3 * cell - 1} cy={oy + 2 * cell - 1} r="3" fill="#FFFFFF" />
        </g>
      )
    }

    // g15: 4 farklı geometrik (büyük/küçük, daire/kare, dolu/halka) parlak taş
    case 'g15_dort_ozellik': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="18" y="96" width="204" height="46" rx="10" fill="#4E2B12" opacity="0.55" />
          {/* 1: Tall round solid ivory */}
          <g transform="translate(48, 86)" filter={`url(#${uid}-shadow)`}>
            <rect x="-15" y="-44" width="30" height="72" rx="14" fill={`url(#${uid}-ivory)`} />
            <ellipse cx="0" cy="-42" rx="15" ry="6" fill="#FFFFFF" opacity="0.8" />
          </g>
          {/* 2: Short square hollow coral */}
          <g transform="translate(96, 98)" filter={`url(#${uid}-shadow)`}>
            <rect x="-16" y="-20" width="32" height="44" rx="5" fill={`url(#${uid}-red)`} />
            <ellipse cx="0" cy="-16" rx="9" ry="4" fill="#59120C" />
          </g>
          {/* 3: Tall square solid gold */}
          <g transform="translate(144, 86)" filter={`url(#${uid}-shadow)`}>
            <rect x="-15" y="-44" width="30" height="72" rx="5" fill={`url(#${uid}-gold)`} />
            <rect x="-11" y="-40" width="8" height="58" rx="3" fill="#FFF7C8" opacity="0.45" />
          </g>
          {/* 4: Short round hollow dark */}
          <g transform="translate(192, 98)" filter={`url(#${uid}-shadow)`}>
            <rect x="-15" y="-20" width="30" height="44" rx="13" fill={`url(#${uid}-dark)`} />
            <ellipse cx="0" cy="-16" rx="8.5" ry="4" fill="#0A0C10" stroke="#99A4B8" strokeWidth="1" />
          </g>
        </g>
      )
    }

    // g16: 2×2 ahşap bölgede küre, küp, silindir, koni 3D taşlar
    case 'g16_dort_sekil': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <g filter={`url(#${uid}-shadow)`}>
            <rect x="44" y="14" width="152" height="132" rx="12" fill="#5C3618" stroke="#EBC993" strokeWidth="2" />
            <line x1="120" y1="18" x2="120" y2="142" stroke="#EBC993" strokeWidth="2.5" />
            <line x1="48" y1="80" x2="192" y2="80" stroke="#EBC993" strokeWidth="2.5" />
          </g>
          {/* Sphere (top-left) */}
          <GlossSphere cx={82} cy={48} r={20} fill={`url(#${uid}-red)`} />
          {/* Cube (top-right) */}
          <g transform="translate(158, 48)" filter={`url(#${uid}-shadow)`}>
            <rect x="-18" y="-18" width="36" height="36" rx="6" fill={`url(#${uid}-blue)`} stroke="#B5E8FF" strokeWidth="1.5" />
            <rect x="-12" y="-12" width="14" height="7" rx="3" fill="#FFFFFF" opacity="0.45" />
          </g>
          {/* Cylinder (bottom-left) */}
          <g transform="translate(82, 112)" filter={`url(#${uid}-shadow)`}>
            <rect x="-16" y="-18" width="32" height="36" rx="6" fill={`url(#${uid}-gold)`} />
            <ellipse cx="0" cy="-16" rx="16" ry="6.5" fill="#FFF1A6" />
          </g>
          {/* Cone (bottom-right) */}
          <g transform="translate(158, 114)" filter={`url(#${uid}-shadow)`}>
            <ellipse cx="0" cy="14" rx="18" ry="7" fill="#074B36" />
            <polygon points="0,-24 -18,14 18,14" fill={`url(#${uid}-teal)`} />
            <line x1="-2" y1="-16" x2="-10" y2="8" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
          </g>
        </g>
      )
    }

    // g17: 3 katlı yükselen parlak seramik küre piramidi
    case 'g17_piramit_kule': {
      return (
        <g>
          <rect width="240" height="160" fill="#2A1D15" />
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} opacity="0.45" />
          {/* Wood pyramid base */}
          <polygon points="34,132 120,104 206,132 120,154" fill={`url(#${uid}-wood-frame)`} stroke="#F4D8A8" strokeWidth="1.5" />
          {/* Bottom tier (3x3 front visible) */}
          <GlossSphere cx={86} cy={112} r={17} fill={`url(#${uid}-ivory)`} />
          <GlossSphere cx={120} cy={120} r={17} fill={`url(#${uid}-red)`} />
          <GlossSphere cx={154} cy={112} r={17} fill={`url(#${uid}-ivory)`} />
          {/* Middle tier */}
          <GlossSphere cx={103} cy={84} r={17} fill={`url(#${uid}-red)`} />
          <GlossSphere cx={137} cy={84} r={17} fill={`url(#${uid}-ivory)`} />
          {/* Apex glowing sphere */}
          <circle cx="120" cy={52} r={24} fill="#FFE580" opacity="0.28" filter={`url(#${uid}-glow)`} />
          <GlossSphere cx={120} cy={52} r={17.5} fill={`url(#${uid}-gold)`} />
        </g>
      )
    }

    // g18: 3D ahşap küpler + kayan ok + X/O sembolleri
    case 'g18_kenar_kaydir': {
      const grid: Array<Array<'X' | 'O' | ''>> = [
        ['X', 'O', '', 'X'],
        ['O', 'X', 'O', ''],
        ['', 'X', 'X', 'O'],
      ]
      return (
        <g>
          <rect width="240" height="160" fill="#243547" />
          <rect x="34" y="20" width="144" height="118" rx="12" fill="#5A371A" stroke="#D9A86C" strokeWidth="2" />
          {grid.map((row, r) =>
            row.map((sym, c) => {
              const x = 44 + c * 32
              const y = 30 + r * 34
              return (
                <g key={`${r}-${c}`} filter={`url(#${uid}-shadow)`}>
                  <rect x={x} y={y} width="27" height="27" rx="5" fill="#F2D7A5" stroke="#B68247" strokeWidth="1.5" />
                  {sym === 'X' && (
                    <path d={`M ${x + 7},${y + 7} L ${x + 20},${y + 20} M ${x + 20},${y + 7} L ${x + 7},${y + 20}`} stroke="#D93D32" strokeWidth="3.2" strokeLinecap="round" />
                  )}
                  {sym === 'O' && (
                    <circle cx={x + 13.5} cy={y + 13.5} r="7" fill="none" stroke="#0F8F6A" strokeWidth="3.2" />
                  )}
                </g>
              )
            }),
          )}
          {/* Sliding cube + bright arrow */}
          <g transform="translate(186, 62)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="32" height="32" rx="6" fill="#FFE6B8" stroke="#F5B82E" strokeWidth="2" />
            <path d="M 8,8 L 24,24 M 24,8 L 8,24" stroke="#D93D32" strokeWidth="3.8" strokeLinecap="round" />
          </g>
          <path d="M 184,78 L 166,78" stroke="#FFE37A" strokeWidth="4" strokeLinecap="round" filter={`url(#${uid}-glow)`} />
          <polygon points="168,70 156,78 168,86" fill="#FFE37A" />
        </g>
      )
    }

    // g19: Üst üste dizilmiş rengârenk çakıl taş yığınları ve sıçrama yayı
    case 'g19_yigin_dagit': {
      const drawStack = (cx: number, baseY: number, colors: string[]) =>
        colors.map((col, idx) => (
          <g key={idx}>
            <ellipse cx={cx} cy={baseY - idx * 9 + 3} rx="17" ry="7.5" fill="#2A160A" opacity="0.3" />
            <ellipse cx={cx} cy={baseY - idx * 9} rx="17" ry="7.5" fill={`url(#${uid}-${col})`} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
          </g>
        ))
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="24" y="24" width="192" height="114" rx="14" fill="#4F2D14" opacity="0.32" />
          {drawStack(62, 118, ['gold', 'red', 'ivory', 'teal'])}
          {drawStack(120, 120, ['blue', 'gold', 'red'])}
          {drawStack(178, 118, ['ivory', 'teal'])}
          {/* Hopping distribution arc */}
          <path
            d="M 62,76 Q 92,26 120,82 T 178,86"
            fill="none"
            stroke="#FFF199"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            strokeLinecap="round"
            filter={`url(#${uid}-glow)`}
          />
          <polygon points="172,82 184,84 176,94" fill="#FFF199" />
        </g>
      )
    }

    // g20: Kesişen renkli raylar ve 3D ok şeklinde yarış taşları
    case 'g20_capraz_yaris': {
      return (
        <g>
          <rect width="240" height="160" fill="#1F2937" />
          {/* Crossing rails */}
          <rect x="0" y="64" width="240" height="32" fill="#2B3D54" stroke="#56B4E9" strokeWidth="2" />
          <rect x="104" y="0" width="32" height="160" fill="#47282A" stroke="#FF7B6B" strokeWidth="2" />
          <rect x="104" y="64" width="32" height="32" fill="#F5B82E" opacity="0.35" />
          {/* Speed lines */}
          <line x1="22" y1="74" x2="54" y2="74" stroke="#8CE2FF" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="30" y1="86" x2="58" y2="86" stroke="#8CE2FF" strokeWidth="2" strokeLinecap="round" />
          {/* Blue horizontal arrow racer */}
          <g transform="translate(76, 80)" filter={`url(#${uid}-shadow)`}>
            <polygon points="-24,-12 6,-12 6,-18 28,0 6,18 6,12 -24,12" fill={`url(#${uid}-blue)`} stroke="#D4F3FF" strokeWidth="1.5" />
          </g>
          {/* Red vertical arrow racer */}
          <g transform="translate(120, 42)" filter={`url(#${uid}-shadow)`}>
            <polygon points="-12,-22 12,-22 12,4 18,4 0,24 -18,4 -12,4" fill={`url(#${uid}-red)`} stroke="#FFD0C9" strokeWidth="1.5" />
          </g>
          {/* Gold racer bottom */}
          <g transform="translate(174, 80)" filter={`url(#${uid}-shadow)`}>
            <polygon points="-18,-10 4,-10 4,-15 22,0 4,15 4,10 -18,10" fill={`url(#${uid}-gold)`} stroke="#FFF5BD" strokeWidth="1.5" />
          </g>
        </g>
      )
    }

    // g21: Büyük-orta-küçük iç içe geçen sevimli kule/matruşka taşlar
    case 'g21_ic_ice_kule': {
      return (
        <g>
          <rect width="240" height="160" fill="#F9ECDC" />
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} opacity="0.22" />
          <ellipse cx="120" cy="134" rx="92" ry="14" fill="#6D4525" opacity="0.2" />
          {/* Large coral doll */}
          <g transform="translate(64, 96)" filter={`url(#${uid}-shadow)`}>
            <path d="M -26,34 C -28,-10 -20,-34 0,-34 C 20,-34 28,-10 26,34 Z" fill={`url(#${uid}-red)`} />
            <circle cx="-7" cy="-10" r="3" fill="#2A120E" />
            <circle cx="7" cy="-10" r="3" fill="#2A120E" />
            <path d="M -5,-2 Q 0,3 5,-2" fill="none" stroke="#2A120E" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="-11" cy="-20" rx="6" ry="3.5" transform="rotate(-25 -11 -20)" fill="#FFFFFF" opacity="0.65" />
          </g>
          {/* Medium gold doll */}
          <g transform="translate(126, 106)" filter={`url(#${uid}-shadow)`}>
            <path d="M -20,24 C -22,-8 -15,-26 0,-26 C 15,-26 22,-8 20,24 Z" fill={`url(#${uid}-gold)`} />
            <circle cx="-5.5" cy="-7" r="2.5" fill="#3B2300" />
            <circle cx="5.5" cy="-7" r="2.5" fill="#3B2300" />
            <path d="M -4,-1 Q 0,3 4,-1" fill="none" stroke="#3B2300" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* Small blue doll */}
          <g transform="translate(176, 114)" filter={`url(#${uid}-shadow)`}>
            <path d="M -14,16 C -15,-6 -10,-18 0,-18 C 10,-18 15,-6 14,16 Z" fill={`url(#${uid}-blue)`} />
            <circle cx="-4" cy="-4" r="2" fill="#0B2240" />
            <circle cx="4" cy="-4" r="2" fill="#0B2240" />
          </g>
          {/* Nesting arc */}
          <path d="M 74,50 Q 104,24 126,64" fill="none" stroke="#E65245" strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" />
        </g>
      )
    }

    // g22: Altıgen taşlar üzerinde sevimli arı kraliçe, böcek ve karınca simgeleri
    case 'g22_koloni_cemberi': {
      const tiles: Array<[number, number, string, string]> = [
        [120, 80, `url(#${uid}-gold)`, 'bee'],
        [86, 60, `url(#${uid}-ivory)`, 'ant'],
        [154, 60, `url(#${uid}-ivory)`, 'beetle'],
        [86, 100, `url(#${uid}-dark)`, 'bug'],
        [154, 100, `url(#${uid}-dark)`, 'ant'],
        [120, 38, `url(#${uid}-ivory)`, 'none'],
      ]
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-felt)`} />
          {tiles.map(([cx, cy, fill, kind], idx) => (
            <g key={idx} filter={`url(#${uid}-shadow)`}>
              <polygon points={hexPoints(cx, cy, 22)} fill={fill} stroke="#2B1D0E" strokeWidth="2" />
              {kind === 'bee' && (
                <g transform={`translate(${cx}, ${cy})`}>
                  <ellipse cx="-8" cy="-7" rx="7" ry="4.5" fill="#FFFFFF" opacity="0.85" />
                  <ellipse cx="8" cy="-7" rx="7" ry="4.5" fill="#FFFFFF" opacity="0.85" />
                  <ellipse cx="0" cy="2" rx="7" ry="10" fill="#2A1C08" />
                  <rect x="-6.5" y="-2" width="13" height="3" fill="#FFD447" />
                  <rect x="-6.5" y="4" width="13" height="3" fill="#FFD447" />
                </g>
              )}
              {kind === 'ant' && (
                <g transform={`translate(${cx}, ${cy})`}>
                  <circle cx="0" cy="-7" r="4" fill="#2F95E0" />
                  <circle cx="0" cy="0" r="3.5" fill="#2F95E0" />
                  <circle cx="0" cy="8" r="5" fill="#2F95E0" />
                </g>
              )}
              {kind === 'beetle' && (
                <g transform={`translate(${cx}, ${cy})`}>
                  <ellipse cx="0" cy="2" rx="8" ry="10" fill="#9E3B82" />
                  <line x1="0" y1="-6" x2="0" y2="12" stroke="#F8D2EE" strokeWidth="1.5" />
                </g>
              )}
              {kind === 'bug' && (
                <g transform={`translate(${cx}, ${cy})`}>
                  <ellipse cx="0" cy="1" rx="7" ry="9" fill="#18B886" />
                  <circle cx="-3" cy="-2" r="1.5" fill="#FFF" />
                  <circle cx="3" cy="-2" r="1.5" fill="#FFF" />
                </g>
              )}
            </g>
          ))}
        </g>
      )
    }

    // g23: 5×5 tahta + havada duran renkli hareket kartları ve usta taşı
    case 'g23_bes_kart': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          {/* 5x5 mini dojo board */}
          <g transform="translate(56, 22)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="128" height="116" rx="8" fill="#5A3316" stroke="#E9C892" strokeWidth="2" />
            {Array.from({ length: 4 }).map((_, r) =>
              Array.from({ length: 5 }).map((__, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={6 + c * 23.2}
                  y={6 + r * 26}
                  width="21"
                  height="24"
                  rx="2"
                  fill={r === 0 && c === 2 ? '#D96B52' : '#EAD1A4'}
                  opacity="0.88"
                />
              )),
            )}
            {/* Master piece */}
            <circle cx="64" cy="70" r="10" fill={`url(#${uid}-red)`} stroke="#FFF0B8" strokeWidth="2" />
            <circle cx="64" cy="70" r="4" fill="#FFF0B8" />
          </g>
          {/* Floating movement card left */}
          <g transform="translate(12, 34) rotate(-11)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="56" height="72" rx="7" fill="#FFF8EC" stroke="#009E73" strokeWidth="2.5" />
            <rect x="8" y="10" width="40" height="40" rx="4" fill="#E6F5F0" />
            <circle cx="28" cy="30" r="4" fill="#1F2937" />
            <circle cx="16" cy="18" r="4" fill="#009E73" />
            <circle cx="40" cy="18" r="4" fill="#009E73" />
          </g>
          {/* Floating movement card right */}
          <g transform="translate(172, 40) rotate(12)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="56" height="72" rx="7" fill="#FFF8EC" stroke="#E65245" strokeWidth="2.5" />
            <rect x="8" y="10" width="40" height="40" rx="4" fill="#FDECEB" />
            <circle cx="28" cy="30" r="4" fill="#1F2937" />
            <circle cx="28" cy="16" r="4" fill="#E65245" />
            <circle cx="40" cy="40" r="4" fill="#E65245" />
          </g>
        </g>
      )
    }

    // g24: Sıcak ahşap satranç kareleri üzerinde altın 3D Şah ve At silueti
    case 'g24_satranc': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          {Array.from({ length: 4 }).map((_, r) =>
            Array.from({ length: 6 }).map((__, c) => (
              <rect
                key={`${r}-${c}`}
                x={c * 40}
                y={r * 40}
                width="40"
                height="40"
                fill={(r + c) % 2 === 0 ? '#F3D9AB' : '#6F3F1B'}
                opacity="0.76"
              />
            )),
          )}
          {/* Golden 3D King silhouette */}
          <g transform="translate(88, 92)" filter={`url(#${uid}-shadow)`}>
            <rect x="-3" y="-62" width="6" height="18" rx="2" fill={`url(#${uid}-gold)`} />
            <rect x="-9" y="-56" width="18" height="6" rx="2" fill={`url(#${uid}-gold)`} />
            <path d="M -16,-36 C -18,-48 18,-48 16,-36 L 12,18 L 22,34 L -22,34 L -12,18 Z" fill={`url(#${uid}-gold)`} stroke="#FFF4BE" strokeWidth="1.5" />
            <rect x="-25" y="34" width="50" height="10" rx="5" fill="#9E6200" />
          </g>
          {/* Obsidian/Ivory Knight silhouette */}
          <g transform="translate(154, 98)" filter={`url(#${uid}-shadow)`}>
            <path
              d="M -16,32 L 20,32 L 16,12 C 18,-10 10,-32 -4,-40 L -10,-46 L -12,-34 L -24,-18 L -18,-8 L -4,-12 C -4,0 -14,12 -16,32 Z"
              fill={`url(#${uid}-ivory)`}
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
            <circle cx="-11" cy="-24" r="2.2" fill="#3B2410" />
            <rect x="-20" y="30" width="44" height="9" rx="4.5" fill="#9E8560" />
          </g>
        </g>
      )
    }

    // g25: Büyüteç ve etrafında rengârenk parlayan geometrik sembol kartı
    case 'g25_hizli_goz': {
      return (
        <g>
          <rect width="240" height="160" fill="#1A3554" />
          <rect x="28" y="16" width="184" height="128" rx="14" fill="#FFF9EE" stroke="#56B4E9" strokeWidth="3" filter={`url(#${uid}-shadow)`} />
          {/* Scattered colorful geometric symbols */}
          <circle cx="62" cy="48" r="11" fill={`url(#${uid}-red)`} />
          <polygon points="104,36 116,58 92,58" fill={`url(#${uid}-teal)`} />
          <rect x="144" y="36" width="22" height="22" rx="4" fill={`url(#${uid}-purple)`} />
          <polygon points="64,96 76,108 64,120 52,108" fill={`url(#${uid}-blue)`} />
          <circle cx="176" cy="108" r="11" fill={`url(#${uid}-gold)`} />
          <rect x="94" y="96" width="20" height="20" rx="10" fill={`url(#${uid}-red)`} />
          {/* Target glowing star under magnifying glass */}
          <path
            d="M 134,64 L 139,75 L 151,76 L 142,84 L 144,96 L 134,90 L 124,96 L 126,84 L 117,76 L 129,75 Z"
            fill={`url(#${uid}-gold)`}
            filter={`url(#${uid}-glow)`}
          />
          {/* 3D Magnifying Glass */}
          <g transform="translate(134, 80)" filter={`url(#${uid}-shadow)`}>
            <line x1="22" y1="22" x2="48" y2="48" stroke="#E65245" strokeWidth="11" strokeLinecap="round" />
            <circle cx="0" cy="0" r="30" fill="#7CE0FF" fillOpacity="0.24" stroke="#2F95E0" strokeWidth="6" />
            <path d="M -18,-14 A 22,22 0 0,1 6,-22" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
          </g>
        </g>
      )
    }

    // g26: Dönen çift yüzlü rengârenk geometrik karo ızgarası
    case 'g26_dongu_esle': {
      const tiles = [
        [0, 0, '#E65245', '#FFE07A'],
        [1, 0, '#12A87B', '#FFFFFF'],
        [2, 0, '#2F95E0', '#FFE07A'],
        [0, 1, '#C4579E', '#FFFFFF'],
        [2, 1, '#F5B82E', '#1F2937'],
      ] as const
      return (
        <g>
          <rect width="240" height="160" fill="#143B34" />
          <rect x="44" y="18" width="152" height="124" rx="14" fill="#0C2621" stroke="#36C79A" strokeWidth="2" />
          {tiles.map(([c, r, bg, fg], i) => {
            const x = 56 + c * 46
            const y = 30 + r * 52
            return (
              <g key={i} filter={`url(#${uid}-shadow)`}>
                <rect x={x} y={y} width="38" height="42" rx="7" fill={bg} />
                <path d={`M ${x},${y} A 26,26 0 0,1 ${x + 26},${y + 26} L ${x},${y + 26} Z`} fill={fg} opacity="0.88" />
              </g>
            )
          })}
          {/* Center rotating tile */}
          <g transform="translate(121, 103) rotate(-14)" filter={`url(#${uid}-shadow)`}>
            <rect x="-20" y="-22" width="40" height="44" rx="8" fill={`url(#${uid}-teal)`} stroke="#FFF2A8" strokeWidth="2.5" />
            <circle cx="0" cy="0" r="10" fill="#FFF2A8" />
          </g>
          {/* Curved flip arrow */}
          <path d="M 96,74 A 30,30 0 0,1 146,74" fill="none" stroke="#FFF2A8" strokeWidth="3.2" strokeLinecap="round" filter={`url(#${uid}-glow)`} />
          <polygon points="142,68 152,76 140,80" fill="#FFF2A8" />
        </g>
      )
    }

    // g27: İki dairesel kart + ortada parlayan yıldız ortak sembol bağlantısı
    case 'g27_tek_ortak': {
      return (
        <g>
          <rect width="240" height="160" fill="#2A1D3D" />
          {/* Left card */}
          <g filter={`url(#${uid}-shadow)`}>
            <circle cx="72" cy="82" r="54" fill="#FFF9ED" stroke="#F5B82E" strokeWidth="4" />
            <circle cx="48" cy="60" r="10" fill={`url(#${uid}-red)`} />
            <polygon points="56,96 68,116 44,116" fill={`url(#${uid}-teal)`} />
            <rect x="74" y="42" width="16" height="16" rx="4" fill={`url(#${uid}-blue)`} />
          </g>
          {/* Right card */}
          <g filter={`url(#${uid}-shadow)`}>
            <circle cx="168" cy="82" r="54" fill="#FFF9ED" stroke="#56B4E9" strokeWidth="4" />
            <rect x="176" y="50" width="18" height="18" rx="9" fill={`url(#${uid}-purple)`} />
            <polygon points="184,96 196,108 184,120 172,108" fill={`url(#${uid}-red)`} />
            <circle cx="154" cy="48" r="9" fill={`url(#${uid}-teal)`} />
          </g>
          {/* Matching stars on both cards + glowing bridge */}
          <line x1="94" y1="84" x2="146" y2="84" stroke="#FFE46B" strokeWidth="4.5" strokeDasharray="6 4" filter={`url(#${uid}-glow)`} />
          {[94, 146].map((sx) => (
            <path
              key={sx}
              d={`M ${sx},68 L ${sx + 4},78 L ${sx + 15},79 L ${sx + 7},86 L ${sx + 9},97 L ${sx},91 L ${sx - 9},97 L ${sx - 7},86 L ${sx - 15},79 L ${sx - 4},78 Z`}
              fill={`url(#${uid}-gold)`}
              stroke="#FFFFFF"
              strokeWidth="1.2"
              filter={`url(#${uid}-glow)`}
            />
          ))}
        </g>
      )
    }

    // g28: 5 renkli sevimli dizilmiş oyuncak bardak kulesi
    case 'g28_hizli_dizilim': {
      const drawCup = (cx: number, cy: number, grad: string) => (
        <g transform={`translate(${cx}, ${cy})`} filter={`url(#${uid}-shadow)`}>
          <polygon points="-16,-20 16,-20 22,22 -22,22" fill={grad} />
          <ellipse cx="0" cy="-20" rx="16" ry="5" fill="#FFFFFF" opacity="0.55" />
          <ellipse cx="0" cy="22" rx="22" ry="5.5" fill={grad} stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
          <rect x="-10" y="-12" width="5" height="24" rx="2.5" fill="#FFFFFF" opacity="0.45" />
        </g>
      )
      return (
        <g>
          <rect width="240" height="160" fill="#FFF3E0" />
          <rect x="0" y="128" width="240" height="32" fill={`url(#${uid}-wood)`} opacity="0.7" />
          {/* Bottom 3 cups */}
          {drawCup(64, 110, `url(#${uid}-red)`)}
          {drawCup(120, 110, `url(#${uid}-blue)`)}
          {drawCup(176, 110, `url(#${uid}-teal)`)}
          {/* Top 2 cups */}
          {drawCup(92, 66, `url(#${uid}-gold)`)}
          {drawCup(148, 66, `url(#${uid}-purple)`)}
          {/* Sparkles */}
          <path d="M 120,16 L 123,24 L 131,27 L 123,30 L 120,38 L 117,30 L 109,27 L 117,24 Z" fill="#F5B82E" filter={`url(#${uid}-glow)`} />
        </g>
      )
    }

    // g29: Renkli boya paleti, fırça ve yarı boyanmış sevimli yelkenli/kale çizimi
    case 'g29_hafiza_boya': {
      return (
        <g>
          <rect width="240" height="160" fill="#FDF2F8" />
          {/* Sailboat canvas card */}
          <g transform="translate(106, 16)" filter={`url(#${uid}-shadow)`}>
            <rect x="0" y="0" width="114" height="126" rx="10" fill="#FFFFFF" stroke="#D9A3C7" strokeWidth="2.5" />
            {/* Waves */}
            <path d="M 10,104 Q 32,96 56,104 T 104,104 L 104,116 L 10,116 Z" fill={`url(#${uid}-blue)`} />
            {/* Hull */}
            <polygon points="22,86 92,86 80,104 34,104" fill={`url(#${uid}-red)`} />
            {/* Left sail colored */}
            <polygon points="56,22 56,82 22,82" fill={`url(#${uid}-gold)`} stroke="#8C6239" strokeWidth="1.5" />
            {/* Right sail uncolored dashed */}
            <polygon points="62,32 62,82 92,82" fill="#F3F4F6" stroke="#9CA3AF" strokeWidth="2" strokeDasharray="4 3" />
          </g>
          {/* Artist wood palette */}
          <g transform="translate(54, 96)" filter={`url(#${uid}-shadow)`}>
            <ellipse cx="0" cy="0" rx="40" ry="32" fill={`url(#${uid}-wood-frame)`} stroke="#F5D9A9" strokeWidth="1.5" />
            <circle cx="-18" cy="10" r="7" fill="#FDF2F8" />
            <circle cx="-14" cy="-14" r="7" fill={`url(#${uid}-red)`} />
            <circle cx="4" cy="-18" r="7" fill={`url(#${uid}-gold)`} />
            <circle cx="20" cy="-8" r="7" fill={`url(#${uid}-teal)`} />
            <circle cx="16" cy="12" r="7" fill={`url(#${uid}-blue)`} />
          </g>
          {/* Paintbrush */}
          <g transform="translate(88, 66) rotate(-38)" filter={`url(#${uid}-shadow)`}>
            <rect x="-4" y="-34" width="8" height="48" rx="4" fill="#8C4E22" />
            <rect x="-5" y="12" width="10" height="8" fill="#D1D5DB" />
            <path d="M -5,20 Q 0,34 5,20 Z" fill={`url(#${uid}-purple)`} />
          </g>
        </g>
      )
    }

    // g30: Yan yana iki mini güneşli manzara + parlayan kırmızı fark çemberi + büyüteç
    case 'g30_farki_bul': {
      const renderMiniLandscape = (ox: number, hasExtraCloud: boolean) => (
        <g transform={`translate(${ox}, 22)`} filter={`url(#${uid}-shadow)`}>
          <rect x="0" y="0" width="96" height="114" rx="10" fill="#B6E5FF" stroke="#FFFFFF" strokeWidth="3" />
          {/* Sun */}
          <circle cx="22" cy="24" r="11" fill={`url(#${uid}-gold)`} />
          {/* Cloud */}
          <ellipse cx="68" cy="26" rx="14" ry="8" fill="#FFFFFF" />
          {hasExtraCloud && <ellipse cx="52" cy="46" rx="11" ry="6" fill="#FFFFFF" />}
          {/* Hills */}
          <path d="M 0,84 Q 32,58 64,84 T 96,76 L 96,114 L 0,114 Z" fill={`url(#${uid}-teal)`} />
          {/* Cute tree */}
          <rect x="68" y="64" width="6" height="20" fill="#7A441D" />
          <circle cx="71" cy="58" r="12" fill="#0F8F6A" />
        </g>
      )
      return (
        <g>
          <rect width="240" height="160" fill="#203854" />
          {renderMiniLandscape(18, false)}
          {renderMiniLandscape(126, true)}
          {/* Glowing red difference circle */}
          <circle cx="178" cy="68" r="16" fill="none" stroke="#FF4A3D" strokeWidth="3.5" filter={`url(#${uid}-glow)`} />
          {/* Mini magnifier handle */}
          <line x1="190" y1="80" x2="210" y2="100" stroke="#F5B82E" strokeWidth="7" strokeLinecap="round" />
        </g>
      )
    }

    // g31: Sevimli renkli laboratuvar canlısı, portal girdabı ve yön okları
    case 'g31_laboratuvar_izi': {
      return (
        <g>
          <rect width="240" height="160" fill="#13293D" />
          {/* Portal vortex */}
          <g transform="translate(174, 78)" filter={`url(#${uid}-glow)`}>
            <circle cx="0" cy="0" r="34" fill="#0E6B6B" opacity="0.45" />
            <circle cx="0" cy="0" r="24" fill="none" stroke="#56F0C8" strokeWidth="4" strokeDasharray="16 8" />
            <circle cx="0" cy="0" r="14" fill="none" stroke="#C478FF" strokeWidth="3.5" strokeDasharray="10 6" />
            <circle cx="0" cy="0" r="6" fill="#FFFFFF" />
          </g>
          {/* Direction arrows */}
          <path d="M 96,78 L 130,78" stroke="#FFE37A" strokeWidth="4.5" strokeLinecap="round" filter={`url(#${uid}-glow)`} />
          <polygon points="126,69 140,78 126,87" fill="#FFE37A" />
          {/* Cute round lab creature */}
          <g transform="translate(64, 82)" filter={`url(#${uid}-shadow)`}>
            <line x1="-10" y1="-28" x2="-16" y2="-40" stroke="#8CF5CE" strokeWidth="3" strokeLinecap="round" />
            <circle cx="-16" cy="-42" r="4" fill="#FFE37A" />
            <line x1="10" y1="-28" x2="16" y2="-40" stroke="#8CF5CE" strokeWidth="3" strokeLinecap="round" />
            <circle cx="16" cy="-42" r="4" fill="#FFE37A" />
            <circle cx="0" cy="0" r="30" fill={`url(#${uid}-teal)`} />
            <circle cx="-10" cy="-4" r="7.5" fill="#FFFFFF" />
            <circle cx="10" cy="-4" r="7.5" fill="#FFFFFF" />
            <circle cx="-8" cy="-4" r="3.8" fill="#122030" />
            <circle cx="12" cy="-4" r="3.8" fill="#122030" />
            <path d="M -8,10 Q 0,17 8,10" fill="none" stroke="#083B2B" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </g>
      )
    }

    // g32: Kilitli sarı bariyer, anahtar sensörü ve oyuncak mercan araba
    case 'g32_kavsak_ac': {
      return (
        <g>
          <rect width="240" height="160" fill="#2A3342" />
          {/* Road */}
          <rect x="0" y="54" width="240" height="58" fill="#3D485C" />
          <line x1="0" y1="83" x2="240" y2="83" stroke="#F8D264" strokeWidth="3" strokeDasharray="12 10" opacity="0.65" />
          {/* Glowing key sensor pad */}
          <g transform="translate(94, 34)" filter={`url(#${uid}-glow)`}>
            <rect x="-18" y="-14" width="36" height="28" rx="7" fill={`url(#${uid}-gold)`} stroke="#FFF6C4" strokeWidth="2" />
            <circle cx="-4" cy="0" r="5" fill="none" stroke="#5A3600" strokeWidth="2.5" />
            <line x1="1" y1="0" x2="11" y2="0" stroke="#5A3600" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          {/* Yellow/black striped barrier */}
          <g transform="translate(158, 36)" filter={`url(#${uid}-shadow)`}>
            <rect x="-6" y="0" width="14" height="92" rx="4" fill="#F5B82E" stroke="#1F2937" strokeWidth="2" />
            {[10, 30, 50, 70].map((sy) => (
              <polygon key={sy} points={`-5,${sy} 7,${sy - 6} 7,${sy + 4} -5,${sy + 10}`} fill="#1F2937" />
            ))}
          </g>
          {/* Cute coral toy car */}
          <g transform="translate(76, 84)" filter={`url(#${uid}-shadow)`}>
            <rect x="-34" y="-16" width="68" height="32" rx="11" fill={`url(#${uid}-red)`} stroke="#FFB8B0" strokeWidth="1.5" />
            <rect x="-14" y="-11" width="26" height="22" rx="6" fill="#C7EEFF" opacity="0.9" />
            <circle cx="28" cy="-8" r="3" fill="#FFF4A8" />
            <circle cx="28" cy="8" r="3" fill="#FFF4A8" />
          </g>
        </g>
      )
    }

    // g33: 6×6 otoparkta rengârenk oyuncak araçlar ve çıkışa giden mercan araba
    case 'g33_cikis_yolu': {
      return (
        <g>
          <rect width="240" height="160" fill="#263140" />
          <rect x="24" y="14" width="174" height="132" rx="12" fill="#374559" stroke="#7E93B0" strokeWidth="3" />
          {/* Exit opening */}
          <rect x="194" y="64" width="12" height="34" fill="#263140" />
          {/* Parked vertical blue truck */}
          <rect x="38" y="24" width="26" height="72" rx="8" fill={`url(#${uid}-blue)`} filter={`url(#${uid}-shadow)`} />
          {/* Parked horizontal gold car */}
          <rect x="76" y="26" width="66" height="26" rx="8" fill={`url(#${uid}-gold)`} filter={`url(#${uid}-shadow)`} />
          {/* Parked vertical teal truck */}
          <rect x="156" y="24" width="26" height="54" rx="8" fill={`url(#${uid}-teal)`} filter={`url(#${uid}-shadow)`} />
          {/* Parked horizontal purple car */}
          <rect x="66" y="108" width="76" height="26" rx="8" fill={`url(#${uid}-purple)`} filter={`url(#${uid}-shadow)`} />
          {/* Hero coral car heading to exit */}
          <g transform="translate(114, 81)" filter={`url(#${uid}-shadow)`}>
            <rect x="-32" y="-14" width="64" height="28" rx="9" fill={`url(#${uid}-red)`} stroke="#FFD0C9" strokeWidth="1.8" />
            <rect x="-12" y="-9" width="22" height="18" rx="5" fill="#D4F2FF" />
          </g>
          {/* Glowing exit arrow */}
          <path d="M 176,81 L 214,81" stroke="#FFE37A" strokeWidth="5" strokeLinecap="round" filter={`url(#${uid}-glow)`} />
          <polygon points="210,71 226,81 210,91" fill="#FFE37A" />
        </g>
      )
    }

    // g34: Ahşap çerçeveye oturan rengârenk 5-kareli pentomino ahşap bloklar
    case 'g34_besli_alan': {
      const s = 22
      const ox = 46
      const oy = 24
      const block = (cells: Array<[number, number]>, grad: string, dx = 0, dy = 0) => (
        <g transform={`translate(${dx}, ${dy})`} filter={`url(#${uid}-shadow)`}>
          {cells.map(([c, r], i) => (
            <rect
              key={i}
              x={ox + c * s}
              y={oy + r * s}
              width={s - 1.5}
              height={s - 1.5}
              rx="3.5"
              fill={grad}
              stroke="#FFFFFF"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
          ))}
        </g>
      )
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="38" y="16" width="164" height="128" rx="12" fill="#4A2A12" stroke="#EBC993" strokeWidth="2.5" />
          {block([[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], `url(#${uid}-red)`)}
          {block([[1, 0], [2, 0], [3, 0], [2, 1], [2, 2]], `url(#${uid}-teal)`)}
          {block([[1, 1], [1, 2], [2, 3], [3, 3], [3, 2]], `url(#${uid}-gold)`)}
          {block([[4, 0], [5, 0], [5, 1], [5, 2], [6, 2]], `url(#${uid}-blue)`)}
          {/* Hovering purple piece fitting in */}
          {block([[4, 2], [4, 3], [4, 4], [5, 3], [6, 3]], `url(#${uid}-purple)`, 5, -7)}
        </g>
      )
    }

    // g35: 3D yükselen şeffaf/renkli geçit kuleleri ve parlayan cam bilye rotası
    case 'g35_dusen_bilye': {
      return (
        <g>
          <rect width="240" height="160" fill="#172438" />
          {/* Base grid */}
          <polygon points="28,128 120,96 212,128 120,154" fill="#2A3E5C" stroke="#6290C8" strokeWidth="1.8" />
          {/* Tall purple tower left */}
          <g filter={`url(#${uid}-shadow)`}>
            <rect x="46" y="28" width="32" height="92" rx="6" fill={`url(#${uid}-purple)`} fillOpacity="0.88" stroke="#F8C8EB" strokeWidth="1.5" />
            <rect x="52" y="36" width="6" height="74" rx="3" fill="#FFFFFF" opacity="0.35" />
          </g>
          {/* Medium blue tower center */}
          <g filter={`url(#${uid}-shadow)`}>
            <rect x="104" y="52" width="32" height="76" rx="6" fill={`url(#${uid}-blue)`} fillOpacity="0.88" stroke="#BAE8FF" strokeWidth="1.5" />
            <rect x="110" y="60" width="6" height="58" rx="3" fill="#FFFFFF" opacity="0.35" />
          </g>
          {/* Short red target tower right */}
          <g filter={`url(#${uid}-shadow)`}>
            <rect x="162" y="84" width="32" height="44" rx="6" fill={`url(#${uid}-red)`} stroke="#FFC4BD" strokeWidth="1.5" />
          </g>
          {/* Luminous marble path */}
          <path
            d="M 62,28 L 62,56 L 120,56 L 120,88 L 178,88"
            fill="none"
            stroke="#8CF5FF"
            strokeWidth="3.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
            filter={`url(#${uid}-glow)`}
          />
          {/* Glowing glass marble */}
          <GlossSphere cx={120} cy={56} r={11} fill={`url(#${uid}-ivory)`} />
        </g>
      )
    }

    // g36: Parlayan lazer kaynağı, 45° aynalar, yansıyan neon ışın ve yanan hedef!
    case 'g36_isin_aynasi':
    default: {
      return (
        <g>
          <rect width="240" height="160" fill="#0F172A" />
          {/* Subtle grid */}
          {[40, 80, 120, 160, 200].map((gx) => (
            <line key={`lx-${gx}`} x1={gx} y1="10" x2={gx} y2="150" stroke="#1E293B" strokeWidth="1.2" />
          ))}
          {[40, 80, 120].map((gy) => (
            <line key={`ly-${gy}`} x1="10" y1={gy} x2="230" y2={gy} stroke="#1E293B" strokeWidth="1.2" />
          ))}
          {/* Neon laser beam bouncing off two 45-degree mirrors */}
          <polyline
            points="44,116 116,116 116,44 192,44"
            fill="none"
            stroke="#22F5A8"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#${uid}-glow)`}
          />
          <polyline
            points="44,116 116,116 116,44 192,44"
            fill="none"
            stroke="#E6FFF5"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Laser emitter */}
          <g transform="translate(36, 116)" filter={`url(#${uid}-shadow)`}>
            <rect x="-18" y="-14" width="32" height="28" rx="6" fill={`url(#${uid}-red)`} stroke="#FFB8B0" strokeWidth="1.5" />
            <circle cx="12" cy="0" r="5" fill="#22F5A8" filter={`url(#${uid}-glow)`} />
          </g>
          {/* Mirror 1 (45 deg at 116,116) */}
          <g transform="translate(116, 116) rotate(-45)" filter={`url(#${uid}-shadow)`}>
            <rect x="-20" y="-4" width="40" height="8" rx="3" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.5" />
          </g>
          {/* Mirror 2 (45 deg at 116,44) */}
          <g transform="translate(116, 44) rotate(-45)" filter={`url(#${uid}-shadow)`}>
            <rect x="-20" y="-4" width="40" height="8" rx="3" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.5" />
          </g>
          {/* Glowing lit target */}
          <g transform="translate(198, 44)" filter={`url(#${uid}-glow)`}>
            <circle cx="0" cy="0" r="18" fill={`url(#${uid}-gold)`} opacity="0.35" />
            <circle cx="0" cy="0" r="13" fill={`url(#${uid}-gold)`} stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="0" cy="0" r="5" fill="#FFFFFF" />
          </g>
        </g>
      )
    }
    case 'g38_carpisan_sayilar': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="26" y="16" width="188" height="128" rx="12" fill={`url(#${uid}-felt)`} stroke="#FFE8B5" strokeWidth="2.5" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={42 + c * 32}
                y={26 + r * 26}
                width="26"
                height="22"
                rx="4"
                fill="#FFF5DC"
                stroke="#C69553"
                strokeWidth="1.2"
              />
            )),
          )}
          {/* Basketball & Soccer balls */}
          <g filter={`url(#${uid}-shadow)`}>
            <circle cx="55" cy="63" r="9.5" fill="#FF7A1A" stroke="#7A2E05" strokeWidth="1.6" />
            <circle cx="87" cy="63" r="9.5" fill="#FF7A1A" stroke="#7A2E05" strokeWidth="1.6" />
            <circle cx="119" cy="63" r="9.5" fill="#FF7A1A" stroke="#7A2E05" strokeWidth="1.6" />
            <circle cx="151" cy="63" r="9.5" fill="#FF7A1A" stroke="#7A2E05" strokeWidth="1.6" />
            <circle cx="119" cy="89" r="9.5" fill="#F8FBFF" stroke="#1E3A5F" strokeWidth="1.6" />
            <circle cx="151" cy="89" r="9.5" fill="#F8FBFF" stroke="#1E3A5F" strokeWidth="1.6" />
          </g>
        </g>
      )
    }
    case 'g39_resimli_sozler': {
      return (
        <g>
          <rect width="240" height="160" fill={`url(#${uid}-wood)`} />
          <rect x="28" y="18" width="184" height="84" rx="12" fill="#FFF8E9" stroke="#9F7036" strokeWidth="3" />
          <rect x="86" y="28" width="68" height="16" rx="8" fill="#F3DEB3" />
          <circle cx="120" cy="64" r="14" fill="#2CA391" opacity="0.85" />
          <path d="M120 50 C126 58 128 65 120 74 C112 65 114 58 120 50 Z" fill="#FFFDF7" opacity="0.85" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={54 + i * 28}
              y="114"
              width="22"
              height="26"
              rx="6"
              fill="#FFFDF7"
              stroke="#C69553"
              strokeWidth="2"
            />
          ))}
        </g>
      )
    }
    case 'g40_uzayda_sayi_ziplama': {
      return (
        <g>
          <rect width="240" height="160" fill="#13173E" />
          <circle cx="44" cy="34" r="16" fill="#4338CA" opacity="0.55" />
          <circle cx="198" cy="126" r="18" fill="#0284C7" opacity="0.45" />
          <ellipse cx="198" cy="126" rx="30" ry="7" fill="none" stroke="#93C5FD" strokeWidth="2" transform="rotate(-18 198 126)" />
          <path d="M 48 126 L 96 102 L 138 78 L 184 44" fill="none" stroke="#93C5FD" strokeWidth="2.5" strokeDasharray="5 5" opacity="0.6" />
          {[
            { x: 48, y: 126, r: 14, label: '1' },
            { x: 96, y: 102, r: 14, label: '2' },
            { x: 138, y: 78, r: 16, label: '5' },
            { x: 184, y: 44, r: 22, label: '10' },
          ].map((s) => (
            <g key={s.label}>
              <circle cx={s.x} cy={s.y} r={s.r} fill="#FFD166" stroke="#F59E0B" strokeWidth="2" />
              <text
                x={s.x}
                y={s.y + 5}
                textAnchor="middle"
                fontSize={s.r > 18 ? '14' : '11'}
                fontWeight="800"
                fill="#1E1B4B"
              >
                {s.label}
              </text>
            </g>
          ))}
        </g>
      )
    }
    case 'g41_kankalar': {
      return (
        <g>
          <rect width="240" height="160" fill="#FFF4E0" />
          <rect x="26" y="34" width="56" height="68" rx="14" fill="#FFFFFF" stroke="#FF7A59" strokeWidth="3" />
          <text x="54" y="78" textAnchor="middle" fontSize="28" fontWeight="800" fill="#2A2038">3</text>
          <text x="96" y="76" textAnchor="middle" fontSize="24" fontWeight="800" fill="#D97706">+</text>
          <rect x="110" y="34" width="56" height="68" rx="14" fill="#DCFCE7" stroke="#22C55E" strokeWidth="3" />
          <text x="138" y="78" textAnchor="middle" fontSize="28" fontWeight="800" fill="#15803D">7</text>
          <text x="178" y="76" textAnchor="middle" fontSize="24" fontWeight="800" fill="#D97706">=</text>
          <circle cx="206" cy="68" r="22" fill="#FDE68A" stroke="#F59E0B" strokeWidth="3" />
          <text x="206" y="76" textAnchor="middle" fontSize="20" fontWeight="800" fill="#78350F">10</text>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <circle
              key={i}
              cx={38 + i * 18}
              cy="128"
              r="6"
              fill={i < 3 ? '#FF7A59' : '#22C55E'}
            />
          ))}
        </g>
      )
    }
    case 'g42_yirmi_icinde_islemler': {
      return (
        <g>
          <rect width="240" height="160" fill="#EEF7FF" />
          <rect x="24" y="36" width="50" height="58" rx="12" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="3" />
          <text x="49" y="74" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0F172A">8</text>
          <text x="88" y="72" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0284C7">+</text>
          <rect x="102" y="36" width="50" height="58" rx="12" fill="#FFFFFF" stroke="#FB923C" strokeWidth="3" />
          <text x="127" y="74" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0F172A">5</text>
          <text x="166" y="72" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0284C7">=</text>
          <rect x="180" y="36" width="42" height="58" rx="12" fill="#DCFCE7" stroke="#22C55E" strokeWidth="3" />
          <text x="201" y="74" textAnchor="middle" fontSize="22" fontWeight="800" fill="#15803D">13</text>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <circle key={`t-${i}`} cx={38 + i * 18} cy="116" r="5.5" fill={i < 8 ? '#38BDF8' : '#FB923C'} />
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <circle key={`b-${i}`} cx={38 + i * 18} cy="134" r="5.5" fill={i < 3 ? '#FB923C' : '#CBD5E1'} />
          ))}
        </g>
      )
    }
  }
}

export function GameCoverArt({ gameId, name }: { gameId: string; name: string }) {
  const uid = useId()
  if (gameId === 'g37_kurbaga') {
    return (
      <div className="frog-cover" role="img" aria-label={name}>
        <span><span className="frog-piece"><i /><i /></span></span>
        <span><span className="frog-piece" data-gold="true"><i /><i /><b>?</b></span></span>
        <span><span className="frog-piece"><i /><i /></span></span>
      </div>
    )
  }

  const photo = PHOTO_COVERS[gameId]
  if (photo) {
    return <img src={photo} alt={name} className="cover-img" loading="lazy" />
  }

  return (
    <svg
      viewBox="0 0 240 160"
      className="cover-svg"
      role="img"
      aria-label={name}
      preserveAspectRatio="xMidYMid slice"
    >
      <CoverDefs uid={uid} />
      {renderScene(gameId, uid)}
      <rect width="240" height="160" fill={`url(#${uid}-studio)`} pointerEvents="none" />
    </svg>
  )
}
