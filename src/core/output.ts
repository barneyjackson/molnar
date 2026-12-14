import { resolve } from 'node:path'
import type { Format } from './params.ts'
import { UsageError } from './errors.ts'

export interface PathValues {
  slug: string
  algorithm: string
}

export interface OutputPaths {
  files: { format: Format; path: string }[]
  sidecar: string
}

const extension = /\.(?:svg|png|webp|jpe?g|json)$/i

function expand(field: string, template: string, values: PathValues): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (key in values) return values[key as keyof PathValues]
    throw new UsageError(`${field}: unknown placeholder ${match} (use {slug} or {algorithm})`)
  })
}

/**
 * Where an image's files go: one per format, plus its metadata sidecar, all named `name` with
 * their own extension inside the `out` folder. Both may use `{slug}` and `{algorithm}`.
 */
export function outputPaths(
  { out, name, formats }: { out: string; name: string; formats: readonly Format[] },
  values: PathValues,
  cwd: string,
): OutputPaths {
  if (out.includes('{ext}')) {
    throw new UsageError(
      'out: this is the folder to write into; set the file name with --name, and molnar adds the extension',
    )
  }
  if (/[/\\]/.test(name)) {
    throw new UsageError(`name: "${name}" is a path; give a file name and put folders in --out`)
  }
  if (extension.test(name)) {
    throw new UsageError(
      `name: give the name without an extension (${name.replace(extension, '')}, not ${name}); molnar adds one for each format`,
    )
  }
  const folder = resolve(cwd, expand('out', out, values))
  const base = resolve(folder, expand('name', name, values))
  return {
    files: formats.map((format) => ({ format, path: `${base}.${format}` })),
    sidecar: `${base}.molnar.json`,
  }
}
