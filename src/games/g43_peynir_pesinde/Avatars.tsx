import type { OpponentId, Player } from './rules'

export function CheeseIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M4 15.5L26 7.5L28.5 18.5L5.5 24.5Z"
        fill="#FACC15"
        stroke="#B45309"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 15.5L28.5 18.5L27 25.5L5.5 24.5Z"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14.5" r="2.2" fill="#D97706" />
      <circle cx="21.5" cy="13" r="1.6" fill="#D97706" />
      <circle cx="12" cy="21" r="1.8" fill="#B45309" />
      <circle cx="21" cy="21.5" r="1.5" fill="#B45309" />
    </svg>
  )
}

export function MouseBadgeIcon({ player, size = 40 }: { player: Player; size?: number }) {
  const isP1 = player === 1
  const bg = isP1 ? '#60A5FA' : '#FCA5A5'
  const ring = isP1 ? '#2563EB' : '#DC2626'
  const fur = isP1 ? '#F1F5F9' : '#C08460'
  const furShade = isP1 ? '#CBD5E1' : '#9A6342'
  const collar = isP1 ? '#2563EB' : '#E11D48'

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={bg} stroke={ring} strokeWidth="2.5" />
      {/* Tail */}
      <path
        d="M34 34 C40 34, 41 27, 36 25"
        fill="none"
        stroke="#F472B6"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse cx="25" cy="31" rx="9" ry="7.5" fill={fur} stroke={furShade} strokeWidth="1.3" />
      {/* Collar */}
      <path d="M17.5 27.5 Q24 31.5 30.5 27.5" fill="none" stroke={collar} strokeWidth="3.5" strokeLinecap="round" />
      {/* Ears */}
      <circle cx="16.5" cy="14.5" r="5.5" fill={fur} stroke={furShade} strokeWidth="1.2" />
      <circle cx="16.5" cy="14.8" r="3.4" fill="#F9A8D4" />
      <circle cx="29.5" cy="14.5" r="5.5" fill={fur} stroke={furShade} strokeWidth="1.2" />
      <circle cx="29.5" cy="14.8" r="3.4" fill="#F9A8D4" />
      {/* Head */}
      <ellipse cx="23" cy="22" rx="8.2" ry="7" fill={fur} stroke={furShade} strokeWidth="1.2" />
      {/* Eyes */}
      <circle cx="19.5" cy="20.5" r="1.7" fill="#1E293B" />
      <circle cx="25.8" cy="20.5" r="1.7" fill="#1E293B" />
      <circle cx="19" cy="19.9" r="0.6" fill="#FFFFFF" />
      <circle cx="25.3" cy="19.9" r="0.6" fill="#FFFFFF" />
      {/* Nose */}
      <ellipse cx="22.5" cy="24.2" rx="2.1" ry="1.5" fill="#F472B6" />
    </svg>
  )
}

export function OpponentAvatar({ id, size = 48 }: { id: OpponentId; size?: number }) {
  if (id === 'spark') {
    // Cute golden terrier puppy
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
        {/* Ears */}
        <path d="M14 26 Q10 12 22 16 L24 26 Z" fill="#B45309" />
        <path d="M50 26 Q54 12 42 16 L40 26 Z" fill="#B45309" />
        {/* Head */}
        <ellipse cx="32" cy="34" rx="16" ry="15" fill="#F59E0B" />
        <ellipse cx="32" cy="39" rx="10.5" ry="9" fill="#FDE68A" />
        {/* Eyes */}
        <circle cx="25.5" cy="31" r="2.7" fill="#1E1B18" />
        <circle cx="38.5" cy="31" r="2.7" fill="#1E1B18" />
        <circle cx="24.7" cy="30" r="0.9" fill="#FFFFFF" />
        <circle cx="37.7" cy="30" r="0.9" fill="#FFFFFF" />
        {/* Nose & Smile */}
        <ellipse cx="32" cy="37.5" rx="3.4" ry="2.4" fill="#1E1B18" />
        <path d="M27.5 41.5 Q32 45 36.5 41.5" fill="none" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
        <ellipse cx="32" cy="43.8" rx="2.4" ry="2.8" fill="#FB7185" />
      </svg>
    )
  }

  if (id === 'eddie') {
    // Fluffy golden-cream pekinese dog
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#FFEDD5" stroke="#EA580C" strokeWidth="2.5" />
        {/* Fluffy ruff */}
        <circle cx="20" cy="34" r="10" fill="#D97706" />
        <circle cx="44" cy="34" r="10" fill="#D97706" />
        <ellipse cx="32" cy="35" rx="16.5" ry="14" fill="#FBBF24" />
        {/* Dark muzzle mask */}
        <ellipse cx="32" cy="38" rx="8.5" ry="6.2" fill="#92400E" />
        {/* Eyes */}
        <circle cx="24.5" cy="31" r="3" fill="#1C1917" />
        <circle cx="39.5" cy="31" r="3" fill="#1C1917" />
        <circle cx="23.6" cy="30" r="1" fill="#FFFFFF" />
        <circle cx="38.6" cy="30" r="1" fill="#FFFFFF" />
        {/* Nose */}
        <ellipse cx="32" cy="36.5" rx="3.2" ry="2.2" fill="#1C1917" />
        <path d="M28 40.5 Q32 43 36 40.5" fill="none" stroke="#451A03" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }

  if (id === 'caddy') {
    // Alert tabby cat
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#F3E8D0" stroke="#9A3412" strokeWidth="2.5" />
        {/* Pointy cat ears */}
        <path d="M16 27 L14 11 L27 20 Z" fill="#C27D48" stroke="#7C2D12" strokeWidth="1.3" />
        <path d="M48 27 L50 11 L37 20 Z" fill="#C27D48" stroke="#7C2D12" strokeWidth="1.3" />
        <path d="M17.5 24.5 L16.5 14.5 L24.5 20.5 Z" fill="#FDBA74" />
        <path d="M46.5 24.5 L47.5 14.5 L39.5 20.5 Z" fill="#FDBA74" />
        {/* Head */}
        <ellipse cx="32" cy="35" rx="16" ry="14" fill="#D99B66" />
        {/* Forehead tabby stripes */}
        <path d="M32 21.5 L32 26.5 M27.5 22.5 L28.5 26.5 M36.5 22.5 L35.5 26.5" stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" />
        {/* Cheeks */}
        <ellipse cx="32" cy="40.5" rx="8.5" ry="5.5" fill="#FEF3C7" />
        {/* Eyes */}
        <ellipse cx="25" cy="33" rx="3" ry="3.3" fill="#15803D" />
        <ellipse cx="39" cy="33" rx="3" ry="3.3" fill="#15803D" />
        <ellipse cx="25" cy="33" rx="1.4" ry="2.4" fill="#0F172A" />
        <ellipse cx="39" cy="33" rx="1.4" ry="2.4" fill="#0F172A" />
        <circle cx="24" cy="31.8" r="0.9" fill="#FFFFFF" />
        <circle cx="38" cy="31.8" r="0.9" fill="#FFFFFF" />
        {/* Nose & whiskers */}
        <path d="M29.5 38 L34.5 38 L32 40.5 Z" fill="#FB7185" />
        <path d="M13 37 L21 38 M13 41 L21 40 M51 37 L43 38 M51 41 L43 40" stroke="#78350F" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    )
  }

  // Anatoli: fierce golden-spotted leopard
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#451A03" stroke="#F59E0B" strokeWidth="2.5" />
      {/* Round leopard ears */}
      <circle cx="17" cy="18" r="6" fill="#D97706" stroke="#78350F" strokeWidth="1.4" />
      <circle cx="47" cy="18" r="6" fill="#D97706" stroke="#78350F" strokeWidth="1.4" />
      <circle cx="17" cy="18" r="3" fill="#451A03" />
      <circle cx="47" cy="18" r="3" fill="#451A03" />
      {/* Face */}
      <ellipse cx="32" cy="35" rx="16.5" ry="15" fill="#F59E0B" />
      {/* Spots */}
      <circle cx="22" cy="25" r="2.1" fill="#451A03" />
      <circle cx="42" cy="25" r="2.1" fill="#451A03" />
      <circle cx="32" cy="23" r="1.8" fill="#451A03" />
      <circle cx="19" cy="35" r="1.8" fill="#451A03" />
      <circle cx="45" cy="35" r="1.8" fill="#451A03" />
      {/* Fierce brows */}
      <path d="M21 29 L28 31.5 M43 29 L36 31.5" stroke="#451A03" strokeWidth="2.4" strokeLinecap="round" />
      {/* Amber eyes */}
      <ellipse cx="25" cy="33.5" rx="2.9" ry="2.6" fill="#FEF08A" />
      <ellipse cx="39" cy="33.5" rx="2.9" ry="2.6" fill="#FEF08A" />
      <circle cx="25" cy="33.5" r="1.5" fill="#1C1917" />
      <circle cx="39" cy="33.5" r="1.5" fill="#1C1917" />
      {/* Muzzle */}
      <ellipse cx="32" cy="41.5" rx="8.5" ry="5.5" fill="#FEF3C7" />
      <path d="M29 38.5 L35 38.5 L32 41.5 Z" fill="#7C2D12" />
      <path d="M27.5 43.5 Q32 46 36.5 43.5" fill="none" stroke="#451A03" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
