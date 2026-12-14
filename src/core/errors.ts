/** Invalid input: a bad flag, config value or parameter. The CLI exits with status 2. */
export class UsageError extends Error {
  override name = 'UsageError'
}

/** Something went wrong while generating: a broken algorithm, an unwritable file. Status 1. */
export class GenerationError extends Error {
  override name = 'GenerationError'
}
