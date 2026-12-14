import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { flow } from '../algorithms/flow/index.ts'
import { ANY_MOTIF, type Algorithm } from './algorithm.ts'
import { UsageError } from './errors.ts'

// oxlint-disable-next-line typescript/no-explicit-any -- algorithms are heterogeneous in options
export type AnyAlgorithm = Algorithm<any>

export const builtinAlgorithms: readonly AnyAlgorithm[] = [flow]

/** Splits `name@3` into its name and pinned version. Scoped package names keep their `@`. */
export function parseReference(reference: string): { name: string; pinned?: number } {
  const match = /^(.+)@(\d+)$/.exec(reference)
  return match ? { name: match[1] as string, pinned: Number(match[2]) } : { name: reference }
}

const looksLikePath = (name: string) =>
  name.startsWith('.') || isAbsolute(name) || /\.(?:[cm]?[jt]s)$/.test(name)

/** Lists what is wrong with a module export as an algorithm; empty if it is one. */
export function algorithmProblems(value: unknown): string[] {
  if (!value || typeof value !== 'object') return ['its default export is not an object']
  const a = value as Record<string, unknown>
  const problems: string[] = []
  if (typeof a.id !== 'string' || a.id === '') problems.push('"id" must be a non-empty string')
  if (!Number.isInteger(a.version) || (a.version as number) < 1) {
    problems.push('"version" must be a positive integer')
  }
  if (typeof a.description !== 'string') problems.push('"description" must be a string')
  if (
    !Array.isArray(a.motifs) ||
    a.motifs.length === 0 ||
    !a.motifs.every((m) => typeof m === 'string')
  ) {
    problems.push('"motifs" must be a non-empty list of strings')
  } else if (a.motifs.includes(ANY_MOTIF)) {
    problems.push(`"${ANY_MOTIF}" is reserved and cannot be a motif`)
  }
  if (typeof a.render !== 'function') problems.push('"render" must be a function')
  if (
    a.options !== undefined &&
    typeof (a.options as Record<string, unknown>)['~standard'] !== 'object'
  ) {
    problems.push('"options" must be a Standard Schema, such as a zod schema')
  }
  return problems
}

/**
 * Imports an algorithm module: a file path (TypeScript or JavaScript) or a package name resolved
 * from `cwd`. The algorithm is the module's default export, or its `algorithm` export.
 */
export async function loadAlgorithm(specifier: string, cwd: string): Promise<AnyAlgorithm> {
  let url: string
  if (looksLikePath(specifier)) {
    const path = resolve(cwd, specifier)
    if (!existsSync(path)) {
      throw new UsageError(
        `algorithm: cannot load algorithm "${specifier}": ${path} does not exist`,
      )
    }
    url = pathToFileURL(path).href
  } else {
    try {
      url = pathToFileURL(createRequire(join(cwd, 'noop.js')).resolve(specifier)).href
    } catch {
      throw new UsageError(
        `algorithm: cannot load algorithm "${specifier}": no such built-in algorithm or installed package`,
      )
    }
  }
  let module: Record<string, unknown>
  try {
    module = (await import(url)) as Record<string, unknown>
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new UsageError(`algorithm: cannot load algorithm "${specifier}": ${reason}`, {
      cause: error,
    })
  }
  const candidate = module.default ?? module.algorithm
  const problems = algorithmProblems(candidate)
  if (problems.length > 0) {
    throw new UsageError(
      `algorithm: "${specifier}" is not a molnar algorithm: ${problems.join('; ')}`,
    )
  }
  return candidate as AnyAlgorithm
}

/** The algorithms available to one run of the tool, by name. */
export class AlgorithmRegistry {
  private readonly byName = new Map<string, AnyAlgorithm>()
  private readonly cwd: string

  constructor(cwd: string, algorithms: readonly AnyAlgorithm[] = builtinAlgorithms) {
    this.cwd = cwd
    for (const algorithm of algorithms) this.add(algorithm)
  }

  add(algorithm: AnyAlgorithm, name = algorithm.id): void {
    this.byName.set(name, algorithm)
  }

  /** Loads an algorithm module and makes it available under `name` (default: the specifier). */
  async register(specifier: string, name = specifier): Promise<AnyAlgorithm> {
    const algorithm = await loadAlgorithm(specifier, this.cwd)
    this.add(algorithm, name)
    return algorithm
  }

  list(): [name: string, algorithm: AnyAlgorithm][] {
    return [...this.byName.entries()]
  }

  /**
   * Finds a registered algorithm by name, or loads one from a path or package. A `@version` suffix
   * pins the version: a different installed version is refused rather than drawing other art.
   */
  async resolve(reference: string): Promise<AnyAlgorithm> {
    const { name, pinned } = parseReference(reference)
    let algorithm = this.byName.get(name)
    if (!algorithm) {
      if (!looksLikePath(name) && !name.includes('/') && !name.startsWith('@')) {
        // A bare word could be an npm package, but is far more often a typo.
        const known = [...this.byName.keys()].join(', ')
        try {
          algorithm = await this.register(name)
        } catch (error) {
          if (!(error instanceof UsageError)) throw error
          throw new UsageError(`algorithm: unknown algorithm "${name}" (available: ${known})`)
        }
      } else {
        algorithm = await this.register(name)
      }
    }
    if (pinned !== undefined && pinned !== algorithm.version) {
      throw new UsageError(
        `algorithm: ${name}@${pinned} was requested but version ${algorithm.version} is installed; ` +
          'images pinned to another version cannot be reproduced with it',
      )
    }
    return algorithm
  }
}
