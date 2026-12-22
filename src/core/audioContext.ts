// Shared Web Audio API context for SFX and background music (single hardware context).

let sharedCtx: AudioContext | null = null
let sfxGain: GainNode | null = null
let musicGain: GainNode | null = null

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    sharedCtx = new AudioCtx()

    sfxGain = sharedCtx.createGain()
    sfxGain.gain.setValueAtTime(1, sharedCtx.currentTime)
    sfxGain.connect(sharedCtx.destination)

    musicGain = sharedCtx.createGain()
    musicGain.gain.setValueAtTime(1, sharedCtx.currentTime)
    musicGain.connect(sharedCtx.destination)
  }
  return sharedCtx
}

export function resumeSharedAudio(): AudioContext | null {
  const c = getSharedAudioContext()
  if (c && c.state === 'suspended') {
    void c.resume().catch(() => {})
  }
  return c
}

export function getSfxGain(): { ctx: AudioContext; node: GainNode } | null {
  const c = resumeSharedAudio()
  if (!c || !sfxGain) return null
  return { ctx: c, node: sfxGain }
}

export function getMusicGain(): { ctx: AudioContext; node: GainNode } | null {
  const c = getSharedAudioContext()
  if (!c || !musicGain) return null
  return { ctx: c, node: musicGain }
}

export function suspendSharedAudio(): void {
  if (sharedCtx && sharedCtx.state === 'running') {
    void sharedCtx.suspend().catch(() => {})
  }
}
