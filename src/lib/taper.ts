import type { Point } from './svg.ts'

export interface TaperOptions {
  /** Full width in the middle of the line. */
  width: number
  /** Distance over which each end eases from a point to full width. Capped at half the line. */
  taper: number
  /** Width multiplier at each point, for lines whose weight varies along their length. */
  widths?: readonly number[]
}

const smoothstep = (t: number) => t * t * (3 - 2 * t)

/**
 * The outline of a line drawn with a pen that lands and lifts gradually: full width along the
 * middle, easing to a point at both ends. Fill it rather than stroking it. Returns the left side
 * followed by the right side in reverse, as one closed polygon.
 */
export function taperedStroke(
  points: readonly Point[],
  { width, taper, widths }: TaperOptions,
): Point[] {
  const n = points.length
  if (n < 2) return []
  const distance: number[] = Array.from({ length: n }, () => 0)
  for (let i = 1; i < n; i++) {
    const [ax, ay] = points[i - 1] as Point
    const [bx, by] = points[i] as Point
    distance[i] = (distance[i - 1] as number) + Math.hypot(bx - ax, by - ay)
  }
  const length = distance[n - 1] as number
  const ease = Math.max(1e-9, Math.min(taper, length / 2))
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i < n; i++) {
    const [px, py] = points[Math.max(0, i - 1)] as Point
    const [nx, ny] = points[Math.min(n - 1, i + 1)] as Point
    const tangent = Math.hypot(nx - px, ny - py) || 1
    // Unit normal, pointing to the left of the direction of travel (up, for a line going right).
    const ux = (ny - py) / tangent
    const uy = -(nx - px) / tangent
    const d = distance[i] as number
    const half =
      (width / 2) * (widths?.[i] ?? 1) * smoothstep(Math.min(1, Math.min(d, length - d) / ease))
    const [x, y] = points[i] as Point
    left.push([x + ux * half, y + uy * half])
    right.push([x - ux * half, y - uy * half])
  }
  return [...left, ...right.reverse()]
}
