/**
 * An example of bringing your own algorithm: a small homage to Vera Molnár's (Dés)Ordres
 * (1974), concentric squares on a grid that drift further from order as they go.
 *
 *   molnar generate my-slug --algorithm ./examples/algorithms/molnar-squares.ts
 *
 * Everything it needs comes from molnar's public API; zod is just one way to declare options.
 */
import { defineAlgorithm, el, polyline, svgDocument, type Point } from 'molnar'
import { z } from 'zod'

const options = z.object({
  /** Squares across; rows follow from the aspect ratio. */
  columns: z.int().min(1).max(40).default(9),
  /** Concentric squares per cell. */
  rings: z.int().min(1).max(20).default(7),
})

export default defineAlgorithm<z.output<typeof options>>({
  id: 'molnar-squares',
  version: 1,
  description: 'Concentric squares drifting from order to disorder, after Vera Molnár.',
  motifs: ['drift', 'order'],
  options,
  render({ width, height, rng, motif, density, palette }, { columns, rings }) {
    const margin = Math.min(width, height) * 0.08
    const cell = (width - margin * 2) / columns
    const rows = Math.max(1, Math.floor((height - margin * 2) / cell))
    const top = (height - rows * cell) / 2
    const paths: string[] = []

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        // Disorder grows left to right for "drift", and stays low for "order".
        const drift = motif === 'drift' ? col / Math.max(1, columns - 1) : 0.1
        const jitter = cell * 0.06 * drift * (0.5 + density)
        const cx = margin + (col + 0.5) * cell
        const cy = top + (row + 0.5) * cell
        for (let ring = 1; ring <= rings; ring++) {
          if (rng.chance(0.12 * drift)) continue
          const half = (cell * 0.45 * ring) / rings
          const corner = (dx: number, dy: number): Point => [
            cx + dx * half + rng.float(-jitter, jitter),
            cy + dy * half + rng.float(-jitter, jitter),
          ]
          const first = corner(-1, -1)
          paths.push(polyline([first, corner(1, -1), corner(1, 1), corner(-1, 1), first]))
        }
      }
    }

    return svgDocument(width, height, [
      el('rect', { width, height, fill: palette.background }),
      el(
        'g',
        {
          fill: 'none',
          stroke: palette.ink,
          'stroke-width': 0.8,
          'stroke-linejoin': 'round',
        },
        paths.map((d, i) => el('path', { d, stroke: i % 37 === 0 ? palette.accent : undefined })),
      ),
    ])
  },
})
