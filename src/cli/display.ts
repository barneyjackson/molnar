import { isAbsolute, relative, sep } from 'node:path'

/**
 * A path relative to the working directory when it is inside it, otherwise absolute. Relative
 * paths use forward slashes on every platform, so output reads the same on Windows.
 */
export function displayPath(path: string): string {
  const rel = relative(process.cwd(), path)
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel.split(sep).join('/') : path
}
