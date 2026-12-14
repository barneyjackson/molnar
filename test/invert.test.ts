import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { molnar, tempDir } from './helpers.ts'

function generate(...args: string[]) {
  const dir = tempDir()
  const result = molnar(['generate', 'inverted', '-f', 'svg', '-m', 'default', '-o', dir, ...args])
  assert.equal(result.status, 0, result.stderr)
  return {
    svg: readFileSync(join(dir, 'inverted.svg'), 'utf8'),
    meta: JSON.parse(readFileSync(join(dir, 'inverted.molnar.json'), 'utf8')),
  }
}

test('inverting swaps the background and ink', () => {
  const normal = generate()
  const inverted = generate('--invert')
  assert.match(normal.svg, /<rect [^>]*fill="#0d0d10"\/>/)
  assert.match(inverted.svg, /<rect [^>]*fill="#e6e6e6"\/>/)
  assert.match(inverted.svg, /<g fill="#0d0d10">/)
})

test('inverting uses the palette accent made for light backgrounds', () => {
  assert.match(generate('--invert').svg, /#c9a331/)
  assert.doesNotMatch(generate('--invert').svg, /#ffd24a/)
})

test('an accent you choose is kept when inverted', () => {
  assert.match(generate('--invert', '--accent', '#4fb0de').svg, /#4fb0de/)
})

test('records the flag beside the palette, so the spec reproduces the image', () => {
  const { meta } = generate('--invert')
  assert.equal(meta.spec.invert, true)
  assert.equal(meta.spec.palette.background, '#0d0d10')
  assert.equal(generate().meta.spec.invert, false)
})
