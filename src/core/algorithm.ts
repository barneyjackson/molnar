import type { StandardSchemaV1 } from '@standard-schema/spec'
import type { Palette } from '../lib/palette.ts'
import type { DrawingEffect, DrawingEffects } from './effects.ts'
import type { Rng } from '../lib/rng.ts'

/** Everything an algorithm is given to draw one image. */
export interface RenderContext {
  /** Canvas size in SVG user units (CSS pixels). */
  width: number
  height: number
  /** The resolved seed string. Derive all randomness from `rng`, not from this. */
  seed: string
  /** A PRNG seeded from `seed`. Use `rng.fork(label)` for independent layers. */
  rng: Rng
  /** One of the algorithm's own `motifs`. */
  motif: string
  /** How busy the image should be, from 0 (sparse) to 1 (dense). */
  density: number
  palette: Palette
  /** Drawing effects to apply; only those the algorithm lists in `effects` are ever set. */
  effects: DrawingEffects
}

/**
 * A procedural artwork algorithm. Rendering must be a pure function of the context and options:
 * no clocks, no environment, no unseeded randomness.
 */
export interface Algorithm<Options = Record<string, unknown>> {
  /** Stable identifier used on the command line and in metadata, e.g. `flow`. */
  id: string
  /** Bump whenever the same inputs would draw a different picture. */
  version: number
  description: string
  /**
   * Compositional motifs the algorithm supports. The first is used when none is requested; `any`
   * (which no algorithm may declare) lets the seed pick.
   */
  motifs: readonly string[]
  /** Validates algorithm-specific options and applies their defaults (any Standard Schema). */
  options?: StandardSchemaV1<unknown, Options>
  /** Drawing effects the algorithm knows how to apply. Finishing effects need no support. */
  effects?: readonly DrawingEffect[]
  /** Draws one image and returns a complete SVG document. */
  render(context: RenderContext, options: Options): string
}

/** Identity helper that gives algorithm modules full type checking. */
export function defineAlgorithm<Options = Record<string, unknown>>(
  algorithm: Algorithm<Options>,
): Algorithm<Options> {
  return algorithm
}

/** The motif that asks for one chosen by the seed. */
export const ANY_MOTIF = 'any'
