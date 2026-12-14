import { z } from 'zod'
import { defineAlgorithm } from '../../core/algorithm.ts'
import { flowLines } from '../../lib/flow.ts'
import { simplify } from '../../lib/geometry.ts'
import { createNoise } from '../../lib/noise.ts'
import { penStrokes, type PenStroke } from '../../lib/pen.ts'
import { perspective } from '../../lib/perspective.ts'
import { fields, type Motif } from './fields.ts'
import { el, polygon, svgDocument, type Point } from '../../lib/svg.ts'
import { taperedStroke } from '../../lib/taper.ts'

/** Length of the shorter side of the space the artwork is composed in. */
const DESIGN_SIZE = 630

const options = z
  .object({
    /** Lines picked out in the accent colour: the one job you were looking for. */
    threads: z.int().min(0).max(12).default(2),
  })
  .strict()

type Options = z.output<typeof options>

/**
 * Flow: thousands of field lines that crowd into dense strands and open into gaps, like a
 * pen plotter working a flow field, with a thread or two picked out in the accent colour.
 */
export const flow = defineAlgorithm<Options>({
  id: 'flow',
  version: 1,
  description: 'Dense flow-field linework with the occasional accent thread.',
  motifs: Object.keys(fields),
  options,
  effects: ['perspective', 'pressure'],
  render(ctx, { threads }) {
    const { width, height, density, palette } = ctx
    // Compose in a design space whose shorter side is always 630 units, so line weights keep
    // their proportions at any output size, then scale to fit.
    const scale = Math.min(width, height) / DESIGN_SIZE
    const w = width / scale
    const h = height / scale
    // With perspective, lines are drawn on a tilted plane larger than the canvas, then projected.
    const view = ctx.effects.perspective
      ? perspective(w, h, ctx.effects.perspective.strength)
      : undefined
    const plane = view?.plane ?? { x: 0, y: 0, width: w, height: h }
    const field = fields[ctx.motif as Motif](ctx, plane.width, plane.height)
    const lines = flowLines({
      width: plane.width,
      height: plane.height,
      angle: field.angle,
      stop: field.stop,
      rng: ctx.rng.fork('seeds'),
      lines: Math.round(((1800 + density * 3000) * (plane.width * plane.height)) / (w * h)),
    })

    const style = ctx.rng.fork('style')
    // The longest lines make the best threads: they cross the picture rather than stub out.
    const byLength = lines.map((line, i) => [line.length, i] as const).sort((a, b) => b[0] - a[0])
    const pool = byLength.slice(0, Math.max(threads, Math.ceil(lines.length * 0.05)))
    const accented = new Set(
      style
        .shuffle(pool)
        .slice(0, threads)
        .map(([, i]) => i),
    )

    // A faint hand tremor, so lines read as drawn rather than computed.
    const wobble = createNoise(ctx.rng.fork('tremor'))
    const tremble = (line: Point[], n: number): Point[] =>
      line.map(([x, y], i) => [x + wobble(i * 0.05, n) * 0.35, y + wobble(n, i * 0.05) * 0.35])

    const pen = ctx.effects.pressure
    const penRng = ctx.rng.fork('pen')
    const penNoise = createNoise(penRng.fork('noise'))
    const press = (line: Point[]): PenStroke[] =>
      pen
        ? penStrokes(line, { strength: pen.strength, rng: penRng, noise: penNoise })
        : [{ points: line, widths: line.map(() => 1), opacity: 1 }]

    // Projects a stroke from the plane onto the canvas, thinning it with distance and dropping
    // the parts that land off the canvas.
    const reach = 40
    const project = (stroke: PenStroke): PenStroke[] => {
      if (!view) return [stroke]
      const pieces: PenStroke[] = []
      let points: Point[] = []
      let widths: number[] = []
      const flush = () => {
        if (points.length >= 2) pieces.push({ points, widths, opacity: stroke.opacity })
        points = []
        widths = []
      }
      stroke.points.forEach(([x, y], i) => {
        const p: Point = [x + plane.x, y + plane.y]
        const [px, py] = view.project(p)
        const inside = px > -reach && py > -reach && px < w + reach && py < h + reach
        if (!inside) return flush()
        points.push([px, py])
        widths.push((stroke.widths[i] as number) * view.scale(p))
      })
      flush()
      return pieces
    }

    const ink: string[] = []
    const accent: string[] = []
    // Each line is a filled outline that eases to a point at both ends, like a pen landing
    // and lifting, rather than a stroke that stops dead.
    lines.forEach((line, i) => {
      const thread = accented.has(i)
      const width = thread ? 1.1 : style.float(0.35, 0.8)
      const taper = style.float(20, 60)
      const strokes = press(tremble(line, i))
        .flatMap(project)
        .map(({ points, widths, opacity }) => ({
          d: polygon(simplify(taperedStroke(points, { width, taper, widths }), 0.06)),
          opacity,
        }))
      if (thread) {
        for (const { d, opacity } of strokes) {
          accent.push(el('path', { d, 'fill-opacity': opacity < 1 ? opacity : undefined }))
        }
        return
      }
      const opacity = style.float(0.35, 0.9)
      for (const stroke of strokes) {
        ink.push(el('path', { d: stroke.d, 'fill-opacity': opacity * stroke.opacity }))
      }
    })

    const artwork = [
      el('g', { fill: palette.ink }, ink),
      accent.length === 0 ? '' : el('g', { fill: palette.accent }, accent),
    ]
    return svgDocument(width, height, [
      el('rect', { width, height, fill: palette.background }),
      scale === 1
        ? artwork.join('')
        : el('g', { transform: `scale(${Number(scale.toFixed(5))})` }, artwork),
    ])
  },
})
