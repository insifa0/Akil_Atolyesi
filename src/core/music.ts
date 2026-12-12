// 100% Royalty-Free, 0 KB Offline Web Audio API Polyphonic Background Music Engine
// 3 warm, kid-friendly looping moods: 'atolye' (C maj 108 BPM), 'bulmaca' (F maj 88 BPM), 'yaris' (G maj 126 BPM)

export type MusicMood = 'atolye' | 'bulmaca' | 'yaris'
export type MusicTrackPref = 'auto' | MusicMood

type EnabledListener = (enabled: boolean) => void

interface TrackPattern {
  bpm: number
  /** 64 eighth-note steps (8 bars of 4/4). Null = rest. MIDI note numbers. */
  melody: readonly (number | null)[]
  /** 8 bars of chord voicings (MIDI note arrays), 1 chord per bar (every 8 steps). */
  chords: readonly (readonly number[])[]
  /** 64 eighth-note steps for bass line. Null = rest. */
  bass: readonly (number | null)[]
}

const TARGET_GAIN = 0.09
const SCHEDULE_AHEAD_SEC = 0.18
const LOOKAHEAD_MS = 50
const TOTAL_STEPS = 64

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

// ---------------------------------------------------------------------------
// 1. Güneşli Atölye — 108 BPM, C Major (Do Majör)
// Warm wooden marimba melody + soft kalimba chords + light pizzicato bass
// Progression: C | G | Am | F | C | Em | F | G
// ---------------------------------------------------------------------------
const ATOLYE_TRACK: TrackPattern = {
  bpm: 108,
  melody: [
    // Bar 1 (C): E5 . G5 A5 G5 . E5 .
    76, null, 79, 81, 79, null, 76, null,
    // Bar 2 (G): D5 . E5 D5 B4 . G4 .
    74, null, 76, 74, 71, null, 67, null,
    // Bar 3 (Am): A4 . C5 E5 D5 . C5 .
    69, null, 72, 76, 74, null, 72, null,
    // Bar 4 (F): A4 . C5 D5 C5 . . .
    69, null, 72, 74, 72, null, null, null,
    // Bar 5 (C): G5 . E5 C5 D5 . E5 .
    79, null, 76, 72, 74, null, 76, null,
    // Bar 6 (Em): G5 . B5 A5 G5 . E5 .
    79, null, 83, 81, 79, null, 76, null,
    // Bar 7 (F): F5 . E5 D5 C5 . A4 .
    77, null, 76, 74, 72, null, 69, null,
    // Bar 8 (G): D5 . E5 G5 D5 . . .
    74, null, 76, 79, 74, null, null, null,
  ],
  chords: [
    [60, 64, 67], // C
    [59, 62, 67], // G/B
    [57, 60, 64], // Am
    [57, 60, 65], // F/A
    [60, 64, 67], // C
    [59, 64, 67], // Em/B
    [57, 60, 65], // F/A
    [59, 62, 67], // G/B
  ],
  bass: [
    // Bar 1 (C)
    48, null, null, null, 55, null, null, null,
    // Bar 2 (G)
    43, null, null, null, 50, null, null, null,
    // Bar 3 (Am)
    45, null, null, null, 52, null, null, null,
    // Bar 4 (F)
    41, null, null, null, 48, null, null, null,
    // Bar 5 (C)
    48, null, null, null, 55, null, null, null,
    // Bar 6 (Em)
    52, null, null, null, 47, null, null, null,
    // Bar 7 (F)
    41, null, null, null, 48, null, null, null,
    // Bar 8 (G)
    43, null, null, null, 50, null, 47, null,
  ],
}

// ---------------------------------------------------------------------------
// 2. Sakin Bulmaca — 88 BPM, F Major (Fa Majör)
// Soft music box / bell arpeggios + warm pad
// Progression: F | C/E | Dm | Bb | F | Am | Bb | C
// ---------------------------------------------------------------------------
const BULMACA_TRACK: TrackPattern = {
  bpm: 88,
  melody: [
    // Bar 1 (F): A5 . F5 C5 A5 . G5 .
    81, null, 77, 72, 81, null, 79, null,
    // Bar 2 (C/E): G5 . E5 C5 G5 . . .
    79, null, 76, 72, 79, null, null, null,
    // Bar 3 (Dm): F5 . D5 A4 F5 . E5 .
    77, null, 74, 69, 77, null, 76, null,
    // Bar 4 (Bb): D5 . F5 Bb5 A5 . . .
    74, null, 77, 82, 81, null, null, null,
    // Bar 5 (F): C6 . A5 F5 G5 . A5 .
    84, null, 81, 77, 79, null, 81, null,
    // Bar 6 (Am): E5 . A5 G5 E5 . . .
    76, null, 81, 79, 76, null, null, null,
    // Bar 7 (Bb): F5 . D5 Bb4 D5 . F5 .
    77, null, 74, 70, 74, null, 77, null,
    // Bar 8 (C): G5 . E5 C5 E5 . . .
    79, null, 76, 72, 76, null, null, null,
  ],
  chords: [
    [53, 57, 60], // F
    [52, 55, 60], // C/E
    [50, 53, 57], // Dm
    [46, 50, 53], // Bb
    [53, 57, 60], // F
    [52, 57, 60], // Am/E
    [46, 50, 53], // Bb
    [48, 52, 55], // C
  ],
  bass: [
    // Gentle bar-root grounding
    41, null, null, null, null, null, null, null,
    40, null, null, null, null, null, null, null,
    38, null, null, null, null, null, null, null,
    46, null, null, null, null, null, null, null,
    41, null, null, null, null, null, null, null,
    45, null, null, null, null, null, null, null,
    46, null, null, null, null, null, null, null,
    48, null, null, null, null, null, null, null,
  ],
}

// ---------------------------------------------------------------------------
// 3. Hızlı Yarış — 126 BPM, G Major (Sol Majör)
// Cheerful xylophone melody + bouncy bass + light rhythmic maracas/clicks
// Progression: G | D | Em | C | G | Bm | C | D
// ---------------------------------------------------------------------------
const YARIS_TRACK: TrackPattern = {
  bpm: 126,
  melody: [
    // Bar 1 (G): G5 B5 D6 . B5 G5 A5 .
    79, 83, 86, null, 83, 79, 81, null,
    // Bar 2 (D): A5 . F#5 D5 A5 . G5 .
    81, null, 78, 74, 81, null, 79, null,
    // Bar 3 (Em): E5 G5 B5 . A5 G5 E5 .
    76, 79, 83, null, 81, 79, 76, null,
    // Bar 4 (C): E5 . G5 C6 B5 . A5 .
    76, null, 79, 84, 83, null, 81, null,
    // Bar 5 (G): G5 B5 D6 . E6 D6 B5 .
    79, 83, 86, null, 88, 86, 83, null,
    // Bar 6 (Bm): B5 . A5 F#5 B5 . A5 .
    83, null, 81, 78, 83, null, 81, null,
    // Bar 7 (C): G5 . E5 G5 C6 . B5 .
    79, null, 76, 79, 84, null, 83, null,
    // Bar 8 (D): A5 . F#5 G5 A5 . . .
    81, null, 78, 79, 81, null, null, null,
  ],
  chords: [
    [55, 59, 62], // G
    [54, 57, 62], // D/F#
    [55, 59, 64], // Em/G
    [55, 60, 64], // C/G
    [55, 59, 62], // G
    [54, 59, 62], // Bm/F#
    [55, 60, 64], // C/G
    [54, 57, 62], // D/F#
  ],
  bass: [
    // Bar 1 (G)
    43, null, 50, null, 43, null, 50, null,
    // Bar 2 (D)
    50, null, 45, null, 50, null, 45, null,
    // Bar 3 (Em)
    40, null, 47, null, 40, null, 47, null,
    // Bar 4 (C)
    48, null, 43, null, 48, null, 43, null,
    // Bar 5 (G)
    43, null, 50, null, 43, null, 50, null,
    // Bar 6 (Bm)
    47, null, 54, null, 47, null, 54, null,
    // Bar 7 (C)
    48, null, 55, null, 48, null, 55, null,
    // Bar 8 (D)
    50, null, 45, null, 50, null, 54, null,
  ],
}

const TRACKS: Record<MusicMood, TrackPattern> = {
  atolye: ATOLYE_TRACK,
  bulmaca: BULMACA_TRACK,
  yaris: YARIS_TRACK,
}

// ---------------------------------------------------------------------------
// Engine State
// ---------------------------------------------------------------------------
let ctx: AudioContext | null = null
let masterGain: GainNode | null = null
let masterFilter: BiquadFilterNode | null = null
let noiseBuffer: AudioBuffer | null = null

let enabled = true
let currentMood: MusicMood = 'atolye'
let unlocked = false
let isPlaying = false
let visibilityBound = false

let stepIndex = 0
let nextStepTime = 0
let schedulerTimer: number | null = null
let stopFadeTimer: number | null = null

const enabledListeners = new Set<EnabledListener>()

function notifyEnabled(): void {
  for (const listener of enabledListeners) {
    listener(enabled)
  }
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()

    masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(0, ctx.currentTime)

    masterFilter = ctx.createBiquadFilter()
    masterFilter.type = 'lowpass'
    masterFilter.frequency.setValueAtTime(3800, ctx.currentTime)
    masterFilter.Q.setValueAtTime(0.5, ctx.currentTime)

    masterGain.connect(masterFilter)
    masterFilter.connect(ctx.destination)

    // Pre-generate 50ms soft white-noise buffer for shaker/maracas
    const sampleCount = Math.floor(ctx.sampleRate * 0.05)
    noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1
    }
  }
  return ctx
}

function rampMasterGain(target: number, durationSec: number): void {
  if (!ctx || !masterGain) return
  try {
    const now = ctx.currentTime
    const current = masterGain.gain.value
    masterGain.gain.cancelScheduledValues(now)
    masterGain.gain.setValueAtTime(current, now)
    masterGain.gain.linearRampToValueAtTime(target, now + durationSec)
  } catch {
    // Ignore audio param timing edge cases
  }
}

// ---------------------------------------------------------------------------
// Synthesized Polyphonic Instruments
// ---------------------------------------------------------------------------
function playMarimba(c: AudioContext, dest: AudioNode, midi: number, time: number, dur: number, vel: number): void {
  const freq = midiToFreq(midi)

  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + dur + 0.02)

  // Warm wooden 4th-harmonic mallet strike
  const over = c.createOscillator()
  const overGain = c.createGain()
  over.type = 'triangle'
  over.frequency.setValueAtTime(freq * 4, time)

  overGain.gain.setValueAtTime(0.0001, time)
  overGain.gain.linearRampToValueAtTime(vel * 0.14, time + 0.003)
  overGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045)

  over.connect(overGain)
  overGain.connect(dest)
  over.start(time)
  over.stop(time + 0.06)
}

function playKalimba(c: AudioContext, dest: AudioNode, midi: number, time: number, dur: number, vel: number): void {
  const freq = midiToFreq(midi)
  const osc = c.createOscillator()
  const gain = c.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + dur + 0.02)
}

function playPizzicato(c: AudioContext, dest: AudioNode, midi: number, time: number, dur: number, vel: number): void {
  const freq = midiToFreq(midi)
  const osc = c.createOscillator()
  const filter = c.createBiquadFilter()
  const gain = c.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, time)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(580, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + dur + 0.02)
}

function playMusicBox(c: AudioContext, dest: AudioNode, midi: number, time: number, dur: number, vel: number): void {
  const freq = midiToFreq(midi)

  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + dur + 0.03)

  // Delicate crystalline bell overtone
  const chime = c.createOscillator()
  const chimeGain = c.createGain()
  chime.type = 'sine'
  chime.frequency.setValueAtTime(freq * 2.002, time)

  chimeGain.gain.setValueAtTime(0.0001, time)
  chimeGain.gain.linearRampToValueAtTime(vel * 0.2, time + 0.004)
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.45)

  chime.connect(chimeGain)
  chimeGain.connect(dest)
  chime.start(time)
  chime.stop(time + dur * 0.5 + 0.02)
}

function playWarmPad(
  c: AudioContext,
  dest: AudioNode,
  chord: readonly number[],
  time: number,
  dur: number,
  vel: number,
): void {
  const perVoice = vel / Math.max(1, chord.length)
  const attack = Math.min(0.4, dur * 0.25)
  const releaseStart = Math.max(time + attack, time + dur - 0.35)

  for (const midi of chord) {
    const freq = midiToFreq(midi)
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, time)

    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(perVoice, time + attack)
    gain.gain.setValueAtTime(perVoice, releaseStart)
    gain.gain.linearRampToValueAtTime(0.0001, time + dur)

    osc.connect(gain)
    gain.connect(dest)
    osc.start(time)
    osc.stop(time + dur + 0.04)
  }
}

function playXylophone(c: AudioContext, dest: AudioNode, midi: number, time: number, dur: number, vel: number): void {
  const freq = midiToFreq(midi)

  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + dur + 0.02)

  // Bright woody click harmonic
  const harm = c.createOscillator()
  const harmGain = c.createGain()
  harm.type = 'sine'
  harm.frequency.setValueAtTime(freq * 3, time)

  harmGain.gain.setValueAtTime(0.0001, time)
  harmGain.gain.linearRampToValueAtTime(vel * 0.22, time + 0.002)
  harmGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035)

  harm.connect(harmGain)
  harmGain.connect(dest)
  harm.start(time)
  harm.stop(time + 0.05)
}

function playShaker(c: AudioContext, dest: AudioNode, time: number, accent: boolean): void {
  if (!noiseBuffer) return
  const src = c.createBufferSource()
  src.buffer = noiseBuffer

  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(accent ? 5800 : 4800, time)
  filter.Q.setValueAtTime(1.8, time)

  const gain = c.createGain()
  const peak = accent ? 0.12 : 0.06
  const dur = accent ? 0.036 : 0.024

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(time)
  src.stop(time + dur + 0.01)
}

// ---------------------------------------------------------------------------
// Step Scheduler
// ---------------------------------------------------------------------------
function scheduleStep(step: number, time: number): void {
  if (!ctx || !masterGain) return
  const track = TRACKS[currentMood]
  const stepSec = 60 / track.bpm / 2
  const barIndex = Math.floor(step / 8) % track.chords.length
  const stepInBar = step % 8
  const chord = track.chords[barIndex]
  const melodyNote = track.melody[step % track.melody.length]
  const bassNote = track.bass[step % track.bass.length]

  if (currentMood === 'atolye') {
    // Warm wooden marimba melody
    if (melodyNote !== null) {
      playMarimba(ctx, masterGain, melodyNote, time, stepSec * 1.45, 0.42)
    }
    // Soft kalimba chord arpeggio on steps 0, 2, 4, 6
    if (stepInBar % 2 === 0 && chord) {
      const note = chord[(stepInBar / 2) % chord.length]
      if (note !== undefined) {
        playKalimba(ctx, masterGain, note, time, stepSec * 1.9, 0.22)
      }
    }
    // Light pizzicato bass
    if (bassNote !== null) {
      playPizzicato(ctx, masterGain, bassNote, time, stepSec * 1.35, 0.34)
    }
  } else if (currentMood === 'bulmaca') {
    // Soft music box / bell melody
    if (melodyNote !== null) {
      playMusicBox(ctx, masterGain, melodyNote, time, stepSec * 2.2, 0.36)
    }
    // Warm sustained pad on each bar downbeat
    if (stepInBar === 0 && chord) {
      playWarmPad(ctx, masterGain, chord, time, stepSec * 8.1, 0.24)
    }
    // Gentle harp-like inner chord pluck on beat 3
    if (stepInBar === 4 && chord && chord[1] !== undefined) {
      playMusicBox(ctx, masterGain, chord[1] + 12, time, stepSec * 1.8, 0.16)
    }
    // Soft low root pulse
    if (bassNote !== null) {
      playPizzicato(ctx, masterGain, bassNote, time, stepSec * 2.4, 0.24)
    }
  } else {
    // 'yaris': Cheerful xylophone melody
    if (melodyNote !== null) {
      playXylophone(ctx, masterGain, melodyNote, time, stepSec * 1.15, 0.38)
    }
    // Crisp offbeat kalimba chord stab on beats 2 & 4 (steps 2 and 6)
    if ((stepInBar === 2 || stepInBar === 6) && chord) {
      for (const note of chord) {
        playKalimba(ctx, masterGain, note, time, stepSec * 0.9, 0.1)
      }
    }
    // Bouncy pizzicato bass
    if (bassNote !== null) {
      playPizzicato(ctx, masterGain, bassNote, time, stepSec * 0.95, 0.32)
    }
    // Light rhythmic maracas/shaker groove
    playShaker(ctx, masterGain, time, stepInBar === 2 || stepInBar === 6)
  }
}

function runScheduler(): void {
  if (!ctx || !isPlaying) return
  const now = ctx.currentTime

  // Guard against large clock jumps after tab wake
  if (nextStepTime < now - 0.1) {
    nextStepTime = now + 0.05
  }

  const track = TRACKS[currentMood]
  const stepSec = 60 / track.bpm / 2

  while (nextStepTime < now + SCHEDULE_AHEAD_SEC) {
    scheduleStep(stepIndex, nextStepTime)
    stepIndex = (stepIndex + 1) % TOTAL_STEPS
    nextStepTime += stepSec
  }
}

function startPlayback(fadeSec = 0.5): void {
  if (stopFadeTimer !== null) {
    window.clearTimeout(stopFadeTimer)
    stopFadeTimer = null
  }
  const c = ensureContext()
  if (!c) return
  if (c.state === 'suspended') {
    void c.resume().catch(() => {})
  }

  if (!isPlaying) {
    isPlaying = true
    nextStepTime = c.currentTime + 0.06
    runScheduler()
    schedulerTimer = window.setInterval(runScheduler, LOOKAHEAD_MS)
  }
  rampMasterGain(TARGET_GAIN, fadeSec)
}

function pausePlayback(fadeSec = 0.3): void {
  if (stopFadeTimer !== null) {
    window.clearTimeout(stopFadeTimer)
    stopFadeTimer = null
  }
  if (!isPlaying && !schedulerTimer) {
    rampMasterGain(0, 0.05)
    return
  }

  rampMasterGain(0, fadeSec)
  stopFadeTimer = window.setTimeout(() => {
    stopFadeTimer = null
    isPlaying = false
    if (schedulerTimer !== null) {
      window.clearInterval(schedulerTimer)
      schedulerTimer = null
    }
    // Let the audio hardware idle (battery on mobile); startPlayback() resumes.
    if (ctx && ctx.state === 'running') {
      void ctx.suspend().catch(() => {})
    }
  }, Math.round(fadeSec * 1000) + 40)
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === 'undefined') return
  visibilityBound = true
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pausePlayback(0.15)
    } else if (enabled && unlocked) {
      startPlayback(0.45)
    }
  })
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export function isMusicEnabled(): boolean {
  return enabled
}

export function subscribeMusicEnabled(listener: EnabledListener): () => void {
  enabledListeners.add(listener)
  return () => {
    enabledListeners.delete(listener)
  }
}

export function setMusicEnabled(value: boolean): void {
  const changed = enabled !== value
  enabled = value
  if (changed) {
    notifyEnabled()
  }

  if (!unlocked) return
  if (enabled && (typeof document === 'undefined' || !document.hidden)) {
    startPlayback(0.45)
  } else {
    pausePlayback(0.3)
  }
}

export function setMusicMood(mood: MusicMood): void {
  if (currentMood === mood) return
  currentMood = mood
  stepIndex = 0

  if (isPlaying && ctx && masterGain && enabled) {
    // Gentle dip & swell for seamless mood crossfade
    rampMasterGain(TARGET_GAIN * 0.2, 0.18)
    window.setTimeout(() => {
      if (isPlaying && enabled && (typeof document === 'undefined' || !document.hidden)) {
        rampMasterGain(TARGET_GAIN, 0.35)
      }
    }, 190)
  }
}

export function unlockMusic(): void {
  if (typeof window === 'undefined') return
  bindVisibility()
  const c = ensureContext()
  if (!c) return
  unlocked = true

  if (c.state === 'suspended') {
    void c.resume().catch(() => {})
  }

  if (enabled && !document.hidden && !isPlaying) {
    startPlayback(0.55)
  }
}

export function stopMusic(): void {
  pausePlayback(0.25)
}
