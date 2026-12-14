import { isAbsolute, relative } from 'node:path'

/** A path relative to the working directory when it is inside it, otherwise absolute. */
export function displayPath(path: string): string {
  const rel = relative(process.cwd(), path)
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : path
}
