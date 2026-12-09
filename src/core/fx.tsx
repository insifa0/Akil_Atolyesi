// Shared Mobile Game Feel (Juice) FX Components: Confetti, Sparkle Bursts, Floating Callouts

const CONFETTI_COLORS = ['#ed6e59', '#ffcb46', '#66cabe', '#a4ca6d', '#fff0cf']

const CONFETTI_PIECES = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: ((i * 29 + 7) % 94) + 3,
  delay: ((i * 73) % 650) / 1000,
  duration: 1.55 + ((i * 37) % 90) / 100,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  size: 8 + (i % 4) * 3,
  rotate: (i * 47) % 360,
  shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'rect' : 'diamond',
}))

export function ConfettiOverlay({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <div className="confetti-layer" aria-hidden="true">
      {CONFETTI_PIECES.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.shape === 'rect' ? p.size * 0.55 : p.size,
            backgroundColor: p.color,
            borderRadius: p.shape === 'circle' ? '50%' : '3px',
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  )
}

export function SparkleBurst({
  x,
  y,
  color = '#FFB300',
  radius = 18,
}: {
  x: number
  y: number
  color?: string
  radius?: number
}) {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <g className="svg-sparkle-burst" style={{ transformOrigin: `${x}px ${y}px` }} pointerEvents="none">
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={3}
        className="svg-sparkle-ring"
      />
      {rays.map((deg) => {
        const rad = (deg * Math.PI) / 180
        const x1 = x + Math.cos(rad) * (radius * 0.45)
        const y1 = y + Math.sin(rad) * (radius * 0.45)
        const x2 = x + Math.cos(rad) * (radius * 1.15)
        const y2 = y + Math.sin(rad) * (radius * 1.15)
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={color}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )
      })}
    </g>
  )
}

export function FloatingCallout({
  text,
  tone = 'bonus',
}: {
  text: string
  tone?: 'bonus' | 'win' | 'error'
}) {
  return (
    <div className={`floating-callout tone-${tone}`} aria-hidden="true">
      {text}
    </div>
  )
}
