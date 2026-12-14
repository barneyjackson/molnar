import { z } from 'zod'
import { effectsSchema } from './effects.ts'
import { watermarkSchema } from './watermark.ts'
import { UsageError } from './errors.ts'
import { findUnsafeKey } from '../lib/keys.ts'

export const formats = ['svg', 'png', 'webp'] as const
export type Format = (typeof formats)[number]

export const slugSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
    'must start with a letter or digit and contain only letters, digits, dots, dashes and underscores',
  )

const colour = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'must be a hex colour such as #ffd24a')

const paletteOverrides = z
  .object({
    base: z.string().optional(),
    background: colour.optional(),
    ink: colour.optional(),
    accent: colour.optional(),
    invertedAccent: colour.optional(),
  })
  .strict()

/** Parameters common to every image, whichever algorithm draws it. */
export const imageSpecSchema = z
  .object({
    slug: slugSchema,
    /** Defaults to the slug, so renaming an article's seed is opt-in. */
    seed: z.string().min(1).optional(),
    /** Algorithm name, optionally pinned to a version: `flow@1`. */
    algorithm: z.string().min(1).default('flow'),
    width: z.int().min(16).max(8192).default(1200),
    height: z.int().min(16).max(8192).default(630),
    formats: z.array(z.enum(formats)).min(1).default(['png']),
    /** Pixel density of raster output: 2 renders 1200×630 artwork at 2400×1260. */
    scale: z.number().min(0.25).max(4).default(2),
    /** Folder to write into. May use {slug} and {algorithm}. */
    out: z.string().min(1).default('.'),
    /** File name without an extension; one is added for each format. May use {slug} and {algorithm}. */
    name: z.string().min(1).default('{slug}'),
    /** One of the algorithm's motifs, or `any` for one chosen by the seed. Defaults to the first. */
    motif: z.string().min(1).optional(),
    density: z.number().min(0).max(1).default(0.5),
    palette: z.union([z.string().min(1), paletteOverrides]).default('faro'),
    /** Swap the palette's background and ink: dark lines on a light ground, or the reverse. */
    invert: z.boolean().default(false),
    /** Finishing and drawing effects, each switched on by name: `{ vignette: 0.6 }`. */
    effects: effectsSchema.default({}),
    /** An SVG drawn small in a corner over everything else, such as a site's name. */
    watermark: watermarkSchema.optional(),
    /** Algorithm-specific options, validated by the algorithm. */
    options: z.record(z.string(), z.unknown()).default({}),
  })
  .strict()

export type ImageSpecInput = z.input<typeof imageSpecSchema>
export type ImageSpec = z.output<typeof imageSpecSchema>

/** Turns schema issues into one readable line each: `field: problem`. */
export function describeIssues(issues: readonly z.core.$ZodIssue[], prefix = ''): string {
  return issues
    .map((issue) => {
      const path = [prefix, ...issue.path.map(String)].filter(Boolean).join('.')
      return path ? `${path}: ${issue.message}` : issue.message
    })
    .join('\n')
}

/** Refuses keys such as `__proto__` anywhere in parsed input, naming where they are. */
export function refuseUnsafeKeys(input: unknown, context = ''): void {
  const path = findUnsafeKey(input)
  if (path)
    throw new UsageError(
      `${[context, ...path].filter(Boolean).join('.')}: cannot be used as a name`,
    )
}

export function parseImageSpec(input: unknown, context = ''): ImageSpec {
  refuseUnsafeKeys(input, context)
  const result = imageSpecSchema.safeParse(input)
  if (!result.success) throw new UsageError(describeIssues(result.error.issues, context))
  return result.data
}
