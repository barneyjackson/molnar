import type { Point } from './svg.ts'

/** A uniform grid of points for fast "is anything within d of here?" queries. */
export class PointIndex {
  private readonly cells = new Map<number, Point[]>()
  private readonly cell: number
  private readonly cols: number

  /** `cell` should be about the query distance; `width` bounds the x coordinates indexed. */
  constructor(cell: number, width: number) {
    this.cell = cell
    this.cols = Math.ceil(width / cell) + 3
  }

  private key(cx: number, cy: number): number {
    return (cy + 1) * this.cols + (cx + 1)
  }

  add(p: Point): void {
    const k = this.key(Math.floor(p[0] / this.cell), Math.floor(p[1] / this.cell))
    const list = this.cells.get(k)
    if (list) list.push(p)
    else this.cells.set(k, [p])
  }

  addAll(points: Iterable<Point>): void {
    for (const p of points) this.add(p)
  }

  near(x: number, y: number, d: number): boolean {
    const cx = Math.floor(x / this.cell)
    const cy = Math.floor(y / this.cell)
    const reach = Math.ceil(d / this.cell)
    const d2 = d * d
    for (let j = cy - reach; j <= cy + reach; j++) {
      for (let i = cx - reach; i <= cx + reach; i++) {
        if (i < -1 || i > this.cols - 2) continue
        const list = this.cells.get(this.key(i, j))
        if (!list) continue
        for (const [px, py] of list) {
          if ((px - x) ** 2 + (py - y) ** 2 < d2) return true
        }
      }
    }
    return false
  }
}

/**
 * Ramer–Douglas–Peucker simplification: removes points that lie within `tolerance` of the line
 * between their neighbours, shrinking path data without visibly changing the curve.
 */
export function simplify(points: readonly Point[], tolerance: number): Point[] {
  if (points.length < 3 || tolerance <= 0) return [...points]
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number]
    const [ax, ay] = points[first] as Point
    const [bx, by] = points[last] as Point
    const dx = bx - ax
    const dy = by - ay
    const length = Math.hypot(dx, dy)
    let furthest = -1
    let distance = tolerance
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i] as Point
      const d =
        length === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dy * px - dx * py + bx * ay - by * ax) / length
      if (d > distance) {
        distance = d
        furthest = i
      }
    }
    if (furthest !== -1) {
      keep[furthest] = 1
      stack.push([first, furthest], [furthest, last])
    }
  }
  return points.filter((_, i) => keep[i] === 1)
}
