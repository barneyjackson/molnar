import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createNoise } from '../src/lib/noise.ts'
import { penStrokes } from '../src/lib/pen.ts'
import { createRng } from '../src/lib/rng.ts'
import type { Point } from '../src/lib/svg.ts'

const line: Point[] = Array.from({ length: 1001 }, (_, i) => [i, 0])
const strokes = (strength: number, seed = 'pen') =>
  penStrokes(line, { strength, rng: createRng(seed), noise: createNoise(createRng('noise')) })

test('without pressure a line is one even stroke', () => {
  const [only, ...rest] = strokes(0)
  assert.equal(rest.length, 0)
  assert.deepEqual(only?.points, line)
  assert.ok(only?.widths.every((w) => w === 1))
  assert.equal(only?.opacity, 1)
})

test('with pressure the pen skips, and width and ink vary', () => {
  const pieces = strokes(1)
  assert.ok(pieces.length > 1, 'the pen never lifted')
  const drawn = pieces.reduce((n, piece) => n + piece.points.length, 0)
  assert.ok(drawn < line.length, 'skips leave gaps')
  const widths = pieces.flatMap((piece) => piece.widths)
  assert.ok(Math.max(...widths) - Math.min(...widths) > 0.3)
  assert.ok(pieces.some((piece) => piece.opacity < 1))
})

test('is deterministic', () => {
  assert.deepEqual(strokes(0.7), strokes(0.7))
  assert.notDeepEqual(strokes(0.7), strokes(0.7, 'other'))
})
