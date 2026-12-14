import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, relative } from 'node:path'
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

/** Everything known about an image before drawing it: where it goes and what is there now. */
async function survey(spec: ImageSpec, registry: AlgorithmRegistry, cwd: string) {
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
  const problem = staleness(previous, print, algorithm.version, paths, existing)
  return { algorithm, paths, metaPath, resolved, print, existing, previous, problem }
}

export interface CheckedImage {
  /** The image's first file, for reporting. */
  path: string
  /** Why the committed files are out of date; undefined when they are current. */
  problem?: string
}

/**
 * Checks an image's committed files against its spec without drawing anything. It compares the
 * sidecar's fingerprint and file hashes, not fresh renders, so it gives the same answer on every
 * platform.
 */
export async function checkImage(
  spec: ImageSpec,
  { registry = new AlgorithmRegistry(), cwd }: Omit<GenerateOptions, 'force'>,
): Promise<CheckedImage> {
  const { paths, metaPath, problem } = await survey(spec, registry, cwd)
  return { path: paths[0]?.path ?? metaPath, ...(problem && { problem }) }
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
  const { algorithm, paths, metaPath, resolved, print, existing, previous, problem } = await survey(
    spec,
    registry,
    cwd,
  )
  if (!force && problem === undefined) {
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

/** Why an image's files no longer match its spec, or undefined when they do. */
function staleness(
  previous: Buffer | undefined,
  print: string,
  version: number,
  paths: readonly { format: Format; path: string }[],
  existing: readonly (Buffer | undefined)[],
): string | undefined {
  if (previous === undefined) return 'not generated yet'
  let meta: Metadata
  try {
    meta = JSON.parse(previous.toString('utf8')) as Metadata
  } catch {
    return 'its sidecar cannot be read'
  }
  if (meta.fingerprint !== print) {
    const was = meta.algorithm?.version
    return was !== undefined && was !== version
      ? `algorithm changed from v${was} to v${version}`
      : 'settings changed'
  }
  for (const [i, { format, path }] of paths.entries()) {
    const data = existing[i]
    const record = meta.files?.[format]
    if (data === undefined) return `${basename(path)} is missing`
    if (record === undefined || sha256(data) !== record.sha256) {
      return `${basename(path)} does not match its sidecar`
    }
  }
  return undefined
}
