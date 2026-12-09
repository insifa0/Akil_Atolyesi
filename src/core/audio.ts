// Physical Acoustic Tabletop & Nintendo Clubhouse Games Web Audio API synthesizer + haptics
import { haptics } from './haptics'

let ctx: AudioContext | null = null
let enabled = true
let cachedNoiseCtx: AudioContext | null = null
let cachedNoiseBuffer: AudioBuffer | null = null

function getContext(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
  return ctx
}

function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseCtx === c) {
    return cachedNoiseBuffer
  }
  const length = Math.max(1, Math.floor(c.sampleRate * 0.25))
  const buffer = c.createBuffer(1, length, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  cachedNoiseCtx = c
  cachedNoiseBuffer = buffer
  return buffer
}

export function setSoundEnabled(value: boolean): void {
  enabled = value
}

export function unlockAudio(): void {
  getContext()
}

function tone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.16,
  endFreq?: number,
  delaySec = 0,
  attackSec = 0.005,
): void {
  const c = getContext()
  if (!c) return
  try {
    const now = c.currentTime + delaySec
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec)
    }
    const atk = Math.min(attackSec, durationSec * 0.45)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + atk)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(now)
    osc.stop(now + durationSec + 0.025)
  } catch {
    // Ignore autoplay restrictions gracefully
  }
}

function noiseBurst(
  durationSec: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gainPeak: number,
  delaySec = 0,
  attackSec = 0.0012,
  endFreq?: number,
): void {
  const c = getContext()
  if (!c) return
  try {
    const now = c.currentTime + delaySec
    const src = c.createBufferSource()
    src.buffer = getNoiseBuffer(c)

    const filter = c.createBiquadFilter()
    filter.type = filterType
    filter.frequency.setValueAtTime(freq, now)
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + durationSec)
    }
    filter.Q.setValueAtTime(q, now)

    const gain = c.createGain()
    const atk = Math.min(attackSec, durationSec * 0.45)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + atk)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    src.connect(filter)
    filter.connect(gain)
    gain.connect(c.destination)
    src.start(now, 0, Math.min(durationSec + 0.02, 0.24))
    src.stop(now + durationSec + 0.02)
  } catch {
    // Ignore autoplay restrictions gracefully
  }
}

// Warm wooden marimba bar with mallet transient + 4th harmonic shimmer
function marimbaNote(freq: number, durationSec: number, gainPeak: number, delaySec = 0): void {
  tone(freq, durationSec, 'sine', gainPeak, freq * 0.996, delaySec, 0.003)
  tone(freq * 4, Math.min(0.055, durationSec * 0.35), 'sine', gainPeak * 0.22, freq * 3.96, delaySec, 0.002)
  noiseBurst(0.011, 'bandpass', Math.min(3400, freq * 3.2), 3.0, gainPeak * 0.45, delaySec, 0.001)
}

// Bright metallic/celesta chime overtone
function chimeNote(freq: number, durationSec: number, gainPeak: number, delaySec = 0): void {
  tone(freq, durationSec, 'sine', gainPeak, freq, delaySec, 0.002)
  tone(freq * 2.005, durationSec * 0.72, 'sine', gainPeak * 0.32, freq * 2.0, delaySec + 0.003, 0.002)
}

export const sfx = {
  // Nintendo-style crisp wooden/bubble menu tap
  tap(): void {
    haptics.tap()
    noiseBurst(0.009, 'bandpass', 1900, 2.6, 0.1, 0, 0.001)
    tone(540, 0.048, 'sine', 0.14, 820, 0, 0.003)
    tone(1080, 0.03, 'triangle', 0.05, 1280, 0.004, 0.002)
  },
  // Real marble/ceramic stone hitting a wooden board: sharp "TAK!" + micro-bounce
  place(): void {
    haptics.place()
    // Warm wooden board body resonance (220 -> 140 Hz) + deeper table thump
    tone(220, 0.048, 'triangle', 0.22, 140, 0, 0.002)
    tone(138, 0.056, 'sine', 0.14, 96, 0, 0.002)
    // Sharp 2200 Hz ceramic impact click (12ms bandpass + 9ms highpass transient)
    noiseBurst(0.012, 'bandpass', 2200, 3.2, 0.28, 0, 0.0008)
    noiseBurst(0.009, 'highpass', 3400, 1.0, 0.12, 0, 0.0008)
    tone(2180, 0.018, 'sine', 0.08, 1740, 0, 0.001)
    // Tiny secondary micro-bounce settle echo
    tone(245, 0.026, 'triangle', 0.065, 165, 0.028, 0.0015)
    noiseBurst(0.009, 'bandpass', 2450, 3.4, 0.085, 0.028, 0.0008)
  },
  // Wooden block sliding across felt/wood ("FISS / THOCK")
  slide(): void {
    haptics.tap()
    // Soft filtered friction envelope ("FISS")
    noiseBurst(0.11, 'bandpass', 880, 1.5, 0.14, 0, 0.022, 1480)
    noiseBurst(0.095, 'highpass', 2500, 0.9, 0.04, 0.008, 0.02)
    // Warm wooden settle click ("THOCK")
    tone(195, 0.046, 'triangle', 0.16, 124, 0.082, 0.002)
    noiseBurst(0.011, 'bandpass', 1480, 2.5, 0.12, 0.082, 0.001)
  },
  // Two ceramic/marble stones colliding ("ŞIK / CLINK!")
  capture(): void {
    haptics.capture()
    // Initial crisp stone-on-stone impulse
    noiseBurst(0.01, 'bandpass', 3300, 2.8, 0.22, 0, 0.0008)
    noiseBurst(0.008, 'highpass', 4600, 1.0, 0.1, 0, 0.0008)
    // Bright inharmonic ceramic/marble partials
    tone(2340, 0.072, 'sine', 0.14, 2190, 0, 0.001)
    tone(3710, 0.062, 'sine', 0.1, 3520, 0.003, 0.001)
    tone(5180, 0.048, 'sine', 0.055, 4920, 0.006, 0.001)
    // Light secondary clink sparkle
    noiseBurst(0.008, 'bandpass', 3850, 3.0, 0.1, 0.044, 0.0008)
    tone(2640, 0.056, 'sine', 0.085, 2490, 0.044, 0.001)
    tone(4160, 0.048, 'sine', 0.055, 3980, 0.047, 0.001)
  },
  // Nintendo-style soft double wooden "bonk-bonk" warning
  invalid(): void {
    haptics.invalid()
    // First hollow wood bonk
    tone(215, 0.082, 'triangle', 0.16, 148, 0, 0.003)
    tone(430, 0.04, 'sine', 0.045, 310, 0, 0.002)
    noiseBurst(0.01, 'bandpass', 680, 2.2, 0.085, 0, 0.001)
    // Second lower wood bonk
    tone(168, 0.1, 'triangle', 0.18, 114, 0.095, 0.003)
    tone(336, 0.048, 'sine', 0.045, 235, 0.095, 0.002)
    noiseBurst(0.01, 'bandpass', 540, 2.2, 0.075, 0.095, 0.001)
  },
  // Nintendo Clubhouse Games bright marimba + chime chord
  correct(): void {
    haptics.place()
    marimbaNote(587.33, 0.14, 0.16, 0)
    marimbaNote(880, 0.18, 0.16, 0.065)
    chimeNote(1174.66, 0.24, 0.095, 0.07)
    chimeNote(1479.98, 0.26, 0.07, 0.11)
  },
  // Light wooden turn chime
  turn(): void {
    marimbaNote(523.25, 0.09, 0.09, 0)
    chimeNote(659.25, 0.11, 0.055, 0.03)
  },
  // Crisp wooden clock tick
  tick(): void {
    noiseBurst(0.008, 'bandpass', 2600, 3.0, 0.08, 0, 0.0008)
    tone(960, 0.026, 'triangle', 0.065, 760, 0, 0.0015)
  },
  // Joyful Clubhouse Games marimba arpeggio + sparkling chime victory chord
  win(): void {
    haptics.win()
    marimbaNote(523.25, 0.16, 0.16, 0)
    marimbaNote(659.25, 0.16, 0.16, 0.085)
    marimbaNote(783.99, 0.18, 0.17, 0.17)
    marimbaNote(1046.5, 0.32, 0.18, 0.26)
    // Bright bell/celesta victory chord shimmer
    chimeNote(1046.5, 0.42, 0.11, 0.26)
    chimeNote(1318.51, 0.4, 0.095, 0.295)
    chimeNote(1567.98, 0.38, 0.085, 0.33)
    chimeNote(2093.0, 0.34, 0.055, 0.365)
  },
  // Gentle playful descending marimba cadence
  lose(): void {
    marimbaNote(440, 0.15, 0.13, 0)
    marimbaNote(349.23, 0.17, 0.13, 0.13)
    marimbaNote(261.63, 0.3, 0.13, 0.26)
  },
}
