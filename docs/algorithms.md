# Adding an algorithm

molnar's algorithms live in its source, in `src/algorithms/<id>/`. molnar never loads code from a config file, a path or a package at runtime: you pick an algorithm by name, from the ones built in. To add one, open a pull request.

molnar handles parameters, seeding, palettes, file formats, metadata and idempotency. An algorithm only draws.

1. Create `src/algorithms/<id>/index.ts`. `squares` is the smallest complete example. `flow` shows noise fields, drawing effects and options.
2. Add it to `builtinAlgorithms` in `src/core/registry.ts`.
3. Add golden fixtures for it in `test/golden.test.ts`, then run `pnpm test:golden`.
4. List it under Algorithms in the README.

```ts
// src/algorithms/horizon/index.ts
import { z } from 'zod'
import { defineAlgorithm } from '../../core/algorithm.ts'
import { el, polyline, svgDocument, type Point } from '../../lib/svg.ts'

const options = z
  .object({
    lines: z.int().min(1).max(200).default(40),
  })
  .strict()

export const horizon = defineAlgorithm<z.output<typeof options>>({
  id: 'horizon',
  version: 1,
  description: 'Stacked horizon lines that wobble more towards the top.',
  motifs: ['calm', 'restless'],
  options,
  render({ width, height, rng, motif, density, palette }, { lines }) {
    const wobble = (motif === 'restless' ? 14 : 4) * (0.5 + density)
    const paths = Array.from({ length: lines }, (_, i) => {
      const y = height * (0.15 + (0.7 * i) / lines)
      const points: Point[] = []
      for (let x = 0; x <= width; x += 20) {
        points.push([x, y + rng.gaussian(0, wobble * (1 - i / lines))])
      }
      return el('path', { d: polyline(points) })
    })
    return svgDocument(width, height, [
      el('rect', { width, height, fill: palette.background }),
      el('g', { fill: 'none', stroke: palette.ink, 'stroke-width': 0.8 }, paths),
    ])
  },
})
```

Once it's registered, it's used by name:

```bash
pnpm molnar generate my-slug --algorithm horizon --motif restless --option lines=60
```

## The interface

```ts
interface Algorithm<Options> {
  id: string // stable identifier, recorded in metadata
  version: number // positive integer; bump when output changes
  description: string
  motifs: readonly string[] // at least one; the first is the default, and `any` is reserved
  options?: StandardSchemaV1<unknown, Options>
  effects?: readonly ('perspective' | 'pressure')[] // drawing effects you support
  render(context: RenderContext, options: Options): string // a complete SVG document
}

interface RenderContext {
  width: number // canvas size in SVG user units (CSS pixels)
  height: number
  seed: string // the resolved seed; draw randomness from rng, not from this
  rng: Rng // seeded PRNG
  motif: string // one of your motifs
  density: number // 0 (sparse) to 1 (dense)
  palette: Palette // background, ink, accent; already swapped when the image is inverted
  effects: { perspective?: { strength: number }; pressure?: { strength: number } }
}
```

`render` returns an SVG document string. molnar rejects anything that does not start with `<svg`. Size the document to `width` × `height`: raster output is scaled from it.

`options` is any [Standard Schema](https://standardschema.dev/) validator, such as a zod, valibot or arktype schema. molnar validates `--option` and config `options` against it, applies its defaults and records the result in the sidecar. Without a schema, `render` receives the raw options object.

How to interpret `motif`, `density` and `palette` is up to you. Draw the background in `palette.background` and lines in `palette.ink`, and `--invert` works without any extra code. Supporting them all keeps an algorithm consistent with the others, but none are required.

## Effects

Finishing effects (`vignette`, `focus`, `light`, `glow`, `grain`) are applied by molnar around the SVG your algorithm returns. You don't need to do anything to support them.

Drawing effects change how lines are drawn, so molnar can't apply them for you. List the ones you handle in `effects`, and read their settings from `context.effects`. molnar refuses a drawing effect your algorithm doesn't list, so nobody gets a picture that silently ignored what they asked for. `perspective` and `penStrokes` below do the geometry; `src/algorithms/flow/index.ts` shows both in use.

## Determinism rules

The same inputs must produce the same bytes. Concretely:

- Draw every random number from `context.rng`. Never use `Math.random()`, the clock, the environment or the file system.
- Use `rng.fork('label')` for independent layers. A fork depends only on the seed and the label, so adding draws to one layer leaves the others unchanged.
- Format numbers with `fmt` (or build markup with `el`, `polyline` and `svgDocument`, which use it). Two decimal places keeps output stable and compact.
- Don't use `<text>`. Rendering it depends on installed fonts.
- Iterate in a defined order. Object key order is insertion order, which is fine. Avoid ordering that depends on hash codes or timing.

## Versioning

Bump `version` whenever the same inputs would draw a different picture. That includes bug fixes and dependency upgrades that change output. The version is part of each image's fingerprint, so a bump regenerates existing images on the next run. Anyone who pinned `name@1` gets a clear error rather than a quietly different picture.

Keep a golden test for each algorithm: render a few fixed specs and compare hashes, in `test/golden.test.ts`. It turns "did that refactor change the artwork?" into a failing test.

## Utilities

The building blocks in `src/lib/`, which the built-in algorithms use:

| Function                                                       | Purpose                                                                             |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `createRng(seed)`                                              | sfc32 PRNG: `next`, `float`, `int`, `chance`, `pick`, `shuffle`, `gaussian`, `fork` |
| `createNoise(rng)`, `fbm(noise, x, y, options)`                | Seeded 2D simplex noise and fractal sums of it                                      |
| `flowLines(options)`                                           | Lines traced through a vector field from random starts, crowding into strands       |
| `taperedStroke(points, options)`                               | Outline of a line that eases to a point at both ends, for filling                   |
| `perspective(width, height, strength)`, `homography(from, to)` | Project a drawing onto a tilted plane, and the projective map behind it             |
| `penStrokes(points, options)`                                  | Split a line into pen strokes with wandering width, ink and the odd skip            |
| `simplify`                                                     | Ramer–Douglas–Peucker polyline simplification                                       |
| `PointIndex`                                                   | Spatial index for "is anything within d of here?" queries                           |
| `el`, `polyline`, `polygon`, `svgDocument`, `fmt`, `escapeXml` | Deterministic SVG building                                                          |
| `palettes`, `paletteRoles` (`src/lib/palette.ts`)              | The named palettes and their colour roles                                           |
