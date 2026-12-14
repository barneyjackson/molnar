import { palettes, type Palette } from '../lib/palette.ts'
import { createRng } from '../lib/rng.ts'
import { ANY_MOTIF, type RenderContext } from './algorithm.ts'
import { finish, resolveEffects, type ResolvedEffects } from './effects.ts'
import { GenerationError, UsageError } from './errors.ts'
import type { Format, ImageSpec } from './params.ts'
import type { AnyAlgorithm } from './registry.ts'
import { loadWatermark, type ResolvedWatermark } from './watermark.ts'

/** An image spec with every default and derived value filled in: what the sidecar records. */
export interface ResolvedSpec {
  slug: string
  seed: string
  algorithm: string
  width: number
  height: number
  formats: Format[]
  scale: number
  out: string
  name: string
  motif: string
  density: number
  palette: ResolvedPalette
  /** Swap background and ink when drawing. The palette above is recorded un-inverted. */
  invert: boolean
  effects: ResolvedEffects
  watermark?: ResolvedWatermark
  options: unknown
}

export interface ResolvedPalette extends Palette {
  base: string
  /** The accent used when inverted. */
  invertedAccent: string
}

export function resolvePalette(input: ImageSpec['palette']): ResolvedPalette {
  const { base = 'faro', ...overrides } = typeof input === 'string' ? { base: input } : input
  const palette = palettes[base]
  if (!palette) {
    throw new UsageError(
      `palette: unknown palette "${base}" (available: ${Object.keys(palettes).join(', ')})`,
    )
  }
  const { background, ink, accent } = { ...palette, ...overrides }
  // A chosen accent is kept when inverted; the palette's own light-background accent is not.
  const invertedAccent =
    overrides.invertedAccent ??
    (overrides.accent === undefined ? (palette.invertedAccent ?? accent) : accent)
  return { base, background, ink, accent, invertedAccent }
}

/** The colours to draw with: the palette, with background and ink swapped when inverted. */
export function drawingPalette(palette: ResolvedPalette, invert: boolean): Palette {
  return invert
    ? { background: palette.ink, ink: palette.background, accent: palette.invertedAccent }
    : { background: palette.background, ink: palette.ink, accent: palette.accent }
}

/**
 * The requested motif, or the algorithm's first when none is requested. `any` lets the seed pick,
 * so a collection varies on its own.
 */
export function resolveMotif(spec: ImageSpec, algorithm: AnyAlgorithm): string {
  const [first] = algorithm.motifs
  if (first === undefined) throw new GenerationError(`${algorithm.id} declares no motifs`)
  const motif =
    spec.motif === ANY_MOTIF
      ? createRng(spec.seed ?? spec.slug)
          .fork('motif')
          .pick(algorithm.motifs)
      : (spec.motif ?? first)
  if (!algorithm.motifs.includes(motif)) {
    throw new UsageError(
      `motif: ${algorithm.id} has no motif "${motif}" (available: ${algorithm.motifs.join(', ')})`,
    )
  }
  return motif
}

export async function resolveOptions(spec: ImageSpec, algorithm: AnyAlgorithm): Promise<unknown> {
  if (!algorithm.options) return spec.options
  const result = await algorithm.options['~standard'].validate(spec.options)
  if (result.issues) {
    const lines = result.issues.map((issue) => {
      const path = (issue.path ?? []).map((p) => (typeof p === 'object' ? p.key : p))
      return `${['options', ...path].join('.')}: ${issue.message}`
    })
    throw new UsageError(lines.join('\n'))
  }
  return result.value
}

export interface ResolveOptions {
  /** Where relative paths in the spec, such as the watermark, resolve from. */
  cwd?: string
}

/** Fills in the seed, motif, palette, watermark and algorithm options for a spec. */
export async function resolveSpec(
  spec: ImageSpec,
  algorithm: AnyAlgorithm,
  { cwd = process.cwd() }: ResolveOptions = {},
): Promise<ResolvedSpec> {
  const seed = spec.seed ?? spec.slug
  const watermark = spec.watermark ? await loadWatermark(spec.watermark, cwd) : undefined
  return {
    slug: spec.slug,
    seed,
    algorithm: spec.algorithm,
    width: spec.width,
    height: spec.height,
    formats: spec.formats,
    scale: spec.scale,
    out: spec.out,
    name: spec.name,
    motif: resolveMotif(spec, algorithm),
    density: spec.density,
    palette: resolvePalette(spec.palette),
    invert: spec.invert,
    effects: resolveEffects(spec.effects, seed, algorithm),
    ...(watermark && { watermark }),
    options: await resolveOptions(spec, algorithm),
  }
}

/** Draws the SVG for a resolved spec. Pure: the same spec and algorithm version give the same bytes. */
export function drawSvg(spec: ResolvedSpec, algorithm: AnyAlgorithm): string {
  const palette = drawingPalette(spec.palette, spec.invert)
  const context: RenderContext = {
    width: spec.width,
    height: spec.height,
    seed: spec.seed,
    rng: createRng(spec.seed),
    motif: spec.motif,
    density: spec.density,
    palette,
    effects: { perspective: spec.effects.perspective, pressure: spec.effects.pressure },
  }
  let svg: unknown
  try {
    svg = algorithm.render(context, spec.options)
  } catch (error) {
    throw new GenerationError(`${algorithm.id} failed to render "${spec.slug}"`, { cause: error })
  }
  if (typeof svg !== 'string' || !svg.trimStart().startsWith('<svg')) {
    throw new GenerationError(`${algorithm.id} did not return an SVG document for "${spec.slug}"`)
  }
  return finish(svg, spec.effects, {
    width: spec.width,
    height: spec.height,
    seed: spec.seed,
    palette,
    watermark: spec.watermark,
  })
}

/** Resolves and draws one image's SVG. */
export async function renderSvg(
  spec: ImageSpec,
  algorithm: AnyAlgorithm,
  options?: ResolveOptions,
): Promise<string> {
  return drawSvg(await resolveSpec(spec, algorithm, options), algorithm)
}
