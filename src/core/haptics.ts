// Tactile mobile haptic feedback helper (safe no-op on unsupported devices)

let hapticsEnabled = true

export function setHapticsEnabled(value: boolean): void {
  hapticsEnabled = value
}

function pulse(pattern: number | number[]): void {
  if (!hapticsEnabled || typeof navigator === 'undefined') return
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // Ignore unsupported or blocked vibration
  }
}

export const haptics = {
  tap(): void {
    pulse(10)
  },
  place(): void {
    pulse(16)
  },
  capture(): void {
    pulse([16, 28, 22])
  },
  invalid(): void {
    pulse([25, 30, 25])
  },
  win(): void {
    pulse([20, 35, 25, 35, 45])
  },
}
