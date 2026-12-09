export const PADS = [
  [0, 0], [2, 0], [4, 0],
  [1, 1], [3, 1],
  [0, 2], [2, 2], [4, 2],
  [1, 3], [3, 3],
  [0, 4], [2, 4], [4, 4],
] as const

export type Frog = 'green' | 'gold'
export type Pond = readonly (Frog | null)[]
export interface Jump {
  from: number
  over: number
  to: number
}

const JUMPS = PADS.flatMap(([x, y], from) =>
  PADS.flatMap(([tx, ty], to): Jump[] => {
    const dx = Math.abs(tx - x)
    const dy = Math.abs(ty - y)
    const straight = (dx === 4 && dy === 0) || (dx === 0 && dy === 4)
    const diagonal = dx === 2 && dy === 2
    if (!straight && !diagonal) return []

    const over = PADS.findIndex(([mx, my]) => mx * 2 === x + tx && my * 2 === y + ty)
    return over < 0 ? [] : [{ from, over, to }]
  }),
)

export const PATHS = PADS.flatMap(([x, y], from) =>
  PADS.flatMap(([tx, ty], to): Array<{ from: number; to: number }> => {
    const dx = Math.abs(tx - x)
    const dy = Math.abs(ty - y)
    const connected = (dx === 1 && dy === 1)
      || (dx === 2 && dy === 0 && y % 2 === 0)
      || (dx === 0 && dy === 2 && x % 2 === 0)
    return to > from && connected ? [{ from, to }] : []
  }),
)

export function createPond(gold: string, greens: string): Pond {
  return PADS.map((_, index) => {
    const label = padLabel(index)
    if (label === gold) return 'gold'
    return greens.includes(label) ? 'green' : null
  })
}

export function padLabel(index: number): string {
  return String.fromCharCode(65 + index)
}

export function legalJumps(pond: Pond): Jump[] {
  return JUMPS.filter(({ from, over, to }) => pond[from] && pond[over] === 'green' && !pond[to])
}

export function jump(pond: Pond, { from, over, to }: Jump): Pond {
  const next = [...pond]
  next[to] = next[from]
  next[from] = null
  next[over] = null
  return next
}

export function isSolved(pond: Pond): boolean {
  return pond.includes('gold') && !pond.includes('green')
}

export function solutionHint(pond: Pond): Jump | null {
  const deadEnds = new Set<string>()
  function solve(state: Pond): boolean {
    if (isSolved(state)) return true
    const key = state.map(frog => frog?.[0] ?? '-').join('')
    if (deadEnds.has(key)) return false
    if (legalJumps(state).some(move => solve(jump(state, move)))) return true
    deadEnds.add(key)
    return false
  }
  return legalJumps(pond).find(move => solve(jump(pond, move))) ?? null
}

export const LEVELS = [
  { name: 'İlk Sıçrayış', gold: 'M', greens: 'IL' },
  { name: 'Sığ Sular', gold: 'K', greens: 'EHI' },
  { name: 'Nilüferler', gold: 'B', greens: 'EGHJ' },
  { name: 'Kıyı Yolu', gold: 'G', greens: 'BFIJL' },
  { name: 'Su Çemberi', gold: 'A', greens: 'BCDEJL' },
  { name: 'Sazlık', gold: 'F', greens: 'ADEGIJK' },
  { name: 'Göl Kıvrımı', gold: 'L', greens: 'BCDEHIJM' },
  { name: 'Derin Sular', gold: 'F', greens: 'ACDEGHIJL' },
  { name: 'Altın Nilüfer', gold: 'A', greens: 'CDEFGHIJLM' },
] as const
