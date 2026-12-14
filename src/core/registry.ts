import { flow } from '../algorithms/flow/index.ts'
import { squares } from '../algorithms/squares/index.ts'
import { ANY_MOTIF, type Algorithm } from './algorithm.ts'
import { UsageError } from './errors.ts'
import { slugSchema } from './params.ts'

// oxlint-disable-next-line typescript/no-explicit-any -- algorithms are heterogeneous in options
export type AnyAlgorithm = Algorithm<any>

export const builtinAlgorithms: readonly AnyAlgorithm[] = [flow, squares]

/** Splits `name@3` into its name and pinned version. Scoped package names keep their `@`. */
export function parseReference(reference: string): { name: string; pinned?: number } {
  const match = /^(.+)@(\d+)$/.exec(reference)
  return match ? { name: match[1] as string, pinned: Number(match[2]) } : { name: reference }
}

/** Lists what is wrong with a value as an algorithm; empty if it is one. */
export function algorithmProblems(value: unknown): string[] {
  if (!value || typeof value !== 'object') return ['it is not an object']
  const a = value as Record<string, unknown>
  const problems: string[] = []
  if (typeof a.id !== 'string' || !slugSchema.safeParse(a.id).success) {
    problems.push(
      '"id" must be letters, digits, dots, dashes and underscores, starting with a letter or digit',
    )
  }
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

/** The algorithms molnar can draw with, by id. Algorithms live in molnar's source; none are loaded at runtime. */
export class AlgorithmRegistry {
  private readonly byId = new Map<string, AnyAlgorithm>()

  constructor(algorithms: readonly AnyAlgorithm[] = builtinAlgorithms) {
    for (const algorithm of algorithms) {
      const problems = algorithmProblems(algorithm)
      if (problems.length > 0) {
        throw new Error(`algorithm ${String(algorithm.id)}: ${problems.join('; ')}`)
      }
      this.byId.set(algorithm.id, algorithm)
    }
  }

  list(): AnyAlgorithm[] {
    return [...this.byId.values()]
  }

  /**
   * Finds an algorithm by id. A `@version` suffix pins the version: a different version is refused
   * rather than drawing other art.
   */
  resolve(reference: string): AnyAlgorithm {
    const { name, pinned } = parseReference(reference)
    const algorithm = this.byId.get(name)
    if (!algorithm) {
      const known = [...this.byId.keys()].join(', ')
      throw new UsageError(`algorithm: unknown algorithm "${name}" (available: ${known})`)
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
