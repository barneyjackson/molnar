import type { Point } from './svg.ts'

/**
 * The projective map taking the four corners of `from` onto the four corners of `to`, in order.
 * Straight lines stay straight; parallel lines may converge.
 */
export function homography(from: readonly Point[], to: readonly Point[]): (p: Point) => Point {
  // Solve the eight unknowns of the 3×3 matrix (the ninth is 1) by Gaussian elimination.
  const rows: number[][] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i] as Point
    const [u, v] = to[i] as Point
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c
    for (let r = c + 1; r < 8; r++) {
      if (
        Math.abs((rows[r] as number[])[c] as number) >
        Math.abs((rows[pivot] as number[])[c] as number)
      )
        pivot = r
    }
    ;[rows[c], rows[pivot]] = [rows[pivot] as number[], rows[c] as number[]]
    const top = rows[c] as number[]
    const lead = top[c] as number
    if (Math.abs(lead) < 1e-12) throw new Error('homography: the corners are degenerate')
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const row = rows[r] as number[]
      const f = (row[c] as number) / lead
      for (let k = c; k < 9; k++) row[k] = (row[k] as number) - f * (top[k] as number)
    }
  }
  const h = rows.map((row, i) => (row[8] as number) / (row[i] as number))
  const [a, b, c, d, e, f, g, k] = h as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
  return ([x, y]) => {
    const w = g * x + k * y + 1
    return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]
  }
}

export interface Perspective {
  /** The region of the plane to draw in, so that the drawing covers the canvas once projected. */
  plane: { x: number; y: number; width: number; height: number }
  /** Where a point on the plane appears on the canvas. */
  project(p: Point): Point
  /** How much the plane is magnified at a point: about 1 at the near edge, less further away. */
  scale(p: Point): number
}

/**
 * The canvas as a view of a plane tilted away from the viewer, its top edge receding. Drawing
 * on the plane and projecting gives foreshortening: lines bunch and thin towards the far edge.
 */
export function perspective(width: number, height: number, strength: number): Perspective {
  const spread = width * 0.75 * strength
  const depth = height * 0.6 * strength
  const plane = { x: 0 - spread, y: 0 - depth, width: width + spread * 2, height: height + depth }
  const project = homography(
    [
      [-spread, -depth],
      [width + spread, -depth],
      [width, height],
      [0, height],
    ],
    [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ],
  )
  return {
    plane,
    project,
    scale: (p) => {
      const [x, y] = project(p)
      const [ax, ay] = project([p[0] + 1, p[1]])
      const [bx, by] = project([p[0], p[1] + 1])
      return Math.sqrt(Math.abs((ax - x) * (by - y) - (ay - y) * (bx - x)))
    },
  }
}
