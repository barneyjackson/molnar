import type { Noise2D } from './noise.ts'
import type { Rng } from './rng.ts'
import type { Point } from './svg.ts'

export interface PenOptions {
  /** From 0 (an even, unbroken line) to 1 (a pen pressing unevenly and running dry). */
  strength: number
  /** Supplies skip positions and ink levels for this line. */
  rng: Rng
  /** Shared noise that makes the width wander. */
  noise: Noise2D
}

export interface PenStroke {
  points: Point[]
  /** Width multiplier at each point. */
  widths: number[]
  /** How much ink reached the page, from 0 to 1. */
  opacity: number
}

/**
 * A line as a pen would draw it: pressure wandering along its length, and the odd skip where the
 * pen lifted or ran dry, leaving the line in several strokes with slightly different ink.
 */
export function penStrokes(points: readonly Point[], options: PenOptions): PenStroke[] {
  const { strength, rng, noise } = options
  const distance: number[] = [0]
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as Point
    const [bx, by] = points[i] as Point
    distance.push((distance[i - 1] as number) + Math.hypot(bx - ax, by - ay))
  }
  if (strength === 0) {
    return [{ points: [...points], widths: points.map(() => 1), opacity: 1 }]
  }
  const length = distance[distance.length - 1] as number
  const offset = rng.float(0, 1000)
  const width = (d: number) => Math.max(0.2, 1 + strength * 0.7 * noise(d / 90 + offset, offset))

  // Skips land anywhere but the very ends, roughly one per 250 units at full strength.
  const gaps: [number, number][] = []
  const count = Math.floor((strength * length) / 250 + rng.float(0, 1))
  for (let i = 0; i < count; i++) {
    const at = rng.float(length * 0.1, length * 0.9)
    gaps.push([at, at + rng.float(2, 6) * (0.5 + strength)])
  }
  const inGap = (d: number) => gaps.some(([a, b]) => d >= a && d <= b)

  const strokes: PenStroke[] = []
  let current: Point[] = []
  let widths: number[] = []
  const flush = () => {
    if (current.length >= 2) {
      strokes.push({ points: current, widths, opacity: 1 - strength * rng.float(0, 0.5) })
    }
    current = []
    widths = []
  }
  points.forEach((p, i) => {
    const d = distance[i] as number
    if (inGap(d)) return flush()
    current.push(p)
    widths.push(width(d))
  })
  flush()
  return strokes
}
