import type { BatchConfig } from './config.ts'
import { UsageError } from './errors.ts'
import { generateImage, type GeneratedFile } from './generate.ts'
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

/** A registry with the built-ins plus the config's own algorithms. */
export async function configRegistry(config: Pick<BatchConfig, 'dir' | 'algorithms'>) {
  const registry = new AlgorithmRegistry(config.dir)
  for (const [name, specifier] of Object.entries(config.algorithms)) {
    await registry.register(specifier, name)
  }
  return registry
}

/** Generates every image in a config, refusing configs where two images share an output file. */
export async function runBatch(
  config: BatchConfig,
  { force = false, onImage }: BatchOptions = {},
): Promise<BatchImageResult[]> {
  const registry = await configRegistry(config)
  const owners = new Map<string, number>()
  for (const [i, spec] of config.images.entries()) {
    const algorithm = await registry.resolve(spec.algorithm)
    const { files, sidecar } = outputPaths(
      spec,
      { slug: spec.slug, algorithm: algorithm.id },
      config.dir,
    )
    const paths = [...files.map(({ path }) => path), sidecar]
    for (const path of paths) {
      const owner = owners.get(path)
      if (owner !== undefined && owner !== i) {
        throw new UsageError(`images.${owner} and images.${i} both write ${path}`)
      }
      owners.set(path, i)
    }
  }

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
