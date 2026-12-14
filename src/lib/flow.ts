import { PointIndex } from './geometry.ts'
import type { Rng } from './rng.ts'
import type { Point } from './svg.ts'

export interface FlowLineOptions {
  width: number
  height: number
  /** Direction of the field at a point, in radians. */
  angle: (x: number, y: number) => number
  /** Seeds supplying start points; each is traced in both directions. */
  rng: Rng
  /** How many start points to try. */
  lines: number
  /** Integration step length. Default 2. */
  step?: number
  /** Most steps in each direction from the start point. Default 600. */
  maxSteps?: number
  /**
   * Lines stop when they come this close to a line already drawn. Small values let lines bunch
   * into dense strands, which is where the drawing gets its tone. Default 0.9.
   */
  minDistance?: number
  /** Lines with fewer points are discarded. Default 20. */
  minPoints?: number
  /** How far outside the canvas lines may start and run, so edges are not left bare. Default 40. */
  margin?: number
  /** Ends a line at a point, given the point and the line's start. */
  stop?: (point: Point, start: Point) => boolean
}

/**
 * Field lines traced from random start points through a vector field. Unlike evenly spaced
 * streamlines, lines may crowd together where the field converges and thin out where it
 * diverges, giving the dense, tonal look of a pen plotter working a flow field.
 */
export function flowLines(options: FlowLineOptions): Point[][] {
  const {
    width,
    height,
    angle,
    rng,
    lines: count,
    step = 2,
    maxSteps = 600,
    minDistance = 0.9,
    minPoints = 20,
    margin = 40,
    stop,
  } = options
  const index = new PointIndex(Math.max(2, minDistance * 2), width + margin * 2)
  const offset = margin
  const near = (x: number, y: number) => index.near(x + offset, y + offset, minDistance)
  const outside = (x: number, y: number) =>
    x < -margin || y < -margin || x > width + margin || y > height + margin

  const trace = (start: Point, direction: 1 | -1): Point[] => {
    const points: Point[] = []
    let [x, y] = start
    for (let i = 0; i < maxSteps; i++) {
      const a = angle(x, y)
      const b = angle(
        x + Math.cos(a) * step * 0.5 * direction,
        y + Math.sin(a) * step * 0.5 * direction,
      )
      x += Math.cos(b) * step * direction
      y += Math.sin(b) * step * direction
      if (outside(x, y) || near(x, y)) break
      if (stop?.([x, y], start)) break
      points.push([x, y])
    }
    return points
  }

  const result: Point[][] = []
  for (let n = 0; n < count; n++) {
    const start: Point = [rng.float(-margin, width + margin), rng.float(-margin, height + margin)]
    if (near(start[0], start[1]) || stop?.(start, start)) continue
    const line = [...trace(start, -1).reverse(), start, ...trace(start, 1)]
    if (line.length < minPoints) continue
    for (const [x, y] of line) index.add([x + offset, y + offset])
    result.push(line)
  }
  return result
}
