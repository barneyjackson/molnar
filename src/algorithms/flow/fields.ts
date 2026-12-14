import type { RenderContext } from '../../core/algorithm.ts'
import { createNoise, fbm } from '../../lib/noise.ts'
import type { Rng } from '../../lib/rng.ts'
import type { Point } from '../../lib/svg.ts'

/** The vector field lines follow, plus optional boundaries they may not cross. */
export interface Field {
  /** Direction of travel at a point, in radians. */
  angle: (x: number, y: number) => number
  /** Ends a line, given the current point and where the line started. */
  stop?: (point: Point, start: Point) => boolean
  /** Which sub-flow a point belongs to, for fields split into regions. */
  region?: (x: number, y: number) => number
}

type Scalar = (x: number, y: number) => number

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

function gradient(f: Scalar, x: number, y: number, h = 1.5): [number, number] {
  return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)]
}

/** A slow, gently curling current: long sweeping lines that crowd and part. */
function drift(ctx: RenderContext): Field {
  const rng = ctx.rng.fork('field')
  const noise = createNoise(rng)
  const scale = 1 / rng.float(700, 1100)
  const heading = rng.float(-Math.PI, Math.PI)
  return {
    angle: (x, y) =>
      heading + fbm(noise, x * scale, y * scale, { octaves: 3, gain: 0.35 }) * Math.PI * 0.9,
  }
}

/**
 * Lines drift with a current but also run downhill over a noise surface, so they gather into
 * channels and fan out of them: strands merge and split like tributaries.
 */
function branchingField(rng: Rng): Field {
  const drift = createNoise(rng.fork('drift'))
  const terrain = createNoise(rng.fork('terrain'))
  const scale = 1 / rng.float(380, 560)
  const heading = rng.float(-Math.PI, Math.PI)
  const relief: Scalar = (x, y) => fbm(terrain, x * scale, y * scale, { octaves: 2, gain: 0.3 })
  // Scaled by the relief's typical slope, then capped below the current's strength: lines bend
  // into channels and fan out of them, but nowhere can the pull cancel the current, so lines never
  // stall in a sink.
  const pull = rng.float(0.8, 1.2) / scale
  const cap = rng.float(0.75, 0.9)
  return {
    angle: (x, y) => {
      const a =
        heading + fbm(drift, x * scale * 0.6, y * scale * 0.6, { octaves: 2 }) * Math.PI * 0.5
      const [gx, gy] = gradient(relief, x, y)
      const m = Math.hypot(gx, gy) * pull
      const k = m === 0 ? 0 : (cap * Math.tanh(m)) / m
      return Math.atan2(Math.sin(a) - gy * pull * k, Math.cos(a) - gx * pull * k)
    },
  }
}

function branching(ctx: RenderContext): Field {
  return branchingField(ctx.rng.fork('field'))
}

/**
 * The canvas splits along curving seams into two or three regions, each with its own current.
 * Lines stop a few pixels short of a seam, so neighbouring sub-flows almost touch.
 */
function interrupted(ctx: RenderContext, width: number, height: number): Field {
  const rng = ctx.rng.fork('field')
  const partition = createNoise(rng.fork('partition'))
  // A single slow octave, so seams are long, gentle curves rather than islands.
  const ps = 1 / rng.float(1000, 1500)
  const r: Scalar = (x, y) => partition(x * ps, y * ps)

  // Seams sit at quantiles of the partition field, so every region has a fair share of canvas.
  const samples: number[] = []
  for (let x = 0; x <= width; x += 20) for (let y = 0; y <= height; y += 20) samples.push(r(x, y))
  samples.sort((a, b) => a - b)
  const count = rng.pick([2, 2, 3])
  const thresholds = Array.from({ length: count - 1 }, (_, i) => {
    const q = (i + 1) / count + rng.float(-0.08, 0.08)
    return samples[Math.floor(q * (samples.length - 1))] as number
  })
  const region = (x: number, y: number) => thresholds.filter((t) => r(x, y) > t).length

  const noise = createNoise(rng.fork('currents'))
  const scale = 1 / rng.float(600, 900)
  const base = rng.float(-Math.PI, Math.PI)
  const headings = Array.from({ length: count }, (_, i) =>
    i === 0 ? base : base + i * rng.float(0.45, 0.8) * Math.PI * rng.pick([-1, 1]),
  )
  const gap = rng.float(1.2, 2.5)
  const nearSeam = (x: number, y: number) => {
    const v = r(x, y)
    const [gx, gy] = gradient(r, x, y)
    const slope = Math.hypot(gx, gy) || 1e-9
    return thresholds.some((t) => Math.abs(v - t) / slope < gap)
  }
  return {
    region,
    angle: (x, y) => {
      const i = region(x, y)
      const offset = i * 37.1
      return (
        (headings[i] as number) +
        fbm(noise, x * scale + offset, y * scale + offset, { octaves: 3, gain: 0.35 }) *
          Math.PI *
          0.8
      )
    },
    stop: ([x, y], [sx, sy]) => region(x, y) !== region(sx, sy) || nearSeam(x, y),
  }
}

/**
 * Turbulent, branching linework on the left settles into one calm current on the right: separate
 * strands joining into a coherent whole.
 */
function connected(ctx: RenderContext, width: number): Field {
  const rng = ctx.rng.fork('field')
  const turbulent = branchingField(rng.fork('turbulent'))
  const swell = createNoise(rng.fork('swell'))
  const heading = rng.float(-0.3, 0.3)
  const unsettled = width * rng.float(0.05, 0.2)
  const settled = width * rng.float(0.8, 1)
  return {
    angle: (x, y) => {
      const calm = smoothstep((x - unsettled) / (settled - unsettled))
      const a = turbulent.angle(x, y)
      const b = heading + swell(x / 1400, y / 1400) * 0.25
      // Shrink the turbulent field's deviation from the calm heading, so movement fades steadily
      // rather than switching over where the two are evenly weighted.
      return b + Math.atan2(Math.sin(a - b), Math.cos(a - b)) * (1 - calm)
    },
  }
}

export type Motif = 'default' | 'branching' | 'interrupted' | 'connected'

export type FieldBuilder = (ctx: RenderContext, width: number, height: number) => Field

export const fields: Record<Motif, FieldBuilder> = {
  default: drift,
  branching,
  interrupted,
  connected,
}
