// Generating images from code
export { checkImage, generateImage } from './core/generate.ts'
export type { CheckedImage, GeneratedFile, GenerateOptions } from './core/generate.ts'
export { drawSvg, renderSvg, resolveSpec } from './core/render.ts'
export type { ResolvedSpec } from './core/render.ts'
export { formats, imageSpecSchema, parseImageSpec } from './core/params.ts'
export type { Format, ImageSpec, ImageSpecInput } from './core/params.ts'
export type { Metadata } from './core/metadata.ts'
export { GenerationError, UsageError } from './core/errors.ts'

// The algorithms and palettes molnar draws with
export { flow } from './algorithms/flow/index.ts'
export { squares } from './algorithms/squares/index.ts'
export { AlgorithmRegistry, builtinAlgorithms } from './core/registry.ts'
export type { AnyAlgorithm } from './core/registry.ts'
export type { Algorithm, RenderContext } from './core/algorithm.ts'
export { palettes } from './lib/palette.ts'
export type { NamedPalette, Palette } from './lib/palette.ts'
