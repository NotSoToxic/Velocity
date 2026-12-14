export const dt = 1 / 120,
  gates = 12,
  maxSteer = 0.45,
  gears = [0, 0.21, 0.35, 0.51, 0.67, 0.84, 1.08]
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const approach = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k * dt))
export const wrap = (v: number, m: number) => ((v % m) + m) % m
