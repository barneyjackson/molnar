import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { z } from 'zod'
import { UsageError } from './errors.ts'
import { describeIssues, imageSpecSchema, parseImageSpec, type ImageSpec } from './params.ts'

export const configNames = ['molnar.config.yaml', 'molnar.config.yml', 'molnar.config.json']

const configSchema = z
  .object({
    /** Extra algorithms by name: a file path (relative to the config) or a package. */
    algorithms: z.record(z.string(), z.string().min(1)).default({}),
    /** Values every image starts from. */
    defaults: imageSpecSchema.partial().strict().default({}),
    images: z.array(z.record(z.string(), z.unknown())).min(1, 'list at least one image'),
  })
  .strict()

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
  for (const key of ['options', 'effects']) {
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

  const { algorithms, defaults, images: rawImages } = parsed.data
  const problems: string[] = []
  const images: ImageSpec[] = []
  rawImages.forEach((image, i) => {
    try {
      images.push(parseImageSpec(mergeSpec(defaults, image), `images.${i}`))
    } catch (error) {
      if (!(error instanceof UsageError)) throw error
      problems.push(error.message)
    }
  })
  if (problems.length > 0) throw new UsageError(problems.join('\n'))
  return { path, dir: dirname(path), algorithms, images }
}
