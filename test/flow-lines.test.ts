import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flowLines } from '../src/lib/flow.ts'
import { createRng } from '../src/lib/rng.ts'
import type { Point } from '../src/lib/svg.ts'

const base = { width: 200, height: 100, angle: () => 0, lines: 200 }

test('traces lines that follow the field', () => {
  const lines = flowLines({ ...base, rng: createRng('flow') })
  assert.ok(lines.length > 10)
  for (const line of lines) {
    const ys = line.map(([, y]) => y)
    assert.ok(Math.max(...ys) - Math.min(...ys) < 1e-9, 'a horizontal field gives horizontal lines')
  }
})

test('lines stop short of lines already drawn', () => {
  const lines = flowLines({ ...base, angle: () => 0.3, rng: createRng('gap'), minDistance: 1.5 })
  const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5
  for (let i = 1; i < lines.length; i++) {
    for (const p of (lines[i] as Point[]).slice(2, -2)) {
      for (const earlier of lines.slice(0, i)) {
        assert.ok(!earlier.some((q) => near(p, q)), `line ${i} runs into an earlier line`)
      }
    }
  }
})

test('a stop condition ends lines', () => {
  const lines = flowLines({ ...base, rng: createRng('stop'), stop: ([x]) => x > 100 })
  assert.ok(lines.every((line) => line.every(([x]) => x <= 100)))
})

test('the start point is passed to the stop condition', () => {
  const lines = flowLines({
    ...base,
    rng: createRng('region'),
    stop: ([x], [sx]) => x > 100 !== sx > 100,
  })
  assert.ok(lines.every((line) => line.every(([x]) => x > 100) || line.every(([x]) => x <= 100)))
})

test('is deterministic', () => {
  assert.deepEqual(
    flowLines({ ...base, angle: (x, y) => Math.sin(x / 30 + y / 20), rng: createRng('same') }),
    flowLines({ ...base, angle: (x, y) => Math.sin(x / 30 + y / 20), rng: createRng('same') }),
  )
})
