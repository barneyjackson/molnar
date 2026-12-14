import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, relative } from 'node:path'
import { version } from '../version.ts'
import { encode } from './encode.ts'
import { fingerprint, recordedSpec, sha256, type Metadata } from './metadata.ts'
import { outputPaths } from './output.ts'
import type { Format, ImageSpec } from './params.ts'
import { AlgorithmRegistry } from './registry.ts'
import { drawSvg, resolveSpec } from './render.ts'

export interface GeneratedFile {
  path: string
  format: Format | 'metadata'
  status: 'written' | 'unchanged'
}

export interface GenerateOptions {
  /** Relative paths in the spec, outputs included, resolve from here. */
  cwd: string
  /** The algorithms to draw with; the built-ins unless given. */
  registry?: AlgorithmRegistry
  /** Rewrite every file even when nothing has changed. */
  force?: boolean
}

async function readOrUndefined(path: string): Promise<Buffer | undefined> {
  try {
    return await readFile(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** Writes via a temporary file and rename, so readers never see a half-written image. */
export async function writeAtomic(path: string, data: string | Buffer): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  try {
    await writeFile(temp, data)
    await rename(temp, path)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

/**
 * Renders one image and writes every requested format plus its metadata sidecar. Files whose
 * bytes would not change are left untouched, and when the sidecar shows the same inputs and
 * every output still matches its recorded hash, nothing is rendered at all.
 */
export async function generateImage(
  spec: ImageSpec,
  { registry = new AlgorithmRegistry(), cwd, force = false }: GenerateOptions,
): Promise<GeneratedFile[]> {
  const algorithm = registry.resolve(spec.algorithm)
  const { files: paths, sidecar: metaPath } = outputPaths(
    spec,
    { slug: spec.slug, algorithm: algorithm.id },
    cwd,
  )
  const resolved = await resolveSpec(spec, algorithm, { cwd })
  const print = fingerprint(resolved, algorithm)

  const existing = await Promise.all(paths.map(({ path }) => readOrUndefined(path)))
  const previous = await readOrUndefined(metaPath)
  if (!force && previous && isCurrent(previous, print, paths, existing)) {
    return [
      ...paths.map(({ path, format }) => ({ path, format, status: 'unchanged' as const })),
      { path: metaPath, format: 'metadata', status: 'unchanged' },
    ]
  }

  const svg = drawSvg(resolved, algorithm)
  const results: GeneratedFile[] = []
  const metadata: Metadata = {
    generator: `molnar ${version}`,
    algorithm: { id: algorithm.id, version: algorithm.version },
    fingerprint: print,
    spec: recordedSpec(resolved),
    files: {},
  }
  for (const [i, { path, format }] of paths.entries()) {
    const data = await encode(svg, format, spec.scale)
    const same = !force && existing[i]?.equals(data)
    if (!same) await writeAtomic(path, data)
    results.push({ path, format, status: same ? 'unchanged' : 'written' })
    metadata.files[format] = {
      path: relative(dirname(metaPath), path),
      sha256: sha256(data),
      bytes: data.length,
    }
  }
  const json = `${JSON.stringify(metadata, null, 2)}\n`
  const sameMeta = !force && previous?.toString('utf8') === json
  if (!sameMeta) await writeAtomic(metaPath, json)
  results.push({ path: metaPath, format: 'metadata', status: sameMeta ? 'unchanged' : 'written' })
  return results
}

function isCurrent(
  previous: Buffer,
  print: string,
  paths: readonly { format: Format }[],
  existing: readonly (Buffer | undefined)[],
): boolean {
  let meta: Metadata
  try {
    meta = JSON.parse(previous.toString('utf8')) as Metadata
  } catch {
    return false
  }
  if (meta.fingerprint !== print) return false
  return paths.every(({ format }, i) => {
    const data = existing[i]
    const record = meta.files?.[format]
    return data !== undefined && record !== undefined && sha256(data) === record.sha256
  })
}
