import { existsSync } from 'node:fs'
import { glob, readFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { z } from 'zod'
import { UsageError } from './errors.ts'
import {
  describeIssues,
  imageSpecSchema,
  parseImageSpec,
  slugSchema,
  type ImageSpec,
} from './params.ts'

export const configNames = ['molnar.config.yaml', 'molnar.config.yml', 'molnar.config.json']

const configSchema = z
  .object({
    /** Extra algorithms by name: a file path (relative to the config) or a package. */
    algorithms: z.record(z.string(), z.string().min(1)).default({}),
    /** Values every image starts from. */
    defaults: imageSpecSchema.partial().strict().default({}),
    // A glob, relative to the config, whose matches each become an image named after the folder
    // holding them: articles/*/index.md gives one image per article folder.
    discover: z.string().min(1).optional(),
    /** Images to generate; with `discover`, entries for discovered slugs override them. */
    images: z.array(z.record(z.string(), z.unknown())).default([]),
  })
  .strict()
  .refine((config) => config.discover !== undefined || config.images.length > 0, {
    message: 'list images, or discover them with a glob such as articles/*/index.md',
  })

export interface BatchConfig {
  path: string
  /** Relative paths in the config, outputs included, resolve from here. */
  dir: string
  algorithms: Record<string, string>
  images: ImageSpec[]
}

/** Finds the config file: the one given, or a molnar.config.* in the working directory. */
export function findConfig(cwd: string, explicit?: string): string {
  if (explicit !== undefined) {
    const path = resolve(cwd, explicit)
    if (!existsSync(path)) throw new UsageError(`config: ${path} does not exist`)
    return path
  }
  for (const name of configNames) {
    const path = join(cwd, name)
    if (existsSync(path)) return path
  }
  throw new UsageError(
    `config: no ${configNames.join(', ')} in ${cwd}; pass the config file as an argument`,
  )
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const paletteObject = (v: unknown) => (typeof v === 'string' ? { base: v } : v)

/** Image values over defaults; palettes and algorithm options merge one level deep. */
export function mergeSpec(
  defaults: Record<string, unknown>,
  image: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...defaults, ...image }
  const basePalette = paletteObject(defaults.palette)
  const ownPalette = paletteObject(image.palette)
  if (isObject(basePalette) && isObject(ownPalette))
    merged.palette = { ...basePalette, ...ownPalette }
  for (const key of ['options', 'effects', 'watermark']) {
    if (isObject(defaults[key]) && isObject(image[key])) {
      merged[key] = { ...defaults[key], ...image[key] }
    }
  }
  return merged
}

export async function loadConfig(path: string): Promise<BatchConfig> {
  let raw: unknown
  try {
    const text = await readFile(path, 'utf8')
    raw = path.endsWith('.json') ? JSON.parse(text) : parseYaml(text)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new UsageError(`config: cannot read ${path}: ${reason}`)
  }
  const parsed = configSchema.safeParse(raw)
  if (!parsed.success) throw new UsageError(describeIssues(parsed.error.issues))

  const { algorithms, defaults, discover, images: listed } = parsed.data
  const dir = dirname(path)
  const problems: string[] = []
  const images: ImageSpec[] = []
  const add = (image: Record<string, unknown>, context: string) => {
    try {
      images.push(parseImageSpec(mergeSpec(defaults, image), context))
    } catch (error) {
      if (!(error instanceof UsageError)) throw error
      problems.push(error.message)
    }
  }

  const overrides = new Map(listed.map((image, i) => [image.slug, i]))
  const discovered = new Set<unknown>()
  for (const match of discover === undefined ? [] : await discoverMatches(dir, discover)) {
    const slug = basename(dirname(match))
    const valid = slugSchema.safeParse(slug)
    if (!valid.success) {
      problems.push(`discover: ${match}: slug ${valid.error.issues[0]?.message}`)
      continue
    }
    discovered.add(slug)
    const i = overrides.get(slug)
    add({ slug, ...(i === undefined ? {} : listed[i]) }, i === undefined ? '' : `images.${i}`)
  }
  listed.forEach((image, i) => {
    if (!discovered.has(image.slug)) add(image, `images.${i}`)
  })

  if (problems.length > 0) throw new UsageError(problems.join('\n'))
  return { path, dir, algorithms, images }
}

/** Paths matching a discovery glob, relative to the config's folder, in a stable order. */
async function discoverMatches(dir: string, pattern: string): Promise<string[]> {
  const matches: string[] = []
  for await (const match of glob(pattern, { cwd: dir })) matches.push(match.split('\\').join('/'))
  return matches.toSorted()
}
