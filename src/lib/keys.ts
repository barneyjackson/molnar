/** Keys that change an object's prototype, or shadow its constructor, when assigned. */
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])

export const isUnsafeKey = (key: string): boolean => UNSAFE.has(key)

/** The path to the first unsafe key in parsed input such as JSON or YAML, if there is one. */
export function findUnsafeKey(value: unknown, path: string[] = []): string[] | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  for (const [key, child] of Object.entries(value)) {
    if (!Array.isArray(value) && isUnsafeKey(key)) return [...path, key]
    const found = findUnsafeKey(child, [...path, key])
    if (found) return found
  }
  return undefined
}
