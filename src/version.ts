import { readFileSync } from 'node:fs'

/** molnar's own version, read from package.json (one level above both src/ and dist/). */
export const version = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string
  }
).version
