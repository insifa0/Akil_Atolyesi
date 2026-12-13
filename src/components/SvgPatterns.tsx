// Realistic Tabletop SVG <defs> with lacquered 3D wood/ceramic gradients, real textures & grayscale-safe patterns
import woodTextureUrl from '../assets/textures/wood_texture.jpg'
import feltTextureUrl from '../assets/textures/felt_texture.jpg'
import marbleIvoryUrl from '../assets/textures/marble_ivory.jpg'
import marbleCoralUrl from '../assets/textures/marble_coral.jpg'
import stoneSlateUrl from '../assets/textures/stone_slate.jpg'
import ceramicSpeckleUrl from '../assets/textures/ceramic_speckle.jpg'

export function SvgTabletopDefs() {
  return (
    <defs>
      {/* Realistic Wood, Felt, Marble, Stone & Ceramic SVG Texture Patterns */}
      <pattern id="tex-wood" width="180" height="180" patternUnits="userSpaceOnUse">
        <image
          href={woodTextureUrl}
          x="0"
          y="0"
          width="180"
          height="180"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect width="180" height="180" fill="#FFF3D6" opacity="0.22" />
      </pattern>

      <pattern id="tex-felt" width="160" height="160" patternUnits="userSpaceOnUse">
        <image
          href={feltTextureUrl}
          x="0"
          y="0"
          width="160"
          height="160"
          preserveAspectRatio="xMidYMid slice"
        />
      </pattern>

      <pattern id="tex-marble-ivory" width="140" height="140" patternUnits="userSpaceOnUse">
        <image
          href={marbleIvoryUrl}
          x="0"
          y="0"
          width="140"
          height="140"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect width="140" height="140" fill="#FFFDF6" opacity="0.14" />
      </pattern>

      <pattern id="tex-marble-coral" width="140" height="140" patternUnits="userSpaceOnUse">
        <image
          href={marbleCoralUrl}
          x="0"
          y="0"
          width="140"
          height="140"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect width="140" height="140" fill="#FF6B66" opacity="0.12" />
      </pattern>

      <pattern id="tex-stone-slate" width="150" height="150" patternUnits="userSpaceOnUse">
        <image
          href={stoneSlateUrl}
          x="0"
          y="0"
          width="150"
          height="150"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect width="150" height="150" fill="#2A3142" opacity="0.1" />
      </pattern>

      <pattern id="tex-ceramic" width="130" height="130" patternUnits="userSpaceOnUse">
        <image
          href={ceramicSpeckleUrl}
          x="0"
          y="0"
          width="130"
          height="130"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect width="130" height="130" fill="#FFF9EE" opacity="0.14" />
      </pattern>

      <linearGradient id="glazed-board-cell" x2="20%" y2="100%">
        <stop stopColor="#407f72" />
        <stop offset=".22" stopColor="#2d695f" />
        <stop offset="1" stopColor="#1b4c46" />
      </linearGradient>
      {/* Team 1: Lacquered Warm Pearl / Honey Ivory */}
      <radialGradient id="grad-ivory" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="24%" stopColor="#FFFDF4" />
        <stop offset="58%" stopColor="#F8E4B6" />
        <stop offset="86%" stopColor="#DAB26B" />
        <stop offset="100%" stopColor="#B5863E" />
      </radialGradient>

      {/* Team 2: Glossy Ceramic Coral Red */}
      <radialGradient id="grad-coral" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#FFD2CF" />
        <stop offset="22%" stopColor="#FF8884" />
        <stop offset="56%" stopColor="#F54D4A" />
        <stop offset="85%" stopColor="#C22A28" />
        <stop offset="100%" stopColor="#8D1716" />
      </radialGradient>

      {/* Team 3: Polished Honey Amber */}
      <radialGradient id="grad-amber" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#FFF5BE" />
        <stop offset="22%" stopColor="#FFD54F" />
        <stop offset="56%" stopColor="#F9A800" />
        <stop offset="85%" stopColor="#CB6E00" />
        <stop offset="100%" stopColor="#944A00" />
      </radialGradient>

      {/* Team 4: Glazed Ocean Sky */}
      <radialGradient id="grad-sky" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#D6F3FF" />
        <stop offset="22%" stopColor="#6FD2FF" />
        <stop offset="56%" stopColor="#1FA8EB" />
        <stop offset="85%" stopColor="#0270B5" />
        <stop offset="100%" stopColor="#014B7F" />
      </radialGradient>

      {/* Team 5: Lacquered Emerald Jade */}
      <radialGradient id="grad-jade" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#C9FDE0" />
        <stop offset="22%" stopColor="#62EB9E" />
        <stop offset="56%" stopColor="#24BE65" />
        <stop offset="85%" stopColor="#158444" />
        <stop offset="100%" stopColor="#0C592C" />
      </radialGradient>

      {/* Team 6: Glossy Berry Rose */}
      <radialGradient id="grad-rose" cx="42%" cy="38%" fx="28%" fy="22%" r="64%">
        <stop offset="0%" stopColor="#FFD1E3" />
        <stop offset="22%" stopColor="#FF7EB0" />
        <stop offset="56%" stopColor="#E63570" />
        <stop offset="85%" stopColor="#AD124C" />
        <stop offset="100%" stopColor="#780834" />
      </radialGradient>

      {/* Grayscale-safe Patterns (preserved & brightened) */}
      <pattern id="pat-ivory" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#FFF3D1" />
        <circle cx="4" cy="4" r="1.25" fill="#B5893D" opacity="0.55" />
      </pattern>

      <pattern id="pat-coral" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="#FF5E5B" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#9B1F1E" strokeWidth="2.4" opacity="0.45" />
      </pattern>

      <pattern id="pat-amber" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#FFB300" />
        <path d="M0 8 L4 0 L8 8 Z" fill="#9E5700" opacity="0.32" />
      </pattern>

      <pattern id="pat-sky" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#29B6F6" />
        <rect x="2" y="2" width="4" height="4" fill="#01579B" opacity="0.32" />
      </pattern>

      <pattern id="pat-jade" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#2ECC71" />
        <line x1="0" y1="4" x2="8" y2="4" stroke="#0F6B36" strokeWidth="1.8" opacity="0.42" />
        <line x1="4" y1="0" x2="4" y2="8" stroke="#0F6B36" strokeWidth="1.8" opacity="0.42" />
      </pattern>

      <pattern id="pat-rose" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect width="8" height="8" fill="#EC407A" />
        <line x1="0" y1="0" x2="0" y2="8" stroke="#880E4F" strokeWidth="2" opacity="0.42" />
      </pattern>

      <filter id="piece-shadow" x="-25%" y="-25%" width="155%" height="160%">
        <feDropShadow dx="0" dy="3.5" stdDeviation="2.4" floodColor="#4A2C10" floodOpacity="0.34" />
      </filter>

      <filter id="piece-lifted" x="-30%" y="-30%" width="165%" height="175%">
        <feDropShadow dx="0" dy="8" stdDeviation="4.5" floodColor="#3A2008" floodOpacity="0.42" />
      </filter>

      {/* Tactile stone/marble emboss & bright top specular bevel rim */}
      <filter id="stone-bevel" x="-25%" y="-25%" width="155%" height="160%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="bevelBlur" />
        <feSpecularLighting
          in="bevelBlur"
          surfaceScale="2.8"
          specularConstant="0.88"
          specularExponent="24"
          lightingColor="#FFFDF5"
          result="bevelSpec"
        >
          <feDistantLight azimuth="235" elevation="56" />
        </feSpecularLighting>
        <feComposite in="bevelSpec" in2="SourceAlpha" operator="in" result="bevelRim" />
        <feComposite
          in="SourceGraphic"
          in2="bevelRim"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="0.46"
          k4="0"
          result="beveledStone"
        />
        <feDropShadow
          in="beveledStone"
          dx="0"
          dy="3.2"
          stdDeviation="2.2"
          floodColor="#3B210B"
          floodOpacity="0.34"
        />
      </filter>
    </defs>
  )
}
