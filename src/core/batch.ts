import type { BatchConfig } from './config.ts'
import { UsageError } from './errors.ts'
import { checkImage, generateImage, type CheckedImage, type GeneratedFile } from './generate.ts'
import { outputPaths } from './output.ts'
import { AlgorithmRegistry } from './registry.ts'

export interface BatchImageResult {
  slug: string
  files: GeneratedFile[]
  status: 'written' | 'unchanged'
}

export interface BatchOptions {
  force?: boolean
  /** Called after each image, for progress output. */
  onImage?: (result: BatchImageResult) => void
}

/** Refuses configs where two images share an output file. */
function refuseSharedOutputs(config: BatchConfig, registry: AlgorithmRegistry): void {
  const owners = new Map<string, number>()
  for (const [i, spec] of config.images.entries()) {
    const algorithm = registry.resolve(spec.algorithm)
    const { files, sidecar } = outputPaths(
      spec,
      { slug: spec.slug, algorithm: algorithm.id },
      config.dir,
    )
    for (const path of [...files.map(({ path }) => path), sidecar]) {
      const owner = owners.get(path)
      if (owner !== undefined && owner !== i) {
        throw new UsageError(`images.${owner} and images.${i} both write ${path}`)
      }
      owners.set(path, i)
    }
  }
}

/** Generates every image in a config. */
export async function runBatch(
  config: BatchConfig,
  { force = false, onImage }: BatchOptions = {},
): Promise<BatchImageResult[]> {
  const registry = new AlgorithmRegistry()
  refuseSharedOutputs(config, registry)
  const results: BatchImageResult[] = []
  for (const spec of config.images) {
    const files = await generateImage(spec, { registry, cwd: config.dir, force })
    const result: BatchImageResult = {
      slug: spec.slug,
      files,
      status: files.some((f) => f.status === 'written') ? 'written' : 'unchanged',
    }
    results.push(result)
    onImage?.(result)
  }
  return results
}

export interface BatchCheckResult extends CheckedImage {
  slug: string
}

/** Checks every image in a config against its committed files, drawing and writing nothing. */
export async function checkBatch(
  config: BatchConfig,
  { onImage }: { onImage?: (result: BatchCheckResult) => void } = {},
): Promise<BatchCheckResult[]> {
  const registry = new AlgorithmRegistry()
  refuseSharedOutputs(config, registry)
  const results: BatchCheckResult[] = []
  for (const spec of config.images) {
    const result = { slug: spec.slug, ...(await checkImage(spec, { registry, cwd: config.dir })) }
    results.push(result)
    onImage?.(result)
  }
  return results
}
