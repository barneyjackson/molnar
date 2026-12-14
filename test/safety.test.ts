import assert from 'node:assert/strict'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/core/generate.ts'
import { UsageError } from '../src/core/errors.ts'
import { parseImageSpec } from '../src/core/params.ts'
import { molnar, tempDir } from './helpers.ts'

const generate = (...args: string[]) => {
  const dir = tempDir()
  return molnar(['generate', 'x', '-f', 'svg', '--out', dir, ...args], dir)
}

test('an option named __proto__, constructor or prototype is refused', () => {
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const result = generate('--option', `${key}={"threads":5}`)
    assert.equal(result.status, 2, key)
    assert.match(result.stderr, new RegExp(`--option: "${key}" cannot be used as a name`))
  }
})

test('an effect or effect setting named __proto__ is refused', () => {
  for (const effect of ['__proto__=1', '__proto__.strength=1', 'glow.__proto__=1']) {
    const result = generate('-e', effect)
    assert.equal(result.status, 2, effect)
    assert.match(result.stderr, /--effect: "__proto__" cannot be used as a name/)
  }
})

test('a config key that could change an object prototype is refused, with its place', () => {
  const dir = tempDir()
  writeFileSync(
    join(dir, 'molnar.config.json'),
    '{"images":[{"slug":"b","options":{"__proto__":{"threads":9}}}]}',
  )
  const result = molnar(['batch'], dir)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /images\.0\.options\.__proto__: cannot be used as a name/)
})

test('specs from code are checked the same way', () => {
  assert.throws(
    () => parseImageSpec(JSON.parse('{"slug":"x","effects":{"constructor":1}}')),
    (error: unknown) =>
      error instanceof UsageError && /effects\.constructor: cannot be used/.test(error.message),
  )
})

test('a failed write leaves no temporary file behind', async () => {
  const dir = tempDir()
  // Renaming a file over a folder that has something in it fails.
  mkdirSync(join(dir, 'hero.svg'))
  writeFileSync(join(dir, 'hero.svg', 'keep'), '')
  await assert.rejects(writeAtomic(join(dir, 'hero.svg'), '<svg/>'))
  assert.deepEqual(readdirSync(dir), ['hero.svg'])
})
