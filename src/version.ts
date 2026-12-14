import pkg from '../package.json' with { type: 'json' }

/** molnar's own version, from package.json (one level above both src/ and dist/). */
export const version: string = pkg.version
