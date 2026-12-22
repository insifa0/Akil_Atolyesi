import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameFrame } from '../../components/GameFrame'
import { sfx } from '../../core/audio'
import { FloatingCallout, SparkleBurst } from '../../core/fx'
import { getPlayerNames } from '../../core/playerNames'
import type { Difficulty, GameComponentProps, GameResultPayload } from '../../core/types'
import {
  DOBBLE_SYMBOLS,
  createShuffledDobbleDeck,
  findUniqueCommonSymbol,
  orderForDifficulty,
  type DobbleCard,
} from './rules'
import { useResultRecorder } from '../../core/useResultRecorder'
import { useSafeTimeout } from '../../core/useSafeTimeout'

type Mode = 'solo' | 'split'

const SPRINT_SECONDS = 60
const SPLIT_TARGET = 10

/** 57 distinct original SVG vector glyphs centered at (0,0) in roughly [-18, 18] box */
function DobbleGlyph({ id }: { id: number }) {
  const meta = DOBBLE_SYMBOLS[id % DOBBLE_SYMBOLS.length]
  const c = meta.color
  const a = meta.accent

  switch (id % 57) {
    case 0: // Güneş
      return (
        <g>
          <circle r="9" fill={c} stroke={a} strokeWidth="2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="0" y1="-12" x2="0" y2="-17" stroke={c} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${deg})`} />
          ))}
        </g>
      )
    case 1: // Hilal
      return <path d="M6 -14 A14 14 0 1 0 6 14 A10 10 0 1 1 6 -14 Z" fill={c} stroke={a} strokeWidth="2" />
    case 2: // Yıldız
      return <polygon points="0,-17 4.5,-5.5 17,-5.5 7,2 10.5,14.5 0,7 -10.5,14.5 -7,2 -17,-5.5 -4.5,-5.5" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
    case 3: // Şimşek
      return <polygon points="3,-17 -10,1 -1,1 -4,17 11,-2 2,-2" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
    case 4: // Kalp
      return <path d="M0 14 C-16 4, -18 -11, -8 -14 C-2 -16, 0 -9, 0 -9 C0 -9, 2 -16, 8 -14 C18 -11, 16 4, 0 14 Z" fill={c} stroke={a} strokeWidth="2" />
    case 5: // Elmas
      return (
        <g>
          <polygon points="-9,-13 9,-13 16,-3 0,15 -16,-3" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <path d="M-16 -3 L16 -3 M-6 -13 L0 15 L6 -13" fill="none" stroke="#FFFDF7" strokeWidth="1.5" strokeOpacity="0.6" />
        </g>
      )
    case 6: // Çapa
      return (
        <g fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="0" cy="-11" r="4" stroke={a} />
          <line x1="0" y1="-7" x2="0" y2="14" />
          <line x1="-8" y1="-2" x2="8" y2="-2" />
          <path d="M-12 5 C-11 13, 11 13, 12 5" />
        </g>
      )
    case 7: // Yaprak
      return (
        <g>
          <path d="M-13 12 C-14 -8, 2 -16, 15 -13 C14 4, 4 15, -13 12 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M-14 14 L8 -7" stroke={a} strokeWidth="2" strokeLinecap="round" />
        </g>
      )
    case 8: // Taç
      return <polygon points="-14,11 -16,-7 -6,1 0,-12 6,1 16,-7 14,11" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
    case 9: // Şemsiye
      return (
        <g>
          <path d="M-16 1 A16 14 0 0 1 16 1 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 1 L0 12 A3.5 3.5 0 0 1 -7 12" fill="none" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )
    case 10: // Anahtar
      return (
        <g fill="none" stroke={c} strokeWidth="3" strokeLinecap="round">
          <circle cx="-7" cy="0" r="7" fill={c} stroke={a} strokeWidth="2.2" />
          <circle cx="-7" cy="0" r="2.5" fill="#FAF3E4" stroke="none" />
          <line x1="0" y1="0" x2="16" y2="0" stroke={a} />
          <line x1="10" y1="0" x2="10" y2="6" stroke={a} />
          <line x1="15" y1="0" x2="15" y2="5" stroke={a} />
        </g>
      )
    case 11: // Çan
      return (
        <g>
          <path d="M0 -14 C-9 -14, -12 -4, -14 8 L14 8 C12 -4, 9 -14, 0 -14 Z" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="0" cy="11" r="3.5" fill={a} />
        </g>
      )
    case 12: // Kum Saati
      return (
        <g>
          <polygon points="-11,-14 11,-14 2,0 11,14 -11,14 -2,0" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <line x1="-13" y1="-14" x2="13" y2="-14" stroke={a} strokeWidth="3" strokeLinecap="round" />
          <line x1="-13" y1="14" x2="13" y2="14" stroke={a} strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 13: // Alev
      return (
        <g>
          <path d="M0 -16 C9 -7, 14 2, 10 11 C7 16, -7 16, -10 11 C-14 2, -6 -5, 0 -16 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 -3 C4 2, 5 9, 0 12 C-5 9, -4 2, 0 -3 Z" fill="#FFF1C9" />
        </g>
      )
    case 14: // Kar Tanesi
      return (
        <g stroke={c} strokeWidth="2.6" strokeLinecap="round">
          <line x1="0" y1="-15" x2="0" y2="15" />
          <line x1="-13" y1="-7.5" x2="13" y2="7.5" />
          <line x1="-13" y1="7.5" x2="13" y2="-7.5" />
          <circle r="3.5" fill="#FAF3E4" stroke={a} strokeWidth="2" />
        </g>
      )
    case 15: // Roket
      return (
        <g>
          <path d="M0 -17 C7 -10, 8 2, 6 10 L-6 10 C-8 2, -7 -10, 0 -17 Z" fill={c} stroke={a} strokeWidth="2" />
          <polygon points="-6,4 -14,13 -6,11" fill={a} />
          <polygon points="6,4 14,13 6,11" fill={a} />
          <circle cx="0" cy="-3" r="3.5" fill="#FAF3E4" stroke={a} strokeWidth="1.5" />
        </g>
      )
    case 16: // Balık
      return (
        <g>
          <ellipse cx="-2" cy="0" rx="12" ry="8" fill={c} stroke={a} strokeWidth="2" />
          <polygon points="8,0 17,-8 17,8" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="-7" cy="-2" r="2" fill="#FAF3E4" />
        </g>
      )
    case 17: // Yelkenli
      return (
        <g>
          <polygon points="0,-15 0,4 -13,4" fill={c} stroke={a} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="2,-11 12,4 2,4" fill="#FAF3E4" stroke={a} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="-14,6 14,6 10,14 -10,14" fill={a} />
        </g>
      )
    case 18: // Kelebek
      return (
        <g>
          <ellipse cx="-8" cy="-5" rx="8" ry="6" fill={c} stroke={a} strokeWidth="1.8" />
          <ellipse cx="8" cy="-5" rx="8" ry="6" fill={c} stroke={a} strokeWidth="1.8" />
          <ellipse cx="-7" cy="6" rx="6" ry="5" fill={c} stroke={a} strokeWidth="1.8" />
          <ellipse cx="7" cy="6" rx="6" ry="5" fill={c} stroke={a} strokeWidth="1.8" />
          <rect x="-2" y="-11" width="4" height="22" rx="2" fill={a} />
        </g>
      )
    case 19: // Göz
      return (
        <g>
          <path d="M-16 0 Q0 -13 16 0 Q0 13 -16 0 Z" fill="#FAF3E4" stroke={a} strokeWidth="2.2" />
          <circle r="6" fill={c} stroke={a} strokeWidth="1.8" />
          <circle r="2.4" fill={a} />
        </g>
      )
    case 20: // Yonca
      return (
        <g>
          <circle cx="0" cy="-7" r="6" fill={c} stroke={a} strokeWidth="1.8" />
          <circle cx="-7" cy="1" r="6" fill={c} stroke={a} strokeWidth="1.8" />
          <circle cx="7" cy="1" r="6" fill={c} stroke={a} strokeWidth="1.8" />
          <path d="M0 4 L0 15" stroke={a} strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )
    case 21: // Nota
      return (
        <g>
          <path d="M-5 9 L-5 -12 L11 -15 L11 6" fill="none" stroke={a} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="-9" cy="10" rx="5" ry="3.8" fill={c} stroke={a} strokeWidth="1.8" />
          <ellipse cx="7" cy="7" rx="5" ry="3.8" fill={c} stroke={a} strokeWidth="1.8" />
        </g>
      )
    case 22: // Kalkan
      return (
        <g>
          <path d="M-13 -12 L0 -16 L13 -12 L12 2 C11 10, 0 16, 0 16 C0 16, -11 10, -12 2 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 -10 L0 10 M-7 -2 L7 -2" stroke="#FAF3E4" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )
    case 23: // Tüy
      return (
        <g>
          <path d="M-12 14 C-10 -2, 2 -14, 14 -14 C13 0, 4 10, -12 14 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M-14 15 L11 -11" stroke="#FAF3E4" strokeWidth="1.8" />
        </g>
      )
    case 24: // Kaktüs
      return (
        <g fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="0" y1="14" x2="0" y2="-13" />
          <path d="M-11 -4 L-11 2 L0 2" />
          <path d="M11 -7 L11 -1 L0 -1" />
        </g>
      )
    case 25: // Mantar
      return (
        <g>
          <rect x="-5" y="1" width="10" height="13" rx="3" fill="#F3E8D0" stroke={a} strokeWidth="2" />
          <path d="M-15 2 C-15 -14, 15 -14, 15 2 Z" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="-6" cy="-5" r="2.2" fill="#FAF3E4" />
          <circle cx="5" cy="-7" r="2.5" fill="#FAF3E4" />
        </g>
      )
    case 26: // Çam
      return (
        <g>
          <rect x="-3" y="8" width="6" height="7" fill={a} />
          <polygon points="0,-16 12,-2 6,-2 15,9 -15,9 -6,-2 -12,-2" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
        </g>
      )
    case 27: // Elma
      return (
        <g>
          <path d="M0 -8 C-11 -11, -15 2, -9 11 C-5 15, 0 13, 0 13 C0 13, 5 15, 9 11 C15 2, 11 -11, 0 -8 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 -8 Q2 -14 6 -15" fill="none" stroke={a} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )
    case 28: // Kiraz
      return (
        <g>
          <path d="M-7 4 Q-2 -11 4 -14 Q8 -8 8 4" fill="none" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="-8" cy="8" r="6.5" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="8" cy="8" r="6.5" fill={c} stroke={a} strokeWidth="2" />
        </g>
      )
    case 29: // Pati
      return (
        <g fill={c} stroke={a} strokeWidth="1.6">
          <ellipse cx="0" cy="6" rx="8" ry="6.5" />
          <circle cx="-10" cy="-3" r="3.4" />
          <circle cx="-3.5" cy="-9" r="3.4" />
          <circle cx="3.5" cy="-9" r="3.4" />
          <circle cx="10" cy="-3" r="3.4" />
        </g>
      )
    case 30: // Mıknatıs
      return (
        <g>
          <path d="M-11 -12 L-11 2 A11 11 0 0 0 11 2 L11 -12" fill="none" stroke={c} strokeWidth="6" strokeLinecap="butt" />
          <rect x="-14" y="-15" width="6" height="5" fill={a} />
          <rect x="8" y="-15" width="6" height="5" fill={a} />
        </g>
      )
    case 31: // Ampul
      return (
        <g>
          <path d="M-7 5 C-13 -1, -11 -14, 0 -14 C11 -14, 13 -1, 7 5 L5 10 L-5 10 Z" fill={c} stroke={a} strokeWidth="2" />
          <rect x="-5" y="10" width="10" height="5" rx="2" fill={a} />
        </g>
      )
    case 32: // Kupa
      return (
        <g>
          <path d="M-11 -13 L11 -13 L8 2 C6 7, -6 7, -8 2 Z" fill={c} stroke={a} strokeWidth="2" />
          <line x1="0" y1="6" x2="0" y2="13" stroke={a} strokeWidth="3" />
          <rect x="-8" y="12" width="16" height="4" rx="1.5" fill={a} />
        </g>
      )
    case 33: // Balon
      return (
        <g>
          <ellipse cx="0" cy="-4" rx="11" ry="13" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 9 Q4 13 -2 17" fill="none" stroke={a} strokeWidth="2" strokeLinecap="round" />
        </g>
      )
    case 34: // Fener
      return (
        <g>
          <rect x="-9" y="-9" width="18" height="20" rx="4" fill={c} stroke={a} strokeWidth="2" />
          <line x1="-11" y1="-9" x2="11" y2="-9" stroke={a} strokeWidth="3" />
          <line x1="-11" y1="11" x2="11" y2="11" stroke={a} strokeWidth="3" />
          <circle cx="0" cy="1" r="4" fill="#FFF3C4" />
        </g>
      )
    case 35: // Kamera
      return (
        <g>
          <rect x="-14" y="-8" width="28" height="19" rx="4" fill={c} stroke={a} strokeWidth="2" />
          <rect x="-6" y="-13" width="12" height="5" rx="2" fill={a} />
          <circle cx="0" cy="2" r="5.5" fill="#FAF3E4" stroke={a} strokeWidth="2" />
        </g>
      )
    case 36: // Kale
      return (
        <g>
          <path d="M-13 13 L-13 -12 L-8 -12 L-8 -7 L-3 -7 L-3 -12 L3 -12 L3 -7 L8 -7 L8 -12 L13 -12 L13 13 Z" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <path d="M-4 13 L-4 5 A4 4 0 0 1 4 5 L4 13 Z" fill={a} />
        </g>
      )
    case 37: // Sarmal
      return (
        <path
          d="M0 0 C4 0, 4 5, 0 5 C-6 5, -6 -6, 1 -6 C10 -6, 10 10, -1 10 C-13 10, -13 -12, 2 -12 C14 -12, 15 2, 12 12"
          fill="none"
          stroke={c}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )
    case 38: // Kuyruklu Yıldız
      return (
        <g>
          <path d="M-14 12 L2 -4 M-10 14 L6 -2 M-15 6 L-1 -8" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="6" cy="-6" r="7" fill={c} stroke={a} strokeWidth="2" />
        </g>
      )
    case 39: // Kristal
      return (
        <g>
          <polygon points="0,-16 10,-6 7,14 -7,14 -10,-6" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <line x1="0" y1="-16" x2="0" y2="14" stroke="#FAF3E4" strokeWidth="1.6" />
        </g>
      )
    case 40: // Deniz Kabuğu
      return (
        <g>
          <path d="M-14 4 C-16 -10, 16 -10, 14 4 L5 13 L-5 13 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M0 12 L0 -8 M-3 12 L-8 -5 M3 12 L8 -5" stroke={a} strokeWidth="1.6" />
        </g>
      )
    case 41: // Palamut
      return (
        <g>
          <path d="M-9 -2 L9 -2 C10 10, 0 15, 0 15 C0 15, -10 10, -9 -2 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M-12 -2 C-12 -11, 12 -11, 12 -2 Z" fill={a} />
          <line x1="0" y1="-10" x2="0" y2="-15" stroke={a} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )
    case 42: // Çadır
      return (
        <g>
          <polygon points="0,-14 16,12 -16,12" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="0,0 5,12 -5,12" fill={a} />
        </g>
      )
    case 43: // Uçurtma
      return (
        <g>
          <polygon points="0,-15 12,-2 0,11 -12,-2" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 -15 L0 11 M-12 -2 L12 -2 M0 11 Q5 15 10 16" fill="none" stroke={a} strokeWidth="1.8" />
        </g>
      )
    case 44: // Değirmen
      return (
        <g>
          <polygon points="-7,14 7,14 4,-2 -4,-2" fill={a} />
          <g stroke={c} strokeWidth="3.2" strokeLinecap="round">
            <line x1="-13" y1="-13" x2="13" y2="5" />
            <line x1="13" y1="-13" x2="-13" y2="5" />
          </g>
          <circle cx="0" cy="-4" r="3" fill="#FAF3E4" stroke={a} strokeWidth="1.5" />
        </g>
      )
    case 45: // Fincan
      return (
        <g>
          <path d="M-12 -6 L8 -6 L6 8 C5 12, -9 12, -10 8 Z" fill={c} stroke={a} strokeWidth="2" />
          <path d="M8 -3 C15 -3, 15 6, 7 6" fill="none" stroke={a} strokeWidth="2.4" />
          <line x1="-14" y1="13" x2="10" y2="13" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )
    case 46: // Kitap
      return (
        <g>
          <path d="M-15 -10 Q-7 -13 0 -8 Q7 -13 15 -10 L15 11 Q7 8 0 13 Q-7 8 -15 11 Z" fill={c} stroke={a} strokeWidth="2" />
          <line x1="0" y1="-8" x2="0" y2="13" stroke={a} strokeWidth="2" />
        </g>
      )
    case 47: // Zar
      return (
        <g>
          <rect x="-12" y="-12" width="24" height="24" rx="4" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="-5" cy="-5" r="2.2" fill="#FAF3E4" />
          <circle cx="5" cy="-5" r="2.2" fill="#FAF3E4" />
          <circle cx="0" cy="0" r="2.2" fill="#FAF3E4" />
          <circle cx="-5" cy="5" r="2.2" fill="#FAF3E4" />
          <circle cx="5" cy="5" r="2.2" fill="#FAF3E4" />
        </g>
      )
    case 48: // Pusula
      return (
        <g>
          <circle r="14" fill="#FAF3E4" stroke={a} strokeWidth="2.2" />
          <polygon points="0,-11 4,0 0,11 -4,0" fill={c} stroke={a} strokeWidth="1.4" />
          <circle r="2" fill={a} />
        </g>
      )
    case 49: // Dişli
      return (
        <g>
          <circle r="10" fill={c} stroke={a} strokeWidth="2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect key={deg} x="-2.5" y="-15" width="5" height="6" rx="1" fill={c} stroke={a} strokeWidth="1.2" transform={`rotate(${deg})`} />
          ))}
          <circle r="4" fill="#FAF3E4" stroke={a} strokeWidth="1.6" />
        </g>
      )
    case 50: // Gezegen
      return (
        <g>
          <circle r="9" fill={c} stroke={a} strokeWidth="2" />
          <ellipse cx="0" cy="1" rx="16" ry="5" fill="none" stroke={a} strokeWidth="2.4" transform="rotate(-22)" />
        </g>
      )
    case 51: // Dağ
      return (
        <g>
          <polygon points="-16,12 -3,-13 10,12" fill={c} stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="0,12 9,-5 16,12" fill={a} stroke={a} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )
    case 52: // Dalga
      return (
        <path
          d="M-15 6 Q-7 -12 2 2 Q8 11 15 -4 Q15 12 0 13 Q-12 13 -15 6 Z"
          fill={c}
          stroke={a}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )
    case 53: // Bulut
      return (
        <path
          d="M-11 9 C-16 9, -16 0, -10 0 C-10 -9, 2 -11, 6 -4 C14 -5, 17 9, 9 9 Z"
          fill={c}
          stroke={a}
          strokeWidth="2"
        />
      )
    case 54: // Gökkuşağı
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M-14 8 A14 14 0 0 1 14 8" stroke={c} strokeWidth="4" />
          <path d="M-9 8 A9 9 0 0 1 9 8" stroke={a} strokeWidth="3.2" />
          <path d="M-4 8 A4 4 0 0 1 4 8" stroke="#E69F00" strokeWidth="2.6" />
        </g>
      )
    case 55: // Baykuş
      return (
        <g>
          <ellipse cx="0" cy="2" rx="11" ry="13" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="-4.5" cy="-3" r="3.6" fill="#FAF3E4" stroke={a} strokeWidth="1.5" />
          <circle cx="4.5" cy="-3" r="3.6" fill="#FAF3E4" stroke={a} strokeWidth="1.5" />
          <polygon points="0,0 3,4 -3,4" fill="#E69F00" />
        </g>
      )
    default: // 56: Kedi
      return (
        <g>
          <polygon points="-11,-4 -12,-14 -3,-8" fill={c} stroke={a} strokeWidth="1.8" />
          <polygon points="11,-4 12,-14 3,-8" fill={c} stroke={a} strokeWidth="1.8" />
          <circle cx="0" cy="2" r="11" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="-4" cy="0" r="1.8" fill="#FAF3E4" />
          <circle cx="4" cy="0" r="1.8" fill="#FAF3E4" />
          <polygon points="0,3 2.5,6 -2.5,6" fill={a} />
        </g>
      )
  }
}

function CircularDobbleCard({
  card,
  size,
  highlightSymbol,
  wrongSymbol,
  disabled,
  onPickSymbol,
}: {
  card: DobbleCard
  size: number
  highlightSymbol: number | null
  wrongSymbol: number | null
  disabled?: boolean
  onPickSymbol: (symId: number) => void
}) {
  const hasWrong = wrongSymbol !== null && card.symbols.includes(wrongSymbol)
  return (
    <div
      className="anim-pop"
      style={{
        width: size,
        height: size,
        margin: '0 auto',
        position: 'relative',
      }}
    >
      <div className={hasWrong ? 'anim-shake' : ''} style={{ width: '100%', height: '100%' }}>
        <svg viewBox="0 0 200 200" style={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}>
          <defs>
            <radialGradient id={`card-grad-${card.cardId}`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="76%" stopColor="#FFF8E8" />
              <stop offset="100%" stopColor="#FCE7BD" />
            </radialGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r="95"
            fill={`url(#card-grad-${card.cardId})`}
            stroke="#F2B866"
            strokeWidth="5.5"
            style={{ filter: 'drop-shadow(0 8px 16px rgba(10, 56, 48, 0.34))' }}
          />
          <circle cx="100" cy="100" r="88" fill="none" stroke="#D99B43" strokeOpacity="0.35" strokeWidth="1.8" strokeDasharray="5 4" />

          {card.placements.map((p) => {
            const isHit = highlightSymbol === p.symbolId
            const isWrong = wrongSymbol === p.symbolId
            return (
              <g key={p.symbolId}>
                <g
                  transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rotation}) scale(${p.scale.toFixed(2)})`}
                  style={{ cursor: disabled ? 'default' : 'pointer' }}
                  onClick={() => {
                    if (!disabled) onPickSymbol(p.symbolId)
                  }}
                >
                  {/* Invisible generous hit target */}
                  <circle r="24" fill="transparent" />
                  {isHit && <circle r="24" fill="rgba(34, 197, 94, 0.32)" stroke="#22C55E" strokeWidth="3.8" />}
                  {isWrong && <circle r="24" fill="rgba(239, 68, 68, 0.3)" stroke="#EF4444" strokeWidth="3.8" />}
                  <DobbleGlyph id={p.symbolId} />
                </g>
                {isHit && <SparkleBurst x={p.x} y={p.y} color="#FFB300" radius={26} />}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

export default function TekOrtakGame({
  meta,
  settings,
  isDaily,
  dailySeed,
  onBack,
  onRecordResult,
}: GameComponentProps) {
  const [mode, setMode] = useState<Mode>('solo')
  const [difficulty, setDifficulty] = useState<Difficulty>('orta')
  const [seed, setSeed] = useState<number>(() => dailySeed ?? Math.floor(Date.now() % 1_000_000))
  const [pairIdx, setPairIdx] = useState(0)
  const [timeLeft, setTimeLeft] = useState(SPRINT_SECONDS)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [hits, setHits] = useState(0)
  const [p1Score, setP1Score] = useState(0)
  const [p2Score, setP2Score] = useState(0)
  const [p1LockUntil, setP1LockUntil] = useState(0)
  const [p2LockUntil, setP2LockUntil] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [hitSymbol, setHitSymbol] = useState<number | null>(null)
  const [wrongSymbol, setWrongSymbol] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [toast, setToast] = useState<{ text: string; kind?: 'info' | 'error' | 'success' } | null>(null)
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null)
  const [result, setResult] = useState<GameResultPayload | null>(null)
  const recordedRef = useRef(false)
  const { recordResult, resetRecord } = useResultRecorder(onRecordResult)
  const { schedule, clearAll: clearPendingTimers } = useSafeTimeout()
  const calloutSeqRef = useRef(0)

  const triggerCallout = useCallback((text: string) => {
    calloutSeqRef.current += 1
    setCallout({ id: calloutSeqRef.current, text })
  }, [])

  const order = orderForDifficulty(difficulty)
  const deck = useMemo(() => createShuffledDobbleDeck(order, seed), [order, seed])

  const cardA = deck[pairIdx % deck.length]
  const cardB = deck[(pairIdx + 1) % deck.length]
  const commonSym = useMemo(
    () => findUniqueCommonSymbol(cardA.symbols, cardB.symbols),
    [cardA, cardB],
  )

  const restart = useCallback(
    (nextMode?: Mode, nextDiff?: Difficulty) => {
      if (nextMode) setMode(nextMode)
      if (nextDiff) setDifficulty(nextDiff)
      setSeed(
        isDaily && dailySeed !== undefined
          ? dailySeed
          : Math.floor((Date.now() + Math.random() * 99999) % 1_000_000),
      )
      setPairIdx(0)
      setTimeLeft(SPRINT_SECONDS)
      setScore(0)
      setStreak(0)
      setHits(0)
      setP1Score(0)
      setP2Score(0)
      setP1LockUntil(0)
      setP2LockUntil(0)
      setHitSymbol(null)
      setWrongSymbol(null)
      setPaused(false)
      setToast(null)
      setCallout(null)
      setResult(null)
      recordedRef.current = false
      resetRecord()
      clearPendingTimers()
    },
    [isDaily, dailySeed],
  )

  const names = getPlayerNames(settings, false, {
    p1: 'Alt Oyuncu (P1)',
    p2: 'Üst Oyuncu (P2)',
  })
  const relaxedTimer = settings.teacherMode && settings.teacherRelaxedTimer
  useEffect(() => {
    if (mode !== 'solo' || paused || result || relaxedTimer) return
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [mode, paused, result, relaxedTimer])

  // Last-seconds tick sound lives outside the state updater (StrictMode-safe).
  useEffect(() => {
    if (mode === 'solo' && !result && !relaxedTimer && timeLeft > 0 && timeLeft <= 5) sfx.tick()
  }, [timeLeft, mode, result, relaxedTimer])

  useEffect(() => {
    if (mode !== 'split' || result) return
    const id = window.setInterval(() => setNowMs(Date.now()), 120)
    return () => window.clearInterval(id)
  }, [mode, result])

  const finishSoloSession = useCallback(
    (manual = false) => {
      if (mode !== 'solo' || result || recordedRef.current) return
      recordedRef.current = true
      const payload: GameResultPayload = {
        title: hits >= 15 ? 'Şimşek Refleks!' : manual ? 'Tur Tamamlandı!' : 'Süre Doldu!',
        subtitle: `${hits} eşleşme bulundu • PG(2,${order}) destesi`,
        winner: hits >= 6 || (manual && hits > 0) ? 'win' : 'lose',
        score,
      }
      sfx.win()
      setResult(payload)
      recordResult(payload)
    },
    [mode, result, hits, order, score, recordResult],
  )

  useEffect(() => {
    if (mode !== 'solo' || relaxedTimer || timeLeft > 0 || result || recordedRef.current) return
    finishSoloSession(false)
  }, [mode, relaxedTimer, timeLeft, result, finishSoloSession])

  const handleSoloPick = (symId: number) => {
    if (paused || result || hitSymbol !== null) return
    if (symId === commonSym) {
      const gained = 12 + Math.min(18, streak * 3)
      sfx.correct()
      setHitSymbol(symId)
      setScore((s) => s + gained)
      setStreak((st) => st + 1)
      setHits((h) => h + 1)
      triggerCallout('BULDUN! ⚡')
      setToast({ text: `Doğru: ${DOBBLE_SYMBOLS[symId].name}! (+${gained})`, kind: 'success' })
      schedule(() => {
        setHitSymbol(null)
        setPairIdx((p) => p + 1)
      }, 280)
    } else {
      sfx.invalid()
      setStreak(0)
      setScore((s) => Math.max(0, s - 3))
      setWrongSymbol(symId)
      setToast({ text: `${DOBBLE_SYMBOLS[symId].name} ortak değil! (-3)`, kind: 'error' })
      schedule(() => setWrongSymbol(null), 320)
    }
  }

  const handleSplitPick = (player: 'p1' | 'p2', symId: number) => {
    if (paused || result || hitSymbol !== null) return
    if (Date.now() < (player === 'p1' ? p1LockUntil : p2LockUntil)) return

    if (symId === commonSym) {
      sfx.correct()
      setHitSymbol(symId)
      const nextP1 = player === 'p1' ? p1Score + 1 : p1Score
      const nextP2 = player === 'p2' ? p2Score + 1 : p2Score
      setP1Score(nextP1)
      setP2Score(nextP2)
      triggerCallout('BULDUN! ⚡')
      setToast({
        text: `${player === 'p1' ? names.p1 : names.p2} "${DOBBLE_SYMBOLS[symId].name}" buldu!`,
        kind: 'success',
      })

      if (nextP1 >= SPLIT_TARGET || nextP2 >= SPLIT_TARGET) {
        const winner = nextP1 > nextP2 ? 'p1' : 'p2'
        const payload: GameResultPayload = {
          title: winner === 'p1' ? `${names.p1} Kazandı!` : `${names.p2} Kazandı!`,
          subtitle: `${names.p1} ${nextP1} — ${names.p2} ${nextP2} • PG(2,${order})`,
          winner,
          score: Math.max(nextP1, nextP2),
        }
        sfx.win()
        recordedRef.current = true
        setResult(payload)
        recordResult(payload)
        return
      }

      schedule(() => {
        setHitSymbol(null)
        setPairIdx((p) => p + 1)
      }, 340)
    } else {
      sfx.invalid()
      setWrongSymbol(symId)
      const until = Date.now() + 1000
      if (player === 'p1') setP1LockUntil(until)
      else setP2LockUntil(until)
      schedule(() => setWrongSymbol(null), 320)
    }
  }

  const p1Locked = nowMs < p1LockUntil
  const p2Locked = nowMs < p2LockUntil
  const timePct = Math.max(0, Math.min(100, (timeLeft / SPRINT_SECONDS) * 100))

  return (
    <GameFrame
      meta={meta}
      settings={settings}
      subtitle={
        isDaily
          ? `Günlük PG(2,${order}) • ${order + 1} sembol/kart`
          : `PG(2,${order}) • ${deck.length} kart / ${order + 1} sembol`
      }
      onRestart={() => restart()}
      onBack={onBack}
      isPaused={paused}
      onPauseChange={setPaused}
      toast={toast}
      result={result}
    >
      {callout && <FloatingCallout key={callout.id} text={callout.text} tone="win" />}

      <div className="control-bar">
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'solo' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              restart('solo')
            }}
          >
            Solo 60s
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'split' ? 'active' : ''}`}
            onClick={() => {
              sfx.tap()
              restart('split')
            }}
          >
            2P Split
          </button>
        </div>

        <div className="seg-group">
          {(
            [
              ['kolay', '4 Sembol'],
              ['orta', '6 Sembol'],
              ['zor', '8 Sembol'],
            ] as const
          ).map(([d, label]) => (
            <button
              key={d}
              type="button"
              className={`seg-btn ${difficulty === d ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                restart(undefined, d)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'solo' ? (
        <>
          <div className="score-row">
            <div className="score-box active">
              <span className="score-label">⏱️ Süre</span>
              <span className="score-val" style={{ color: !relaxedTimer && timeLeft <= 10 ? '#EF4444' : undefined }}>
                {relaxedTimer ? '∞ Süresiz' : `${timeLeft}s`}
              </span>
            </div>
            <div className="score-box">
              <span className="score-label">⚡ Skor (Seri ×{streak})</span>
              <span className="score-val">{score}</span>
            </div>
          </div>

          {relaxedTimer && !result && (
            <button
              type="button"
              className="btn btn-sm btn-oak"
              onClick={() => finishSoloSession(true)}
            >
              Turu Bitir
            </button>
          )}

          {/* Vibrant Sunny Toybox Countdown Bar */}
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: '#F4E7D2',
              border: '2px solid #E8D5B7',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${timePct}%`,
                height: '100%',
                borderRadius: 999,
                background:
                  timeLeft <= 10
                    ? 'linear-gradient(90deg, #FF5E5B 0%, #EF4444 100%)'
                    : 'linear-gradient(90deg, #FFB300 0%, #22C55E 100%)',
                transition: 'width 400ms ease',
              }}
            />
          </div>

          <div
            className="oak-frame"
            style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <div
              className="felt-surface"
              style={{
                padding: '14px 10px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <CircularDobbleCard
                key={`solo-a-${pairIdx}-${cardA.cardId}`}
                card={cardA}
                size={215}
                highlightSymbol={hitSymbol}
                wrongSymbol={wrongSymbol}
                disabled={Boolean(result)}
                onPickSymbol={handleSoloPick}
              />
              <div
                style={{
                  fontSize: '0.76rem',
                  color: '#FFFDF8',
                  background: 'rgba(13, 62, 54, 0.55)',
                  border: '1.5px solid rgba(255, 243, 209, 0.45)',
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                İki karttaki TEK ortak sembole dokun
              </div>
              <CircularDobbleCard
                key={`solo-b-${pairIdx}-${cardB.cardId}`}
                card={cardB}
                size={215}
                highlightSymbol={hitSymbol}
                wrongSymbol={wrongSymbol}
                disabled={Boolean(result)}
                onPickSymbol={handleSoloPick}
              />
            </div>
          </div>
        </>
      ) : (
        /* 2P 180° Tabletop Split-Screen */
        <div
          className="oak-frame"
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        >
          <div
            className="felt-surface"
            style={{
              flex: 1,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            {/* Top Player 2 (Rotated 180°) */}
            <div style={{ transform: 'rotate(180deg)', opacity: p2Locked ? 0.52 : 1 }}>
              <div
                className="status-bar"
                style={{
                  padding: '5px 12px',
                  marginBottom: 6,
                  background: '#EFF6FF',
                  borderColor: '#38BDF8',
                  borderBottomColor: '#0284C7',
                }}
              >
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0369A1' }}>
                  {p2Locked ? '❄️ Kilitli (1 sn)...' : `${names.p2} Kartı`}
                </span>
                <span className="font-mono" style={{ color: '#0284C7', fontWeight: 800 }}>
                  {p2Score}/{SPLIT_TARGET}
                </span>
              </div>
              <CircularDobbleCard
                key={`split-a-${pairIdx}-${cardA.cardId}`}
                card={cardA}
                size={205}
                highlightSymbol={hitSymbol}
                wrongSymbol={wrongSymbol}
                disabled={p2Locked || Boolean(result)}
                onPickSymbol={(sym) => handleSplitPick('p2', sym)}
              />
            </div>

            <div
              style={{
                textAlign: 'center',
                fontSize: '0.74rem',
                fontWeight: 800,
                color: '#FFFDF8',
                background: 'rgba(13, 62, 54, 0.5)',
                borderRadius: 999,
                padding: '4px 10px',
              }}
            >
              Kendi kartındaki ortak sembole ilk dokunan puanı alır!
            </div>

            {/* Bottom Player 1 (0°) */}
            <div style={{ opacity: p1Locked ? 0.52 : 1 }}>
              <CircularDobbleCard
                key={`split-b-${pairIdx}-${cardB.cardId}`}
                card={cardB}
                size={205}
                highlightSymbol={hitSymbol}
                wrongSymbol={wrongSymbol}
                disabled={p1Locked || Boolean(result)}
                onPickSymbol={(sym) => handleSplitPick('p1', sym)}
              />
              <div
                className="status-bar"
                style={{
                  padding: '5px 12px',
                  marginTop: 6,
                  background: '#FFF1F2',
                  borderColor: '#FB7185',
                  borderBottomColor: '#E11D48',
                }}
              >
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#9F1239' }}>
                  {p1Locked ? '❄️ Kilitli (1 sn)...' : `${names.p1} Kartı`}
                </span>
                <span className="font-mono" style={{ color: '#E11D48', fontWeight: 800 }}>
                  {p1Score}/{SPLIT_TARGET}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </GameFrame>
  )
}
