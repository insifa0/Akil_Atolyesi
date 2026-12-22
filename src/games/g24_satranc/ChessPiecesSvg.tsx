import type { ChessPiece, Color, PieceType } from './rules'

function renderPiecePaths(type: PieceType, fill: string, stroke: string, sw: number) {
  switch (type) {
    case 'p':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx={22.5} cy={13} r={5} />
          <path d="M16 25c0-3.2 2.9-5.8 6.5-5.8s6.5 2.6 6.5 5.8c0 2.5-1.5 4.6-3.7 5.4l2.7 5.6H17l2.7-5.6C17.5 29.6 16 27.5 16 25z" />
          <rect x={12.5} y={35.5} width={20} height={4.5} rx={2} />
        </g>
      )
    case 'r':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 9.5h4.5V14h4.5V9.5h5V14h4.5V9.5H34v7.5l-3.5 3v12l2.5 3.5H12l2.5-3.5v-12L11 17V9.5z" />
          <line x1={14.5} y1={20} x2={30.5} y2={20} />
          <line x1={14.5} y1={31.5} x2={30.5} y2={31.5} />
          <rect x={10} y={35.5} width={25} height={4.5} rx={2} />
        </g>
      )
    case 'n':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 35.5l1.2-6.2C14.2 26 15.8 22 18.8 19l-5 1.8c-1.8.6-3.3-.6-2.9-2.4.7-3 3.4-6.4 7.3-8.1L17.5 7l4.6 1.5c1.8-.3 3.6.1 5.2 1.1 3.7 2.2 5.9 6.6 5.5 12.1-.3 4.2-1.8 8.3-3 13.8H14z" />
          <circle cx={19.2} cy={14.2} r={1.25} fill={stroke} stroke="none" />
          <path d="M26 13.5c2.2 2 3.2 5 2.8 8.6" fill="none" />
          <rect x={11} y={35.5} width={23} height={4.5} rx={2} />
        </g>
      )
    case 'b':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx={22.5} cy={8.5} r={2.6} />
          <path d="M22.5 11.5c-5.4 3.5-8 8.4-6.7 13.5.7 2.7 2.6 4.7 4.7 5.8h4c2.1-1.1 4-3.1 4.7-5.8 1.3-5.1-1.3-10-6.7-13.5z" />
          <line x1={22.5} y1={17} x2={22.5} y2={24} />
          <line x1={19.2} y1={20.5} x2={25.8} y2={20.5} />
          <path d="M16 31.2h13l1.5 4.3h-16l1.5-4.3z" />
          <rect x={11} y={35.5} width={23} height={4.5} rx={2} />
        </g>
      )
    case 'q':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx={9} cy={13.5} r={2.4} />
          <circle cx={16} cy={9.5} r={2.4} />
          <circle cx={22.5} cy={8} r={2.5} />
          <circle cx={29} cy={9.5} r={2.4} />
          <circle cx={36} cy={13.5} r={2.4} />
          <path d="M10.2 15.8l3.5 14.5h17.6l3.5-14.5-6.2 7.2-2.6-11.2-3.5 10.6-3.5-10.6-2.6 11.2-6.2-7.2z" />
          <path d="M13.5 30.3h18l1.2 5.2H12.3l1.2-5.2z" />
          <rect x={10} y={35.5} width={25} height={4.5} rx={2} />
        </g>
      )
    case 'k':
      return (
        <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <line x1={22.5} y1={5.5} x2={22.5} y2={13.5} />
          <line x1={18.8} y1={9.2} x2={26.2} y2={9.2} />
          <path d="M16 17.5c0-3.2 2.9-5.5 6.5-5.5s6.5 2.3 6.5 5.5c2.8-1.5 7 .2 7 4.4 0 3.4-2.5 6.1-5.2 8.4H14.2C11.5 28 9 25.3 9 21.9c0-4.2 4.2-5.9 7-4.4z" />
          <path d="M14.2 30.3h16.6l1.2 5.2H13l1.2-5.2z" />
          <rect x={10} y={35.5} width={25} height={4.5} rx={2} />
        </g>
      )
  }
}

export interface ChessPieceGroupProps {
  piece: ChessPiece
  cx: number
  cy: number
  size?: number
  colorblind: boolean
  animClass?: string
  animKey?: string
}

export function ChessPieceGroup({
  piece,
  cx,
  cy,
  size = 38,
  colorblind,
  animClass,
  animKey,
}: ChessPieceGroupProps) {
  const isWhite = piece.color === 'w'
  const fill = isWhite ? (colorblind ? '#FFF8E8' : '#FFFDF5') : colorblind ? '#DB6858' : '#231D1A'
  const stroke = isWhite ? '#4A3318' : colorblind ? '#4E1A12' : '#F3E8D0'
  const scale = size / 45
  const tx = cx - size / 2
  const ty = cy - size / 2

  return (
    <g
      key={animKey}
      className={animClass}
      style={{
        pointerEvents: 'none',
        transformBox: 'fill-box',
        transformOrigin: 'center',
      }}
      filter="url(#piece-shadow)"
    >
      {colorblind && (
        <circle
          cx={cx}
          cy={cy}
          r={18.5}
          fill={isWhite ? 'rgba(243, 232, 208, 0.25)' : 'rgba(219, 104, 88, 0.25)'}
          stroke={isWhite ? '#F3E8D0' : '#DB6858'}
          strokeWidth={1.6}
          strokeDasharray={isWhite ? undefined : '3 2'}
        />
      )}
      <g transform={`translate(${tx}, ${ty}) scale(${scale})`}>
        {renderPiecePaths(piece.type, fill, stroke, 2.1)}
      </g>
    </g>
  )
}

export interface ChessPieceIconProps {
  type: PieceType
  color: Color
  size?: number
}

export function ChessPieceIcon({ type, color, size = 20 }: ChessPieceIconProps) {
  const isWhite = color === 'w'
  const fill = isWhite ? '#FFFDF5' : '#231D1A'
  const stroke = isWhite ? '#4A3318' : '#E5D3B3'
  return (
    <svg
      viewBox="0 0 45 45"
      width={size}
      height={size}
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
      aria-hidden="true"
    >
      {renderPiecePaths(type, fill, stroke, 2.3)}
    </svg>
  )
}
