import type { ComponentType } from 'react'
import type { MusicTrackPref } from './music'

export type GameCategory = 'strateji' | 'dikkat' | 'mantik'

export type Difficulty = 'kolay' | 'orta' | 'zor'

export type PlayMode = 'bot' | 'pvp' | 'solo'

export interface AppSettings {
  soundEnabled: boolean
  hapticsEnabled: boolean
  musicEnabled: boolean
  musicTrack: MusicTrackPref
  reducedMotion: boolean
  colorblindPatterns: boolean
  grayscaleTest: boolean
  teacherMode: boolean
  teacherP1Name: string
  teacherP2Name: string
  teacherRelaxedTimer: boolean
  teacherLargeText: boolean
}

export interface GameStats {
  played: number
  wins: number
  bestScore?: number
  bestTimeSec?: number
  highestLevel?: number
  dailyCompletedDate?: string
}

export interface GameResultPayload {
  title: string
  subtitle?: string
  winner?: 'p1' | 'p2' | 'draw' | 'win' | 'lose'
  score?: number
  timeSec?: number
  levelCompleted?: number
}

export interface GameComponentProps {
  meta: GameMeta
  settings: AppSettings
  isDaily?: boolean
  dailySeed?: number
  onBack: () => void
  onRecordResult: (result: GameResultPayload) => void
}

export interface GameMeta {
  id: string
  num: number
  slug: string
  name: string
  category: GameCategory
  shortDesc: string
  playersLabel: string
  complexity: 1 | 2 | 3 | 4 | 5
  icon: string
  accent: string
  supportsDaily?: boolean
  isTimedMemory?: boolean
  tutorialSteps: [string, string, string]
  component: ComponentType<GameComponentProps>
}

export const TEAM_COLORS = [
  { name: 'İnci', hex: '#FFF3D1', stroke: '#B5893D', patternId: 'pat-ivory', symbol: '●' },
  { name: 'Mercan', hex: '#FF5E5B', stroke: '#B82826', patternId: 'pat-coral', symbol: '◆' },
  { name: 'Güneş', hex: '#FFB300', stroke: '#B56E00', patternId: 'pat-amber', symbol: '▲' },
  { name: 'Okyanus', hex: '#29B6F6', stroke: '#0277BD', patternId: 'pat-sky', symbol: '■' },
  { name: 'Yeşim', hex: '#2ECC71', stroke: '#1B8F4E', patternId: 'pat-jade', symbol: '★' },
  { name: 'Çilek', hex: '#EC407A', stroke: '#AD1457', patternId: 'pat-rose', symbol: '✚' },
] as const
